import base64
import io
import logging
import re
from typing import Any

from fastapi import HTTPException
from PIL import Image, ImageOps
from .logger import log_ai_error

logger = logging.getLogger("ironfuel.ocr")

_ocr_engine = None

# Known horizontal ruler scale tick values printed on InBody 270 charts
RULER_TICKS = {
    "weightKg": {55.0, 70.0, 85.0, 100.0, 115.0, 130.0, 145.0, 160.0, 175.0, 190.0, 205.0},
    "smm": {70.0, 80.0, 90.0, 100.0, 110.0, 120.0, 130.0, 140.0, 150.0, 160.0, 170.0},
    "bodyFatMass": {40.0, 60.0, 80.0, 100.0, 160.0, 220.0, 280.0, 340.0, 400.0, 460.0, 520.0},
    "bmi": {10.0, 15.0, 18.5, 22.0, 25.0, 30.0, 35.0, 40.0, 45.0, 50.0, 55.0},
    "pbf": {0.0, 5.0, 10.0, 15.0, 20.0, 25.0, 30.0, 35.0, 40.0, 45.0, 50.0},
}


def _get_ocr_engine():
    global _ocr_engine
    if _ocr_engine is not None:
        return _ocr_engine
    try:
        from rapidocr_onnxruntime import RapidOCR

        _ocr_engine = RapidOCR()
    except ImportError as exc:
        log_ai_error("ocr.init.import", exc)
        raise HTTPException(
            status_code=503,
            detail="Open-source OCR engine is not installed. Run pip install -r requirements.txt in ai_service.",
        ) from exc
    except Exception as exc:
        log_ai_error("ocr.init", exc)
        raise HTTPException(
            status_code=500,
            detail=f"OCR engine initialization failed: {type(exc).__name__}: {exc}",
        ) from exc

    return _ocr_engine


def _decode_image(image_base64: str) -> Image.Image:
    raw = image_base64.strip()
    if "," in raw and raw.lower().startswith("data:"):
        raw = raw.split(",", 1)[1]

    try:
        img_bytes = base64.b64decode(raw, validate=False)
        image = Image.open(io.BytesIO(img_bytes))
        image = ImageOps.exif_transpose(image).convert("RGB")
    except Exception as exc:
        log_ai_error("ocr.decode_image", exc)
        raise HTTPException(status_code=400, detail="Invalid image file. Upload JPG, PNG, or WEBP.") from exc

    try:
        width, height = image.size
        if width < 1400:
            scale = 1400 / max(1, width)
            image = image.resize((int(width * scale), int(height * scale)), Image.Resampling.LANCZOS)
    except Exception as exc:
        log_ai_error("ocr.resize_image", exc)

    return image


def _group_tokens_by_column_rows(raw_results: list) -> tuple[list[str], list[dict[str, Any]], float]:
    if not raw_results:
        return [], [], 0.0

    tokens = []
    max_x = 1.0
    conf_sum = 0.0

    for item in raw_results:
        if not isinstance(item, (list, tuple)) or len(item) < 3:
            continue
        try:
            box = item[0]
            text = str(item[1]).strip()
            score = float(item[2]) if item[2] is not None else 0.0
            if not text or not box:
                continue
            xs = [float(pt[0]) for pt in box]
            ys = [float(pt[1]) for pt in box]
        except (TypeError, ValueError, IndexError):
            continue

        x_min, x_max = min(xs), max(xs)
        y_min, y_max = min(ys), max(ys)
        max_x = max(max_x, x_max)
        conf_sum += score
        tokens.append(
            {
                "x": x_min,
                "x_max": x_max,
                "x_center": (x_min + x_max) / 2.0,
                "y": (y_min + y_max) / 2.0,
                "h": max(8.0, y_max - y_min),
                "text": text,
                "score": score,
            }
        )

    if not tokens:
        return [], [], 0.0

    avg_conf = round(conf_sum / len(tokens), 3)
    split_x = max_x * 0.56

    def build_lines(subset: list[dict[str, Any]]) -> list[str]:
        subset_sorted = sorted(subset, key=lambda t: (t["y"], t["x"]))
        rows: list[list[dict[str, Any]]] = []
        for tok in subset_sorted:
            if not rows:
                rows.append([tok])
                continue
            prev_row = rows[-1]
            avg_y = sum(p["y"] for p in prev_row) / len(prev_row)
            tol = max(12.0, tok["h"] * 0.65)
            if abs(tok["y"] - avg_y) <= tol:
                prev_row.append(tok)
            else:
                rows.append([tok])
        return [" ".join(t["text"] for t in sorted(r, key=lambda p: p["x"])) for r in rows]

    left_tokens = [t for t in tokens if t["x_center"] < split_x]
    right_tokens = [t for t in tokens if t["x_center"] >= split_x]
    all_lines = build_lines(tokens)
    column_lines = build_lines(left_tokens) + build_lines(right_tokens)

    seen = set()
    merged_lines = []
    for ln in column_lines + all_lines:
        if ln not in seen:
            seen.add(ln)
            merged_lines.append(ln)

    return merged_lines, tokens, avg_conf


def _find_number_after_label(
    lines: list[str],
    pattern: str,
    min_val: float,
    max_val: float,
    signed: bool = False,
    is_int: bool = False,
    exclude_values: set[float] | None = None,
) -> float | int | None:
    num_pat = r"([+-]?\s*\d+(?:\.\d+)?)" if signed else r"(\d+(?:\.\d+)?)"
    regex = re.compile(rf"(?:{pattern}).{{0,40}}?{num_pat}", re.IGNORECASE)

    for line in lines:
        for match in regex.finditer(line):
            raw_group = match.group(1)
            if not raw_group:
                continue
            raw_num = raw_group.replace(" ", "")
            try:
                val = float(raw_num)
            except ValueError:
                continue
            if exclude_values and val in exclude_values:
                continue
            if min_val <= val <= max_val:
                return int(round(val)) if is_int else round(val, 2)
    return None


def _find_token(tokens: list[dict[str, Any]], pattern: str, max_y: float | None = None) -> dict[str, Any] | None:
    regex = re.compile(pattern, re.IGNORECASE)
    for tok in sorted(tokens, key=lambda t: (t["y"], t["x"])):
        if max_y is not None and tok["y"] > max_y:
            continue
        if regex.search(tok["text"]):
            return tok
    return None


def _extract_header_value_below(
    tokens: list[dict[str, Any]],
    label_pattern: str,
    val_pattern: str,
    max_header_y: float,
) -> str | None:
    anchor = _find_token(tokens, label_pattern, max_y=max_header_y)
    if not anchor:
        return None
    val_re = re.compile(val_pattern, re.IGNORECASE)
    candidates = []
    for tok in tokens:
        if anchor["y"] < tok["y"] <= anchor["y"] + max(65.0, anchor["h"] * 3.5):
            if abs(tok["x_center"] - anchor["x_center"]) <= 110:
                m = val_re.search(tok["text"])
                if m and m.group(1):
                    dist = abs(tok["x_center"] - anchor["x_center"]) + (tok["y"] - anchor["y"])
                    candidates.append((dist, m.group(1)))
    if not candidates:
        return None
    candidates.sort(key=lambda item: item[0])
    return candidates[0][1]


def _extract_ruler_bar_value(
    tokens: list[dict[str, Any]],
    label_pattern: str,
    min_val: float,
    max_val: float,
    ruler_ticks: set[float],
    expected_val: float | None = None,
    y_min_limit: float = 0.0,
    y_max_limit: float = 99999.0,
) -> float | None:
    anchors = [
        t for t in tokens
        if y_min_limit <= t["y"] <= y_max_limit and re.search(label_pattern, t["text"], re.IGNORECASE)
    ]
    if not anchors:
        return None

    anchor = anchors[0]
    candidates: list[tuple[float, float]] = []
    for tok in tokens:
        # Bar-end value sits slightly right of label and within [-15, +75] vertically
        if tok["x_center"] <= anchor["x_center"]:
            continue
        if not (anchor["y"] - 18 <= tok["y"] <= anchor["y"] + 85):
            continue
        for m in re.finditer(r"(\d+\.\d+|\d+)", tok["text"]):
            raw = m.group(1)
            val = float(raw)
            if not (min_val <= val <= max_val):
                continue
            if val in ruler_ticks:
                continue
            # Prefer decimal numbers slightly below the ruler line
            is_decimal = "." in raw
            score = 0.0
            if is_decimal:
                score += 10.0
            if tok["y"] > anchor["y"]:
                score += 4.0
            if expected_val is not None:
                score -= abs(val - expected_val) * 2.0
            candidates.append((score, round(val, 2)))

    if not candidates:
        return None
    candidates.sort(key=lambda item: item[0], reverse=True)
    return candidates[0][1]


def _extract_right_panel_stacked_values(tokens: list[dict[str, Any]], max_x: float) -> dict[str, Any]:
    out: dict[str, Any] = {}
    right_min_x = max_x * 0.54

    # Waist-Hip Ratio: value (e.g. 0.98) sits directly below "Waist-Hip Ratio" on its left side
    whr_anchor = next(
        (t for t in tokens if t["x_center"] >= right_min_x and "waist" in t["text"].lower()),
        None,
    )
    if whr_anchor:
        whr_candidates = []
        for t in tokens:
            if (
                t["x_center"] >= right_min_x
                and t["x_center"] <= whr_anchor["x_max"] + 45
                and whr_anchor["y"] < t["y"] <= whr_anchor["y"] + 95
            ):
                for m in re.finditer(r"\b(0\.\d{2}|1\.\d{2})\b", t["text"]):
                    val = float(m.group(1))
                    if val in {0.80, 0.90}:
                        continue
                    if 0.5 <= val <= 1.5:
                        whr_candidates.append((abs(t["x_center"] - whr_anchor["x_center"]), round(val, 2)))
        if whr_candidates:
            whr_candidates.sort(key=lambda item: item[0])
            out["waistHipRatio"] = whr_candidates[0][1]

    # Visceral Fat Level: "Level 7" sits directly below "Visceral Fat Level" (ignore "10" on "Low 10 High")
    vf_anchor = next(
        (t for t in tokens if t["x_center"] >= right_min_x and "visceral" in t["text"].lower()),
        None,
    )
    if vf_anchor:
        vf_candidates = []
        for t in tokens:
            if (
                t["x_center"] >= right_min_x
                and t["x_center"] <= vf_anchor["x_max"] + 60
                and vf_anchor["y"] < t["y"] <= vf_anchor["y"] + 95
            ):
                level_match = re.search(r"level\s*(\d{1,2})", t["text"], re.IGNORECASE)
                if level_match and level_match.group(1):
                    val = int(level_match.group(1))
                    if 1 <= val <= 30:
                        vf_candidates.append((0, val))
                        continue
                if re.fullmatch(r"\d{1,2}", t["text"].strip()):
                    val = int(t["text"].strip())
                    if val != 10 and 1 <= val <= 30:
                        vf_candidates.append((1, val))
        if vf_candidates:
            vf_candidates.sort(key=lambda item: item[0])
            out["visceralFatLevel"] = vf_candidates[0][1]

    return out


def _extract_parenthesized_ranges(lines: list[str]) -> dict[str, str]:
    range_specs = [
        ("totalBodyWater", r"Total\s*Body\s*Water"),
        ("proteinMass", r"\bProtein\b"),
        ("minerals", r"\bMinerals\b"),
        ("bodyFatMass", r"Body\s*Fat\s*Mass"),
        ("weightKg", r"Sum\s*of\s*the\s*above.{0,20}\bWeight\b|\bWeight\b(?!\s*Control)"),
        ("fatFreeMass", r"Fat\s*Free\s*Mass"),
        ("bmr", r"Basal\s*Metabolic\s*Rate"),
        ("obesityDegree", r"Obesity\s*Degree"),
    ]
    ranges: dict[str, str] = {}
    range_re = re.compile(r"\(\s*(\d+(?:\.\d+)?)\s*[~-]\s*(\d+(?:\.\d+)?)\s*\)")

    for key, pat in range_specs:
        pat_re = re.compile(pat, re.IGNORECASE)
        for line in lines:
            if pat_re.search(line):
                m = range_re.search(line)
                if m and m.group(1) and m.group(2):
                    ranges[key] = f"{m.group(1)}–{m.group(2)}"
                    break
    return ranges


def _extract_segmental_kg(tokens: list[dict[str, Any]], max_x: float, max_y: float) -> tuple[dict[str, float], dict[str, dict[str, Any]]]:
    out: dict[str, float] = {}
    details: dict[str, dict[str, Any]] = {}
    try:
        lean_anchor = next(
            (
                t
                for t in tokens
                if max_y * 0.45 <= t["y"] <= max_y * 0.72
                and re.search(r"segmental\s*lean|lean\s*analysis", t["text"], re.IGNORECASE)
            ),
            None,
        )
        fat_anchor = next(
            (
                t
                for t in tokens
                if max_y * 0.45 <= t["y"] <= max_y * 0.72
                and re.search(r"segmental\s*fat|fat\s*analysis", t["text"], re.IGNORECASE)
            ),
            None,
        )
        history_anchor = next(
            (
                t
                for t in tokens
                if t["y"] > max_y * 0.68
                and re.search(r"body\s*composition\s*history", t["text"], re.IGNORECASE)
            ),
            None,
        )
        right_col_anchor = next(
            (
                t
                for t in tokens
                if t["x"] > max_x * 0.58
                and max_y * 0.45 <= t["y"] <= max_y * 0.80
                and re.search(r"calorie\s*expenditure|research\s*parameters|impedance", t["text"], re.IGNORECASE)
            ),
            None,
        )

        y_start = min([t["y"] for t in (lean_anchor, fat_anchor) if t], default=max_y * 0.56)
        y_end = history_anchor["y"] - 4 if history_anchor else min(y_start + max_y * 0.28, max_y * 0.84)

        if lean_anchor and fat_anchor:
            x_split = max(lean_anchor["x_max"] + 4, (lean_anchor["x_center"] + fat_anchor["x_center"]) / 2.0)
        elif fat_anchor:
            x_split = max(fat_anchor["x"] - max_x * 0.015, max_x * 0.30)
        elif lean_anchor:
            x_split = max(lean_anchor["x_max"] + max_x * 0.02, max_x * 0.32)
        else:
            x_split = max_x * 0.32

        x_fat_end = min(right_col_anchor["x"] - 4, max_x * 0.67) if right_col_anchor else max_x * 0.66

        def find_nearby_pct_and_status(y_kg: float, x_kg: float, x_low: float, x_high: float, prefix: str) -> tuple[float | None, str | None]:
            pct_val: float | None = None
            pct_dist = 99999.0
            status_val: str | None = None
            status_dist = 99999.0

            for t in tokens:
                if not (x_low <= t["x_center"] <= x_high):
                    continue
                dx = abs(t["x_center"] - x_kg)
                dy = t["y"] - y_kg
                if dx > max_x * 0.085 or dy <= 0 or dy > max_y * 0.10:
                    continue

                if dy <= max_y * 0.055:
                    m_pct = re.search(r"(\d+(?:\.\d+)?)\s*%", t["text"])
                    if m_pct and m_pct.group(1):
                        val_pct = float(m_pct.group(1))
                        if 10.0 <= val_pct <= 500.0:
                            dist = dx + dy
                            if dist < pct_dist:
                                pct_dist = dist
                                pct_val = round(val_pct, 1)

                m_stat = re.search(r"\b(Slightly\s*Over|Under|Normal|Over|Low|High)\b", t["text"], re.IGNORECASE)
                if m_stat and m_stat.group(1):
                    norm_stat = " ".join(w.capitalize() for w in m_stat.group(1).split())
                    dist = dx + dy
                    if dist < status_dist:
                        status_dist = dist
                        status_val = norm_stat

            if status_val is None and pct_val is not None:
                if prefix == "lean":
                    status_val = "Under" if pct_val < 85 else ("Over" if pct_val > 115 else "Normal")
                else:
                    status_val = "Under" if pct_val < 80 else ("Over" if pct_val > 160 else "Normal")

            return pct_val, status_val

        def parse_quadrant(q_y_start: float, x_low: float, x_high: float, prefix: str):
            kg_tokens: list[tuple[float, float, float, int]] = []
            seen_coords: list[tuple[float, float]] = []

            # Pass 1: explicit kg / kq / ka tokens
            for t in tokens:
                if not (q_y_start < t["y"] < y_end and x_low <= t["x_center"] <= x_high):
                    continue
                m = re.search(r"(\d+(?:\.\d+)?)\s*(?:kg|kq|ka)(?!\w)", t["text"], re.IGNORECASE)
                if m and m.group(1):
                    val = float(m.group(1))
                    if 0.2 <= val <= 60.0:
                        kg_tokens.append((t["y"], t["x_center"], val, 1))
                        seen_coords.append((t["x_center"], t["y"]))

            # Pass 2: fallback for decimal numbers (without %) if OCR dropped "kg"
            if len(kg_tokens) < 5:
                for t in tokens:
                    if not (q_y_start < t["y"] < y_end and x_low <= t["x_center"] <= x_high):
                        continue
                    txt = t["text"].strip()
                    if "%" in txt:
                        continue
                    if any(abs(t["x_center"] - sx) < 18 and abs(t["y"] - sy) < 12 for sx, sy in seen_coords):
                        continue
                    m = re.fullmatch(r"(\d+\.\d+)", txt)
                    if m and m.group(1):
                        val = float(m.group(1))
                        if 0.2 <= val <= 60.0:
                            kg_tokens.append((t["y"], t["x_center"], val, 0))
                            seen_coords.append((t["x_center"], t["y"]))

            if len(kg_tokens) < 5:
                return

            if len(kg_tokens) > 5:
                kg_tokens.sort(key=lambda item: (-item[3], item[0]))
                kg_tokens = kg_tokens[:5]

            kg_tokens.sort(key=lambda item: item[0])
            top_two = sorted(kg_tokens[:2], key=lambda item: item[1])
            trunk = kg_tokens[2]
            bottom_two = sorted(kg_tokens[3:5], key=lambda item: item[1])

            mapping = [
                ("LeftArm", top_two[0]),
                ("RightArm", top_two[1]),
                ("Trunk", trunk),
                ("LeftLeg", bottom_two[0]),
                ("RightLeg", bottom_two[1]),
            ]
            for part_suffix, item in mapping:
                field_key = f"{prefix}{part_suffix}"
                mass_kg = round(item[2], 2)
                out[field_key] = mass_kg
                pct_val, status_val = find_nearby_pct_and_status(item[0], item[1], x_low, x_high, prefix)
                details[field_key] = {
                    "kg": mass_kg,
                    "pct": pct_val,
                    "status": status_val,
                }

        parse_quadrant(lean_anchor["y"] if lean_anchor else y_start, 0, x_split, "lean")
        parse_quadrant(fat_anchor["y"] if fat_anchor else y_start, x_split, x_fat_end, "fat")
    except Exception as exc:
        log_ai_error("ocr.segmental_parse", exc)

    return out, details


def parse_inbody_image(image_base64: str) -> dict[str, Any]:
    pil_image = _decode_image(image_base64)
    engine = _get_ocr_engine()

    try:
        ocr_output = engine(pil_image)
        raw_results = ocr_output[0] if isinstance(ocr_output, tuple) else ocr_output
    except Exception as exc:
        log_ai_error("ocr.engine_run", exc)
        raise HTTPException(
            status_code=500,
            detail=f"OCR execution failed: {type(exc).__name__}: {exc}",
        ) from exc

    try:
        lines, tokens, avg_conf = _group_tokens_by_column_rows(list(raw_results or []))
        full_text = "\n".join(lines)
        max_x = max((t["x_center"] for t in tokens), default=1400.0)
        max_y = max((t["y"] for t in tokens), default=1900.0)
    except Exception as exc:
        log_ai_error("ocr.group_tokens", exc)
        raise HTTPException(
            status_code=500,
            detail=f"InBody layout grouping failed: {type(exc).__name__}: {exc}",
        ) from exc

    extracted: dict[str, Any] = {}
    header_y_limit = max_y * 0.16

    # 1. Header fields (Age, Height, Gender, Date, Device)
    try:
        device_match = re.search(r"InBody\s*(\d{3})", full_text, re.IGNORECASE)
        if device_match and device_match.group(1):
            extracted["deviceModel"] = f"InBody{device_match.group(1)}"

        date_match = re.search(
            r"(20\d{2}[./-]\d{1,2}[./-]\d{1,2}\.?(?:\s+\d{1,2}:\d{2})?)",
            full_text,
        )
        if date_match and date_match.group(1):
            extracted["testDate"] = date_match.group(1).strip()

        height_str = _extract_header_value_below(tokens, r"\bHeight\b", r"(\d{3}(?:\.\d+)?)\s*cm?", header_y_limit)
        if height_str:
            h_val = float(height_str)
            if 100 <= h_val <= 240:
                extracted["heightCm"] = round(h_val, 1)
        else:
            height_match = re.search(r"(\d{3}(?:\.\d+)?)\s*cm", full_text, re.IGNORECASE)
            if height_match and height_match.group(1):
                h_val = float(height_match.group(1))
                if 100 <= h_val <= 240:
                    extracted["heightCm"] = round(h_val, 1)

        age_str = _extract_header_value_below(tokens, r"\bAge\b", r"\b(\d{2})\b", header_y_limit)
        if age_str:
            age_val = int(age_str)
            if 12 <= age_val <= 100:
                extracted["age"] = age_val

        gender_str = _extract_header_value_below(tokens, r"\bGender\b", r"\b(Male|Female)\b", header_y_limit)
        if gender_str:
            extracted["gender"] = gender_str.capitalize()
        elif re.search(r"\bFemale\b", full_text, re.IGNORECASE):
            extracted["gender"] = "Female"
        elif re.search(r"\bMale\b", full_text, re.IGNORECASE):
            extracted["gender"] = "Male"
    except Exception as exc:
        log_ai_error("ocr.header_parse", exc)

    # 2. Body Composition table + Right column linear fields
    linear_specs = [
        ("totalBodyWater", r"Total\s*Body\s*Water", 15, 85, False, False),
        ("proteinMass", r"\bProtein\b", 4, 30, False, False),
        ("minerals", r"\bMinerals\b", 1.2, 10, False, False),
        ("bodyFatMass", r"Body\s*Fat\s*Mass", 2, 100, False, False),
        ("weightKg", r"Sum\s*of\s*the\s*above.{0,20}\bWeight\b|\bWeight\b(?!\s*Control)(?!.*History)", 30, 250, False, False),
        ("targetWeight", r"Target\s*Weight", 30, 200, False, False),
        ("weightControl", r"Weight\s*Control", -80, 80, True, False),
        ("fatControl", r"Fat\s*Control", -80, 80, True, False),
        ("muscleControl", r"Muscle\s*Control", -40, 40, True, False),
        ("fatFreeMass", r"Fat\s*Free\s*Mass", 20, 120, False, False),
        ("bmr", r"Basal\s*Metabolic\s*Rate", 800, 4500, False, True),
        ("obesityDegree", r"Obesity\s*Degree", 50, 250, False, False),
        ("smi", r"\bSMI\b", 3, 18, False, False),
        ("recommendedCalories", r"Recommended\s*calorie\s*intake", 1000, 6000, False, True),
    ]

    for key, pat, lo, hi, signed, is_int in linear_specs:
        try:
            val = _find_number_after_label(
                lines, pat, lo, hi, signed=signed, is_int=is_int, exclude_values=RULER_TICKS.get(key)
            )
            if val is not None:
                extracted[key] = val
        except Exception as exc:
            log_ai_error(f"ocr.field_parse.{key}", exc)

    # 3. Ruler-bar metrics (SMM, BMI, PBF) — ignore ruler scale numbers and match bar-end values
    try:
        body_section_min_y = max_y * 0.22
        body_section_max_y = max_y * 0.72

        smm_val = _extract_ruler_bar_value(
            tokens,
            r"^\s*(?:SMM|Skeletal\s*Muscle\s*Mass)",
            12.0,
            75.0,
            RULER_TICKS["smm"],
            y_min_limit=body_section_min_y,
            y_max_limit=body_section_max_y,
        )
        if smm_val is not None:
            extracted["smm"] = smm_val

        expected_bmi = None
        if extracted.get("weightKg") and extracted.get("heightCm"):
            h_m = float(extracted["heightCm"]) / 100.0
            expected_bmi = round(float(extracted["weightKg"]) / (h_m * h_m), 1)

        bmi_val = _extract_ruler_bar_value(
            tokens,
            r"^\s*BMI\b",
            12.0,
            55.0,
            RULER_TICKS["bmi"],
            expected_val=expected_bmi,
            y_min_limit=body_section_min_y,
            y_max_limit=body_section_max_y,
        )
        if bmi_val is not None:
            extracted["bmi"] = bmi_val
        elif expected_bmi is not None:
            extracted["bmi"] = expected_bmi

        expected_pbf = None
        if extracted.get("bodyFatMass") and extracted.get("weightKg"):
            expected_pbf = round((float(extracted["bodyFatMass"]) / float(extracted["weightKg"])) * 100.0, 1)

        pbf_val = _extract_ruler_bar_value(
            tokens,
            r"P\.?B\.?F|Percent\s*Body\s*Fat",
            4.0,
            60.0,
            RULER_TICKS["pbf"],
            expected_val=expected_pbf,
            y_min_limit=body_section_min_y,
            y_max_limit=body_section_max_y,
        )
        if pbf_val is None:
            pbf_val = _find_number_after_label(
                lines,
                r"\bP\.?B\.?F\b|Percent\s*Body\s*Fat",
                4.0,
                60.0,
                exclude_values=RULER_TICKS["pbf"],
            )
        if pbf_val is not None:
            extracted["pbf"] = pbf_val
        elif expected_pbf is not None:
            extracted["pbf"] = expected_pbf
    except Exception as exc:
        log_ai_error("ocr.ruler_bar_parse", exc)

    # 4. Stacked right-column metrics (Waist-Hip Ratio & Visceral Fat Level)
    try:
        extracted.update(_extract_right_panel_stacked_values(tokens, max_x))
    except Exception as exc:
        log_ai_error("ocr.right_panel_parse", exc)

    # 5. InBody Score ("72/100")
    try:
        score_match = re.search(r"(\d{2,3})\s*/\s*100", full_text)
        if score_match and score_match.group(1):
            score_val = int(score_match.group(1))
            if 20 <= score_val <= 130:
                extracted["inBodyScore"] = score_val
    except Exception as exc:
        log_ai_error("ocr.score_parse", exc)

    # 6. Segmental Lean & Fat Analysis
    seg_kg, segmental_details = _extract_segmental_kg(tokens, max_x, max_y)
    extracted.update(seg_kg)

    # 7. Extract sheet reference ranges (e.g. 37.9~46.3) for display
    extracted_ranges = {}
    try:
        extracted_ranges = _extract_parenthesized_ranges(lines)
    except Exception as exc:
        log_ai_error("ocr.range_parse", exc)

    return {
        "extracted": extracted,
        "ranges": extracted_ranges,
        "segmentalDetails": segmental_details,
        "fieldsCount": len(extracted),
        "ocrLinesCount": len(lines),
        "confidence": avg_conf,
        "rawTextPreview": lines[:45],
    }

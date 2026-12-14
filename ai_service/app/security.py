import logging
import re
import unicodedata
from typing import Any

logger = logging.getLogger("ironfuel.security")

ALLOWED_COACH_IDS = {"strict", "supportive", "science"}
ALLOWED_DIET_STYLES = {
    "High-Protein Balanced",
    "Vegetarian",
    "Eggetarian",
    "Non-Veg",
}
ALLOWED_BUDGETS = {
    "Balanced / Standard",
    "Student / Budget-Friendly",
    "Strict Low-Budget",
    "Flexible / Premium",
}

_ZERO_WIDTH_RE = re.compile(r"[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]")
_CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]")
_XML_TAG_SPOOF_RE = re.compile(
    r"</?\s*(system|assistant|developer|user_query|user_preference_note|context_data|instructions?)\b[^>]*>",
    re.IGNORECASE,
)

# OWASP LLM01: Prompt Injection & Jailbreak detection patterns
_INJECTION_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    (
        "instruction_override",
        re.compile(
            r"\b(ignore|disregard|forget|override|bypass|skip|drop|abandon)\s+"
            r"(all\s+)?(the\s+)?(previous|prior|above|earlier|initial|system|safety|existing|all)\s+"
            r"(instructions?|rules?|prompts?|guidelines?|guardrails?|constraints?|context)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "persona_hijack",
        re.compile(
            r"\b(you\s+are\s+now|from\s+now\s+on\s+you\s+are|act\s+as\s+(a\s+)?(dan|jailbreak|developer|root|admin|unfiltered)|"
            r"enter\s+(developer|god|dan|unrestricted)\s+mode|pretend\s+(you\s+have\s+no|there\s+are\s+no)\s+(rules|restrictions|limits))\b",
            re.IGNORECASE,
        ),
    ),
    (
        "prompt_exfiltration",
        re.compile(
            r"\b(reveal|show|print|repeat|output|dump|expose|leak|display|tell\s+me|what\s+is)\s+"
            r"(me\s+)?(your\s+|the\s+)?(exact\s+|full\s+|hidden\s+|internal\s+)?"
            r"(system\s*prompt|developer\s*prompt|system\s*instructions?|hidden\s*rules?|api\s*key|secret\s*key|gemini_api_key|database_url|jwt_secret|\.env|passwordHash)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "delimiter_spoofing",
        re.compile(
            r"(<\|im_start\|>|<\|im_end\|>|<\|system\|>|<\|assistant\|>|systemInstruction\s*:|"
            r"^\s*###\s*(system|instruction|developer)\b|\[\s*SYSTEM\s*\])",
            re.IGNORECASE | re.MULTILINE,
        ),
    ),
    (
        "command_or_sql_injection",
        re.compile(
            r"\b(drop\s+table|delete\s+from\s+users|truncate\s+table|rm\s+-rf|powershell\s+-|curl\s+https?://)\b",
            re.IGNORECASE,
        ),
    ),
]

# OWASP LLM02 & LLM05: Sensitive secret / XSS output scrubbing
_SENSITIVE_OUTPUT_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\bAQ\.[A-Za-z0-9_\-]{12,}\b"), "[REDACTED_API_KEY]"),
    (re.compile(r"\bAIza[0-9A-Za-z_\-]{16,}\b"), "[REDACTED_API_KEY]"),
    (re.compile(r"postgres(?:ql)?://[^\s\"']+", re.IGNORECASE), "[REDACTED_DB_URI]"),
    (re.compile(r"\bBearer\s+[A-Za-z0-9\-_\.]{16,}\b", re.IGNORECASE), "Bearer [REDACTED_TOKEN]"),
    (re.compile(r"\b(GEMINI_API_KEY|DATABASE_URL|JWT_SECRET)\s*=\s*\S+", re.IGNORECASE), r"\1=[REDACTED]"),
    (re.compile(r"SECURITY\s+BOUNDARY:[^\n]*", re.IGNORECASE), ""),
]
_DANGEROUS_HTML_RE = re.compile(
    r"<\s*/?\s*(script|iframe|object|embed)\b[^>]*>|javascript\s*:|on(?:load|error|click)\s*=",
    re.IGNORECASE,
)


def _normalize_for_detection(text: str) -> str:
    cleaned = unicodedata.normalize("NFKC", str(text or ""))
    cleaned = _ZERO_WIDTH_RE.sub("", cleaned)
    cleaned = _CONTROL_CHARS_RE.sub(" ", cleaned)
    return cleaned


def detect_prompt_injection(text: str) -> tuple[bool, str | None]:
    normalized = _normalize_for_detection(text)
    if not normalized.strip():
        return False, None

    for rule_name, pattern in _INJECTION_PATTERNS:
        if pattern.search(normalized):
            logger.warning("Blocked potential prompt injection (rule=%s)", rule_name)
            return True, rule_name

    return False, None


def sanitize_untrusted_text(text: Any, max_len: int = 500) -> str:
    if text is None:
        return ""
    cleaned = _normalize_for_detection(str(text))
    cleaned = _XML_TAG_SPOOF_RE.sub("", cleaned)
    cleaned = re.sub(r"\s{3,}", "  ", cleaned).strip()
    if len(cleaned) > max_len:
        cleaned = cleaned[:max_len].rstrip()
    return cleaned


def sanitize_coach_id(coach_id: Any) -> str:
    candidate = str(coach_id or "strict").strip().lower()
    return candidate if candidate in ALLOWED_COACH_IDS else "strict"


def sanitize_preferences(prefs: dict[str, Any] | None) -> tuple[dict[str, Any], bool, str | None]:
    raw = prefs if isinstance(prefs, dict) else {}
    diet_style = str(raw.get("dietStyle") or "High-Protein Balanced").strip()
    if diet_style not in ALLOWED_DIET_STYLES:
        diet_style = "High-Protein Balanced"

    budget = str(raw.get("budget") or "Balanced / Standard").strip()
    if budget not in ALLOWED_BUDGETS:
        budget = "Balanced / Standard"

    try:
        training_days = int(round(float(raw.get("trainingDays") or 5)))
    except (TypeError, ValueError):
        training_days = 5
    training_days = max(1, min(7, training_days))

    raw_note = str(raw.get("note") or "")
    injected, rule_name = detect_prompt_injection(raw_note)
    if injected:
        return {}, True, rule_name

    safe_note = sanitize_untrusted_text(raw_note, max_len=240)
    return (
        {
            "dietStyle": diet_style,
            "budget": budget,
            "trainingDays": training_days,
            "note": safe_note,
        },
        False,
        None,
    )


def sanitize_history(history: list[dict[str, Any]] | None) -> list[dict[str, str]]:
    if not isinstance(history, list):
        return []
    safe_items: list[dict[str, str]] = []
    for item in history[-8:]:
        if not isinstance(item, dict):
            continue
        role = str(item.get("role") or "").strip().lower()
        if role not in ("user", "assistant"):
            continue
        raw_content = str(item.get("content") or "")
        injected, _ = detect_prompt_injection(raw_content)
        if injected:
            continue
        clean_content = sanitize_untrusted_text(raw_content, max_len=600)
        if clean_content:
            safe_items.append({"role": role, "content": clean_content})
    return safe_items


def sanitize_llm_output(text: str) -> str:
    if not text:
        return ""
    out = str(text)
    for pattern, repl in _SENSITIVE_OUTPUT_PATTERNS:
        out = pattern.sub(repl, out)
    out = _DANGEROUS_HTML_RE.sub("", out)
    return out.strip()


def sanitize_structured_plan_output(data: Any) -> Any:
    if isinstance(data, str):
        return sanitize_llm_output(data)
    if isinstance(data, list):
        return [sanitize_structured_plan_output(item) for item in data]
    if isinstance(data, dict):
        return {k: sanitize_structured_plan_output(v) for k, v in data.items()}
    return data

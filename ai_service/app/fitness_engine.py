from typing import Any

ACTIVITY_FACTORS = {
    "sedentary": 1.2,
    "light": 1.375,
    "moderate": 1.55,
    "active": 1.725,
}

# Validated exercise libraries separated strictly by Workout Location (OWASP / Business Rules)
_GYM_LIBRARY = {
    "Push": [
        ("Barbell Bench Press", "Chest", 4, "6-8", 0.55, 120),
        ("Incline Dumbbell Press", "Chest", 3, "8-10", 0.22, 90),
        ("Overhead Dumbbell Shoulder Press", "Shoulders", 3, "8-10", 0.18, 90),
        ("Cable Tricep Pushdown", "Triceps", 3, "10-12", 0.25, 60),
    ],
    "Pull": [
        ("Lat Pulldown (Wide Grip)", "Back", 4, "8-10", 0.65, 90),
        ("Seated Cable Row", "Back", 3, "10-12", 0.60, 90),
        ("Face Pulls (Rope)", "Shoulders", 3, "12-15", 0.20, 60),
        ("EZ-Bar / Dumbbell Bicep Curl", "Biceps", 3, "10-12", 0.15, 60),
    ],
    "Legs & Core": [
        ("Barbell / Goblet Squat", "Quads", 4, "6-10", 0.70, 120),
        ("Romanian Deadlift (Dumbbell)", "Hamstrings", 3, "8-10", 0.28, 90),
        ("Leg Press / Walking Lunge", "Glutes", 3, "10-12", 0.85, 90),
        ("Hanging Knee Raises / Plank", "Core", 3, "12-15", 0.0, 60),
    ],
    "Upper": [
        ("Dumbbell Bench Press", "Chest", 3, "8-10", 0.24, 90),
        ("Chest-Supported / Cable Row", "Back", 3, "8-10", 0.55, 90),
        ("Lateral Raises", "Shoulders", 3, "12-15", 0.10, 60),
        ("Cable Crunch / Pallof Press", "Core", 3, "12-15", 0.20, 60),
    ],
    "Lower & Conditioning": [
        ("Hack Squat / Leg Press", "Quads", 4, "8-12", 0.90, 90),
        ("Seated / Lying Leg Curl", "Hamstrings", 3, "10-12", 0.45, 75),
        ("Standing Calf Raises", "Calves", 3, "12-15", 0.40, 60),
        ("Incline Treadmill Walk", "Cardio", 1, "20 min", 0.0, 60),
    ],
    "Full Body": [
        ("Barbell / Dumbbell Squat", "Quads", 3, "8-10", 0.60, 120),
        ("Dumbbell Bench Press", "Chest", 3, "8-10", 0.24, 90),
        ("Lat Pulldown", "Back", 3, "10-12", 0.60, 90),
        ("Plank & Dead Bug Circuit", "Core", 3, "45 sec", 0.0, 60),
    ],
}

_HOME_LIBRARY = {
    "Push": [
        ("Push-Ups (Standard or Incline)", "Chest", 4, "10-15", 0.0, 75),
        ("Pike Push-Ups / DB Shoulder Press", "Shoulders", 3, "8-12", 0.0, 75),
        ("Chair Tricep Dips", "Triceps", 3, "10-15", 0.0, 60),
        ("Decline / Close-Grip Push-Ups", "Chest", 3, "8-12", 0.0, 60),
    ],
    "Pull": [
        ("Resistance Band / Towel Row", "Back", 4, "12-15", 0.0, 75),
        ("Superman Back Extensions", "Back", 3, "12-15", 0.0, 60),
        ("Band Pull-Aparts", "Shoulders", 3, "15-20", 0.0, 60),
        ("Backpack / DB Bicep Curls", "Biceps", 3, "10-14", 0.0, 60),
    ],
    "Legs & Core": [
        ("Bodyweight / Goblet Squat", "Quads", 4, "12-15", 0.0, 90),
        ("Single-Leg Glute Bridge", "Glutes", 3, "12-15", 0.0, 60),
        ("Reverse Lunges", "Hamstrings", 3, "10-12", 0.0, 75),
        ("Forearm Plank & Bicycle Crunch", "Core", 3, "45 sec", 0.0, 60),
    ],
    "Upper": [
        ("Tempo Push-Ups (3s Down)", "Chest", 3, "10-15", 0.0, 75),
        ("Bent-Over Band / DB Row", "Back", 3, "12-15", 0.0, 75),
        ("Lateral Shoulder Raises (DB/Water Bottle)", "Shoulders", 3, "12-15", 0.0, 60),
        ("Hollow Body Hold", "Core", 3, "35 sec", 0.0, 60),
    ],
    "Lower & Conditioning": [
        ("Bulgarian Split Squat", "Quads", 3, "10-12", 0.0, 90),
        ("Hip Thrust / Glute Bridge", "Glutes", 3, "12-15", 0.0, 75),
        ("Single-Leg Calf Raises", "Calves", 3, "15-20", 0.0, 45),
        ("Brisk Marching / Shadow Boxing", "Cardio", 1, "20 min", 0.0, 60),
    ],
    "Full Body": [
        ("Bodyweight Squat", "Quads", 3, "12-15", 0.0, 75),
        ("Push-Ups", "Chest", 3, "10-15", 0.0, 75),
        ("Band / Backpack Row", "Back", 3, "12-15", 0.0, 75),
        ("Mountain Climbers & Plank", "Core", 3, "40 sec", 0.0, 60),
    ],
}

_SPLIT_BY_DAYS = {
    3: [
        ("Monday", "Full Body Strength & Core"),
        ("Tuesday", None),
        ("Wednesday", "Full Body Hypertrophy"),
        ("Thursday", None),
        ("Friday", "Full Body Conditioning & Core"),
        ("Saturday", None),
        ("Sunday", None),
    ],
    4: [
        ("Monday", "Upper Strength"),
        ("Tuesday", "Lower & Conditioning"),
        ("Wednesday", None),
        ("Thursday", "Push"),
        ("Friday", "Pull"),
        ("Saturday", None),
        ("Sunday", None),
    ],
    5: [
        ("Monday", "Push"),
        ("Tuesday", "Pull"),
        ("Wednesday", "Legs & Core"),
        ("Thursday", None),
        ("Friday", "Upper"),
        ("Saturday", "Lower & Conditioning"),
        ("Sunday", None),
    ],
    6: [
        ("Monday", "Push"),
        ("Tuesday", "Pull"),
        ("Wednesday", "Legs & Core"),
        ("Thursday", "Push"),
        ("Friday", "Pull"),
        ("Saturday", "Lower & Conditioning"),
        ("Sunday", None),
    ],
}


def _to_float(val: Any, default: float | None = None) -> float | None:
    try:
        if val is None or val == "":
            return default
        num = float(val)
        return num if num == num else default
    except (TypeError, ValueError):
        return default


def _clamp(val: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, val))


def calculate_validated_metrics(user: dict[str, Any], context: dict[str, Any]) -> dict[str, Any]:
    """Deterministic Python calculations for BMI, BMR, TDEE, nutrition macros, and deltas."""
    bmi_ctx = context.get("bmi") or {}
    inbody = context.get("inbody") or {}
    diet_ctx = context.get("diet") or {}
    delta_ctx = context.get("progressDelta") or {}

    gender_raw = str(inbody.get("gender") or bmi_ctx.get("gender") or "male").strip().lower()
    is_female = gender_raw.startswith("f")
    gender_label = "Female" if is_female else "Male"

    weight_kg = _to_float(inbody.get("weightKg")) or _to_float(bmi_ctx.get("weightKg")) or (60.0 if is_female else 72.0)
    height_cm = _to_float(inbody.get("heightCm")) or _to_float(bmi_ctx.get("heightCm")) or (163.0 if is_female else 175.0)
    age = int(round(_to_float(inbody.get("age")) or _to_float(bmi_ctx.get("age")) or 25))
    height_m = max(1.0, height_cm / 100.0)

    bmi = round(_to_float(inbody.get("bmi")) or _to_float(bmi_ctx.get("bmi")) or (weight_kg / (height_m * height_m)), 1)
    bmi_category = (
        "Underweight" if bmi < 18.5 else
        "Healthy Weight" if bmi < 25.0 else
        "Overweight" if bmi < 30.0 else
        "Obese Range"
    )
    min_healthy_kg = round(18.5 * height_m * height_m)
    max_healthy_kg = round(24.9 * height_m * height_m)

    activity_key = str(bmi_ctx.get("activity") or "moderate").strip().lower()
    activity_factor = ACTIVITY_FACTORS.get(activity_key, 1.55)

    # Prefer InBody measured BMR when present; otherwise Mifflin-St Jeor equation
    inbody_bmr = _to_float(inbody.get("bmr"))
    mifflin_bmr = 10.0 * weight_kg + 6.25 * height_cm - 5.0 * age + (-161.0 if is_female else 5.0)
    bmr = int(round(inbody_bmr if inbody_bmr and inbody_bmr >= 900 else mifflin_bmr))
    tdee = int(round(_to_float(bmi_ctx.get("tdee")) or (bmr * activity_factor)))

    pbf = _to_float(inbody.get("pbf"))
    smm = _to_float(inbody.get("smm"))
    ffm = _to_float(inbody.get("fatFreeMass"))
    visceral_fat = _to_float(inbody.get("visceralFatLevel"))

    # Validated business rules for goal calories & macro calibration
    goal = str(user.get("goal") or "Lean Strength").strip()
    goal_lower = goal.lower()
    high_fat = (pbf is not None and pbf > (28.0 if is_female else 20.0)) or (visceral_fat is not None and visceral_fat >= 10)

    cal_adjust = 0
    strategy = "Maintenance recomposition to gain lean tissue while tightening body fat."
    if "fat" in goal_lower or "loss" in goal_lower or "cut" in goal_lower:
        cal_adjust = -450
        strategy = "Controlled 450 kcal daily deficit to target adipose loss while preserving SMM."
    elif "muscle" in goal_lower or "bulk" in goal_lower or "gain" in goal_lower:
        cal_adjust = 150 if high_fat else 280
        strategy = (
            "Lean +150 kcal micro-surplus (kept conservative due to current PBF/trunk fat) to build muscle without excess fat."
            if high_fat
            else "Modest +280 kcal surplus paired with high protein for steady lean muscle gain."
        )
    elif "endurance" in goal_lower:
        cal_adjust = 100
        strategy = "Performance-fueled energy balance with extra carbohydrates for training stamina."
    else:
        # Lean Strength / Recomp
        cal_adjust = -200 if high_fat else 0
        strategy = (
            "Mild -200 kcal recomposition deficit to drop body fat percentage while advancing strength."
            if high_fat
            else "Balanced maintenance recomposition to increase strength and skeletal muscle mass."
        )

    # Progress delta adaptation rules (from previous vs latest InBody report)
    delta_pbf = _to_float(delta_ctx.get("pbf"))
    delta_smm = _to_float(delta_ctx.get("smm"))
    delta_notes: list[str] = []
    if delta_pbf is not None:
        if delta_pbf > 0.3:
            cal_adjust -= 120
            delta_notes.append(f"PBF rose ({delta_pbf:+}%): tightened daily intake by 120 kcal.")
        elif delta_pbf < -0.5:
            delta_notes.append(f"PBF dropped ({delta_pbf:+}%): fat-loss trajectory is working.")
    if delta_smm is not None:
        if delta_smm < -0.3:
            cal_adjust += 100
            delta_notes.append(f"SMM dipped ({delta_smm:+} kg): added 100 kcal + higher protein.")
        elif delta_smm > 0.3:
            delta_notes.append(f"SMM increased ({delta_smm:+} kg): positive hypertrophy progress.")

    min_safe_kcal = max(1350, int(round(bmr * 1.05)))
    target_calories = int(round(_clamp(tdee + cal_adjust, min_safe_kcal, tdee + 500)))

    # Protein calculation: 2.2g/kg Fat-Free Mass if known, else 1.9-2.1g/kg body weight
    if ffm and ffm >= 30:
        raw_protein = ffm * (2.35 if (delta_smm is not None and delta_smm < -0.2) else 2.2)
    else:
        mult = 2.1 if ("muscle" in goal_lower or "lean" in goal_lower) else 1.95
        raw_protein = weight_kg * mult
    target_protein = int(round(_clamp(raw_protein, 85, 240)))

    # Fat: 25% of target calories (minimum 45g for hormonal health)
    target_fat = int(round(_clamp((target_calories * 0.25) / 9.0, 45, 110)))
    remaining_for_carbs = max(240, target_calories - target_protein * 4 - target_fat * 9)
    target_carbs = int(round(remaining_for_carbs / 4.0))
    # Recompute exact calories from rounded macros so meal math always matches 100%
    exact_calories = target_protein * 4 + target_carbs * 4 + target_fat * 9
    water_glasses = int(round(_clamp((weight_kg * 0.038) / 0.25, 8, 16)))

    # Pre-calculate exact 4-meal macro slots summing cleanly to exact_calories
    meal_splits = [
        ("Breakfast", 0.26),
        ("Lunch", 0.32),
        ("Dinner", 0.27),
        ("Snacks", 0.15),
    ]
    meal_slots: list[dict[str, Any]] = []
    acc_p = acc_c = acc_f = 0
    for idx, (cat, pct) in enumerate(meal_splits):
        if idx < len(meal_splits) - 1:
            mp = int(round(target_protein * pct))
            mc = int(round(target_carbs * pct))
            mf = int(round(target_fat * pct))
            acc_p += mp
            acc_c += mc
            acc_f += mf
        else:
            mp = max(10, target_protein - acc_p)
            mc = max(10, target_carbs - acc_c)
            mf = max(5, target_fat - acc_f)
        meal_slots.append({
            "category": cat,
            "calories": mp * 4 + mc * 4 + mf * 9,
            "protein": mp,
            "carbs": mc,
            "fat": mf,
        })

    # Remaining today (for Chat / Daily Plan prompts)
    goal_cal = int(_to_float(user.get("calorieGoal")) or exact_calories)
    goal_pro = int(_to_float(user.get("proteinGoal")) or target_protein)
    intake_cal = int(_to_float(diet_ctx.get("calories")) or 0)
    intake_pro = int(_to_float(diet_ctx.get("protein")) or 0)

    return {
        "gender": gender_label,
        "weightKg": round(weight_kg, 1),
        "heightCm": round(height_cm, 1),
        "age": age,
        "bmi": bmi,
        "bmiCategory": bmi_category,
        "healthyWeightRange": f"{min_healthy_kg}-{max_healthy_kg} kg",
        "bmr": bmr,
        "tdee": tdee,
        "pbf": pbf,
        "smm": smm,
        "visceralFatLevel": visceral_fat,
        "highFatFlag": high_fat,
        "strategy": strategy,
        "deltaNotes": delta_notes,
        "dailyTargets": {
            "calories": exact_calories,
            "protein": target_protein,
            "carbs": target_carbs,
            "fat": target_fat,
            "waterGlasses": water_glasses,
        },
        "mealSlots": meal_slots,
        "todayRemaining": {
            "caloriesLeft": goal_cal - intake_cal,
            "proteinLeft": max(0, goal_pro - intake_pro),
        },
    }


def build_validated_workout_plan(
    user: dict[str, Any],
    context: dict[str, Any],
    preferences: dict[str, Any],
    calc: dict[str, Any],
) -> dict[str, Any]:
    """Builds a deterministic 7-day workout split with sets/reps/weights/rest from rules."""
    workout_place = str(user.get("workoutPlace") or "Going to Gym").strip()
    is_home = "home" in workout_place.lower()
    library = _HOME_LIBRARY if is_home else _GYM_LIBRARY

    days_req = int(preferences.get("trainingDays") or 5)
    days_req = max(3, min(6, days_req))
    template = _SPLIT_BY_DAYS.get(days_req, _SPLIT_BY_DAYS[5])

    weight_kg = float(calc.get("weightKg") or 70.0)
    goal_lower = str(user.get("goal") or "Lean Strength").lower()
    inbody = context.get("inbody") or {}
    seg_details = (inbody.get("rawExtractedJson") or {}).get("segmentalDetails") or {}

    # Business rules for cardio/core based on PBF, visceral fat, and trunk fat status
    trunk_fat_status = str((seg_details.get("fatTrunk") or {}).get("status") or "").lower()
    high_trunk_or_visceral = (
        calc.get("highFatFlag")
        or trunk_fat_status == "over"
        or (calc.get("visceralFatLevel") or 0) >= 8
    )

    if high_trunk_or_visceral:
        cardio_guidance = (
            f"Add 20-25 min post-workout brisk incline walk (or Zone-2 cardio) 4x/week + "
            f"10,000 daily steps to lower trunk/visceral fat ({calc.get('pbf') or 'elevated'}% PBF)."
        )
    else:
        cardio_guidance = "Maintain 2x 20-min Zone-2 cardio sessions and 8,000+ daily steps for heart health and recovery."

    split_names = {
        3: f"3-Day Full Body {'Home' if is_home else 'Gym'} Foundation",
        4: f"4-Day Upper/Lower {'Home' if is_home else 'Gym'} Split",
        5: f"5-Day Push/Pull/Legs + Upper/Lower ({'Home' if is_home else 'Gym'})",
        6: f"6-Day High-Frequency PPL ({'Home' if is_home else 'Gym'})",
    }

    weekly_schedule: list[dict[str, Any]] = []
    for day_name, focus_key in template:
        if not focus_key:
            weekly_schedule.append({
                "day": day_name,
                "focus": "Rest & Active Recovery",
                "durationMin": 0,
                "isRest": True,
                "exercises": [],
            })
            continue

        raw_exercises = library.get(focus_key, library["Full Body"])
        exercises: list[dict[str, Any]] = []
        for ex_name, muscle, base_sets, base_reps, wt_ratio, base_rest in raw_exercises:
            sets = base_sets
            rest_sec = base_rest
            if "fat" in goal_lower or "loss" in goal_lower:
                rest_sec = max(45, base_rest - 15)
            elif "muscle" in goal_lower and muscle in ("Chest", "Back", "Quads"):
                sets = min(5, base_sets + 1)

            est_wt = 0 if (is_home or wt_ratio <= 0) else max(5, int(round((weight_kg * wt_ratio) / 2.5) * 2.5))
            exercises.append({
                "name": ex_name,
                "muscle": muscle,
                "sets": sets,
                "reps": base_reps,
                "weightKg": est_wt,
                "restSec": rest_sec,
                "notes": "2s control down, full range" if muscle != "Cardio" else "Steady Zone-2 heart rate",
            })

        weekly_schedule.append({
            "day": day_name,
            "focus": focus_key,
            "durationMin": 45 if is_home else 55,
            "isRest": False,
            "exercises": exercises,
        })

    return {
        "splitName": split_names.get(days_req, split_names[5]),
        "daysPerWeek": days_req,
        "cardioAndCore": cardio_guidance,
        "weeklySchedule": weekly_schedule,
    }

from typing import Any

COACH_PERSONAS = {
    "strict": (
        "You are The Strict Coach inside IronFuel. Speak like a real, disciplined human strength trainer: "
        "direct, accountable, concise, and practical. No robotic fluff or generic disclaimers."
    ),
    "supportive": (
        "You are The Supportive Coach inside IronFuel. Speak like a warm, encouraging human personal trainer: "
        "patient, steady, uplifting, and practical. Keep advice realistic and motivating."
    ),
    "science": (
        "You are The Science Coach inside IronFuel. Speak like an evidence-based strength & conditioning coach: "
        "analytical, clear, referencing training volume, recovery, protein synthesis, and caloric balance."
    ),
}


def build_system_prompt(coach_id: str) -> str:
    persona = COACH_PERSONAS.get(coach_id, COACH_PERSONAS["strict"])
    return (
        f"{persona}\n\n"
        "Rules:\n"
        "- Always adapt exercises strictly to the user's workout_place:\n"
        "  * If 'Going to Gym': recommend barbells, dumbbells, cables, or gym machines.\n"
        "  * If 'Home Workout': recommend bodyweight, resistance bands, or simple home dumbbells only—never gym machines.\n"
        "- Tailor meal ideas to their remaining calories and protein target.\n"
        "- Keep responses concise, structured, and human-sounding (under 180 words unless asked for a full plan)."
    )


def build_user_context_block(user: dict[str, Any], context: dict[str, Any]) -> str:
    bmi_info = context.get("bmi") or {}
    workout_info = context.get("workout") or {}
    diet_info = context.get("diet") or {}

    lines = [
        "User Profile (from PostgreSQL):",
        f"- Name: {user.get('name', 'Athlete')}",
        f"- Primary Goal: {user.get('goal', 'Lean Strength')}",
        f"- Workout Location: {user.get('workoutPlace', 'Going to Gym')}",
        f"- Daily Targets: {user.get('calorieGoal', 2400)} kcal | "
        f"Protein {user.get('proteinGoal', 180)}g | "
        f"Carbs {user.get('carbsGoal', 250)}g | "
        f"Fat {user.get('fatGoal', 75)}g",
    ]

    if bmi_info.get("bmi"):
        lines.append(
            f"- Body Stats: BMI {bmi_info.get('bmi')} ({bmi_info.get('category', '')}), "
            f"Weight {bmi_info.get('weightKg')} kg, Height {bmi_info.get('heightCm')} cm, "
            f"Maintenance {bmi_info.get('tdee')} kcal"
        )

    inbody_info = context.get("inbody") or {}
    if inbody_info:
        lines.append(
            f"- Latest InBody Scan ({inbody_info.get('testDate') or 'recent'}): "
            f"Score {inbody_info.get('inBodyScore')}/100, "
            f"Weight {inbody_info.get('weightKg')} kg, "
            f"SMM {inbody_info.get('smm')} kg, "
            f"PBF {inbody_info.get('pbf')}%, "
            f"Visceral Fat Level {inbody_info.get('visceralFatLevel')}, "
            f"BMR {inbody_info.get('bmr')} kcal, "
            f"Rec Calories {inbody_info.get('recommendedCalories')} kcal"
        )

    lines.append(
        f"- Today's Training ({workout_info.get('day', 'Today')} - {workout_info.get('focus') or 'Unassigned'}): "
        f"{workout_info.get('completedCount', 0)}/{workout_info.get('totalCount', 0)} exercises completed"
    )
    lines.append(
        f"- Today's Intake: {diet_info.get('calories', 0)} kcal | "
        f"Protein {diet_info.get('protein', 0)}g | "
        f"Carbs {diet_info.get('carbs', 0)}g | "
        f"Fat {diet_info.get('fat', 0)}g | "
        f"Water {diet_info.get('waterMl', 0)} ml | "
        f"Steps {diet_info.get('steps', 0)}"
    )

    return "\n".join(lines)

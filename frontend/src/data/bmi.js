export const ACTIVITY_LEVELS = [
  { id: 'sedentary', label: 'Desk job / Minimal exercise', factor: 1.2 },
  { id: 'light', label: 'Light training (1–2 days/wk)', factor: 1.375 },
  { id: 'moderate', label: 'Moderate gym (3–5 days/wk)', factor: 1.55 },
  { id: 'active', label: 'Hard training (6–7 days/wk)', factor: 1.725 },
]

export function calculateBmiMetrics(bodyStats) {
  const heightCm = Math.max(100, Number(bodyStats.heightCm) || 175)
  const weightKg = Math.max(30, Number(bodyStats.weightKg) || 72)
  const age = Math.max(14, Number(bodyStats.age) || 25)
  const gender = bodyStats.gender === 'female' ? 'female' : 'male'
  const activity = ACTIVITY_LEVELS.find((a) => a.id === bodyStats.activity) || ACTIVITY_LEVELS[2]

  const heightM = heightCm / 100
  const bmi = Number((weightKg / (heightM * heightM)).toFixed(1))

  let category = 'Healthy Weight'
  let pillClass = 'pill-emerald'
  if (bmi < 18.5) {
    category = 'Underweight'
    pillClass = 'pill-blue'
  } else if (bmi >= 25 && bmi < 30) {
    category = 'Overweight'
    pillClass = 'pill-orange'
  } else if (bmi >= 30) {
    category = 'Obese Range'
    pillClass = 'pill-rose'
  }

  const minHealthyKg = Math.round(18.5 * heightM * heightM)
  const maxHealthyKg = Math.round(24.9 * heightM * heightM)

  const bmr = Math.round(10 * weightKg + 6.25 * heightCm - 5 * age + (gender === 'male' ? 5 : -161))
  const tdee = Math.round(bmr * activity.factor)
  const recommendedProtein = Math.round(weightKg * 2)
  const markerPct = Math.max(2, Math.min(98, Math.round(((bmi - 15) / 20) * 100)))

  return {
    heightCm,
    weightKg,
    age,
    gender,
    bmi,
    category,
    pillClass,
    minHealthyKg,
    maxHealthyKg,
    bmr,
    tdee,
    recommendedProtein,
    markerPct,
  }
}

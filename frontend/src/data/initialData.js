export const DAYS_OF_WEEK = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
]

export const MEAL_CATEGORIES = ['Breakfast', 'Lunch', 'Dinner', 'Snacks']

export const DEFAULT_GOALS = {
  calories: 2400,
  protein: 180,
  carbs: 250,
  fat: 75,
  waterGoal: 8,
}

export const DEFAULT_WORKOUT_SPLIT = DAYS_OF_WEEK.reduce((acc, day) => {
  acc[day] = { focus: '', exercises: [] }
  return acc
}, {})

export const DEFAULT_MEALS = []

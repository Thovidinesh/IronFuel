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

export const DEFAULT_WORKOUT_SPLIT = {
  Monday: {
    focus: 'Push (Chest, Shoulders, Triceps)',
    exercises: [
      { id: 'mon-1', name: 'Barbell Bench Press', muscle: 'Chest', sets: 4, reps: '8-10', weight: 70, completed: false },
      { id: 'mon-2', name: 'Incline Dumbbell Press', muscle: 'Chest', sets: 3, reps: '10-12', weight: 24, completed: false },
      { id: 'mon-3', name: 'Overhead Shoulder Press', muscle: 'Shoulders', sets: 4, reps: '8-10', weight: 45, completed: false },
      { id: 'mon-4', name: 'Lateral Raises', muscle: 'Shoulders', sets: 3, reps: '15', weight: 10, completed: false },
      { id: 'mon-5', name: 'Tricep Rope Pushdown', muscle: 'Triceps', sets: 3, reps: '12-15', weight: 25, completed: false },
    ],
  },
  Tuesday: {
    focus: 'Pull (Back, Biceps, Rear Delts)',
    exercises: [
      { id: 'tue-1', name: 'Pull-Ups / Lat Pulldown', muscle: 'Back', sets: 4, reps: '8-12', weight: 60, completed: false },
      { id: 'tue-2', name: 'Barbell Bent-Over Row', muscle: 'Back', sets: 4, reps: '8-10', weight: 65, completed: false },
      { id: 'tue-3', name: 'Seated Cable Row', muscle: 'Back', sets: 3, reps: '12', weight: 50, completed: false },
      { id: 'tue-4', name: 'Face Pulls', muscle: 'Shoulders', sets: 3, reps: '15', weight: 20, completed: false },
      { id: 'tue-5', name: 'Dumbbell Hammer Curls', muscle: 'Biceps', sets: 3, reps: '12', weight: 14, completed: false },
    ],
  },
  Wednesday: {
    focus: 'Legs (Quads, Hamstrings, Calves)',
    exercises: [
      { id: 'wed-1', name: 'Barbell Back Squat', muscle: 'Quads', sets: 4, reps: '6-8', weight: 90, completed: false },
      { id: 'wed-2', name: 'Romanian Deadlift', muscle: 'Hamstrings', sets: 4, reps: '8-10', weight: 80, completed: false },
      { id: 'wed-3', name: 'Leg Press', muscle: 'Quads', sets: 3, reps: '12', weight: 140, completed: false },
      { id: 'wed-4', name: 'Lying Leg Curl', muscle: 'Hamstrings', sets: 3, reps: '12-15', weight: 40, completed: false },
      { id: 'wed-5', name: 'Standing Calf Raises', muscle: 'Calves', sets: 4, reps: '15-20', weight: 50, completed: false },
    ],
  },
  Thursday: {
    focus: 'Active Recovery & Core',
    exercises: [
      { id: 'thu-1', name: 'Incline Treadmill Walk', muscle: 'Cardio', sets: 1, reps: '30 min', weight: 0, completed: false },
      { id: 'thu-2', name: 'Hanging Leg Raises', muscle: 'Core', sets: 3, reps: '15', weight: 0, completed: false },
      { id: 'thu-3', name: 'Plank Hold', muscle: 'Core', sets: 3, reps: '60 sec', weight: 0, completed: false },
      { id: 'thu-4', name: 'Full-Body Mobility Flow', muscle: 'Mobility', sets: 1, reps: '15 min', weight: 0, completed: false },
    ],
  },
  Friday: {
    focus: 'Upper Body Power',
    exercises: [
      { id: 'fri-1', name: 'Dumbbell Chest Press', muscle: 'Chest', sets: 4, reps: '8-10', weight: 30, completed: false },
      { id: 'fri-2', name: 'T-Bar Row', muscle: 'Back', sets: 4, reps: '10', weight: 55, completed: false },
      { id: 'fri-3', name: 'Arnold Press', muscle: 'Shoulders', sets: 3, reps: '10-12', weight: 18, completed: false },
      { id: 'fri-4', name: 'EZ-Bar Bicep Curl', muscle: 'Biceps', sets: 3, reps: '12', weight: 25, completed: false },
      { id: 'fri-5', name: 'Overhead Tricep Extension', muscle: 'Triceps', sets: 3, reps: '12', weight: 22, completed: false },
    ],
  },
  Saturday: {
    focus: 'Lower Body & Conditioning',
    exercises: [
      { id: 'sat-1', name: 'Bulgarian Split Squats', muscle: 'Quads', sets: 3, reps: '10 / leg', weight: 16, completed: false },
      { id: 'sat-2', name: 'Hip Thrusts', muscle: 'Glutes', sets: 4, reps: '10-12', weight: 100, completed: false },
      { id: 'sat-3', name: 'Walking Lunges', muscle: 'Quads', sets: 3, reps: '20 steps', weight: 14, completed: false },
      { id: 'sat-4', name: 'Rowing Machine Intervals', muscle: 'Cardio', sets: 5, reps: '2 min', weight: 0, completed: false },
    ],
  },
  Sunday: {
    focus: 'Rest & Meal Prep Day',
    exercises: [
      { id: 'sun-1', name: 'Light Outdoor Walk', muscle: 'Cardio', sets: 1, reps: '25 min', weight: 0, completed: false },
      { id: 'sun-2', name: 'Foam Rolling & Stretching', muscle: 'Mobility', sets: 1, reps: '15 min', weight: 0, completed: false },
    ],
  },
}

export const DEFAULT_MEALS = [
  {
    id: 'meal-1',
    name: 'Oats, Whey Protein & Banana',
    category: 'Breakfast',
    calories: 520,
    protein: 38,
    carbs: 68,
    fat: 9,
  },
  {
    id: 'meal-2',
    name: 'Grilled Chicken Breast, Brown Rice & Broccoli',
    category: 'Lunch',
    calories: 680,
    protein: 56,
    carbs: 72,
    fat: 14,
  },
  {
    id: 'meal-3',
    name: 'Greek Yogurt & Mixed Almonds',
    category: 'Snacks',
    calories: 290,
    protein: 22,
    carbs: 14,
    fat: 16,
  },
  {
    id: 'meal-4',
    name: 'Salmon Fillet, Sweet Potato & Asparagus',
    category: 'Dinner',
    calories: 640,
    protein: 44,
    carbs: 54,
    fat: 24,
  },
]

import { useEffect, useState } from 'react'
import { RotateCcw, Sun, Moon, Plus } from 'lucide-react'
import {
  DAYS_OF_WEEK,
  DEFAULT_GOALS,
  DEFAULT_MEALS,
  DEFAULT_WORKOUT_SPLIT,
} from './data/initialData'
import { useLocalStorage } from './hooks/useLocalStorage'
import OverviewPanel from './components/OverviewPanel'
import WorkoutPanel from './components/WorkoutPanel'
import DietPanel from './components/DietPanel'
import CoachPanel from './components/CoachPanel'
import BmiPanel from './components/BmiPanel'

function getTodayName() {
  const jsDay = new Date().getDay()
  const index = jsDay === 0 ? 6 : jsDay - 1
  return DAYS_OF_WEEK[index]
}

const DEFAULT_PROFILE = {
  name: 'Athlete',
  goal: 'Lean Strength',
}

const DEFAULT_BODY_STATS = {
  heightCm: 175,
  weightKg: 72,
  age: 25,
  gender: 'male',
  activity: 'moderate',
}

export default function App() {
  const [activeTab, setActiveTab] = useState('overview')
  const [selectedDay, setSelectedDay] = useState(getTodayName)
  const [theme, setTheme] = useLocalStorage('ironfuel_theme_v1', 'dark')
  const [selectedCoachId, setSelectedCoachId] = useLocalStorage('ironfuel_coach_v1', 'strict')
  const [userProfile, setUserProfile] = useLocalStorage('ironfuel_profile_v1', DEFAULT_PROFILE)
  const [bodyStats, setBodyStats] = useLocalStorage('ironfuel_body_v1', DEFAULT_BODY_STATS)
  const [editingProfile, setEditingProfile] = useState(false)

  const [workoutSplit, setWorkoutSplit] = useLocalStorage('ironfuel_workouts_v1', DEFAULT_WORKOUT_SPLIT)
  const [meals, setMeals] = useLocalStorage('ironfuel_meals_v1', DEFAULT_MEALS)
  const [goals, setGoals] = useLocalStorage('ironfuel_goals_v1', DEFAULT_GOALS)
  const [waterGlasses, setWaterGlasses] = useLocalStorage('ironfuel_water_v1', 5)
  const [dailySteps, setDailySteps] = useLocalStorage('ironfuel_steps_v1', 6850)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
  }

  const handleToggleExercise = (day, exerciseId) => {
    setWorkoutSplit((prev) => ({
      ...prev,
      [day]: {
        ...prev[day],
        exercises: prev[day].exercises.map((ex) =>
          ex.id === exerciseId ? { ...ex, completed: !ex.completed } : ex
        ),
      },
    }))
  }

  const handleAddExercise = (day, exercise) => {
    setWorkoutSplit((prev) => ({
      ...prev,
      [day]: {
        ...prev[day],
        exercises: [...prev[day].exercises, exercise],
      },
    }))
  }

  const handleDeleteExercise = (day, exerciseId) => {
    setWorkoutSplit((prev) => ({
      ...prev,
      [day]: {
        ...prev[day],
        exercises: prev[day].exercises.filter((ex) => ex.id !== exerciseId),
      },
    }))
  }

  const handleResetDayWorkouts = (day) => {
    setWorkoutSplit((prev) => ({
      ...prev,
      [day]: {
        ...prev[day],
        exercises: prev[day].exercises.map((ex) => ({ ...ex, completed: false })),
      },
    }))
  }

  const handleAddMeal = (meal) => {
    setMeals((prev) => [...prev, meal])
  }

  const handleDeleteMeal = (mealId) => {
    setMeals((prev) => prev.filter((m) => m.id !== mealId))
  }

  const handleToggleWater = (targetCount) => {
    setWaterGlasses((prev) => (prev === targetCount ? Math.max(0, targetCount - 1) : targetCount))
  }

  const handleResetDefaults = () => {
    setWorkoutSplit(DEFAULT_WORKOUT_SPLIT)
    setMeals(DEFAULT_MEALS)
    setGoals(DEFAULT_GOALS)
    setWaterGlasses(5)
    setDailySteps(6850)
    setSelectedCoachId('strict')
    setBodyStats(DEFAULT_BODY_STATS)
  }

  const todayExercises = workoutSplit[selectedDay]?.exercises || []
  const pendingExercises = todayExercises.filter((e) => !e.completed).length
  const totalCalories = meals.reduce((sum, m) => sum + Number(m.calories || 0), 0)
  const totalProtein = meals.reduce((sum, m) => sum + Number(m.protein || 0), 0)

  const initials = (userProfile.name || 'A')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <div className="app-viewport">
      <div className="app-frame">
        <div className="main-workspace">
          {/* Single Clean Top Navigation Bar */}
          <header className="topbar">
            <div className="topbar-left">
              <button
                type="button"
                className="brand-lockup"
                onClick={() => setActiveTab('overview')}
              >
                <span className="brand-mark">
                  <Plus size={19} strokeWidth={3} />
                </span>
                <span className="brand-name">IronFuel</span>
              </button>

              <nav className="top-tabs" aria-label="Primary navigation">
                <button
                  type="button"
                  className={`top-tab ${activeTab === 'overview' ? 'active' : ''}`}
                  onClick={() => setActiveTab('overview')}
                >
                  Dashboard
                </button>
                <button
                  type="button"
                  className={`top-tab ${activeTab === 'workout' ? 'active' : ''}`}
                  onClick={() => setActiveTab('workout')}
                >
                  Workouts
                </button>
                <button
                  type="button"
                  className={`top-tab ${activeTab === 'diet' ? 'active' : ''}`}
                  onClick={() => setActiveTab('diet')}
                >
                  Diet
                </button>
                <button
                  type="button"
                  className={`top-tab ${activeTab === 'coach' ? 'active' : ''}`}
                  onClick={() => setActiveTab('coach')}
                >
                  Trainer
                </button>
                <button
                  type="button"
                  className={`top-tab ${activeTab === 'bmi' ? 'active' : ''}`}
                  onClick={() => setActiveTab('bmi')}
                >
                  BMI Report
                </button>
              </nav>
            </div>

            <div className="top-actions">
              <span className="pill pill-orange">{selectedDay}</span>
              <button
                type="button"
                className="theme-toggle"
                onClick={toggleTheme}
                aria-label="Toggle dark and light theme"
              >
                {theme === 'dark' ? <Sun size={15} color="var(--orange)" /> : <Moon size={15} color="var(--blue)" />}
                {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
              </button>
              <button
                type="button"
                className="avatar-badge"
                onClick={() => setEditingProfile((prev) => !prev)}
                title="Customize Name & Goal"
              >
                {initials}
              </button>
              <button
                type="button"
                className="circle-icon-btn"
                onClick={handleResetDefaults}
                title="Reset sample data"
              >
                <RotateCcw size={15} />
              </button>
            </div>
          </header>

          {editingProfile && (
            <div className="card" style={{ marginBottom: 18 }}>
              <div className="card-header" style={{ marginBottom: 8 }}>
                <span className="card-title">Personalize Profile</span>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ padding: '6px 14px' }}
                  onClick={() => setEditingProfile(false)}
                >
                  Done
                </button>
              </div>
              <div className="form-grid" style={{ marginTop: 6 }}>
                <input
                  className="input"
                  type="text"
                  placeholder="Your name"
                  value={userProfile.name}
                  onChange={(e) => setUserProfile({ ...userProfile, name: e.target.value })}
                />
                <input
                  className="input"
                  type="text"
                  placeholder="Fitness goal (e.g., Fat Loss, Muscle Gain)"
                  value={userProfile.goal}
                  onChange={(e) => setUserProfile({ ...userProfile, goal: e.target.value })}
                />
              </div>
            </div>
          )}

          <main>
            {activeTab === 'overview' && (
              <OverviewPanel
                selectedDay={selectedDay}
                workoutSplit={workoutSplit}
                meals={meals}
                goals={goals}
                waterGlasses={waterGlasses}
                dailySteps={dailySteps}
                userProfile={userProfile}
                bodyStats={bodyStats}
                onUpdateSteps={setDailySteps}
                onToggleWater={handleToggleWater}
                onNavigate={setActiveTab}
              />
            )}

            {activeTab === 'workout' && (
              <WorkoutPanel
                selectedDay={selectedDay}
                onSelectDay={setSelectedDay}
                workoutSplit={workoutSplit}
                onToggleExercise={handleToggleExercise}
                onAddExercise={handleAddExercise}
                onDeleteExercise={handleDeleteExercise}
                onResetDayWorkouts={handleResetDayWorkouts}
              />
            )}

            {activeTab === 'diet' && (
              <DietPanel
                meals={meals}
                goals={goals}
                waterGlasses={waterGlasses}
                onAddMeal={handleAddMeal}
                onDeleteMeal={handleDeleteMeal}
                onUpdateGoals={setGoals}
                onToggleWater={handleToggleWater}
              />
            )}

            {activeTab === 'coach' && (
              <CoachPanel
                selectedCoachId={selectedCoachId}
                onSelectCoach={setSelectedCoachId}
                stats={{
                  pendingExercises,
                  totalExercises: todayExercises.length,
                  proteinLeft: Math.max(0, goals.protein - totalProtein),
                  calorieDiff: goals.calories - totalCalories,
                }}
              />
            )}

            {activeTab === 'bmi' && (
              <BmiPanel
                bodyStats={bodyStats}
                onUpdateBodyStats={setBodyStats}
                selectedCoachId={selectedCoachId}
                goals={goals}
                onApplyGoals={setGoals}
              />
            )}
          </main>
        </div>
      </div>
    </div>
  )
}

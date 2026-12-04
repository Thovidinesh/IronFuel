import { useEffect, useRef, useState } from 'react'
import { Sun, Moon, Plus } from 'lucide-react'
import {
  DAYS_OF_WEEK,
  DEFAULT_GOALS,
  DEFAULT_MEALS,
  DEFAULT_WORKOUT_SPLIT,
} from './data/initialData'
import { EMPTY_BODY_STATS, calculateBmiMetrics, hasValidBodyStats } from './data/bmi'
import { useLocalStorage } from './hooks/useLocalStorage'
import { fetchCurrentUser, listInBodyReportsApi } from './services/api'
import AuthPage from './components/AuthPage'
import ProfileMenu from './components/ProfileMenu'
import BmiOnboardingModal from './components/BmiOnboardingModal'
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
  workoutPlace: 'Going to Gym',
}

const TAB_TO_PATH = {
  overview: '/dashboard',
  workout: '/workouts',
  diet: '/diet',
  coach: '/trainer',
  bmi: '/bmi',
}

const PATH_TO_TAB = {
  '/': 'overview',
  '/dashboard': 'overview',
  '/workouts': 'workout',
  '/diet': 'diet',
  '/trainer': 'coach',
  '/bmi': 'bmi',
}

function getInitialTab() {
  const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/'
  if (cleanPath !== '/' && PATH_TO_TAB[cleanPath]) {
    return PATH_TO_TAB[cleanPath]
  }
  try {
    const saved = window.localStorage.getItem('ironfuel_active_tab_v1')
    if (saved && TAB_TO_PATH[saved]) return saved
  } catch {
    // Ignore storage read errors
  }
  return 'overview'
}

export default function App() {
  const [activeTab, setActiveTab] = useState(getInitialTab)
  const [selectedDay, setSelectedDay] = useState(getTodayName)
  const [theme, setTheme] = useLocalStorage('ironfuel_theme_v1', 'dark')
  const [authToken, setAuthToken] = useLocalStorage('ironfuel_token_v1', '')
  const [guestMode, setGuestMode] = useLocalStorage('ironfuel_guest_v1', false)
  const [authUser, setAuthUser] = useState(null)
  const [authError, setAuthError] = useState('')
  const [inBodyReports, setInBodyReports] = useState([])

  const [selectedCoachId, setSelectedCoachId] = useLocalStorage('ironfuel_coach_v1', 'strict')
  const [userProfile, setUserProfile] = useLocalStorage('ironfuel_profile_v1', DEFAULT_PROFILE)
  const [bodyStatsByUser, setBodyStatsByUser] = useLocalStorage('ironfuel_body_map_v2', {})
  const [bmiPromptedByUser, setBmiPromptedByUser] = useLocalStorage('ironfuel_bmi_prompted_v1', {})
  const [showBmiModal, setShowBmiModal] = useState(false)

  const [workoutSplit, setWorkoutSplit] = useLocalStorage('ironfuel_workouts_v2', DEFAULT_WORKOUT_SPLIT)
  const [meals, setMeals] = useLocalStorage('ironfuel_meals_v2', DEFAULT_MEALS)
  const [goals, setGoals] = useLocalStorage('ironfuel_goals_v1', DEFAULT_GOALS)
  const [waterGlasses, setWaterGlasses] = useLocalStorage('ironfuel_water_v2', 0)
  const [dailySteps, setDailySteps] = useLocalStorage('ironfuel_steps_v2', 0)

  const userStorageKey = authUser?.email || (guestMode ? 'demo' : 'default')
  const bodyStats = bodyStatsByUser[userStorageKey] || EMPTY_BODY_STATS
  const bmiCheckRef = useRef({ bodyStatsByUser, bmiPromptedByUser })

  useEffect(() => {
    bmiCheckRef.current = { bodyStatsByUser, bmiPromptedByUser }
  }, [bodyStatsByUser, bmiPromptedByUser])

  const updateBodyStats = (nextStats) => {
    setBodyStatsByUser((prev) => ({
      ...prev,
      [userStorageKey]: nextStats,
    }))
  }

  const syncBodyStatsFromInBody = (report, targetEmail) => {
    if (!report) return
    const key = targetEmail || userStorageKey
    setBodyStatsByUser((prev) => {
      const current = prev[key] || EMPTY_BODY_STATS
      return {
        ...prev,
        [key]: {
          ...current,
          ...(report.heightCm ? { heightCm: report.heightCm } : {}),
          ...(report.weightKg ? { weightKg: report.weightKg } : {}),
          ...(report.age ? { age: report.age } : {}),
          ...(report.gender ? { gender: report.gender.toLowerCase() === 'female' ? 'female' : 'male' } : {}),
        },
      }
    })
  }

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  useEffect(() => {
    try {
      window.localStorage.setItem('ironfuel_active_tab_v1', activeTab)
    } catch {
      // Ignore storage write errors
    }
    if (!authToken && !guestMode) return
    const targetPath = TAB_TO_PATH[activeTab] || '/dashboard'
    if (window.location.pathname !== targetPath || window.location.hash) {
      window.history.pushState(null, '', targetPath)
    }
  }, [activeTab, authToken, guestMode])

  useEffect(() => {
    if (!authToken) return undefined
    const refreshReports = () => {
      if (document.visibilityState && document.visibilityState !== 'visible') return
      listInBodyReportsApi(authToken)
        .then((repData) => {
          setInBodyReports(repData?.reports || [])
        })
        .catch(() => {})
    }
    if (activeTab === 'bmi') {
      refreshReports()
    }
    window.addEventListener('focus', refreshReports)
    document.addEventListener('visibilitychange', refreshReports)
    return () => {
      window.removeEventListener('focus', refreshReports)
      document.removeEventListener('visibilitychange', refreshReports)
    }
  }, [authToken, activeTab])

  useEffect(() => {
    const handlePopState = () => {
      const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/'
      const nextTab = PATH_TO_TAB[cleanPath]
      if (nextTab) setActiveTab(nextTab)
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  useEffect(() => {
    if (!authToken) return undefined
    let cancelled = false
    fetchCurrentUser(authToken)
      .then((data) => {
        if (cancelled || !data?.user) return
        setAuthError('')
        setAuthUser(data.user)
        setUserProfile({
          name: data.user.name,
          goal: data.user.goal || 'Lean Strength',
          workoutPlace: data.user.workoutPlace || 'Going to Gym',
        })
        const key = data.user.email
        listInBodyReportsApi(authToken)
          .then((repData) => {
            if (cancelled) return
            const list = repData?.reports || []
            setInBodyReports(list)
            if (list.length > 0 && !hasValidBodyStats(bmiCheckRef.current.bodyStatsByUser[key])) {
              syncBodyStatsFromInBody(list[0], key)
              return
            }
            const { bodyStatsByUser: savedMap, bmiPromptedByUser: promptedMap } = bmiCheckRef.current
            if (list.length === 0 && !hasValidBodyStats(savedMap[key]) && !promptedMap[key]) {
              setShowBmiModal(true)
            }
          })
          .catch(() => {
            if (cancelled) return
            const { bodyStatsByUser: savedMap, bmiPromptedByUser: promptedMap } = bmiCheckRef.current
            if (!hasValidBodyStats(savedMap[key]) && !promptedMap[key]) {
              setShowBmiModal(true)
            }
          })
      })
      .catch((err) => {
        if (!cancelled) {
          if (err?.status === 401 || err?.status === 403 || err?.status === 404) {
            setAuthToken('')
            setAuthUser(null)
            setAuthError('Your session expired. Please sign in again.')
          } else {
            setAuthError(err?.message || 'Unable to reach the server. Please try again.')
          }
        }
      })
    return () => {
      cancelled = true
    }
  }, [authToken, setAuthToken, setUserProfile])

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
  }

  const handleAuthSuccess = ({ token, user }) => {
    setAuthError('')
    setAuthToken(token)
    setAuthUser(user)
    setGuestMode(false)
    setUserProfile({
      name: user.name,
      goal: user.goal || 'Lean Strength',
      workoutPlace: user.workoutPlace || 'Going to Gym',
    })
    setGoals((prev) => ({
      ...prev,
      calories: user.calorieGoal || prev.calories,
      protein: user.proteinGoal || prev.protein,
      carbs: user.carbsGoal || prev.carbs,
      fat: user.fatGoal || prev.fat,
    }))
    setActiveTab('overview')
  }

  const handleSignOut = () => {
    setAuthToken('')
    setAuthUser(null)
    setInBodyReports([])
    setGuestMode(false)
    setShowBmiModal(false)
    setActiveTab('overview')
    try {
      window.localStorage.removeItem('ironfuel_active_tab_v1')
    } catch {
      // Ignore storage errors
    }
    window.history.replaceState(null, '', '/')
  }

  const handleSaveProfile = (updated) => {
    setUserProfile(updated)
    setAuthUser((prev) => (prev ? { ...prev, ...updated } : prev))
  }

  const handleSaveBmiModal = (newStats) => {
    updateBodyStats(newStats)
    setBmiPromptedByUser((prev) => ({ ...prev, [userStorageKey]: true }))
    setShowBmiModal(false)
    setActiveTab('bmi')
  }

  const handleCloseBmiModal = () => {
    setBmiPromptedByUser((prev) => ({ ...prev, [userStorageKey]: true }))
    setShowBmiModal(false)
  }

  const handleUpdateDayFocus = (day, focus) => {
    setWorkoutSplit((prev) => ({
      ...prev,
      [day]: {
        ...(prev[day] || { exercises: [] }),
        focus,
      },
    }))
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
    setWaterGlasses(0)
    setDailySteps(0)
    setSelectedCoachId('strict')
    updateBodyStats(EMPTY_BODY_STATS)
  }

  if (!authToken && !guestMode) {
    return (
      <AuthPage
        theme={theme}
        onToggleTheme={toggleTheme}
        onAuthSuccess={handleAuthSuccess}
        onContinueDemo={() => {
          setAuthError('')
          setGuestMode(true)
        }}
        externalError={authError}
        onClearExternalError={() => setAuthError('')}
      />
    )
  }

  const todayExercises = workoutSplit[selectedDay]?.exercises || []
  const pendingExercises = todayExercises.filter((e) => !e.completed).length
  const totalCalories = meals.reduce((sum, m) => sum + Number(m.calories || 0), 0)
  const totalProtein = meals.reduce((sum, m) => sum + Number(m.protein || 0), 0)
  const totalCarbs = meals.reduce((sum, m) => sum + Number(m.carbs || 0), 0)
  const totalFat = meals.reduce((sum, m) => sum + Number(m.fat || 0), 0)
  const bmiMetrics = calculateBmiMetrics(bodyStats)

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

              <ProfileMenu
                initials={initials}
                userProfile={userProfile}
                authUser={authUser}
                authToken={authToken}
                goals={goals}
                onSaveProfile={handleSaveProfile}
                onResetDefaults={handleResetDefaults}
                onSignOut={handleSignOut}
              />
            </div>
          </header>

          <main>
            {authError && (
              <div
                className="notice-banner notice-warn"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}
              >
                <span>{authError}</span>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                  onClick={() => setAuthError('')}
                >
                  Dismiss
                </button>
              </div>
            )}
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
                onUpdateDayFocus={handleUpdateDayFocus}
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
                authToken={authToken}
                userProfile={userProfile}
                aiContext={{
                  bmi: bmiMetrics.hasStats ? bmiMetrics : null,
                  workout: {
                    day: selectedDay,
                    focus: workoutSplit[selectedDay]?.focus || '',
                    completedCount: todayExercises.length - pendingExercises,
                    totalCount: todayExercises.length,
                  },
                  diet: {
                    calories: totalCalories,
                    protein: totalProtein,
                    carbs: totalCarbs,
                    fat: totalFat,
                    waterMl: waterGlasses * 250,
                    steps: dailySteps,
                  },
                }}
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
                onUpdateBodyStats={updateBodyStats}
                selectedCoachId={selectedCoachId}
                goals={goals}
                onApplyGoals={setGoals}
                onOpenBmiModal={() => setShowBmiModal(true)}
                authToken={authToken}
                inBodyReports={inBodyReports}
                onInBodySaved={(newReport) =>
                  setInBodyReports((prev) => [newReport, ...prev])
                }
                onInBodyDeleted={(deletedId) =>
                  setInBodyReports((prev) => prev.filter((r) => String(r.id) !== String(deletedId)))
                }
                onSyncFromInBody={(report) => syncBodyStatsFromInBody(report)}
              />
            )}
          </main>
        </div>
      </div>

      {showBmiModal && (
        <BmiOnboardingModal
          userName={userProfile.name}
          initialStats={bodyStats}
          onSave={handleSaveBmiModal}
          onClose={handleCloseBmiModal}
        />
      )}
    </div>
  )
}

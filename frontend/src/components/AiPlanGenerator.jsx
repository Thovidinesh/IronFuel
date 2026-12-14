import { useState } from 'react'
import { Sparkles, Dumbbell, Utensils, Check, Flame, Droplets, ArrowRight } from 'lucide-react'
import { generateWorkoutAndDietApi } from '../services/api'

const DIET_STYLES = ['High-Protein Balanced', 'Vegetarian', 'Eggetarian', 'Non-Veg']
const BUDGET_OPTIONS = [
  'Balanced / Standard',
  'Student / Budget-Friendly',
  'Strict Low-Budget',
  'Flexible / Premium',
]
const DAY_SHORT = {
  Monday: 'Mon',
  Tuesday: 'Tue',
  Wednesday: 'Wed',
  Thursday: 'Thu',
  Friday: 'Fri',
  Saturday: 'Sat',
  Sunday: 'Sun',
}

export default function AiPlanGenerator({
  authToken,
  selectedCoachId,
  bmiMetrics,
  bodyStats,
  userProfile,
  inBodyReports,
  scanDelta = null,
  generatedPlan,
  onPlanGenerated,
  preferences,
  onPreferencesChange,
  autoApplyOnUpload = true,
  onToggleAutoApplyOnUpload,
  autoUpdating = false,
  autoPlanNotice = '',
  onApplyWorkoutPlan,
  onApplyDietPlan,
  onNavigateTab,
}) {
  const [localPrefs, setLocalPrefs] = useState({
    dietStyle: 'High-Protein Balanced',
    budget: 'Balanced / Standard',
    trainingDays: '5',
    note: '',
  })
  const activePrefs = preferences || localPrefs
  const updatePref = (key, value) => {
    if (onPreferencesChange) {
      onPreferencesChange((prev) => ({ ...prev, [key]: value }))
    } else {
      setLocalPrefs((prev) => ({ ...prev, [key]: value }))
    }
  }

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [activeDay, setActiveDay] = useState('Monday')
  const [appliedWorkout, setAppliedWorkout] = useState(false)
  const [appliedDiet, setAppliedDiet] = useState(false)

  const latestInBody = inBodyReports?.[0] || null
  const isBusy = loading || autoUpdating

  const handleGenerate = async (e) => {
    if (e) e.preventDefault()
    if (isBusy) return

    setError('')
    setAppliedWorkout(false)
    setAppliedDiet(false)

    if (!authToken) {
      setError('Please sign in first to generate a personalized AI workout and diet plan.')
      return
    }

    if (!bmiMetrics?.hasStats && !latestInBody) {
      setError('Enter your Height, Weight & Age (or upload an InBody report) first so AI can tailor your plan.')
      return
    }

    setLoading(true)
    try {
      const payload = {
        coachId: selectedCoachId || 'strict',
        context: {
          bmi: bmiMetrics?.hasStats
            ? {
                ...bmiMetrics,
                activity: bodyStats?.activity || 'moderate',
              }
            : null,
          ...(latestInBody ? { inbody: latestInBody } : {}),
          ...(scanDelta
            ? {
                progressDelta: {
                  previousDate: scanDelta.previousDate,
                  latestDate: scanDelta.latestDate,
                  ...Object.fromEntries(scanDelta.items.map((item) => [item.key, item.formattedDiff])),
                },
              }
            : {}),
          profile: userProfile,
        },
        preferences: {
          dietStyle: activePrefs.dietStyle,
          budget: activePrefs.budget,
          trainingDays: Number(activePrefs.trainingDays) || 5,
          note: (activePrefs.note || '').trim(),
        },
      }

      const data = await generateWorkoutAndDietApi(authToken, payload)
      onPlanGenerated(data)
      if (autoApplyOnUpload) {
        if (data?.workoutPlan) onApplyWorkoutPlan?.(data.workoutPlan)
        if (data?.dietPlan) onApplyDietPlan?.(data.dietPlan)
      }
      const firstActive = data?.workoutPlan?.weeklySchedule?.find((d) => !d.isRest)
      if (firstActive?.day) setActiveDay(firstActive.day)
    } catch (err) {
      setError(err.message || 'Could not generate workout and diet plan. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const weeklySchedule = generatedPlan?.workoutPlan?.weeklySchedule || []
  const selectedDayPlan =
    weeklySchedule.find((d) => d.day === activeDay) || weeklySchedule[0] || null
  const dietTargets = generatedPlan?.dietPlan?.dailyTargets || {}
  const generatedMeals = generatedPlan?.dietPlan?.meals || []

  return (
    <div className="card ai-gen-card">
      <div className="card-header" style={{ flexWrap: 'wrap', gap: 12 }}>
        <div>
          <span className="card-title">
            <Sparkles size={18} color="var(--orange)" /> Build AI Workout &amp; Diet Plan
          </span>
          <p className="stat-sub" style={{ marginTop: 4 }}>
            Sends your BMI Report ({bmiMetrics?.hasStats ? `BMI ${bmiMetrics.bmi} • TDEE ${bmiMetrics.tdee} kcal` : 'needs input'})
            {latestInBody ? ` + latest InBody scan (SMM ${latestInBody.smm ?? '—'}kg, PBF ${latestInBody.pbf ?? '—'}%)` : ''}
            {scanDelta ? ` + deltas vs ${scanDelta.previousDate}` : ''} to generate adaptive weekly workout &amp; diet plans.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          disabled={isBusy}
          onClick={handleGenerate}
        >
          <Sparkles size={15} />{' '}
          {isBusy ? 'Generating Workout & Diet...' : 'Generate Workout & Diet Plan'}
        </button>
      </div>

      <form onSubmit={handleGenerate} className="ai-gen-controls">
        <label className="ai-gen-field">
          <span>Training Days / Week</span>
          <select
            className="input"
            value={activePrefs.trainingDays}
            onChange={(e) => updatePref('trainingDays', e.target.value)}
          >
            <option value="3">3 Days / Week</option>
            <option value="4">4 Days / Week</option>
            <option value="5">5 Days / Week</option>
            <option value="6">6 Days / Week</option>
          </select>
        </label>

        <label className="ai-gen-field">
          <span>Diet Preference</span>
          <select
            className="input"
            value={activePrefs.dietStyle}
            onChange={(e) => updatePref('dietStyle', e.target.value)}
          >
            {DIET_STYLES.map((style) => (
              <option key={style} value={style}>
                {style}
              </option>
            ))}
          </select>
        </label>

        <label className="ai-gen-field">
          <span>Budget Constraint</span>
          <select
            className="input"
            value={activePrefs.budget}
            onChange={(e) => updatePref('budget', e.target.value)}
          >
            {BUDGET_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>

        <label className="ai-gen-field ai-gen-field-wide">
          <span>Custom Focus / Notes (Optional)</span>
          <input
            className="input"
            type="text"
            placeholder="e.g., Focus on losing belly fat, knee-friendly squats, Indian home meals"
            value={activePrefs.note}
            onChange={(e) => updatePref('note', e.target.value)}
          />
        </label>
      </form>

      {onToggleAutoApplyOnUpload && (
        <label className="ai-gen-auto-toggle">
          <input
            type="checkbox"
            checked={autoApplyOnUpload}
            onChange={(e) => onToggleAutoApplyOnUpload(e.target.checked)}
          />
          <span>Automatically adapt &amp; apply Workout &amp; Diet plans whenever a new InBody report is saved</span>
        </label>
      )}

      {autoPlanNotice && (
        <div className={`notice-banner ${autoUpdating ? 'notice-good' : 'notice-good'}`} style={{ marginTop: 10 }}>
          {autoPlanNotice}
        </div>
      )}

      {error && <div className="notice-banner notice-warn">{error}</div>}

      {generatedPlan && (
        <div className="ai-gen-results">
          {generatedPlan.summary && (
            <div className="ai-gen-summary">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <strong style={{ color: 'var(--orange)', fontSize: '0.86rem' }}>
                  AI Coach Assessment ({userProfile?.goal || 'Lean Strength'} • {userProfile?.workoutPlace || 'Going to Gym'})
                </strong>
                {generatedPlan.model && (
                  <span className="pill pill-blue">{generatedPlan.model}</span>
                )}
              </div>
              <p>{generatedPlan.summary}</p>
            </div>
          )}

          <div className="ai-gen-grid">
            {/* BUILD AI WORKOUT GENERATION */}
            <div className="ai-gen-pane">
              <div className="ai-gen-pane-head">
                <div>
                  <h3 className="card-title" style={{ fontSize: '1rem' }}>
                    <Dumbbell size={17} color="var(--orange)" /> AI Workout Plan
                  </h3>
                  <span className="stat-sub">
                    {generatedPlan.workoutPlan?.splitName} • {generatedPlan.workoutPlan?.daysPerWeek} days/wk
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={`btn ${appliedWorkout ? 'btn-ghost' : 'btn-primary'}`}
                    style={{ padding: '7px 12px', fontSize: '0.78rem' }}
                    onClick={() => {
                      onApplyWorkoutPlan(generatedPlan.workoutPlan)
                      setAppliedWorkout(true)
                    }}
                  >
                    <Check size={14} /> {appliedWorkout ? 'Applied to Workouts' : 'Apply Workout Split'}
                  </button>
                  {appliedWorkout && onNavigateTab && (
                    <button
                      type="button"
                      className="btn btn-ghost"
                      style={{ padding: '7px 10px', fontSize: '0.78rem' }}
                      onClick={() => onNavigateTab('workout')}
                    >
                      Open <ArrowRight size={13} />
                    </button>
                  )}
                </div>
              </div>

              <div className="ai-gen-days">
                {weeklySchedule.map((dayObj) => (
                  <button
                    key={dayObj.day}
                    type="button"
                    className={`ai-gen-day-btn ${activeDay === dayObj.day ? 'active' : ''} ${dayObj.isRest ? 'rest' : ''}`}
                    onClick={() => setActiveDay(dayObj.day)}
                  >
                    {DAY_SHORT[dayObj.day] || dayObj.day.slice(0, 3)}
                  </button>
                ))}
              </div>

              {selectedDayPlan && (
                <div className="ai-gen-day-detail">
                  <div className="ai-gen-day-header">
                    <strong>
                      {selectedDayPlan.day}: {selectedDayPlan.focus}
                    </strong>
                    <span className="pill pill-orange">
                      {selectedDayPlan.isRest
                        ? 'Recovery'
                        : `${selectedDayPlan.exercises?.length || 0} exercises • ${selectedDayPlan.durationMin || 50}m`}
                    </span>
                  </div>

                  {selectedDayPlan.isRest || !selectedDayPlan.exercises?.length ? (
                    <div className="empty-state" style={{ padding: '18px 12px' }}>
                      Active recovery, light walking (8,000–10,000 steps), and mobility stretching.
                    </div>
                  ) : (
                    <div className="ai-gen-list">
                      {selectedDayPlan.exercises.map((ex, idx) => (
                        <div key={`${ex.name}-${idx}`} className="ai-gen-item">
                          <div className="ai-gen-item-top">
                            <strong>{ex.name}</strong>
                            <span className="pill pill-xs pill-blue">{ex.muscle}</span>
                          </div>
                          <div className="ai-gen-item-meta">
                            <span>
                              {ex.sets} sets × {ex.reps}
                            </span>
                            {ex.weightKg > 0 && <span>• ~{ex.weightKg} kg</span>}
                            <span>• Rest {ex.restSec || 90}s</span>
                          </div>
                          {ex.notes && <span className="ai-gen-note">{ex.notes}</span>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {generatedPlan.workoutPlan?.cardioAndCore && (
                <div className="ai-gen-tip-box">
                  <strong>Cardio &amp; Core Guidance:</strong> {generatedPlan.workoutPlan.cardioAndCore}
                </div>
              )}
            </div>

            {/* BUILD AI DIET GENERATION */}
            <div className="ai-gen-pane">
              <div className="ai-gen-pane-head">
                <div>
                  <h3 className="card-title" style={{ fontSize: '1rem' }}>
                    <Utensils size={17} color="var(--emerald)" /> AI Diet Plan
                  </h3>
                  <span className="stat-sub">
                    {generatedPlan.dietPlan?.strategy || 'Calibrated to your BMI & InBody goals'}
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={`btn ${appliedDiet ? 'btn-ghost' : 'btn-blue'}`}
                    style={{ padding: '7px 12px', fontSize: '0.78rem' }}
                    onClick={() => {
                      onApplyDietPlan(generatedPlan.dietPlan)
                      setAppliedDiet(true)
                    }}
                  >
                    <Check size={14} /> {appliedDiet ? 'Applied to Diet' : 'Apply Targets & Meals'}
                  </button>
                  {appliedDiet && onNavigateTab && (
                    <button
                      type="button"
                      className="btn btn-ghost"
                      style={{ padding: '7px 10px', fontSize: '0.78rem' }}
                      onClick={() => onNavigateTab('diet')}
                    >
                      Open <ArrowRight size={13} />
                    </button>
                  )}
                </div>
              </div>

              <div className="ai-gen-macro-strip">
                <div className="ai-gen-macro-pill">
                  <span>Calories</span>
                  <strong style={{ color: 'var(--orange)' }}>{dietTargets.calories || 0} kcal</strong>
                </div>
                <div className="ai-gen-macro-pill">
                  <span>Protein</span>
                  <strong style={{ color: 'var(--emerald)' }}>{dietTargets.protein || 0}g</strong>
                </div>
                <div className="ai-gen-macro-pill">
                  <span>Carbs</span>
                  <strong style={{ color: 'var(--blue-bright)' }}>{dietTargets.carbs || 0}g</strong>
                </div>
                <div className="ai-gen-macro-pill">
                  <span>Fat</span>
                  <strong>{dietTargets.fat || 0}g</strong>
                </div>
                <div className="ai-gen-macro-pill">
                  <span>Water</span>
                  <strong style={{ color: 'var(--blue-bright)' }}>
                    <Droplets size={12} style={{ verticalAlign: 'middle' }} /> {dietTargets.waterGlasses || 8} gl
                  </strong>
                </div>
              </div>

              <div className="ai-gen-list">
                {generatedMeals.map((meal, idx) => (
                  <div key={`${meal.name}-${idx}`} className="ai-gen-item">
                    <div className="ai-gen-item-top">
                      <strong>{meal.name}</strong>
                      <span className="pill pill-xs pill-orange">{meal.category}</span>
                    </div>
                    {meal.foods && <div className="ai-gen-foods">{meal.foods}</div>}
                    <div className="ai-gen-item-meta">
                      {meal.timing && <span>{meal.timing} •</span>}
                      <span>
                        <Flame size={11} style={{ verticalAlign: 'text-bottom' }} /> {meal.calories} kcal
                      </span>
                      <span>• P: {meal.protein}g</span>
                      <span>• C: {meal.carbs}g</span>
                      <span>• F: {meal.fat}g</span>
                    </div>
                    {meal.reason && <span className="ai-gen-note">{meal.reason}</span>}
                  </div>
                ))}
              </div>

              {generatedPlan.dietPlan?.hydrationAndTips?.length > 0 && (
                <div className="ai-gen-tip-box">
                  <strong>Nutrition Notes:</strong>
                  <ul className="ai-gen-tips-list">
                    {generatedPlan.dietPlan.hydrationAndTips.map((tip, i) => (
                      <li key={i}>{tip}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

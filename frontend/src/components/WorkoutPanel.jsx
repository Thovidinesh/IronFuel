import { useState, useEffect } from 'react'
import { Check, Plus, Trash2, Timer, Play, Pause, RotateCcw, Sparkles } from 'lucide-react'
import { DAYS_OF_WEEK } from '../data/initialData'

export default function WorkoutPanel({
  selectedDay,
  onSelectDay,
  workoutSplit,
  onUpdateDayFocus,
  onToggleExercise,
  onAddExercise,
  onDeleteExercise,
  onResetDayWorkouts,
  aiWorkoutPlan,
  onApplyAiWorkoutPlan,
  onOpenAiGenerator,
}) {
  const [name, setName] = useState('')
  const [muscle, setMuscle] = useState('Chest')
  const [sets, setSets] = useState('3')
  const [reps, setReps] = useState('10-12')
  const [weight, setWeight] = useState('20')

  const [secondsLeft, setSecondsLeft] = useState(90)
  const [timerRunning, setTimerRunning] = useState(false)

  useEffect(() => {
    if (!timerRunning) return undefined
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => window.clearInterval(id)
  }, [timerRunning])

  const dayWorkout = workoutSplit[selectedDay] || { focus: '', exercises: [] }
  const completedCount = dayWorkout.exercises.filter((e) => e.completed).length
  const allDone = dayWorkout.exercises.length > 0 && completedCount === dayWorkout.exercises.length

  const formatTime = (totalSec) => {
    const mins = Math.floor(totalSec / 60)
    const secs = totalSec % 60
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!name.trim()) return
    onAddExercise(selectedDay, {
      id: `${selectedDay.toLowerCase()}-${Date.now()}`,
      name: name.trim(),
      muscle,
      sets: Number(sets) || 3,
      reps: reps.trim() || '10',
      weight: Number(weight) || 0,
      completed: false,
    })
    setName('')
  }

  return (
    <div>
      <div className="day-strip">
        {DAYS_OF_WEEK.map((day) => (
          <button
            key={day}
            type="button"
            className={`day-btn ${day === selectedDay ? 'active' : ''}`}
            onClick={() => onSelectDay(day)}
          >
            {day.slice(0, 3)}
          </button>
        ))}
      </div>

      {allDone && (
        <div className="notice-banner notice-good">
          That&apos;s another promise kept. Every exercise on {selectedDay} is checked off.
        </div>
      )}

      {dayWorkout.exercises.length === 0 && (
        <div className="notice-banner" style={{ background: 'var(--bg-card)', color: 'var(--text-secondary)' }}>
          Rest day. Recovery is part of the plan.
        </div>
      )}

      <div className="ai-quick-banner">
        <div className="ai-quick-banner-text">
          <Sparkles size={16} color="var(--orange)" />
          <span>
            {aiWorkoutPlan
              ? `AI Plan ready: ${aiWorkoutPlan.splitName} (${aiWorkoutPlan.daysPerWeek} days/wk)`
              : 'Generate an AI weekly workout & diet plan tailored to your BMI Report & InBody scan.'}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {aiWorkoutPlan && onApplyAiWorkoutPlan && (
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: '7px 14px', fontSize: '0.8rem' }}
              onClick={() => onApplyAiWorkoutPlan(aiWorkoutPlan)}
            >
              <Check size={14} /> Apply AI Workout Split
            </button>
          )}
          {onOpenAiGenerator && (
            <button
              type="button"
              className={`btn ${aiWorkoutPlan ? 'btn-ghost' : 'btn-primary'}`}
              style={{ padding: '7px 14px', fontSize: '0.8rem' }}
              onClick={onOpenAiGenerator}
            >
              <Sparkles size={14} /> {aiWorkoutPlan ? 'Regenerate in BMI' : 'Build AI Workout & Diet'}
            </button>
          )}
        </div>
      </div>

      <div className="timer-box">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Timer size={22} color="var(--orange)" />
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Rest timer between sets</div>
            <div className="timer-readout">{formatTime(secondsLeft)}</div>
          </div>
        </div>
        <div className="timer-actions">
          {[60, 90, 120].map((preset) => (
            <button
              key={preset}
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setTimerRunning(false)
                setSecondsLeft(preset)
              }}
            >
              {preset}s
            </button>
          ))}
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setTimerRunning((r) => !r)}
            disabled={secondsLeft === 0}
          >
            {timerRunning ? <Pause size={15} /> : <Play size={15} />}
            {timerRunning ? 'Pause' : 'Start'}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setTimerRunning(false)
              setSecondsLeft(90)
            }}
            aria-label="Reset rest timer"
          >
            <RotateCcw size={15} />
          </button>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Here&apos;s today&apos;s assignment.</h2>
              <p className="stat-sub">
                {selectedDay} — {dayWorkout.focus || 'No focus set yet'}
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="pill pill-orange">
                {completedCount}/{dayWorkout.exercises.length} Done
              </span>
              {completedCount > 0 && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => onResetDayWorkouts(selectedDay)}
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {dayWorkout.exercises.length === 0 ? (
            <div className="empty-state">Rest day. Recovery is part of the plan.</div>
          ) : (
            <div className="list-stack">
              {dayWorkout.exercises.map((ex) => (
                <div key={ex.id} className={`item-row ${ex.completed ? 'done' : ''}`}>
                  <div className="item-left">
                    <button
                      type="button"
                      className={`check-btn ${ex.completed ? 'checked' : ''}`}
                      onClick={() => onToggleExercise(selectedDay, ex.id)}
                      aria-label={`Toggle ${ex.name}`}
                    >
                      {ex.completed && <Check size={14} strokeWidth={3} />}
                    </button>
                    <div>
                      <div className="item-title">{ex.name}</div>
                      <div className="item-meta">
                        <span className="pill pill-blue">{ex.muscle}</span>
                        <span>
                          {ex.sets} sets × {ex.reps}
                        </span>
                        {ex.weight > 0 && <span>• {ex.weight} kg</span>}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => onDeleteExercise(selectedDay, ex.id)}
                    aria-label={`Delete ${ex.name}`}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Add to {selectedDay}&apos;s plan</h2>
          </div>
          <p className="stat-sub">Stop scrolling. Start training. Add lifts, cardio, or mobility work below.</p>
          <div style={{ marginTop: 12 }}>
            <input
              className="input"
              type="text"
              placeholder={`${selectedDay} focus (e.g., Push, Pull, Legs)`}
              value={dayWorkout.focus || ''}
              onChange={(e) => onUpdateDayFocus(selectedDay, e.target.value)}
            />
          </div>
          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <input
                className="input"
                style={{ gridColumn: '1 / -1' }}
                type="text"
                placeholder="Exercise name (e.g., Cable Flyes)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <select className="input" value={muscle} onChange={(e) => setMuscle(e.target.value)}>
                {['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core', 'Cardio', 'Mobility'].map(
                  (group) => (
                    <option key={group} value={group}>
                      {group}
                    </option>
                  )
                )}
              </select>
              <input
                className="input"
                type="number"
                min="1"
                placeholder="Sets"
                value={sets}
                onChange={(e) => setSets(e.target.value)}
              />
              <input
                className="input"
                type="text"
                placeholder="Reps (e.g., 8-12)"
                value={reps}
                onChange={(e) => setReps(e.target.value)}
              />
              <input
                className="input"
                type="number"
                min="0"
                placeholder="Weight (kg)"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ marginTop: 14, width: '100%' }}>
              <Plus size={16} /> Add Exercise
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}

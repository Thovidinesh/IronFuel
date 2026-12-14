import { useState } from 'react'
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Dumbbell,
  Flame,
  Plus,
  Minus,
  TrendingUp,
  Activity,
  Scale,
  Utensils,
  Footprints,
  Quote,
  Check,
  Pizza,
} from 'lucide-react'
import { DAYS_OF_WEEK } from '../data/initialData'
import { HUMAN_QUOTES } from '../data/quotes'
import { calculateBmiMetrics } from '../data/bmi'
import {
  MAX_CHEAT_DAYS_PER_WEEK,
  calculateStreakStats,
  getLast7DayWindow,
} from '../utils/streakAndDelta'

const STEP_GOAL = 10000

function getTimeGreeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning!'
  if (hour < 17) return 'Good afternoon!'
  return 'Evening check-in.'
}

export default function OverviewPanel({
  selectedDay,
  workoutSplit,
  meals,
  goals,
  waterGlasses,
  dailySteps,
  userProfile,
  bodyStats,
  streakMap = {},
  streakNotice = '',
  onSetStreakDay,
  onUpdateSteps,
  onToggleWater,
  onNavigate,
}) {
  const [scoreRange, setScoreRange] = useState('1w')
  const [selectedMacro, setSelectedMacro] = useState(null)
  const [quoteIdx, setQuoteIdx] = useState(0)

  const dayWorkout = workoutSplit[selectedDay] || { focus: '', exercises: [] }
  const exercises = dayWorkout.exercises || []
  const completedCount = exercises.filter((ex) => ex.completed).length
  const pendingCount = exercises.length - completedCount
  const hasWorkout = exercises.length > 0
  const workoutPct = hasWorkout ? Math.round((completedCount / exercises.length) * 100) : 0

  const totalWeeklySets = DAYS_OF_WEEK.reduce((sum, day) => {
    const list = workoutSplit[day]?.exercises || []
    return sum + list.reduce((s, ex) => s + Number(ex.sets || 0), 0)
  }, 0)

  const totals = meals.reduce(
    (acc, meal) => ({
      calories: acc.calories + Number(meal.calories || 0),
      protein: acc.protein + Number(meal.protein || 0),
      carbs: acc.carbs + Number(meal.carbs || 0),
      fat: acc.fat + Number(meal.fat || 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  )

  const remainingCalories = goals.calories - totals.calories
  const proteinLeft = Math.max(0, goals.protein - totals.protein)
  const hydrationMl = waterGlasses * 250
  const hydrationPct = Math.min(100, Math.round((waterGlasses / (goals.waterGoal || 1)) * 100))
  const caloriePct = Math.min(100, Math.round((totals.calories / (goals.calories || 1)) * 100))
  const stepsPct = Math.min(100, Math.round((dailySteps / STEP_GOAL) * 100))
  const stepBurnKcal = Math.round(dailySteps * 0.04)

  const dailyScore = Math.round(
    workoutPct * 0.4 + caloriePct * 0.3 + hydrationPct * 0.15 + stepsPct * 0.15
  )

  const bmiMetrics = calculateBmiMetrics(bodyStats)
  const activeQuote = HUMAN_QUOTES[quoteIdx] || HUMAN_QUOTES[0]
  const streakStats = calculateStreakStats(streakMap)
  const last7Days = getLast7DayWindow(streakMap)

  const cycleQuote = (direction) => {
    setQuoteIdx((prev) => (prev + direction + HUMAN_QUOTES.length) % HUMAN_QUOTES.length)
  }

  const weeklyBars = DAYS_OF_WEEK.map((day) => {
    const list = workoutSplit[day]?.exercises || []
    const daySets = list.reduce((s, ex) => s + Number(ex.sets || 0), 0)
    const heightPct = daySets === 0 ? 12 : Math.min(100, Math.max(22, daySets * 5))
    return { day, isToday: day === selectedDay, heightPct }
  })

  const waterBars = Array.from({ length: goals.waterGoal }).map((_, idx) => ({
    filled: idx < waterGlasses,
    heightPct: 36 + ((idx * 17) % 58),
  }))

  // Proportional 3-color semi-arch segments using pathLength="100"
  const totalMacroGrams = Math.max(1, totals.protein + totals.carbs + totals.fat)
  const fillPct = totals.calories === 0 ? 0 : Math.min(100, Math.round((totals.calories / (goals.calories || 1)) * 100))
  const proteinArc = totals.calories === 0 ? 0 : Math.round((totals.protein / totalMacroGrams) * fillPct)
  const carbsArc = totals.calories === 0 ? 0 : Math.round((totals.carbs / totalMacroGrams) * fillPct)
  const fatArc = totals.calories === 0 ? 0 : Math.max(0, fillPct - proteinArc - carbsArc)

  const macroDetails = {
    protein: {
      label: 'Protein',
      grams: totals.protein,
      target: goals.protein,
      kcal: totals.protein * 4,
      color: 'var(--orange)',
      share: Math.round((totals.protein / totalMacroGrams) * 100),
    },
    carbs: {
      label: 'Carbs',
      grams: totals.carbs,
      target: goals.carbs,
      kcal: totals.carbs * 4,
      color: 'var(--blue-bright)',
      share: Math.round((totals.carbs / totalMacroGrams) * 100),
    },
    fat: {
      label: 'Fat',
      grams: totals.fat,
      target: goals.fat,
      kcal: totals.fat * 9,
      color: 'var(--text-secondary)',
      share: Math.round((totals.fat / totalMacroGrams) * 100),
    },
  }

  const activeMacroInfo = selectedMacro ? macroDetails[selectedMacro] : null
  const toggleMacro = (key) => {
    setSelectedMacro((prev) => (prev === key ? null : key))
  }

  // Real 7-day trend computed from actual logged split & today's score (no dummy data)
  const dayScores = DAYS_OF_WEEK.map((day) => {
    if (day === selectedDay) return dailyScore
    const list = workoutSplit[day]?.exercises || []
    if (list.length === 0) return 0
    const done = list.filter((e) => e.completed).length
    return Math.round((done / list.length) * 100)
  })
  const points = scoreRange === 'Today' ? [0, dailyScore] : dayScores
  const svgW = 380
  const svgH = 96
  const coords = points.map((val, idx) => {
    const x = (idx / Math.max(1, points.length - 1)) * (svgW - 28) + 14
    const y = svgH - 12 - (val / 100) * (svgH - 30)
    return [x, Math.max(16, Math.min(svgH - 10, y))]
  })
  const linePath = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  const areaPath = `${linePath} L ${coords[coords.length - 1][0].toFixed(1)} ${svgH} L ${coords[0][0].toFixed(1)} ${svgH} Z`
  const lastCoord = coords[coords.length - 1]

  const shortFocus = dayWorkout.focus ? dayWorkout.focus.split('(')[0].trim() : 'Rest Day'
  const greeting = getTimeGreeting()

  let workoutStatusHeadline = "Here's today's assignment."
  let workoutActionText = 'Stop scrolling. Start training.'
  if (!hasWorkout) {
    workoutStatusHeadline = 'Rest day. Recovery is part of the plan.'
    workoutActionText = 'Add exercises'
  } else if (pendingCount === 0) {
    workoutStatusHeadline = "That's another promise kept."
    workoutActionText = 'Review sets'
  }

  const progressCallout =
    dailyScore === 0
      ? 'Log a workout, meal, or water glass to start building your trend.'
      : dailyScore >= 65
      ? 'Your strength is improving. Keep the momentum.'
      : "You've been inconsistent this week. Let's fix that."

  const nextMealSuggestion =
    meals.length === 0
      ? 'No meals logged yet today. Add your first meal to track calories and protein.'
      : remainingCalories < 0
      ? "You've gone over today's target. Let's review what happened."
      : proteinLeft > 0
      ? `You're still short on protein (${proteinLeft}g left). Open Diet to log your next meal.`
      : "Good. That's all your protein sorted for today."

  return (
    <div className="bento-layout">
      <div className="bento-center">
        <div className="bento-top-row">
          <div className="bento-left-stack">
            <div className="hero-orange-card">
              <div>
                <h2>
                  {greeting} {userProfile.name}
                </h2>
                <p>
                  {userProfile.goal} •{' '}
                  {remainingCalories >= 0
                    ? `${remainingCalories} kcal left in today's budget`
                    : `${Math.abs(remainingCalories)} kcal over today's target`}
                </p>
              </div>
              <button
                type="button"
                className="hero-status-pill"
                onClick={() => onNavigate('diet')}
                title="Review today's meals and nutrition"
              >
                <Utensils size={14} /> Log Fuel
              </button>
            </div>

            <div className="bento-mini-row">
              <div className="card">
                <div className="mini-chart-header">
                  <div>
                    <div className="mini-chart-title">Weekly progress</div>
                    <div className="stat-sub" style={{ fontSize: '0.75rem' }}>
                      Here&apos;s what your effort looks like.
                    </div>
                  </div>
                  <Dumbbell size={16} color="var(--orange)" />
                </div>
                <div className="bar-spark" aria-hidden="true">
                  {weeklyBars.map((bar) => (
                    <div key={bar.day} className="bar-col" title={bar.day}>
                      <div
                        className={`bar-pill ${bar.isToday ? 'orange' : ''}`}
                        style={{ height: `${bar.heightPct}%` }}
                      />
                    </div>
                  ))}
                </div>
                <div>
                  <span className="metric-big">{totalWeeklySets}</span>
                  <span className="metric-unit">sets this week</span>
                </div>
              </div>

              <div className="card">
                <div className="mini-chart-header">
                  <div>
                    <div className="mini-chart-title">Hydration</div>
                    <div className="stat-sub" style={{ fontSize: '0.75rem' }}>
                      Tap + or - per glass
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 5 }}>
                    <button
                      type="button"
                      className="circle-icon-btn"
                      style={{ width: 25, height: 25, borderRadius: 7 }}
                      onClick={() => onToggleWater(Math.max(0, waterGlasses - 1))}
                      aria-label="Decrease water"
                    >
                      <Minus size={12} />
                    </button>
                    <button
                      type="button"
                      className="circle-icon-btn"
                      style={{ width: 25, height: 25, borderRadius: 7 }}
                      onClick={() => onToggleWater(Math.min(goals.waterGoal, waterGlasses + 1))}
                      aria-label="Increase water"
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                </div>
                <div className="bar-spark" aria-hidden="true">
                  {waterBars.map((bar, i) => (
                    <div key={i} className="bar-col">
                      <div
                        className={`bar-pill ${bar.filled ? 'blue' : ''}`}
                        style={{ height: `${bar.heightPct}%` }}
                      />
                    </div>
                  ))}
                </div>
                <div>
                  <span className="metric-big">{hydrationMl.toLocaleString()}</span>
                  <span className="metric-unit">ml</span>
                </div>
              </div>
            </div>
          </div>

          <div className="card gauge-card">
            <div className="mini-chart-header" style={{ marginBottom: 0 }}>
              <div>
                <div className="mini-chart-title">Fuel you&apos;ve put in today</div>
                <div className="stat-sub" style={{ fontSize: '0.75rem', marginTop: 2 }}>
                  {remainingCalories < 0
                    ? "You've gone over today's target."
                    : proteinLeft > 0
                    ? `You're still short on protein (${proteinLeft}g)`
                    : 'Protein goal covered today.'}
                </div>
              </div>
              <Flame size={17} color="var(--orange)" />
            </div>

            <div className="gauge-wrap">
              <svg width="210" height="122" viewBox="0 0 210 124" aria-label="Fuel and Macro Gauge">
                <path
                  d="M 25 106 A 80 80 0 0 1 185 106"
                  fill="none"
                  stroke="var(--bar-muted)"
                  strokeWidth="14"
                  strokeLinecap="round"
                  pathLength="100"
                />
                <path
                  d="M 25 106 A 80 80 0 0 1 185 106"
                  fill="none"
                  stroke="var(--text-muted)"
                  strokeWidth={selectedMacro === 'fat' ? 18 : 14}
                  strokeLinecap="round"
                  pathLength="100"
                  strokeDasharray={`${proteinArc + carbsArc + fatArc} 100`}
                  className="gauge-arc-btn"
                  onClick={() => toggleMacro('fat')}
                />
                <path
                  d="M 25 106 A 80 80 0 0 1 185 106"
                  fill="none"
                  stroke="var(--blue-bright)"
                  strokeWidth={selectedMacro === 'carbs' ? 18 : 14}
                  strokeLinecap="round"
                  pathLength="100"
                  strokeDasharray={`${proteinArc + carbsArc} 100`}
                  className="gauge-arc-btn"
                  onClick={() => toggleMacro('carbs')}
                />
                <path
                  d="M 25 106 A 80 80 0 0 1 185 106"
                  fill="none"
                  stroke="var(--orange)"
                  strokeWidth={selectedMacro === 'protein' ? 18 : 14}
                  strokeLinecap="round"
                  pathLength="100"
                  strokeDasharray={`${proteinArc} 100`}
                  className="gauge-arc-btn"
                  onClick={() => toggleMacro('protein')}
                />
              </svg>
              <button
                type="button"
                className="gauge-center"
                onClick={() => setSelectedMacro(null)}
                style={{ border: 'none', background: 'transparent', color: 'inherit', cursor: 'pointer' }}
                title="Show total calories"
              >
                {activeMacroInfo ? (
                  <>
                    <div className="gauge-value" style={{ color: activeMacroInfo.color }}>
                      {activeMacroInfo.grams}g
                    </div>
                    <div className="stat-sub">
                      {activeMacroInfo.label} • {activeMacroInfo.kcal} kcal
                    </div>
                  </>
                ) : (
                  <>
                    <div className="gauge-value">{totals.calories.toLocaleString()}</div>
                    <div className="stat-sub">of {goals.calories} kcal</div>
                  </>
                )}
              </button>
            </div>

            <div className="gauge-detail-pill">
              {activeMacroInfo ? (
                <span>
                  <strong>{activeMacroInfo.label}:</strong> {activeMacroInfo.grams}g / {activeMacroInfo.target}g goal (
                  {activeMacroInfo.share}% of macros)
                </span>
              ) : (
                <span>Click any color or macro below to inspect details</span>
              )}
            </div>

            <div className="gauge-legend">
              <button
                type="button"
                className={`legend-dot ${selectedMacro === 'protein' ? 'active' : ''}`}
                onClick={() => toggleMacro('protein')}
              >
                <span className="dot" style={{ background: 'var(--orange)' }} />
                P {totals.protein}g
              </button>
              <button
                type="button"
                className={`legend-dot ${selectedMacro === 'carbs' ? 'active' : ''}`}
                onClick={() => toggleMacro('carbs')}
              >
                <span className="dot" style={{ background: 'var(--blue-bright)' }} />
                C {totals.carbs}g
              </button>
              <button
                type="button"
                className={`legend-dot ${selectedMacro === 'fat' ? 'active' : ''}`}
                onClick={() => toggleMacro('fat')}
              >
                <span className="dot" style={{ background: 'var(--text-muted)' }} />
                F {totals.fat}g
              </button>
            </div>
          </div>
        </div>

        <div className="bento-bottom-row">
          <div className="hero-blue-card">
            <div>
              <span className="kicker">
                <Dumbbell size={14} /> {selectedDay}
              </span>
              <h3>{shortFocus}</h3>
              <p style={{ fontSize: '0.85rem', opacity: 0.92, marginTop: 8 }}>
                {workoutStatusHeadline}
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, gap: 10 }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>{workoutActionText}</span>
              <button
                type="button"
                className="action-circle"
                onClick={() => onNavigate('workout')}
                aria-label="Go to workout routine"
              >
                <ArrowRight size={18} />
              </button>
            </div>
          </div>

          <div className="card">
            <div className="score-header">
              <div>
                <div className="card-title">
                  <TrendingUp size={16} color="var(--orange)" /> The numbers don&apos;t lie.
                </div>
                <p className="stat-sub" style={{ marginTop: 2 }}>
                  Look how far you&apos;ve come. {progressCallout}
                </p>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <span className="score-pts">{dailyScore}</span>
                <span className="metric-unit">pts</span>
              </div>
            </div>

            <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: 92, display: 'block' }}>
              <defs>
                <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f26419" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#f26419" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {[22, 48, 74].map((yLine) => (
                <line
                  key={yLine}
                  x1="10"
                  y1={yLine}
                  x2={svgW - 10}
                  y2={yLine}
                  stroke="var(--border)"
                  strokeDasharray="3 4"
                  strokeWidth="1"
                />
              ))}
              <path d={areaPath} fill="url(#scoreGrad)" />
              <path
                d={linePath}
                fill="none"
                stroke="var(--orange)"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {coords.map(([cx, cy], idx) => (
                <circle
                  key={idx}
                  cx={cx}
                  cy={cy}
                  r={idx === coords.length - 1 ? 4.5 : 2.8}
                  fill={idx === coords.length - 1 ? '#ffffff' : 'var(--orange)'}
                  stroke="var(--orange)"
                  strokeWidth="2"
                />
              ))}
              <g transform={`translate(${Math.min(svgW - 42, lastCoord[0] - 16)}, ${Math.max(4, lastCoord[1] - 22)})`}>
                <rect width="32" height="17" rx="5" fill="var(--orange)" />
                <text
                  x="16"
                  y="12"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="10"
                  fontWeight="700"
                >
                  {dailyScore}
                </text>
              </g>
            </svg>

            <div className="stat-sub" style={{ fontSize: '0.75rem', marginTop: 4 }}>
              Don&apos;t judge progress by one day. Look at the trend.
            </div>

            <div className="range-pills">
              {['Today', '1w', '1m', 'ALL'].map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`range-pill ${scoreRange === r ? 'active' : ''}`}
                  onClick={() => setScoreRange(r)}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Consistency Streak with Protected Cheat Days */}
        <div className="card streak-card">
          <div className="card-header" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div>
              <span className="card-title">
                <Flame size={18} color="var(--orange)" /> Consistency Streak &amp; Cheat Days
              </span>
              <p className="stat-sub" style={{ marginTop: 2 }}>
                Keep your daily streak alive—up to {MAX_CHEAT_DAYS_PER_WEEK} planned cheat days per week won&apos;t break your chain.
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="pill pill-orange">
                <Flame size={12} /> {streakStats.streakDays} Day{streakStats.streakDays === 1 ? '' : 's'}
              </span>
              <span className="pill pill-blue">
                Cheat Days: {streakStats.cheatDaysUsedThisWeek}/{MAX_CHEAT_DAYS_PER_WEEK} used (7d)
              </span>
            </div>
          </div>

          {streakNotice && <div className="notice-banner notice-warn" style={{ marginTop: 8 }}>{streakNotice}</div>}

          <div className="streak-week-strip">
            {last7Days.map((dayItem) => {
              const isCompleted = dayItem.status === 'completed'
              const isCheat = dayItem.status === 'cheat'
              return (
                <button
                  key={dayItem.dateKey}
                  type="button"
                  className={`streak-day-tile ${dayItem.status} ${dayItem.isToday ? 'today' : ''}`}
                  title="Click to cycle: On Track -> Cheat Day -> Pending"
                  onClick={() => {
                    if (!onSetStreakDay) return
                    const next = isCompleted ? 'cheat' : isCheat ? 'pending' : 'completed'
                    onSetStreakDay(dayItem.dateKey, next)
                  }}
                >
                  <span className="streak-day-label">{dayItem.shortLabel}</span>
                  <span className="streak-day-icon">
                    {isCompleted ? (
                      <Check size={15} strokeWidth={3} />
                    ) : isCheat ? (
                      <Pizza size={15} />
                    ) : (
                      dayItem.dayNum
                    )}
                  </span>
                  <span className="streak-day-state">
                    {isCompleted ? 'On Track' : isCheat ? 'Cheat' : 'Open'}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="streak-actions-row">
            <button
              type="button"
              className={`btn ${streakStats.todayStatus === 'completed' ? 'btn-primary' : 'btn-ghost'}`}
              style={{ padding: '7px 14px', fontSize: '0.8rem' }}
              onClick={() => onSetStreakDay?.(streakStats.todayKey, 'completed')}
            >
              <Check size={14} />{' '}
              {streakStats.todayStatus === 'completed' ? 'Today Completed' : 'Complete Today'}
            </button>
            <button
              type="button"
              className={`btn ${streakStats.todayStatus === 'cheat' ? 'btn-blue' : 'btn-ghost'}`}
              style={{ padding: '7px 14px', fontSize: '0.8rem' }}
              onClick={() => onSetStreakDay?.(streakStats.todayKey, 'cheat')}
            >
              <Pizza size={14} />{' '}
              {streakStats.todayStatus === 'cheat'
                ? 'Cheat Day Active (Streak Safe)'
                : `Use Cheat Day (${streakStats.cheatDaysRemaining} left)`}
            </button>
          </div>
        </div>
      </div>

      {/* Right Column: Google Fit Ready Step Counter + Human Motivation + BMI + Nutrition + Vitals */}
      <aside className="daily-dock-panel">
        <div className="steps-card">
          <div className="steps-header">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.85rem', fontWeight: 700 }}>
              <Footprints size={16} /> Daily Steps
            </span>
            <span className="steps-badge">Google Fit Ready</span>
          </div>

          <div className="steps-main">
            <div>
              <span className="metric-big" style={{ fontSize: '1.65rem' }}>
                {dailySteps.toLocaleString()}
              </span>
              <span className="metric-unit" style={{ color: 'rgba(255,255,255,0.85)' }}>
                / {STEP_GOAL.toLocaleString()}
              </span>
              <div style={{ fontSize: '0.74rem', opacity: 0.9, marginTop: 2 }}>
                {stepsPct}% of target • ~{stepBurnKcal} kcal burned
              </div>
            </div>
            <div className="steps-step-btns">
              <button
                type="button"
                className="steps-step-btn"
                onClick={() => onUpdateSteps(Math.max(0, dailySteps - 500))}
                title="Remove 500 steps"
              >
                -500
              </button>
              <button
                type="button"
                className="steps-step-btn"
                onClick={() => onUpdateSteps(dailySteps + 500)}
                title="Add 500 steps"
              >
                +500
              </button>
            </div>
          </div>

          <div className="steps-track">
            <div className="steps-fill" style={{ width: `${stepsPct}%` }} />
          </div>
        </div>

        <div className="quote-tile">
          <span className="quote-watermark" aria-hidden="true">&rdquo;</span>
          <div className="insight-tile-top">
            <span className="quote-tag-pill">
              <Quote size={11} /> {activeQuote.tag}
            </span>
            <div style={{ display: 'flex', gap: 4, position: 'relative', zIndex: 1 }}>
              <button
                type="button"
                className="circle-icon-btn"
                style={{ width: 24, height: 24, borderRadius: 7 }}
                onClick={() => cycleQuote(-1)}
                aria-label="Previous quote"
              >
                <ChevronLeft size={13} />
              </button>
              <button
                type="button"
                className="circle-icon-btn"
                style={{ width: 24, height: 24, borderRadius: 7 }}
                onClick={() => cycleQuote(1)}
                aria-label="Next quote"
              >
                <ChevronRight size={13} />
              </button>
            </div>
          </div>
          <p className="quote-text">&ldquo;{activeQuote.text}&rdquo;</p>
        </div>

        <div className="insight-stack">
          <div className="insight-tile">
            <div className="insight-tile-top">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', fontWeight: 700 }}>
                <Scale size={14} color="var(--orange)" /> Body &amp; BMI Snapshot
              </span>
              <button type="button" className="insight-link-btn" onClick={() => onNavigate('bmi')}>
                BMI Report <ArrowRight size={12} />
              </button>
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
              <div>
                <span className="metric-big" style={{ fontSize: '1.35rem' }}>
                  {bmiMetrics.hasStats ? bmiMetrics.bmi : '—'}
                </span>
                <span className="metric-unit">BMI</span>
              </div>
              <span className={`pill ${bmiMetrics.pillClass}`}>{bmiMetrics.category}</span>
            </div>
            <div className="stat-sub" style={{ fontSize: '0.76rem' }}>
              {bmiMetrics.hasStats
                ? `${bmiMetrics.weightKg} kg • ${bmiMetrics.heightCm} cm • Maint: ${bmiMetrics.tdee} kcal`
                : 'Add your height, weight & age in BMI Report'}
            </div>
          </div>

          <div className="insight-tile">
            <div className="insight-tile-top">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', fontWeight: 700 }}>
                <Utensils size={14} color="var(--blue-bright)" /> Next Nutrition Move
              </span>
              <button type="button" className="insight-link-btn" onClick={() => onNavigate('diet')}>
                Open Diet <ArrowRight size={12} />
              </button>
            </div>
            <p className="stat-sub" style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
              {nextMealSuggestion}
            </p>
          </div>
        </div>

        <div className="vitals-dock">
          <div className="vital-item">
            <Dumbbell size={15} color="var(--orange)" style={{ margin: '0 auto' }} />
            <strong>
              {completedCount}/{exercises.length}
            </strong>
            <span>Exercises</span>
          </div>
          <div className="vital-item">
            <Activity size={15} color="var(--blue-bright)" style={{ margin: '0 auto' }} />
            <strong>{remainingCalories >= 0 ? remainingCalories : `+${Math.abs(remainingCalories)}`}</strong>
            <span>{remainingCalories >= 0 ? 'kcal Left' : 'kcal Over'}</span>
          </div>
          <div className="vital-item">
            <Droplets size={15} color="var(--blue-bright)" style={{ margin: '0 auto' }} />
            <strong>{(hydrationMl / 1000).toFixed(2)}L</strong>
            <span>Water</span>
          </div>
        </div>
      </aside>
    </div>
  )
}

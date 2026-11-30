import { Scale, Activity, Check, Flame, Target } from 'lucide-react'
import { COACHES } from '../data/coaches'
import { ACTIVITY_LEVELS, calculateBmiMetrics } from '../data/bmi'

export default function BmiPanel({
  bodyStats,
  onUpdateBodyStats,
  selectedCoachId,
  goals,
  onApplyGoals,
}) {
  const metrics = calculateBmiMetrics(bodyStats)
  const activeCoach = COACHES.find((c) => c.id === selectedCoachId) || COACHES[0]

  const getCoachBmiTake = () => {
    if (activeCoach.id === 'strict') {
      if (metrics.bmi >= 25) {
        return `Your BMI is ${metrics.bmi}. If that's mostly muscle, keep pushing weights. If not, tighten your calories to ${metrics.tdee - 350} kcal and hit ${metrics.recommendedProtein}g protein.`
      }
      if (metrics.bmi < 18.5) {
        return `At ${metrics.bmi} BMI, you need more fuel on the bar and on your plate. Aim for ${metrics.tdee + 300} kcal and lift heavy.`
      }
      return `BMI ${metrics.bmi} puts you squarely in the healthy window. Now focus on strength progression and ${metrics.recommendedProtein}g daily protein.`
    }
    if (activeCoach.id === 'supportive') {
      return `Your BMI is ${metrics.bmi} (${metrics.category}). Remember, BMI is only one snapshot—for lifters, waist measurements and gym performance matter just as much.`
    }
    return `BMI ${metrics.bmi} kg/m² with an estimated BMR of ${metrics.bmr} kcal and TDEE of ${metrics.tdee} kcal. For lean mass retention, target ~${metrics.recommendedProtein}g protein (2.0g/kg).`
  }

  const targetsAlreadyApplied =
    goals.calories === metrics.tdee && goals.protein === metrics.recommendedProtein

  return (
    <div>
      <div className="macro-row">
        <div className="macro-box">
          <div className="stat-sub">Body Mass Index</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
            <span className="metric-big" style={{ fontSize: '1.75rem' }}>
              {metrics.bmi}
            </span>
            <span className={`pill ${metrics.pillClass}`}>{metrics.category}</span>
          </div>
        </div>

        <div className="macro-box">
          <div className="stat-sub">Healthy weight for your height</div>
          <div className="metric-big" style={{ fontSize: '1.5rem', marginTop: 6 }}>
            {metrics.minHealthyKg}–{metrics.maxHealthyKg}{' '}
            <span className="metric-unit">kg</span>
          </div>
        </div>

        <div className="macro-box">
          <div className="stat-sub">Daily maintenance (TDEE)</div>
          <div className="metric-big" style={{ fontSize: '1.5rem', marginTop: 6, color: 'var(--orange)' }}>
            {metrics.tdee.toLocaleString()} <span className="metric-unit">kcal</span>
          </div>
        </div>

        <div className="macro-box">
          <div className="stat-sub">Suggested gym protein</div>
          <div className="metric-big" style={{ fontSize: '1.5rem', marginTop: 6, color: 'var(--emerald)' }}>
            {metrics.recommendedProtein}g <span className="metric-unit">/ day</span>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <span className="card-title">
              <Scale size={18} color="var(--orange)" /> Update Body Measurements
            </span>
            <span className="pill pill-orange">Live Report</span>
          </div>
          <p className="stat-sub">
            Adjust your stats to recalculate your BMI, resting burn, and daily calorie maintenance.
          </p>

          <div className="form-grid" style={{ marginTop: 14 }}>
            <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Height (cm)
              <input
                className="input"
                type="number"
                min="100"
                max="240"
                value={bodyStats.heightCm}
                onChange={(e) =>
                  onUpdateBodyStats({ ...bodyStats, heightCm: Number(e.target.value) || 0 })
                }
              />
            </label>

            <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Weight (kg)
              <input
                className="input"
                type="number"
                min="30"
                max="250"
                step="0.5"
                value={bodyStats.weightKg}
                onChange={(e) =>
                  onUpdateBodyStats({ ...bodyStats, weightKg: Number(e.target.value) || 0 })
                }
              />
            </label>

            <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Age (years)
              <input
                className="input"
                type="number"
                min="14"
                max="95"
                value={bodyStats.age}
                onChange={(e) =>
                  onUpdateBodyStats({ ...bodyStats, age: Number(e.target.value) || 0 })
                }
              />
            </label>

            <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Sex (for BMR)
              <select
                className="input"
                value={bodyStats.gender}
                onChange={(e) => onUpdateBodyStats({ ...bodyStats, gender: e.target.value })}
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </label>

            <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', gridColumn: '1 / -1' }}>
              Weekly training activity
              <select
                className="input"
                value={bodyStats.activity}
                onChange={(e) => onUpdateBodyStats({ ...bodyStats, activity: e.target.value })}
              >
                {ACTIVITY_LEVELS.map((lvl) => (
                  <option key={lvl.id} value={lvl.id}>
                    {lvl.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}>
          <div>
            <div className="card-header">
              <span className="card-title">
                <Activity size={18} color="var(--blue-bright)" /> BMI Range &amp; Trainer Take
              </span>
              <span className="stat-sub">BMR: {metrics.bmr} kcal</span>
            </div>

            {/* BMI Spectrum Bar */}
            <div className="bmi-scale-wrap">
              <div className="bmi-scale-bar">
                <span className="bmi-seg bmi-under" />
                <span className="bmi-seg bmi-normal" />
                <span className="bmi-seg bmi-over" />
                <span className="bmi-seg bmi-obese" />
                <span className="bmi-marker" style={{ left: `${metrics.markerPct}%` }} />
              </div>
              <div className="bmi-scale-labels">
                <span>Under &lt;18.5</span>
                <span>Healthy 18.5–24.9</span>
                <span>Over 25–29.9</span>
                <span>30+</span>
              </div>
            </div>

            <div className="coach-take-box">
              <img src={activeCoach.avatar} alt={activeCoach.name} className="coach-chip-avatar" />
              <div>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, marginBottom: 3 }}>
                  {activeCoach.name}&apos;s Note
                </div>
                <p className="stat-sub" style={{ color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  {getCoachBmiTake()}
                </p>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', paddingTop: 12, borderTop: '1px solid var(--border)' }}>
            <div className="stat-sub" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Flame size={15} color="var(--orange)" /> Sync TDEE &amp; protein into your Diet tab
            </div>
            <button
              type="button"
              className={`btn ${targetsAlreadyApplied ? 'btn-ghost' : 'btn-primary'}`}
              onClick={() =>
                onApplyGoals({
                  ...goals,
                  calories: metrics.tdee,
                  protein: metrics.recommendedProtein,
                })
              }
            >
              {targetsAlreadyApplied ? (
                <>
                  <Check size={15} /> Targets Synced
                </>
              ) : (
                <>
                  <Target size={15} /> Apply to Diet Targets
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

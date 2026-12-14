import { Scale, Activity, Check, Flame, Target, TrendingUp, TrendingDown } from 'lucide-react'
import { COACHES } from '../data/coaches'
import { ACTIVITY_LEVELS, calculateBmiMetrics } from '../data/bmi'
import { computeScanDelta } from '../utils/streakAndDelta'
import BodyCompositionDiagram from './BodyCompositionDiagram'
import AiPlanGenerator from './AiPlanGenerator'
import InBodySection from './InBodySection'

export default function BmiPanel({
  bodyStats,
  onUpdateBodyStats,
  selectedCoachId,
  goals,
  onApplyGoals,
  onOpenBmiModal,
  authToken,
  inBodyReports,
  onInBodySaved,
  onInBodyDeleted,
  onSyncFromInBody,
  userProfile,
  aiGeneratedPlan,
  onAiPlanGenerated,
  aiPreferences,
  onAiPreferencesChange,
  autoApplyAiOnUpload,
  onToggleAutoApplyAiOnUpload,
  autoUpdatingPlan,
  autoPlanNotice,
  onApplyAiWorkoutPlan,
  onApplyAiDietPlan,
  onNavigateTab,
}) {
  const metrics = calculateBmiMetrics(bodyStats)
  const activeCoach = COACHES.find((c) => c.id === selectedCoachId) || COACHES[0]
  const scanDelta =
    inBodyReports.length >= 2 ? computeScanDelta(inBodyReports[0], inBodyReports[1]) : null

  const getCoachBmiTake = () => {
    if (!metrics.hasStats) {
      return 'Fill in your height, weight, and age to unlock your BMI classification, resting burn, and personalized protein target.'
    }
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
    metrics.hasStats &&
    goals.calories === metrics.tdee &&
    goals.protein === metrics.recommendedProtein

  return (
    <div>
      {!metrics.hasStats && (
        <div className="notice-banner" style={{ background: 'var(--bg-card)', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <span>No body measurements saved yet. Enter your height, weight, and age below to calculate your BMI report.</span>
          <button type="button" className="btn btn-primary" style={{ padding: '7px 14px' }} onClick={onOpenBmiModal}>
            Quick Setup Popup
          </button>
        </div>
      )}

      <div className="macro-row">
        <div className="macro-box">
          <div className="stat-sub">Body Mass Index</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
            <span className="metric-big" style={{ fontSize: '1.75rem' }}>
              {metrics.hasStats ? metrics.bmi : '—'}
            </span>
            <span className={`pill ${metrics.pillClass}`}>{metrics.category}</span>
          </div>
        </div>

        <div className="macro-box">
          <div className="stat-sub">Healthy weight for your height</div>
          <div className="metric-big" style={{ fontSize: '1.5rem', marginTop: 6 }}>
            {metrics.hasStats ? `${metrics.minHealthyKg}–${metrics.maxHealthyKg}` : '—'}{' '}
            <span className="metric-unit">kg</span>
          </div>
        </div>

        <div className="macro-box">
          <div className="stat-sub">Daily maintenance (TDEE)</div>
          <div className="metric-big" style={{ fontSize: '1.5rem', marginTop: 6, color: 'var(--orange)' }}>
            {metrics.hasStats ? metrics.tdee.toLocaleString() : '—'} <span className="metric-unit">kcal</span>
          </div>
        </div>

        <div className="macro-box">
          <div className="stat-sub">Suggested gym protein</div>
          <div className="metric-big" style={{ fontSize: '1.5rem', marginTop: 6, color: 'var(--emerald)' }}>
            {metrics.hasStats ? `${metrics.recommendedProtein}g` : '—'} <span className="metric-unit">/ day</span>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <span className="card-title">
              <Scale size={18} color="var(--orange)" /> Body Measurements
            </span>
            <span className="pill pill-orange">{metrics.hasStats ? 'Live Report' : 'Needs Input'}</span>
          </div>
          <p className="stat-sub">
            Enter your stats to calculate your BMI, resting burn, and daily calorie maintenance.
          </p>

          <div className="form-grid" style={{ marginTop: 14 }}>
            <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Height (cm)
              <input
                className="input"
                type="text"
                inputMode="decimal"
                placeholder="e.g., 175"
                value={bodyStats.heightCm ?? ''}
                onChange={(e) => {
                  const val = e.target.value
                  if (val === '' || /^\d*\.?\d*$/.test(val)) {
                    onUpdateBodyStats({
                      ...bodyStats,
                      heightCm: val === '' ? '' : val.endsWith('.') ? val : Number(val),
                    })
                  }
                }}
              />
            </label>

            <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Weight (kg)
              <input
                className="input"
                type="text"
                inputMode="decimal"
                placeholder="e.g., 72"
                value={bodyStats.weightKg ?? ''}
                onChange={(e) => {
                  const val = e.target.value
                  if (val === '' || /^\d*\.?\d*$/.test(val)) {
                    onUpdateBodyStats({
                      ...bodyStats,
                      weightKg: val === '' ? '' : val.endsWith('.') ? val : Number(val),
                    })
                  }
                }}
              />
            </label>

            <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Age (years)
              <input
                className="input"
                type="text"
                inputMode="numeric"
                placeholder="e.g., 25"
                value={bodyStats.age ?? ''}
                onChange={(e) => {
                  const val = e.target.value
                  if (val === '' || /^\d*$/.test(val)) {
                    onUpdateBodyStats({
                      ...bodyStats,
                      age: val === '' ? '' : Number(val),
                    })
                  }
                }}
              />
            </label>

            <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Sex (for BMR)
              <select
                className="input"
                value={bodyStats.gender || 'male'}
                onChange={(e) => onUpdateBodyStats({ ...bodyStats, gender: e.target.value })}
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </label>
          </div>
        </div>

        <div className="card" style={{alignSelf: 'start'}}>
          <div>
            <div className="card-header">
              <span className="card-title">
                <Activity size={18} color="var(--blue-bright)" /> BMI Range
              </span>
              <span className="stat-sub">BMR: {metrics.hasStats ? `${metrics.bmr} kcal` : '—'}</span>
            </div>

            <div className="bmi-scale-wrap">
              <div className="bmi-scale-bar">
                <span className="bmi-seg bmi-under" />
                <span className="bmi-seg bmi-normal" />
                <span className="bmi-seg bmi-over" />
                <span className="bmi-seg bmi-obese" />
                {metrics.hasStats && (
                  <span className="bmi-marker" style={{ left: `${metrics.markerPct}%` }} />
                )}
              </div>
              <div className="bmi-scale-labels">
                <span>Under &lt;18.5</span>
                <span>Healthy 18.5–24.9</span>
                <span>Over 25–29.9</span>
                <span>30+</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {scanDelta && (
        <div className="card delta-card">
          <div className="card-header" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div>
              <span className="card-title">
                <TrendingUp size={18} color="var(--emerald)" /> Progress vs Previous Report
              </span>
              <p className="stat-sub" style={{ marginTop: 3 }}>
                Comparing <strong>{scanDelta.previousDate}</strong> → <strong>{scanDelta.latestDate}</strong> (automatically factored into your AI Workout &amp; Diet plans).
              </p>
            </div>
            <span className="pill pill-emerald">Latest Scan Delta</span>
          </div>

          <div className="delta-grid">
            {scanDelta.items.map((item) => {
              const toneClass =
                item.direction === 'positive'
                  ? 'pill-emerald'
                  : item.direction === 'negative'
                  ? 'pill-rose'
                  : 'pill-blue'
              const badgeText =
                item.direction === 'positive'
                  ? 'Positive'
                  : item.direction === 'negative'
                  ? 'Negative'
                  : 'No Change'

              return (
                <div key={item.key} className="delta-tile">
                  <div className="inbody-field-top">
                    <span className="inbody-history-label">{item.label}</span>
                    <span className={`pill pill-xs ${toneClass}`}>
                      {item.direction === 'positive' ? (
                        <TrendingUp size={10} />
                      ) : item.direction === 'negative' ? (
                        <TrendingDown size={10} />
                      ) : null}{' '}
                      {badgeText}
                    </span>
                  </div>
                  <div className="delta-val">
                    {item.formattedDiff}
                    {item.unit}
                  </div>
                  <div className="inbody-range-caption">
                    {item.prev} → {item.curr}
                    {item.unit}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      <BodyCompositionDiagram bodyStats={bodyStats} reports={inBodyReports} />

      <AiPlanGenerator
        authToken={authToken}
        selectedCoachId={selectedCoachId}
        bmiMetrics={metrics}
        bodyStats={bodyStats}
        userProfile={userProfile}
        inBodyReports={inBodyReports}
        scanDelta={scanDelta}
        generatedPlan={aiGeneratedPlan}
        onPlanGenerated={onAiPlanGenerated}
        preferences={aiPreferences}
        onPreferencesChange={onAiPreferencesChange}
        autoApplyOnUpload={autoApplyAiOnUpload}
        onToggleAutoApplyOnUpload={onToggleAutoApplyAiOnUpload}
        autoUpdating={autoUpdatingPlan}
        autoPlanNotice={autoPlanNotice}
        onApplyWorkoutPlan={onApplyAiWorkoutPlan}
        onApplyDietPlan={onApplyAiDietPlan}
        onNavigateTab={onNavigateTab}
      />

      <InBodySection
        authToken={authToken}
        reports={inBodyReports}
        onReportSaved={onInBodySaved}
        onReportDeleted={onInBodyDeleted}
        onSyncFromReport={onSyncFromInBody}
      />
    </div>
  )
}

import { useState } from 'react'
import { Scale, X, ArrowRight } from 'lucide-react'
import { ACTIVITY_LEVELS, calculateBmiMetrics, hasValidBodyStats } from '../data/bmi'

export default function BmiOnboardingModal({
  userName,
  initialStats,
  onSave,
  onClose,
}) {
  const [heightCm, setHeightCm] = useState(initialStats?.heightCm ?? '')
  const [weightKg, setWeightKg] = useState(initialStats?.weightKg ?? '')
  const [age, setAge] = useState(initialStats?.age ?? '')
  const [gender, setGender] = useState(initialStats?.gender || 'male')
  const [activity, setActivity] = useState(initialStats?.activity || 'moderate')
  const [error, setError] = useState('')

  const draft = { heightCm, weightKg, age, gender, activity }
  const preview = calculateBmiMetrics(draft)

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!hasValidBodyStats(draft)) {
      setError('Enter valid height (100–250 cm), weight (30–300 kg), and age (12–100).')
      return
    }
    setError('')
    onSave({
      heightCm: Number(heightCm),
      weightKg: Number(weightKg),
      age: Number(age),
      gender,
      activity,
    })
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="bmi-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="brand-mark" style={{ width: 34, height: 34, borderRadius: 10 }}>
              <Scale size={17} />
            </span>
            <div>
              <h2 id="bmi-modal-title" style={{ fontSize: '1.15rem', fontWeight: 800 }}>
                Set up your BMI profile{userName ? `, ${userName}` : ''}
              </h2>
              <p className="stat-sub" style={{ fontSize: '0.8rem' }}>
                Add your measurements to calculate your BMI report and daily calorie target.
              </p>
            </div>
          </div>
          <button type="button" className="circle-icon-btn" onClick={onClose} aria-label="Close popup">
            <X size={16} />
          </button>
        </div>

        {error && <div className="notice-banner notice-warn" style={{ marginBottom: 12 }}>{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-grid" style={{ marginTop: 4 }}>
            <label className="auth-field">
              <span>Height (cm)</span>
              <input
                className="input"
                type="number"
                min="100"
                max="250"
                placeholder="e.g., 175"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                required
              />
            </label>

            <label className="auth-field">
              <span>Weight (kg)</span>
              <input
                className="input"
                type="number"
                min="30"
                max="300"
                step="0.5"
                placeholder="e.g., 72"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                required
              />
            </label>

            <label className="auth-field">
              <span>Age</span>
              <input
                className="input"
                type="number"
                min="12"
                max="100"
                placeholder="e.g., 25"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                required
              />
            </label>

            <label className="auth-field">
              <span>Sex (for BMR)</span>
              <select className="input" value={gender} onChange={(e) => setGender(e.target.value)}>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </label>

            <label className="auth-field" style={{ gridColumn: '1 / -1' }}>
              <span>Weekly training activity</span>
              <select className="input" value={activity} onChange={(e) => setActivity(e.target.value)}>
                {ACTIVITY_LEVELS.map((lvl) => (
                  <option key={lvl.id} value={lvl.id}>
                    {lvl.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {preview.hasStats && (
            <div className="modal-preview-bar">
              <span>
                Estimated BMI: <strong>{preview.bmi}</strong> ({preview.category})
              </span>
              <span>Maintenance: {preview.tdee.toLocaleString()} kcal</span>
            </div>
          )}

          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Skip for now
            </button>
            <button type="submit" className="btn btn-primary">
              Save &amp; View BMI Report <ArrowRight size={15} />
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

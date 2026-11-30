import { Check } from 'lucide-react'
import { COACHES, getCoachBriefing } from '../data/coaches'

export default function CoachPanel({
  selectedCoachId,
  onSelectCoach,
  stats,
}) {
  const activeCoach = COACHES.find((c) => c.id === selectedCoachId) || COACHES[0]
  const liveBriefing = getCoachBriefing(activeCoach.id, stats)

  return (
    <div>
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-header" style={{ marginBottom: 8 }}>
          <div>
            <h2 className="card-title" style={{ fontSize: '1.22rem' }}>
              Choose how your trainer talks to you
            </h2>
            <p className="stat-sub" style={{ marginTop: 4 }}>
              Switch coaching personalities anytime. Your active trainer adapts their check-ins to your daily workout and diet numbers.
            </p>
          </div>
          <span className="pill pill-orange">Active: {activeCoach.name}</span>
        </div>

        <div
          className="notice-banner"
          style={{
            marginTop: 12,
            marginBottom: 0,
            background: 'var(--bg-card-soft)',
            color: 'var(--text)',
          }}
        >
          <span style={{ color: 'var(--orange)', fontWeight: 700, marginRight: 8 }}>
            Today&apos;s note from {activeCoach.name}:
          </span>
          {liveBriefing}
        </div>
      </div>

      <div className="coach-stack">
        {COACHES.map((coach) => {
          const isSelected = coach.id === selectedCoachId
          return (
            <button
              key={coach.id}
              type="button"
              className={`coach-card ${isSelected ? 'selected' : ''}`}
              onClick={() => onSelectCoach(coach.id)}
            >
              <div className="coach-card-left">
                <img
                  src={coach.avatar}
                  alt={coach.name}
                  className="coach-portrait"
                />
                <div>
                  <div className="coach-name-row">
                    <h3>{coach.name}</h3>
                    {coach.recommended && (
                      <span className="pill pill-emerald">Recommended default</span>
                    )}
                    {isSelected && (
                      <span className="pill pill-orange">Selected</span>
                    )}
                  </div>
                  <p className="coach-quote">{coach.quote}</p>
                  <p className="coach-traits">{coach.traits}</p>
                </div>
              </div>
              <div
                className={`check-btn ${isSelected ? 'checked' : ''}`}
                aria-hidden="true"
              >
                {isSelected && <Check size={14} strokeWidth={3} />}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

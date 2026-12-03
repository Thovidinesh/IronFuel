import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, LogIn, LogOut, RotateCcw, User } from 'lucide-react'
import { updateProfileApi } from '../services/api'

const GOAL_OPTIONS = [
  'Lean Strength',
  'Muscle Gain',
  'Fat Loss',
  'Athletic Endurance',
  'General Fitness',
]

const WORKOUT_PLACE_OPTIONS = ['Going to Gym', 'Home Workout']

export default function ProfileMenu({
  initials,
  userProfile,
  authUser,
  authToken,
  goals,
  onSaveProfile,
  onResetDefaults,
  onSignOut,
}) {
  const [open, setOpen] = useState(false)
  const [draftName, setDraftName] = useState(userProfile.name || 'Athlete')
  const [draftGoal, setDraftGoal] = useState(userProfile.goal || 'Lean Strength')
  const [draftWorkoutPlace, setDraftWorkoutPlace] = useState(
    userProfile.workoutPlace || 'Going to Gym'
  )
  const [saving, setSaving] = useState(false)
  const [savedMsg, setSavedMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const wrapRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined

    const handlePointerDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const handleToggleOpen = () => {
    setOpen((prev) => {
      const next = !prev
      if (next) {
        setDraftName(userProfile.name || 'Athlete')
        setDraftGoal(userProfile.goal || 'Lean Strength')
        setDraftWorkoutPlace(userProfile.workoutPlace || 'Going to Gym')
        setSavedMsg('')
        setErrorMsg('')
      }
      return next
    })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const cleanName = draftName.trim()
    if (cleanName.length < 2) {
      setErrorMsg('Name must be at least 2 characters.')
      return
    }

    setErrorMsg('')
    setSavedMsg('')
    setSaving(true)
    try {
      if (authToken) {
        const res = await updateProfileApi(authToken, {
          name: cleanName,
          goal: draftGoal,
          workoutPlace: draftWorkoutPlace,
        })
        onSaveProfile({
          name: res.user.name,
          goal: res.user.goal,
          workoutPlace: res.user.workoutPlace || draftWorkoutPlace,
        })
      } else {
        onSaveProfile({
          name: cleanName,
          goal: draftGoal,
          workoutPlace: draftWorkoutPlace,
        })
      }
      setSavedMsg('Saved')
    } catch (err) {
      setErrorMsg(err.message || 'Could not update profile.')
    } finally {
      setSaving(false)
    }
  }

  // Ensure any custom goal string still renders cleanly in the select
  const selectOptions = GOAL_OPTIONS.includes(draftGoal)
    ? GOAL_OPTIONS
    : [draftGoal, ...GOAL_OPTIONS]

  return (
    <div className="profile-menu-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`profile-trigger ${open ? 'open' : ''}`}
        onClick={handleToggleOpen}
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Account & Profile"
      >
        <span className="avatar-badge-inner">{initials}</span>
        <ChevronDown size={14} className="profile-caret" />
      </button>

      {open && (
        <div className="profile-popover" role="dialog" aria-label="Account details">
          <div className="profile-pop-header">
            <div className="profile-pop-avatar">{initials}</div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="profile-pop-name">{userProfile.name || 'Athlete'}</div>
              <div className="profile-pop-email">
                {authUser?.email || 'Local Demo Mode'}
              </div>
            </div>
            <span className={`pill ${authToken ? 'pill-emerald' : 'pill-orange'}`}>
              {authToken ? 'Signed In' : 'Demo'}
            </span>
          </div>

          <div className="profile-pop-meta">
            <span>
              <User size={12} /> {userProfile.goal || 'Lean Strength'} •{' '}
              {userProfile.workoutPlace || 'Going to Gym'}
            </span>
            <span>
              {goals.calories} kcal • {goals.protein}g P
            </span>
          </div>

          <form onSubmit={handleSubmit} className="profile-pop-form">
            <label className="auth-field">
              <span>Display name</span>
              <input
                className="input"
                type="text"
                value={draftName}
                onChange={(e) => {
                  setDraftName(e.target.value)
                  setSavedMsg('')
                }}
                placeholder="Your name"
                required
              />
            </label>

            <label className="auth-field">
              <span>Fitness goal</span>
              <select
                className="input"
                value={draftGoal}
                onChange={(e) => {
                  setDraftGoal(e.target.value)
                  setSavedMsg('')
                }}
              >
                {selectOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>

            <label className="auth-field">
              <span>Workout location</span>
              <select
                className="input"
                value={draftWorkoutPlace}
                onChange={(e) => {
                  setDraftWorkoutPlace(e.target.value)
                  setSavedMsg('')
                }}
              >
                {WORKOUT_PLACE_OPTIONS.map((place) => (
                  <option key={place} value={place}>
                    {place}
                  </option>
                ))}
              </select>
            </label>

            {errorMsg && (
              <div className="stat-sub" style={{ color: 'var(--rose)', fontSize: '0.78rem' }}>
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', padding: '9px 14px' }}
              disabled={saving}
            >
              {saving ? (
                'Saving...'
              ) : savedMsg ? (
                <>
                  <Check size={15} /> Profile Updated
                </>
              ) : (
                'Save Changes'
              )}
            </button>
          </form>

          <div className="profile-pop-footer">
            <button
              type="button"
              className="profile-menu-item"
              onClick={() => {
                onResetDefaults()
                setOpen(false)
              }}
            >
              <RotateCcw size={14} /> Clear workout &amp; diet logs
            </button>
            <button
              type="button"
              className="profile-menu-item danger"
              onClick={() => {
                setOpen(false)
                onSignOut()
              }}
            >
              {authToken ? <LogOut size={14} /> : <LogIn size={14} />}
              {authToken ? 'Sign Out' : 'Sign In / Create Account'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

import { useState } from 'react'
import { Plus, Eye, EyeOff, Sun, Moon, ArrowRight, ShieldCheck, Dumbbell, Flame } from 'lucide-react'
import { loginUser, registerUser } from '../services/api'

const GOALS = ['Lean Strength', 'Muscle Gain', 'Fat Loss', 'Athletic Endurance']
const WORKOUT_PLACES = ['Going to Gym', 'Home Workout']

export default function AuthPage({
  theme,
  onToggleTheme,
  onAuthSuccess,
  onContinueDemo,
  externalError = '',
  onClearExternalError,
}) {
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [goal, setGoal] = useState('Lean Strength')
  const [workoutPlace, setWorkoutPlace] = useState('Going to Gym')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [suggestRegister, setSuggestRegister] = useState(false)

  const visibleError = error || externalError

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuggestRegister(false)
    if (onClearExternalError) onClearExternalError()

    if (mode === 'register' && name.trim().length < 2) {
      setError('Please enter your name (at least 2 characters).')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.')
      return
    }

    setLoading(true)
    try {
      const result =
        mode === 'register'
          ? await registerUser({
              name: name.trim(),
              email: email.trim(),
              password,
              goal,
              workoutPlace,
            })
          : await loginUser({ email: email.trim(), password })

      onAuthSuccess(result)
    } catch (err) {
      if (mode === 'login' && (err.code === 'USER_NOT_FOUND' || err.status === 404)) {
        setSuggestRegister(true)
        setError(err.message || 'User not found. Please register to create an account.')
      } else {
        setError(err.message || 'Authentication failed.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-viewport">
      <div className="auth-shell">
        <div className="auth-topbar">
          <div className="brand-lockup" style={{ cursor: 'default' }}>
            <span className="brand-mark">
              <Plus size={19} strokeWidth={3} />
            </span>
            <span className="brand-name">IronFuel</span>
          </div>

          <button
            type="button"
            className="theme-toggle"
            onClick={onToggleTheme}
            aria-label="Toggle dark and light theme"
          >
            {theme === 'dark' ? <Sun size={15} color="var(--orange)" /> : <Moon size={15} color="var(--blue)" />}
            {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
          </button>
        </div>

        <div className="auth-grid">
          <section className="auth-hero">
            <span className="auth-kicker">
              <ShieldCheck size={14} /> Personal Training &amp; Fuel Log
            </span>
            <h1>Show up. Log the work. Keep your promises.</h1>
            <p className="auth-hero-sub">
              Your daily workouts, protein targets, BMI report, and trainer check-ins—synced to your account.
            </p>

            <div className="auth-highlights">
              <div className="auth-highlight-item">
                <Dumbbell size={18} />
                <div>
                  <strong>Structured Weekly Split</strong>
                  <span>Track sets, reps, weights, and rest timers without clutter.</span>
                </div>
              </div>
              <div className="auth-highlight-item">
                <Flame size={18} />
                <div>
                  <strong>Fuel &amp; Macro Accountability</strong>
                  <span>See calories, protein gaps, and what to eat next at a glance.</span>
                </div>
              </div>
            </div>
          </section>

          <section className="auth-card">
            <div className="auth-mode-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                className={`auth-mode-tab ${mode === 'login' ? 'active' : ''}`}
                onClick={() => {
                  setMode('login')
                  setError('')
                  setSuggestRegister(false)
                  if (onClearExternalError) onClearExternalError()
                }}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                className={`auth-mode-tab ${mode === 'register' ? 'active' : ''}`}
                onClick={() => {
                  setMode('register')
                  setError('')
                  setSuggestRegister(false)
                  if (onClearExternalError) onClearExternalError()
                }}
              >
                Create Account
              </button>
            </div>

            <div style={{ marginBottom: 16 }}>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 800 }}>
                {mode === 'login' ? 'Welcome back.' : 'Start your baseline.'}
              </h2>
              <p className="stat-sub" style={{ marginTop: 3 }}>
                {mode === 'login'
                  ? 'Sign in to load your workouts and daily nutrition targets.'
                  : 'Create an account secured with bcrypt & JWT.'}
              </p>
            </div>

            {visibleError && (
              <div
                className="notice-banner notice-warn"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <span>{visibleError}</span>
                {suggestRegister && mode === 'login' && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ padding: '5px 12px', fontSize: '0.78rem' }}
                    onClick={() => {
                      setMode('register')
                      setError('')
                      setSuggestRegister(false)
                    }}
                  >
                    Register Now <ArrowRight size={13} />
                  </button>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} className="auth-form">
              {mode === 'register' && (
                <label className="auth-field">
                  <span>Full name</span>
                  <input
                    className="input"
                    type="text"
                    placeholder="e.g., Arjun Kumar"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </label>
              )}

              <label className="auth-field">
                <span>Email address</span>
                <input
                  className="input"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </label>

              <label className="auth-field">
                <span>Password</span>
                <div className="password-wrap">
                  <input
                    className="input"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="At least 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={8}
                    required
                  />
                  <button
                    type="button"
                    className="password-eye"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>

              {mode === 'register' && (
                <>
                  <label className="auth-field">
                    <span>Primary goal</span>
                    <select className="input" value={goal} onChange={(e) => setGoal(e.target.value)}>
                      {GOALS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="auth-field">
                    <span>Workout location</span>
                    <select
                      className="input"
                      value={workoutPlace}
                      onChange={(e) => setWorkoutPlace(e.target.value)}
                    >
                      {WORKOUT_PLACES.map((place) => (
                        <option key={place} value={place}>
                          {place}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              )}

              <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: 4 }} disabled={loading}>
                {loading
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Sign In to IronFuel'
                  : 'Create Account'}
                {!loading && <ArrowRight size={16} />}
              </button>
            </form>

            <div className="auth-divider">
              <span>or</span>
            </div>

            <button type="button" className="btn btn-ghost" style={{ width: '100%' }} onClick={onContinueDemo}>
              Preview Dashboard (Local Demo Mode)
            </button>
          </section>
        </div>
      </div>
    </div>
  )
}

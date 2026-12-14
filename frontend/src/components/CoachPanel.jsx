import { useEffect, useRef, useState } from 'react'
import { Check, Send, Sparkles, MessageSquare, Trash2 } from 'lucide-react'
import { COACHES, getCoachBriefing } from '../data/coaches'
import { askAiCoachApi, generateAiPlanApi } from '../services/api'
import FormattedReply from './FormattedReply'

const QUICK_PROMPTS = [
  "Build today's workout for me",
  'What should I eat next to hit my protein?',
  'Am I on track this week?',
]

export default function CoachPanel({
  selectedCoachId,
  onSelectCoach,
  stats,
  authToken,
  userProfile,
  aiContext,
}) {
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(false)
  const [aiError, setAiError] = useState('')
  const endRef = useRef(null)

  const activeCoach = COACHES.find((c) => c.id === selectedCoachId) || COACHES[0]
  const liveBriefing = getCoachBriefing(activeCoach.id, stats)

  useEffect(() => {
    if (messages.length > 0 && endRef.current) {
      endRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }, [messages, loading])

  const sendQuestion = async (rawText) => {
    const text = rawText.trim()
    if (!text || loading) return
    if (!authToken) {
      setAiError('Sign in to chat with your AI trainer using your saved profile.')
      return
    }

    setAiError('')
    const nextMessages = [...messages, { role: 'user', content: text }]
    setMessages(nextMessages)
    setQuestion('')
    setLoading(true)

    try {
      const historyPayload = messages.map((m) => ({ role: m.role, content: m.content }))
      const data = await askAiCoachApi(authToken, {
        message: text,
        coachId: selectedCoachId,
        context: aiContext,
        history: historyPayload,
      })
      setMessages([
        ...nextMessages,
        {
          role: 'assistant',
          content: data.reply,
          coachId: selectedCoachId,
          contextUsed: data.context_used !== false,
          guardrailBlocked: Boolean(data.guardrail_blocked),
          securityRule: data.security_rule || null,
        },
      ])
    } catch (err) {
      setAiError(err.message || 'Unable to get a response right now.')
    } finally {
      setLoading(false)
    }
  }

  const handleGeneratePlan = async () => {
    if (loading) return
    if (!authToken) {
      setAiError('Sign in to generate a personalized plan with your saved profile.')
      return
    }

    setAiError('')
    const userLabel = `Generate a ${aiContext?.workout?.focus || 'daily'} plan (${userProfile?.workoutPlace || 'Going to Gym'}).`
    const nextMessages = [...messages, { role: 'user', content: userLabel }]
    setMessages(nextMessages)
    setLoading(true)

    try {
      const data = await generateAiPlanApi(authToken, {
        coachId: selectedCoachId,
        focus: aiContext?.workout?.focus || '',
        context: aiContext,
      })
      setMessages([
        ...nextMessages,
        { role: 'assistant', content: data.plan, coachId: selectedCoachId },
      ])
    } catch (err) {
      setAiError(err.message || 'Unable to generate a plan right now.')
    } finally {
      setLoading(false)
    }
  }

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

      <div className="coach-stack" style={{ marginBottom: 18 }}>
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

      {/* AI Coach Chat Panel */}
      <div className="card ai-chat-card">
        <div className="card-header" style={{ flexWrap: 'wrap' }}>
          <div>
            <h3 className="card-title" style={{ fontSize: '1.12rem' }}>
              <MessageSquare size={18} color="var(--orange)" /> Talk to {activeCoach.name}
            </h3>
            <p className="stat-sub" style={{ marginTop: 3 }}>
              Tailored to your saved profile: <strong>{userProfile?.goal || 'Lean Strength'}</strong> •{' '}
              <strong>{userProfile?.workoutPlace || 'Going to Gym'}</strong>
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {messages.length > 0 && (
              <button
                type="button"
                className="btn btn-ghost"
                style={{ padding: '8px 12px' }}
                onClick={() => {
                  setMessages([])
                  setAiError('')
                }}
                disabled={loading}
              >
                <Trash2 size={14} /> Clear
              </button>
            )}
            <button
              type="button"
              className="btn btn-blue"
              onClick={handleGeneratePlan}
              disabled={loading}
            >
              <Sparkles size={15} /> Generate Today&apos;s Plan
            </button>
          </div>
        </div>

        <div className="ai-prompt-chips">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              className="ai-chip-btn"
              onClick={() => sendQuestion(prompt)}
              disabled={loading}
            >
              {prompt}
            </button>
          ))}
        </div>

        {aiError && <div className="notice-banner notice-warn" style={{ marginTop: 12 }}>{aiError}</div>}

        {messages.length > 0 && (
          <div className="ai-chat-messages">
            {messages.map((msg, idx) => {
              if (msg.role === 'user') {
                return (
                  <div key={idx} className="ai-bubble user">
                    <div className="ai-bubble-author">{userProfile?.name || 'You'}</div>
                    <div className="ai-user-text">{msg.content}</div>
                  </div>
                )
              }
              const msgCoach = COACHES.find((c) => c.id === msg.coachId) || activeCoach
              return (
                <div key={idx} className="ai-bubble assistant">
                  <div className="ai-assistant-head">
                    <img
                      src={msgCoach.avatar}
                      alt={msgCoach.name}
                      className="ai-assistant-avatar"
                    />
                    <div>
                      <div className="ai-bubble-author" style={{ marginBottom: 0 }}>
                        {msgCoach.name}
                      </div>
                      <span className="stat-sub" style={{ fontSize: '0.74rem' }}>
                        {msg.securityRule
                          ? 'OWASP Prompt-Injection Guardrail • Context Excluded'
                          : msg.guardrailBlocked
                          ? 'Fitness-Only Guardrail • Context Excluded'
                          : msg.contextUsed === false
                          ? 'General Trainer Prompt • Context Not Attached'
                          : `${userProfile?.goal || 'Lean Strength'} • ${userProfile?.workoutPlace || 'Going to Gym'}`}
                      </span>
                    </div>
                  </div>
                  <FormattedReply content={msg.content} />
                </div>
              )
            })}
            {loading && (
              <div className="ai-bubble assistant">
                <div className="ai-assistant-head">
                  <img
                    src={activeCoach.avatar}
                    alt={activeCoach.name}
                    className="ai-assistant-avatar"
                  />
                  <div className="ai-bubble-author" style={{ marginBottom: 0 }}>
                    {activeCoach.name}
                  </div>
                </div>
                <p className="ai-reply-p" style={{ color: 'var(--text-muted)' }}>
                  Putting your response together...
                </p>
              </div>
            )}
            <div ref={endRef} />
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault()
            sendQuestion(question)
          }}
          className="ai-chat-form"
        >
          <input
            className="input ai-chat-input"
            type="text"
            placeholder={`Ask ${activeCoach.name} about workouts, substitutions, or meals...`}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            disabled={loading}
          />
          <button type="submit" className="btn btn-primary" disabled={loading || !question.trim()}>
            <Send size={15} /> {loading ? 'Sending...' : 'Ask'}
          </button>
        </form>
      </div>
    </div>
  )
}

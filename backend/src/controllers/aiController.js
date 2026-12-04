const env = require('../config/env')
const { prisma } = require('../config/prisma')

const AI_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  goal: true,
  workoutPlace: true,
  calorieGoal: true,
  proteinGoal: true,
  carbsGoal: true,
  fatGoal: true,
}

async function forwardToAiService(endpoint, payload) {
  let response
  try {
    response = await fetch(`${env.aiServiceUrl}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(45000),
    })
  } catch (err) {
    const error = new Error(`Python AI service unreachable at ${env.aiServiceUrl}: ${err.message}`)
    error.status = 503
    throw error
  }

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const detail = data?.detail || data?.error || `HTTP ${response.status}`
    const error = new Error(`AI service error (${response.status}): ${detail}`)
    error.status = 502
    throw error
  }

  return data
}

async function loadUserContext(userId, incomingContext = {}) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: AI_USER_SELECT,
  })
  if (!user) return { user: null, context: incomingContext }

  let latestInBody = null
  try {
    latestInBody = await prisma.inBodyReport.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        testDate: true,
        weightKg: true,
        smm: true,
        pbf: true,
        bmi: true,
        inBodyScore: true,
        visceralFatLevel: true,
        fatFreeMass: true,
        bmr: true,
        recommendedCalories: true,
        fatControl: true,
        muscleControl: true,
        waistHipRatio: true,
      },
    })
  } catch {
    // Non-fatal if InBody table has not been migrated yet
  }

  return {
    user,
    context: {
      ...incomingContext,
      ...(latestInBody ? { inbody: latestInBody } : {}),
    },
  }
}

async function askCoach(req, res, next) {
  try {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : ''
    const coachId = typeof req.body?.coachId === 'string' ? req.body.coachId : 'strict'
    const rawContext = req.body?.context && typeof req.body.context === 'object' ? req.body.context : {}
    const history = Array.isArray(req.body?.history) ? req.body.history : []

    if (!message) {
      return res.status(400).json({ error: 'Please enter a question for your trainer.' })
    }

    const { user, context } = await loadUserContext(req.user.userId, rawContext)
    if (!user) {
      return res.status(404).json({ error: 'User account not found.' })
    }

    const result = await forwardToAiService('/ai/coach', {
      message,
      coach_id: coachId,
      user,
      context,
      history,
    })

    return res.json(result)
  } catch (err) {
    return next(err)
  }
}

async function generatePlan(req, res, next) {
  try {
    const coachId = typeof req.body?.coachId === 'string' ? req.body.coachId : 'strict'
    const focus = typeof req.body?.focus === 'string' ? req.body.focus.trim() : ''
    const rawContext = req.body?.context && typeof req.body.context === 'object' ? req.body.context : {}

    const { user, context } = await loadUserContext(req.user.userId, rawContext)
    if (!user) {
      return res.status(404).json({ error: 'User account not found.' })
    }

    const result = await forwardToAiService('/ai/plan', {
      coach_id: coachId,
      focus,
      user,
      context,
    })

    return res.json(result)
  } catch (err) {
    return next(err)
  }
}

module.exports = { askCoach, generatePlan }

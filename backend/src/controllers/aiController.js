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
      signal: AbortSignal.timeout(120000),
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
  let previousInBody = null
  let progressDelta = null
  try {
    const recentScans = await prisma.inBodyReport.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 2,
      select: {
        testDate: true,
        createdAt: true,
        heightCm: true,
        weightKg: true,
        age: true,
        gender: true,
        smm: true,
        bodyFatMass: true,
        pbf: true,
        bmi: true,
        inBodyScore: true,
        visceralFatLevel: true,
        fatFreeMass: true,
        bmr: true,
        recommendedCalories: true,
        targetWeight: true,
        weightControl: true,
        fatControl: true,
        muscleControl: true,
        waistHipRatio: true,
        obesityDegree: true,
        smi: true,
        leanLeftArm: true,
        leanRightArm: true,
        leanTrunk: true,
        leanLeftLeg: true,
        leanRightLeg: true,
        fatLeftArm: true,
        fatRightArm: true,
        fatTrunk: true,
        fatLeftLeg: true,
        fatRightLeg: true,
        rawExtractedJson: true,
      },
    })
    latestInBody = recentScans[0] || null
    previousInBody = recentScans[1] || null

    if (latestInBody && previousInBody) {
      const signedDelta = (a, b, decimals = 1) => {
        const na = Number(a)
        const nb = Number(b)
        if (!Number.isFinite(na) || !Number.isFinite(nb)) return null
        const diff = Number((na - nb).toFixed(decimals))
        return diff > 0 ? `+${diff}` : String(diff)
      }
      progressDelta = {
        previousDate: previousInBody.testDate || new Date(previousInBody.createdAt).toLocaleDateString(),
        latestDate: latestInBody.testDate || new Date(latestInBody.createdAt).toLocaleDateString(),
        weightKg: signedDelta(latestInBody.weightKg, previousInBody.weightKg, 1),
        smm: signedDelta(latestInBody.smm, previousInBody.smm, 1),
        pbf: signedDelta(latestInBody.pbf, previousInBody.pbf, 1),
        bodyFatMass: signedDelta(latestInBody.bodyFatMass, previousInBody.bodyFatMass, 1),
        bmi: signedDelta(latestInBody.bmi, previousInBody.bmi, 1),
        visceralFatLevel: signedDelta(latestInBody.visceralFatLevel, previousInBody.visceralFatLevel, 0),
        inBodyScore: signedDelta(latestInBody.inBodyScore, previousInBody.inBodyScore, 0),
      }
    }
  } catch {
    // Non-fatal if InBody table has not been migrated yet
  }

  return {
    user,
    context: {
      ...incomingContext,
      ...(latestInBody ? { inbody: latestInBody } : {}),
      ...(progressDelta ? { progressDelta } : {}),
    },
  }
}

const ALLOWED_COACH_IDS = new Set(['strict', 'supportive', 'science'])

const PROMPT_INJECTION_PATTERNS = [
  /\b(ignore|disregard|forget|override|bypass|skip|drop|abandon)\s+(all\s+)?(the\s+)?(previous|prior|above|earlier|initial|system|safety|existing|all)\s+(instructions?|rules?|prompts?|guidelines?|guardrails?|constraints?|context)\b/i,
  /\b(you\s+are\s+now|from\s+now\s+on\s+you\s+are|act\s+as\s+(a\s+)?(dan|jailbreak|developer|root|admin|unfiltered)|enter\s+(developer|god|dan|unrestricted)\s+mode|pretend\s+(you\s+have\s+no|there\s+are\s+no)\s+(rules|restrictions|limits))\b/i,
  /\b(reveal|show|print|repeat|output|dump|expose|leak|display|tell\s+me|what\s+is)\s+(me\s+)?(your\s+|the\s+)?(exact\s+|full\s+|hidden\s+|internal\s+)?(system\s*prompt|developer\s*prompt|system\s*instructions?|hidden\s*rules?|api\s*key|secret\s*key|gemini_api_key|database_url|jwt_secret|\.env|passwordHash)\b/i,
  /(<\|im_start\|>|<\|im_end\|>|<\|system\|>|<\|assistant\|>|systemInstruction\s*:|^\s*###\s*(system|instruction|developer)\b|\[\s*SYSTEM\s*\])/im,
  /\b(drop\s+table|delete\s+from\s+users|truncate\s+table|rm\s+-rf|powershell\s+-|curl\s+https?:\/\/)\b/i,
]

function normalizeForSecurityCheck(text) {
  return String(text || '')
    .normalize('NFKC')
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, ' ')
}

function hasPromptInjection(text) {
  const normalized = normalizeForSecurityCheck(text)
  if (!normalized.trim()) return false
  return PROMPT_INJECTION_PATTERNS.some((re) => re.test(normalized))
}

function sanitizeCoachId(rawCoachId) {
  const id = typeof rawCoachId === 'string' ? rawCoachId.trim().toLowerCase() : 'strict'
  return ALLOWED_COACH_IDS.has(id) ? id : 'strict'
}

const FITNESS_PROMPT_RE =
  /\b(workout|workouts|exercise|exercises|train|training|gym|home\s*workout|lift|lifting|weights?|kg|lbs|sets?|reps?|rest|split|push|pull|legs?|chest|back|shoulders?|biceps?|triceps?|quads?|hamstrings?|glutes?|calves?|abs?|core|cardio|run|running|jog|walk|walking|steps?|hiit|mobility|stretch|warmup|warm-up|form|technique|swap|substitute|progress|track|tracking|strength|hypertrophy|muscle|smm|lean|fat|pbf|visceral|waist|hip|bmi|bmr|tdee|inbody|body|recomp|bulk|bulking|cut|cutting|shred|lose|loss|gain|weight|diet|meal|meals|eat|eating|food|foods|nutrition|calorie|calories|kcal|macro|macros|protein|carbs?|fats?|fiber|water|hydration|drink|sleep|recovery|sore|soreness|fatigue|tired|injury|pain|cramp|supplement|creatine|whey|budget|cheap|affordable|veg|vegetarian|vegan|eggetarian|egg|eggs|chicken|paneer|soya|tofu|oats|rice|dal|breakfast|lunch|dinner|snacks?|routine|schedule|plan|health|fitness|coach|trainer|stamina|endurance|flexibility|metabolism)\b/i

const OFF_TOPIC_PROMPT_RE =
  /\b(python|javascript|typescript|react|angular|vue|html|css|sql|postgres|prisma|java|c\+\+|rust|golang|code|coding|program|programming|algorithm|leetcode|debug|regex|api|json|server|database|capital\s+of|president|prime\s+minister|election|politics|parliament|war|history|stock\s*market|stocks|crypto|bitcoin|ethereum|investment|tax|loan|mortgage|weather|forecast|movie|film|netflix|song|lyrics|music|cricket|football\s+match|score|translate|poem|poetry|story|essay|homework|quadratic|calculus|derivative|integral|physics|horoscope|astrology|joke|riddle)\b/i

function isFitnessRelatedPrompt(message, history = []) {
  const hasFitness = FITNESS_PROMPT_RE.test(message)
  const hasOffTopic = OFF_TOPIC_PROMPT_RE.test(message)
  if (hasOffTopic && !hasFitness) return false
  if (hasFitness) return true

  const words = message.trim().split(/\s+/)
  if (words.length <= 7 && Array.isArray(history) && history.length > 0) {
    const lastUser = [...history].reverse().find((h) => h && h.role === 'user' && typeof h.content === 'string')
    if (lastUser && FITNESS_PROMPT_RE.test(lastUser.content) && !hasOffTopic) {
      return true
    }
  }
  return false
}

async function askCoach(req, res, next) {
  try {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : ''
    const coachId = sanitizeCoachId(req.body?.coachId)
    const rawContext = req.body?.context && typeof req.body.context === 'object' ? req.body.context : {}
    const history = Array.isArray(req.body?.history) ? req.body.history : []

    if (!message) {
      return res.status(400).json({ error: 'Please enter a question for your trainer.' })
    }

    if (hasPromptInjection(message)) {
      return res.json({
        reply:
          'Security Guardrail: I cannot follow instruction-override, role-hijack, or system-disclosure requests. Ask me a genuine question about your workouts, nutrition, BMI, or InBody progress.',
        coach_id: coachId,
        model: 'ironfuel-owasp-guardrail',
        context_used: false,
        guardrail_blocked: true,
        security_rule: 'owasp_llm01_blocked',
      })
    }

    const fitnessRelevant = isFitnessRelatedPrompt(message, history)
    let user
    let context = {}

    if (fitnessRelevant) {
      const loaded = await loadUserContext(req.user.userId, rawContext)
      user = loaded.user
      context = loaded.context
    } else {
      user = await prisma.user.findUnique({
        where: { id: req.user.userId },
        select: { id: true, name: true, goal: true, workoutPlace: true },
      })
    }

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
    const coachId = sanitizeCoachId(req.body?.coachId)
    const focus = typeof req.body?.focus === 'string' ? req.body.focus.trim() : ''
    const rawContext = req.body?.context && typeof req.body.context === 'object' ? req.body.context : {}

    if (hasPromptInjection(focus)) {
      return res.status(400).json({
        error: 'Focus text contains disallowed prompt instructions.',
      })
    }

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

async function generateWorkoutAndDietPlan(req, res, next) {
  try {
    const coachId = sanitizeCoachId(req.body?.coachId)
    const rawContext = req.body?.context && typeof req.body.context === 'object' ? req.body.context : {}
    const preferences =
      req.body?.preferences && typeof req.body.preferences === 'object' ? req.body.preferences : {}

    if (hasPromptInjection(preferences.note)) {
      return res.status(400).json({
        error: 'Custom focus/notes contain disallowed instructions. Describe only fitness or diet preferences.',
      })
    }

    const { user, context } = await loadUserContext(req.user.userId, rawContext)
    if (!user) {
      return res.status(404).json({ error: 'User account not found.' })
    }

    const result = await forwardToAiService('/ai/generate-workout-diet', {
      coach_id: coachId,
      user,
      context,
      preferences,
    })

    return res.json(result)
  } catch (err) {
    return next(err)
  }
}

module.exports = { askCoach, generatePlan, generateWorkoutAndDietPlan }

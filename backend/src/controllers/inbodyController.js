const env = require('../config/env')
const { prisma } = require('../config/prisma')

const FLOAT_FIELDS = [
  'heightCm',
  'weightKg',
  'totalBodyWater',
  'proteinMass',
  'minerals',
  'bodyFatMass',
  'smm',
  'bmi',
  'pbf',
  'targetWeight',
  'weightControl',
  'fatControl',
  'muscleControl',
  'waistHipRatio',
  'fatFreeMass',
  'obesityDegree',
  'smi',
  'leanLeftArm',
  'leanRightArm',
  'leanTrunk',
  'leanLeftLeg',
  'leanRightLeg',
  'fatLeftArm',
  'fatRightArm',
  'fatTrunk',
  'fatLeftLeg',
  'fatRightLeg',
]

const INT_FIELDS = ['age', 'inBodyScore', 'visceralFatLevel', 'bmr', 'recommendedCalories']

function cleanSafeLabel(value, maxLen = 60) {
  if (typeof value !== 'string') return null
  const cleaned = value
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\x00-\x1F\x7F]/g, '')
    .replace(/<\/?[^>]+(>|$)/g, '')
    .trim()
  if (!cleaned) return null
  return cleaned.slice(0, maxLen)
}

function sanitizeReportPayload(body = {}) {
  const data = {
    testDate: cleanSafeLabel(body.testDate, 48),
    deviceModel: cleanSafeLabel(body.deviceModel, 48),
    gender: cleanSafeLabel(body.gender, 20),
    source: cleanSafeLabel(body.source, 32) || 'inbody_ocr',
  }

  for (const field of FLOAT_FIELDS) {
    const val = body[field]
    if (val !== undefined && val !== null && val !== '') {
      const normalized = typeof val === 'string' ? val.replace(/\s+/g, '') : val
      const parsed = Number(normalized)
      if (Number.isFinite(parsed)) data[field] = parsed
    }
  }

  for (const field of INT_FIELDS) {
    const val = body[field]
    if (val !== undefined && val !== null && val !== '') {
      const parsed = Math.round(Number(val))
      if (Number.isFinite(parsed)) data[field] = parsed
    }
  }

  if (body.rawExtractedJson && typeof body.rawExtractedJson === 'object') {
    data.rawExtractedJson = body.rawExtractedJson
  }

  return data
}

async function extractInBody(req, res, next) {
  try {
    const imageBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64 : ''
    const fileName = typeof req.body?.fileName === 'string' ? req.body.fileName : 'inbody.jpg'

    if (!imageBase64) {
      return res.status(400).json({ error: 'Please select an InBody report image to extract.' })
    }

    let response
    try {
      response = await fetch(`${env.aiServiceUrl}/ocr/inbody`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_base64: imageBase64, file_name: fileName }),
        signal: AbortSignal.timeout(45000),
      })
    } catch (err) {
      const error = new Error(`Python OCR service unreachable at ${env.aiServiceUrl}: ${err.message}`)
      error.status = 503
      throw error
    }

    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      const detail = data?.detail || data?.error || `HTTP ${response.status}`
      const error = new Error(`OCR service error (${response.status}): ${detail}`)
      error.status = 502
      throw error
    }

    return res.json(data)
  } catch (err) {
    return next(err)
  }
}

async function saveInBodyReport(req, res, next) {
  try {
    if (!prisma.inBodyReport) {
      const err = new Error('InBodyReport Prisma model not generated. Run prisma migrate and prisma generate.')
      err.status = 503
      throw err
    }

    const data = sanitizeReportPayload(req.body)

    if (!data.weightKg && !data.bmi && !data.smm && !data.pbf) {
      return res.status(400).json({ error: 'Please provide at least weight, BMI, SMM, or PBF before saving.' })
    }

    const report = await prisma.inBodyReport.create({
      data: {
        ...data,
        userId: req.user.userId,
      },
    })

    return res.status(201).json({ report })
  } catch (err) {
    return next(err)
  }
}

async function listInBodyReports(req, res, next) {
  try {
    if (!prisma.inBodyReport) {
      console.warn('[Prisma Warning] prisma.inBodyReport is undefined. Run npm run prisma:migrate and npm run prisma:generate in backend/.')
      return res.json({ reports: [] })
    }

    const reports = await prisma.inBodyReport.findMany({
      where: { userId: req.user.userId },
      orderBy: { createdAt: 'desc' },
      take: 25,
    })
    return res.json({ reports })
  } catch (err) {
    return next(err)
  }
}

async function deleteInBodyReport(req, res, next) {
  try {
    if (!prisma.inBodyReport) {
      const err = new Error('InBodyReport Prisma model not generated. Run prisma migrate and prisma generate.')
      err.status = 503
      throw err
    }

    const reportId = Number(req.params.id)
    if (!Number.isInteger(reportId) || reportId <= 0) {
      return res.status(400).json({ error: 'Invalid report id.' })
    }

    const existing = await prisma.inBodyReport.findFirst({
      where: { id: reportId, userId: req.user.userId },
      select: { id: true },
    })

    if (!existing) {
      return res.status(404).json({ error: 'InBody report not found.' })
    }

    await prisma.inBodyReport.delete({ where: { id: reportId } })
    return res.json({ deletedId: reportId })
  } catch (err) {
    return next(err)
  }
}

module.exports = {
  extractInBody,
  saveInBodyReport,
  listInBodyReports,
  deleteInBodyReport,
}

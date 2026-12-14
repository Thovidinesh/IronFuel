const express = require('express')
const rateLimit = require('express-rate-limit')
const { askCoach, generatePlan, generateWorkoutAndDietPlan } = require('../controllers/aiController')
const { authenticateToken } = require('../middleware/auth')

const router = express.Router()

const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many AI requests. Please wait a few minutes and try again.' },
})

router.post('/coach', authenticateToken, aiLimiter, askCoach)
router.post('/plan', authenticateToken, aiLimiter, generatePlan)
router.post('/generate-workout-diet', authenticateToken, aiLimiter, generateWorkoutAndDietPlan)

module.exports = router

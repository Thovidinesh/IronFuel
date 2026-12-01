const express = require('express')
const rateLimit = require('express-rate-limit')
const { register, login, me, updateProfile } = require('../controllers/authController')
const { authenticateToken } = require('../middleware/auth')

const router = express.Router()

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please wait 15 minutes and try again.' },
})

router.post('/register', authLimiter, register)
router.post('/login', authLimiter, login)
router.get('/me', authenticateToken, me)
router.patch('/profile', authenticateToken, updateProfile)

module.exports = router

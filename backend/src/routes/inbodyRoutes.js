const express = require('express')
const rateLimit = require('express-rate-limit')
const {
  extractInBody,
  saveInBodyReport,
  listInBodyReports,
  deleteInBodyReport,
} = require('../controllers/inbodyController')
const { authenticateToken } = require('../middleware/auth')

const router = express.Router()

const ocrLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many scan requests. Please wait a few minutes and try again.' },
})

router.post('/extract', authenticateToken, ocrLimiter, extractInBody)
router.get('/', authenticateToken, listInBodyReports)
router.post('/', authenticateToken, saveInBodyReport)
router.delete('/:id', authenticateToken, deleteInBodyReport)

module.exports = router

const jwt = require('jsonwebtoken')
const env = require('../config/env')

function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization || ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null

  if (!token) {
    return res.status(401).json({ error: 'Authentication token required' })
  }

  try {
    req.user = jwt.verify(token, env.jwtSecret)
    return next()
  } catch {
    return res.status(403).json({ error: 'Invalid or expired token' })
  }
}

module.exports = { authenticateToken }

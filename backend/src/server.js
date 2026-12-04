const express = require('express')
const helmet = require('helmet')
const rateLimit = require('express-rate-limit')
const env = require('./config/env')
const { pool } = require('./config/db')
const authRoutes = require('./routes/authRoutes')
const aiRoutes = require('./routes/aiRoutes')
const inbodyRoutes = require('./routes/inbodyRoutes')
const { logBackendError } = require('./utils/logger')

const app = express()

// Security headers
app.use(helmet())

// CORS headers for the React frontend
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', env.corsOrigin)
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization')
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204)
  }
  return next()
})

// General API rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 150,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' },
})

app.use('/api', apiLimiter)
app.use(express.json({ limit: '12mb' }))

app.get('/api/health', async (_req, res) => {
  let database = 'not_configured'
  if (env.databaseUrl) {
    try {
      await pool.query('SELECT 1')
      database = 'connected'
    } catch {
      database = 'disconnected'
    }
  }

  res.json({
    status: 'ok',
    service: 'ironfuel-backend',
    database,
    timestamp: new Date().toISOString(),
  })
})

app.use('/api/auth', authRoutes)
app.use('/api/ai', aiRoutes)
app.use('/api/inbody', inbodyRoutes)

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found.' })
})

app.use((err, req, res, _next) => {
  logBackendError(err, req)

  const status = err.status || 500
  const rawMessage = typeof err.message === 'string' ? err.message : ''
  const clientMessage =
    status < 500 && rawMessage
      ? rawMessage
      : 'Something went wrong on our end. Please try again in a moment.'

  res.status(status).json({ error: clientMessage })
})

if (require.main === module) {
  app.listen(env.port, () => {
    console.log(`IronFuel backend running on http://localhost:${env.port}`)
  })
}

module.exports = app

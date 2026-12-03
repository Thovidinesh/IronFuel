const fs = require('node:fs')
const path = require('node:path')

const LOG_DIR = path.resolve(process.cwd(), 'logs')
const ERROR_LOG_FILE = path.join(LOG_DIR, 'errors.log')

function logBackendError(err, req) {
  const entry = {
    timestamp: new Date().toISOString(),
    method: req?.method || 'UNKNOWN',
    path: req?.originalUrl || req?.url || 'UNKNOWN',
    userId: req?.user?.userId || null,
    status: err?.status || 500,
    name: err?.name || 'Error',
    code: err?.code || null,
    message: err?.message || 'Unknown error',
    stack: err?.stack || '',
  }

  console.error(
    `\n[Backend Error] ${entry.timestamp} | ${entry.method} ${entry.path} | status=${entry.status} | code=${entry.code || 'none'}\n` +
      `Message: ${entry.message}\n` +
      `${entry.stack}\n`
  )

  try {
    fs.mkdirSync(LOG_DIR, { recursive: true })
    fs.appendFileSync(ERROR_LOG_FILE, `${JSON.stringify(entry)}\n`, 'utf8')
  } catch (logErr) {
    console.error('[Logger Warning] Failed to write to logs/errors.log:', logErr.message)
  }
}

module.exports = { logBackendError }

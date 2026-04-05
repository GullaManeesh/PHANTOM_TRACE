const axios = require('axios')

function sendLog(logType, payload = {}, req = null) {
  const apiKey = process.env.THREATSENSE_API_KEY
  const ingestUrl = process.env.THREATSENSE_INGEST_URL

  if (!apiKey || !ingestUrl) {
    return
  }

  const enrichedPayload = {
    ...payload,
    source_ip: req?.ip || req?.socket?.remoteAddress || '127.0.0.1',
    user_agent: req?.headers?.['user-agent'] || 'unknown',
    timestamp: new Date().toISOString(),
  }

  axios.post(ingestUrl, {
    log_type: logType,
    source: process.env.WEBSITE_NAME || 'EduTrack',
    payload: enrichedPayload,
  }, {
    headers: {
      'x-api-key': apiKey,
      'Content-Type': 'application/json',
    },
    timeout: 3000,
  }).catch((err) => {
    console.error('[ThreatSense] Log send failed:', err.message)
  })
}

module.exports = sendLog

const Client = require('../models/Client')

module.exports = async (req, res, next) => {
  const isIngestRoute = req.path.startsWith('/ingest-log') || req.path.startsWith('/splunk-alert')
  if (!isIngestRoute) return next()

  try {
    const apiKey = req.headers['x-api-key']

    if (apiKey) {
      const client = await Client.findOne({ api_key: apiKey })
      if (client) {
        req.ingestClient = client
        req.isKnownSource = true
      } else {
        // Invalid API key but still allow the log to be ingested as unknown source
        req.ingestClient = { _id: null, website_name: 'unknown_source' }
        req.isKnownSource = false
      }
    } else {
      // No API key - accept as unknown source
      req.ingestClient = { _id: null, website_name: 'unknown_source' }
      req.isKnownSource = false
    }

    next()
  } catch (err) {
    res.status(500).json({ error: 'API key validation failed' })
  }
}

const express = require('express')
const router = express.Router()
const Log = require('../models/Log')

router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 50, log_type, status, search } = req.query
    const query = { client_id: req.client._id }
    if (log_type && log_type !== 'all') query.log_type = log_type
    if (status === 'processed') query.processed = true
    if (status === 'pending') query.processed = false
    if (search) {
      query.$or = [
        { 'raw_payload.source_ip': { $regex: search, $options: 'i' } },
        { 'raw_payload.user_id':   { $regex: search, $options: 'i' } },
        { source:                  { $regex: search, $options: 'i' } },
      ]
    }
    const [logs, total] = await Promise.all([
      Log.find(query).sort({ timestamp: -1 }).skip((page - 1) * limit).limit(Number(limit)).lean(),
      Log.countDocuments(query),
    ])
    res.json({ logs, total, page: Number(page), pages: Math.ceil(total / limit) })
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch logs' })
  }
})

module.exports = router

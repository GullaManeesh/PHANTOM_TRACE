const express = require('express')
const router = express.Router()
const Alert = require('../models/Alert')
const Log = require('../models/Log')

router.get('/', async (req, res) => {
  try {
    const clientId = req.client._id
    const todayStart = new Date()
    todayStart.setHours(0, 0, 0, 0)

    const [critical, high, medium, low, logsToday, byHourRaw, byTypeRaw] = await Promise.all([
      Alert.countDocuments({ client_id: clientId, severity_label: 'CRITICAL' }),
      Alert.countDocuments({ client_id: clientId, severity_label: 'HIGH' }),
      Alert.countDocuments({ client_id: clientId, severity_label: 'MEDIUM' }),
      Alert.countDocuments({ client_id: clientId, severity_label: 'LOW' }),
      Log.countDocuments({ client_id: clientId, timestamp: { $gte: todayStart } }),
      Alert.aggregate([
        { $match: { client_id: clientId, created_at: { $gte: todayStart } } },
        { $group: { _id: { $hour: '$created_at' }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      Alert.aggregate([
        { $match: { client_id: clientId } },
        { $group: { _id: '$attack_classification', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 8 },
      ]),
    ])

    const alerts_by_hour = Array.from({ length: 24 }, (_, i) => {
      const found = byHourRaw.find(a => a._id === i)
      return { hour: `${String(i).padStart(2, '0')}:00`, count: found?.count || 0 }
    })

    res.json({
      counts: { critical, high, medium, low },
      logs_today: logsToday,
      agents_active: 5,
      alerts_by_hour,
      alerts_by_type: byTypeRaw.map(a => ({ type: a._id || 'Unknown', count: a.count })),
    })
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch stats' })
  }
})

module.exports = router

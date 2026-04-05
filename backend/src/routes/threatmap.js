const express = require('express')
const router = express.Router()
const Alert = require('../models/Alert')

router.get('/', async (req, res) => {
  try {
    const clientId = req.client._id
    const hoursMap = { '1h': 1, '6h': 6, '24h': 24, '7d': 168 }
    const hours = hoursMap[req.query.timerange] || 24
    const since = new Date(Date.now() - hours * 60 * 60 * 1000)

    const alerts = await Alert.find({
      client_id: clientId,
      created_at: { $gte: since },
      'geo.lat': { $exists: true },
    }).lean()

    const grouped = {}
    const severityOrder = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 }

    alerts.forEach(alert => {
      const key = alert.geo?.country || 'Unknown'
      if (!grouped[key]) {
        grouped[key] = {
          country: key, city: alert.geo?.city || '',
          lat: alert.geo?.lat, lon: alert.geo?.lon,
          alert_count: 0, top_severity: 'LOW', alert_ids: [],
        }
      }
      grouped[key].alert_count++
      grouped[key].alert_ids.push(alert._id)
      if ((severityOrder[alert.severity_label] || 0) > (severityOrder[grouped[key].top_severity] || 0)) {
        grouped[key].top_severity = alert.severity_label
      }
    })

    res.json({ locations: Object.values(grouped) })
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch threat map' })
  }
})

module.exports = router

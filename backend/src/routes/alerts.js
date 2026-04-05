const express = require('express')
const router = express.Router()
const Alert = require('../models/Alert')
const AgentFinding = require('../models/AgentFinding')

router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 20, severity_label, acknowledged, search } = req.query
    const query = { client_id: req.client._id }
    if (severity_label) query.severity_label = severity_label
    if (acknowledged !== undefined) query.acknowledged = acknowledged === 'true'
    if (search) {
      query.$or = [
        { attack_classification: { $regex: search, $options: 'i' } },
        { attack_narrative: { $regex: search, $options: 'i' } },
      ]
    }
    const [alerts, total] = await Promise.all([
      Alert.find(query).sort({ created_at: -1 }).skip((page - 1) * limit).limit(Number(limit)).lean(),
      Alert.countDocuments(query),
    ])
    res.json({ alerts, total, page: Number(page), pages: Math.ceil(total / limit) })
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch alerts' })
  }
})

router.get('/:id', async (req, res) => {
  try {
    const alert = await Alert.findOne({ _id: req.params.id, client_id: req.client._id }).lean()
    if (!alert) return res.status(404).json({ error: 'Alert not found' })
    const findings = await AgentFinding.find({ session_id: alert.session_id, client_id: req.client._id }).lean()
    res.json({ alert, findings })
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch alert' })
  }
})

router.patch('/:id/acknowledge', async (req, res) => {
  try {
    const alert = await Alert.findOneAndUpdate(
      { _id: req.params.id, client_id: req.client._id },
      { acknowledged: true, acknowledged_at: new Date() },
      { new: true }
    )
    if (!alert) return res.status(404).json({ error: 'Alert not found' })
    res.json({ success: true, alert })
  } catch (err) {
    res.status(500).json({ error: 'Failed to acknowledge' })
  }
})

module.exports = router

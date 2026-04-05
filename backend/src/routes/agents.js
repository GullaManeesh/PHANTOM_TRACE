const express = require('express')
const router = express.Router()
const AgentFinding = require('../models/AgentFinding')

router.get('/status', async (req, res) => {
  try {
    const clientId = req.client._id
    const agentNames = ['network_agent', 'auth_agent', 'behavioral_agent', 'orchestrator_agent', 'explainer_agent']

    const stats = await Promise.all(agentNames.map(async (name) => {
      const findings = await AgentFinding.find({ client_id: clientId, agent_name: name })
        .sort({ completed_at: -1 }).limit(50).lean()

      const withFlags = findings.filter(f => f.anomaly_flags?.length > 0)
      const avgConf = findings.length
        ? findings.reduce((s, f) => s + (f.confidence || 0), 0) / findings.length : 0

      const flagCounts = {}
      findings.forEach(f => (f.anomaly_flags || []).forEach(flag => {
        flagCounts[flag] = (flagCounts[flag] || 0) + 1
      }))
      const topFlag = Object.entries(flagCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null

      return {
        key: name,
        name: name.split('_').map(w => w[0].toUpperCase() + w.slice(1)).join(' '),
        status: findings.length > 0 ? 'active' : 'idle',
        findings_today: withFlags.length,
        avg_confidence: Math.round(avgConf * 100) / 100,
        top_flag: topFlag,
        last_active: findings[0]?.completed_at || null,
        avg_processing_ms: findings.length
          ? Math.round(findings.reduce((s, f) => s + (f.processing_ms || 0), 0) / findings.length)
          : 0,
      }
    }))

    res.json({ agents: stats })
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch agent status' })
  }
})

module.exports = router

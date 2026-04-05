const express = require('express')
const router = express.Router()
const Alert = require('../models/Alert')
const Log = require('../models/Log')
const AgentFinding = require('../models/AgentFinding')

const llmProvider = String(process.env.LLM_PROVIDER || 'groq').toLowerCase()
const groqApiKey = process.env.GROQ_API_KEY || ''
const groqModel = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile'

function writeSseData(res, text) {
  const normalized = String(text || '')
  const lines = normalized.split(/\r?\n/)
  for (const line of lines) {
    res.write(`data: ${line}\n`)
  }
  res.write('\n')
}

function buildFallbackResponse({ message, websiteName, currentAlertId, recentAlerts, recentLogs, recentFindings }) {
  const criticalAlerts = recentAlerts.filter((a) => a.severity_label === 'CRITICAL')
  const highAlerts = recentAlerts.filter((a) => a.severity_label === 'HIGH')
  const latestAlert = recentAlerts[0]
  const latestLog = recentLogs[0]

  const topFlags = {}
  for (const finding of recentFindings) {
    for (const flag of finding.anomaly_flags || []) {
      topFlags[flag] = (topFlags[flag] || 0) + 1
    }
  }
  const hottestFlags = Object.entries(topFlags)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([flag, count]) => `${flag} (${count})`)

  const lines = []
  lines.push(`Threat summary for ${websiteName}:`)
  lines.push(`- Recent alerts: ${recentAlerts.length} total (${criticalAlerts.length} critical, ${highAlerts.length} high).`)

  if (currentAlertId) {
    const focused = recentAlerts.find((a) => String(a._id) === String(currentAlertId))
    if (focused) {
      lines.push(`- Focus ALERT-${focused._id}: ${focused.attack_classification} [${focused.severity_label} ${focused.severity_score}].`)
    } else {
      lines.push(`- Focus ALERT-${currentAlertId}: not found in the most recent dataset.`)
    }
  }

  if (latestAlert) {
    lines.push(`- Latest alert: ALERT-${latestAlert._id} (${latestAlert.attack_classification}, ${latestAlert.severity_label}).`)
  }

  if (latestLog) {
    lines.push(`- Latest log: ${latestLog.log_type} from ${latestLog.source} at ${new Date(latestLog.timestamp).toISOString()}.`)
  }

  if (hottestFlags.length) {
    lines.push(`- Top anomaly flags: ${hottestFlags.join(', ')}.`)
  }

  lines.push('Immediate actions: isolate suspicious sessions/IPs, force password resets for impacted users, and validate MFA + least privilege for admin endpoints.')
  lines.push(`Question received: "${message}"`)
  lines.push(`Primary AI provider (${llmProvider}) is currently unavailable, so this is a deterministic fallback summary from live backend data.`)

  return lines.join('\n')
}

async function generateGroqReply({ message, conversationHistory, systemPrompt }) {
  if (!groqApiKey) {
    throw new Error('GROQ_API_KEY is not configured')
  }

  const payload = {
    model: groqModel,
    temperature: 0.2,
    messages: [
      { role: 'system', content: systemPrompt },
      ...conversationHistory
        .filter((item) => item?.role === 'assistant' || item?.role === 'user')
        .map((item) => ({ role: item.role, content: String(item.content || '') })),
      { role: 'user', content: String(message || '') },
    ],
  }

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${groqApiKey}`,
    },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    const body = await response.text().catch(() => '')
    throw new Error(`Groq API error ${response.status}: ${body}`)
  }

  const data = await response.json()
  const text = data?.choices?.[0]?.message?.content || ''
  return String(text).trim()
}

router.post('/', async (req, res) => {
  try {
    const { message, conversation_history = [], current_alert_id } = req.body
    const clientId = req.client._id

    const [recentAlerts, recentLogs, recentFindings] = await Promise.all([
      Alert.find({ client_id: clientId }).sort({ created_at: -1 }).limit(20).lean(),
      Log.find({ client_id: clientId }).sort({ timestamp: -1 }).limit(50).lean(),
      AgentFinding.find({ client_id: clientId }).sort({ completed_at: -1 }).limit(30).lean(),
    ])

    const alertFocus = current_alert_id
      ? `\nThe analyst is currently viewing ALERT-${current_alert_id}. Prioritize this alert in your response.`
      : ''

    const systemPrompt = `You are PhantomTrace AI, a senior cybersecurity analyst assistant for ${req.client.website_name}.
You have real-time access to this website's threat detection data.${alertFocus}

INSTRUCTIONS:
- Reference specific alert IDs as ALERT-{id} (frontend auto-links them)
- Use exact IPs, usernames, timestamps from the data below
- Keep answers concise and actionable
- For CRITICAL threats: always lead with the immediate action required
- If data is not available, say so clearly — do not hallucinate

=== LIVE DATA FOR ${req.client.website_name.toUpperCase()} ===

RECENT ALERTS (last 20):
${JSON.stringify(recentAlerts, null, 2)}

RECENT LOGS (last 50):
${JSON.stringify(recentLogs, null, 2)}

AGENT FINDINGS (last 30):
${JSON.stringify(recentFindings, null, 2)}
`

    res.setHeader('Content-Type', 'text/event-stream')
    res.setHeader('Cache-Control', 'no-cache')
    res.setHeader('Connection', 'keep-alive')
    res.flushHeaders()

    try {
      const groqText = await generateGroqReply({
        message,
        conversationHistory: conversation_history,
        systemPrompt,
      })

      writeSseData(res, groqText || 'No response returned from Groq.')
      res.write('data: [DONE]\n\n')
      return res.end()
    } catch (groqErr) {
      const fallback = buildFallbackResponse({
        message,
        websiteName: req.client.website_name,
        currentAlertId: current_alert_id,
        recentAlerts,
        recentLogs,
        recentFindings,
      })

      console.error('[Chat Groq Fallback]', groqErr.message)
      writeSseData(res, fallback)
      res.write('data: [DONE]\n\n')
      res.end()
    }
  } catch (err) {
    console.error('[Chat]', err.message)
    if (!res.headersSent) {
      res.setHeader('Content-Type', 'text/event-stream')
      res.setHeader('Cache-Control', 'no-cache')
      res.setHeader('Connection', 'keep-alive')
      res.flushHeaders()
    }
    res.write('data: Sorry, I encountered an error. Please try again.\n\n')
    res.write('data: [DONE]\n\n')
    res.end()
  }
})

module.exports = router

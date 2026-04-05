const Queue = require('bull')
const Log = require('../models/Log')
const Alert = require('../models/Alert')
const AgentFinding = require('../models/AgentFinding')
const { runAlertAgentEngine } = require('../services/alertAgentEngine')

let queue = null
let ioRef = null

async function analyzeLog(log, session_id, client_id) {
  if (log.log_type === 'auth') {
    const payload = log.raw_payload || {}
    const isFailed = String(payload.status || '').toLowerCase() === 'failed'
    const isLogin = String(payload.event || '').toLowerCase() === 'login'

    if (!isFailed || !isLogin) {
      return {
        source: 'auth_passthrough',
        processing_ms: null,
        agent_findings: {},
        alert: null,
      }
    }

    const windowMinutes = 15
    const recentFailedCount = await Log.countDocuments({
      client_id,
      log_type: 'auth',
      'raw_payload.event': 'login',
      'raw_payload.status': 'failed',
      timestamp: { $gte: new Date(Date.now() - windowMinutes * 60 * 1000) },
    })

    const severity_score = recentFailedCount >= 25 ? 9.2 : recentFailedCount >= 10 ? 7.4 : recentFailedCount >= 5 ? 5.6 : 0
    if (severity_score <= 0) {
      return {
        source: 'auth_passthrough',
        processing_ms: null,
        agent_findings: {},
        alert: null,
      }
    }

    return {
      source: 'auth_bruteforce_detector',
      processing_ms: null,
      agent_findings: {
        auth_agent: {
          anomaly_flags: ['brute_force_login'],
          confidence: recentFailedCount >= 25 ? 0.96 : recentFailedCount >= 10 ? 0.9 : 0.8,
          severity: severity_score,
          context: {
            user_id: payload.user_id || 'unknown',
            source_ip: payload.source_ip || 'unknown',
            recent_failed_count: recentFailedCount,
            window_minutes: windowMinutes,
          },
        },
      },
      alert: {
        severity_label: severity_score >= 8.5 ? 'CRITICAL' : severity_score >= 6.5 ? 'HIGH' : 'MEDIUM',
        severity_score: Math.round(severity_score * 10) / 10,
        attack_classification: 'Brute Force Login Attempt',
        attack_narrative: `Detected ${recentFailedCount} failed login attempts within ${windowMinutes} minutes for ${payload.user_id || 'an account'} from ${payload.source_ip || 'an IP address'}.`,
        mitre_techniques: ['T1110'],
        recommended_actions: [
          'Lock or temporarily throttle the targeted account.',
          'Review source IP reputation and block if malicious.',
          'Force password reset if a successful login follows failures.',
          'Enable MFA and monitor for credential stuffing patterns.',
        ],
        affected_entities: [payload.user_id || 'unknown_user', payload.source_ip || 'unknown_ip'],
        timeline: [
          { at: new Date(), event: 'failed_login_detection', agent_source: 'auth_agent' },
        ],
        severity_breakdown: { auth: severity_score },
        geo: {},
      },
    }
  }

  if (log.log_type !== 'splunk_alert') {
    return {
      source: 'passthrough',
      processing_ms: null,
      agent_findings: {},
      alert: null,
    }
  }

  return runAlertAgentEngine({
    alertPayload: log.raw_payload || {},
    session_id,
    client_id,
  })
}

async function processLogJob(jobData, io) {
  const { log_id, client_id, session_id } = jobData

  const log = await Log.findById(log_id).lean()
  if (!log) throw new Error(`Log ${log_id} not found`)

  const analysis = await analyzeLog(log, session_id, client_id)
  const findingsMap = analysis.agent_findings || {}
  const processingMs = analysis.processing_ms || null

  for (const [agentName, finding] of Object.entries(findingsMap)) {
    if (!finding || !Object.keys(finding).length) continue
    await AgentFinding.create({
      client_id,
      session_id,
      agent_name: agentName,
      anomaly_flags: finding.anomaly_flags || [],
      confidence: finding.confidence || 0,
      severity: finding.severity || 0,
      processing_ms: processingMs,
      raw_state: finding,
      completed_at: new Date(),
    })
    if (client_id) {
      io.to(`client_${client_id}`).emit('agent_complete', {
        log_id,
        agent_name: agentName,
        flags: finding.anomaly_flags || [],
        confidence: finding.confidence || 0,
        source: analysis.source,
      })
    }
  }

  if (client_id && analysis.alert && analysis.alert.severity_score > 0) {
    const alert = await Alert.create({ client_id, session_id, log_id, ...analysis.alert, created_at: new Date() })
    await Log.findByIdAndUpdate(log_id, { processed: true, alert_id: alert._id })
    io.to(`client_${client_id}`).emit('alert_ready', {
      alert_id: alert._id,
      severity: alert.severity_score,
      severity_label: alert.severity_label,
      classification: alert.attack_classification,
      narrative: (alert.attack_narrative || '').slice(0, 200) + '...',
      mitre: alert.mitre_techniques,
      source: analysis.source,
    })
  } else {
    await Log.findByIdAndUpdate(log_id, { processed: true })
  }
}

module.exports = function (io) {
  ioRef = io

  if (!process.env.REDIS_URL) {
    console.warn('[Queue] REDIS_URL not configured. Falling back to inline processing mode.')
    queue = null
    return null
  }

  queue = new Queue('ptLogQueue', process.env.REDIS_URL)

  queue.process(5, async (job) => {
    await processLogJob(job.data, io)
  })

  queue.on('failed', (job, err) => {
    console.error(`[Queue] Job ${job.id} failed:`, err.message)
    const { client_id, log_id } = job.data
    if (client_id) {
      io.to(`client_${client_id}`).emit('processing_error', { log_id, error: err.message })
    }
  })

  return queue
}

module.exports.getQueue = () => queue

module.exports.processInline = async (jobData) => {
  if (!ioRef) throw new Error('Socket server unavailable for inline processing')
  return processLogJob(jobData, ioRef)
}

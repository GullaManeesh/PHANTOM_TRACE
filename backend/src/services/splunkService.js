const axios = require('axios')

function isSplunkConfigured() {
  return Boolean(process.env.SPLUNK_HEC_URL && process.env.SPLUNK_HEC_TOKEN)
}

function buildCollectorUrl() {
  const raw = String(process.env.SPLUNK_HEC_URL || '').trim().replace(/\/$/, '')
  if (!raw) return ''
  if (raw.endsWith('/services/collector/event')) return raw
  if (raw.endsWith('/services/collector')) return `${raw}/event`
  return `${raw}/services/collector/event`
}

async function sendLogToSplunk({ logType, source, payload, sessionId, clientName, clientId, logId, timestamp }) {
  if (!isSplunkConfigured()) {
    return {
      forwarded: false,
      reason: 'splunk_not_configured',
    }
  }

  const collectorUrl = buildCollectorUrl()
  const event = {
    client_id: clientId ? String(clientId) : null,
    log_type: logType || 'unknown',
    source: source || 'unknown',
    session_id: sessionId,
    log_id: logId ? String(logId) : null,
    client_name: clientName || 'unknown_source',
    ingested_at: timestamp ? new Date(timestamp).toISOString() : new Date().toISOString(),
    payload: payload || {},
  }

  const body = {
    time: Date.now() / 1000,
    host: source || 'phantomtrace-target',
    source: 'phantomtrace',
    sourcetype: process.env.SPLUNK_HEC_SOURCETYPE || 'phantomtrace:log',
    fields: {
      client_id: event.client_id || 'unknown',
      client_name: event.client_name || 'unknown_source',
      log_type: event.log_type,
      source: event.source,
      session_id: event.session_id,
    },
    event,
  }

  if (process.env.SPLUNK_HEC_INDEX) {
    body.index = process.env.SPLUNK_HEC_INDEX
  }

  try {
    const { data } = await axios.post(collectorUrl, body, {
      timeout: Number(process.env.SPLUNK_HEC_TIMEOUT_MS || 5000),
      headers: {
        Authorization: `Splunk ${process.env.SPLUNK_HEC_TOKEN}`,
        'Content-Type': 'application/json',
      },
    })

    return {
      forwarded: true,
      ack_id: data?.ackId ?? null,
    }
  } catch (err) {
    return {
      forwarded: false,
      reason: err.message,
    }
  }
}

function firstNonEmpty(...values) {
  for (const value of values) {
    if (value === null || value === undefined) continue
    const normalized = String(value).trim()
    if (normalized) return normalized
  }
  return ''
}

function extractSplunkClientIdentity(payload = {}) {
  const root = payload || {}
  const result = root.result || {}
  const event = root.event || {}
  const tenant = result.tenant || root.tenant || event.tenant || {}

  const clientId = firstNonEmpty(
    result.client_id,
    result.clientId,
    root.client_id,
    root.clientId,
    event.client_id,
    event.clientId,
    tenant.client_id,
    tenant.clientId,
    tenant.id
  )

  const clientName = firstNonEmpty(
    result.client_name,
    result.clientName,
    root.client_name,
    root.clientName,
    event.client_name,
    event.clientName,
    tenant.client_name,
    tenant.clientName,
    tenant.name
  )

  const clientApiKey = firstNonEmpty(
    result.client_api_key,
    result.clientApiKey,
    root.client_api_key,
    root.clientApiKey,
    event.client_api_key,
    event.clientApiKey,
    tenant.client_api_key,
    tenant.clientApiKey,
    tenant.api_key
  )

  return {
    client_id: clientId || null,
    client_name: clientName || null,
    client_api_key: clientApiKey || null,
  }
}

function normalizeSplunkAlertPayload(payload = {}) {
  const result = payload.result || payload
  const title = String(
    result.rule_name
    || result.savedsearch_name
    || result.search_name
    || result.name
    || 'Splunk Alert'
  )

  const severityRaw = String(result.severity || result.urgency || result.priority || 'medium').toLowerCase()
  const flagsRaw = result.anomaly_flags || result.tags || result.labels || []
  const anomalyFlags = Array.isArray(flagsRaw)
    ? flagsRaw.map((f) => String(f).trim()).filter(Boolean)
    : String(flagsRaw).split(',').map((f) => f.trim()).filter(Boolean)

  const entities = [
    result.user_id,
    result.username,
    result.email,
    result.source_ip,
    result.destination_ip,
  ].filter(Boolean)

  return {
    title,
    severity_raw: severityRaw,
    anomaly_flags: anomalyFlags,
    description: String(result.description || result.message || ''),
    mitre_techniques: Array.isArray(result.mitre_techniques) ? result.mitre_techniques : [],
    recommended_actions: Array.isArray(result.recommended_actions) ? result.recommended_actions : [],
    affected_entities: entities,
    source_ip: result.source_ip || null,
    destination_ip: result.destination_ip || null,
    user_id: result.user_id || result.username || null,
    timeline: Array.isArray(result.timeline) ? result.timeline : [],
    raw: result,
  }
}

module.exports = {
  isSplunkConfigured,
  sendLogToSplunk,
  normalizeSplunkAlertPayload,
  extractSplunkClientIdentity,
}

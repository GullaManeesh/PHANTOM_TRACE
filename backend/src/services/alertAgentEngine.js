const { normalizeSplunkAlertPayload } = require('./splunkService')

const clamp = (n, min, max) => Math.max(min, Math.min(max, n))

function severityFromRaw(severityRaw) {
  const value = String(severityRaw || 'medium').toLowerCase()
  if (['critical', 'sev1', 'p1'].includes(value)) return 9.2
  if (['high', 'sev2', 'p2'].includes(value)) return 7.6
  if (['medium', 'sev3', 'p3'].includes(value)) return 5.4
  return 3.2
}

function severityLabel(score) {
  if (score >= 8.5) return 'CRITICAL'
  if (score >= 6.5) return 'HIGH'
  if (score >= 4) return 'MEDIUM'
  return 'LOW'
}

function hasAny(text, probes) {
  const normalized = String(text || '').toLowerCase()
  return probes.some((probe) => normalized.includes(probe))
}

function runAlertAgentEngine({ alertPayload, session_id }) {
  const normalized = normalizeSplunkAlertPayload(alertPayload)
  const combinedText = [
    normalized.title,
    normalized.description,
    ...(normalized.anomaly_flags || []),
  ].join(' ').toLowerCase()

  const baseSeverity = severityFromRaw(normalized.severity_raw)

  const networkFlags = []
  const authFlags = []
  const behavioralFlags = []

  if (hasAny(combinedText, ['dns', 'c2', 'beacon', 'tor', 'exfiltration', 'network', 'port scan'])) {
    networkFlags.push('splunk_network_anomaly')
  }

  if (hasAny(combinedText, ['mfa', 'credential', 'brute force', 'login', 'auth', 'impossible travel'])) {
    authFlags.push('splunk_auth_anomaly')
  }

  if (hasAny(combinedText, ['off-hours', 'off hours', 'baseline', 'behavior', 'behaviour', 'bulk export'])) {
    behavioralFlags.push('splunk_behavior_anomaly')
  }

  const orchestratorFlags = ['splunk_alert_triaged']
  const explainerFlags = ['splunk_alert_summarized']

  const agent_findings = {
    network_agent: {
      anomaly_flags: networkFlags,
      confidence: networkFlags.length ? clamp(0.72 + baseSeverity / 20, 0, 0.98) : 0.25,
      severity: networkFlags.length ? clamp(baseSeverity * 0.9, 0, 10) : 0.5,
      context: {
        source_ip: normalized.source_ip,
        destination_ip: normalized.destination_ip,
      },
    },
    auth_agent: {
      anomaly_flags: authFlags,
      confidence: authFlags.length ? clamp(0.7 + baseSeverity / 22, 0, 0.98) : 0.2,
      severity: authFlags.length ? clamp(baseSeverity * 0.95, 0, 10) : 0.5,
      context: {
        user_id: normalized.user_id,
      },
    },
    behavioral_agent: {
      anomaly_flags: behavioralFlags,
      confidence: behavioralFlags.length ? clamp(0.68 + baseSeverity / 24, 0, 0.98) : 0.2,
      severity: behavioralFlags.length ? clamp(baseSeverity * 0.85, 0, 10) : 0.5,
      context: {
        anomaly_flags: normalized.anomaly_flags,
      },
    },
    orchestrator_agent: {
      anomaly_flags: orchestratorFlags,
      confidence: 0.9,
      severity: clamp(baseSeverity * 0.4, 0, 10),
      summary: 'Splunk custom alert was routed to specialist agents only.',
    },
    explainer_agent: {
      anomaly_flags: explainerFlags,
      confidence: 0.9,
      severity: clamp(baseSeverity * 0.35, 0, 10),
      summary: 'Composite summary generated from Splunk alert context and specialist findings.',
    },
  }

  const maxSeverity = Math.max(...Object.values(agent_findings).map((f) => f.severity || 0), 0)
  const score = clamp(Math.max(baseSeverity, maxSeverity), 0, 10)
  const attackClass = normalized.title || 'Splunk Custom Detection Alert'

  const defaultActions = [
    'Validate the Splunk detection details and impacted entities immediately.',
    'Contain affected users/hosts/IPs and revoke active sessions if applicable.',
    'Collect supporting evidence from endpoint, identity, and network telemetry.',
    'Tune or escalate the detection in Splunk after incident triage is completed.',
  ]

  return {
    source: 'splunk_alert_engine',
    processing_ms: null,
    agent_findings,
    alert: {
      severity_label: severityLabel(score),
      severity_score: Math.round(score * 10) / 10,
      attack_classification: attackClass,
      attack_narrative: normalized.description || `${attackClass} was produced by Splunk and analyzed by PhantomTrace agents.`,
      mitre_techniques: normalized.mitre_techniques,
      recommended_actions: normalized.recommended_actions.length ? normalized.recommended_actions : defaultActions,
      affected_entities: normalized.affected_entities,
      timeline: normalized.timeline.length
        ? normalized.timeline
        : [{ at: new Date(), event: attackClass, agent_source: 'splunk' }],
      agent_findings,
      severity_breakdown: {
        network: agent_findings.network_agent.severity,
        auth: agent_findings.auth_agent.severity,
        behavioral: agent_findings.behavioral_agent.severity,
        orchestrator: agent_findings.orchestrator_agent.severity,
        explainer: agent_findings.explainer_agent.severity,
      },
      geo: {
        country: normalized.raw.country,
        city: normalized.raw.city,
        lat: Number(normalized.raw.lat) || undefined,
        lon: Number(normalized.raw.lon) || undefined,
      },
      session_id,
    },
  }
}

module.exports = {
  runAlertAgentEngine,
}

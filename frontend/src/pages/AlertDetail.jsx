import { useEffect, useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, CheckCircle, Sparkles, ExternalLink } from 'lucide-react'
import { SeverityBadge } from '../components/alerts/SeverityBadge'
import { timeAgo } from '../utils/helpers'
import { useAuth } from '../hooks/useAuth'
import { request } from '../lib/api'

const agentColors = {
  network_agent: { border: 'border-blue-300', text: 'text-blue-800' },
  auth_agent: { border: 'border-orange-300', text: 'text-orange-800' },
  behavioral_agent: { border: 'border-teal-300', text: 'text-teal-800' },
  orchestrator_agent: { border: 'border-indigo-300', text: 'text-indigo-800' },
  explainer_agent: { border: 'border-purple-300', text: 'text-purple-800' },
}

const agentNames = {
  network_agent: 'Network Anomaly Agent',
  auth_agent: 'Auth & Access Agent',
  behavioral_agent: 'Behavioral Analytics Agent',
  orchestrator_agent: 'Orchestrator Agent',
  explainer_agent: 'Explainer Agent',
}

export default function AlertDetail() {
  const { id } = useParams()
  const { token } = useAuth()
  const [alert, setAlert] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true

    async function load() {
      if (!token || !id) return
      setLoading(true)
      try {
        const data = await request(`/api/alerts/${id}`, { token })
        if (active) setAlert(data.alert)
      } finally {
        if (active) setLoading(false)
      }
    }

    load()
    return () => {
      active = false
    }
  }, [id, token])

  const normalizedMitre = useMemo(() => {
    const raw = alert?.mitre_techniques || []
    return raw.map((tech) => {
      if (typeof tech === 'string') {
        return {
          id: tech,
          name: 'Technique',
          tactic: 'Detection',
          url: `https://attack.mitre.org/techniques/${tech}`,
        }
      }
      return {
        id: tech.id,
        name: tech.name || 'Technique',
        tactic: tech.tactic || 'Detection',
        url: tech.url || `https://attack.mitre.org/techniques/${tech.id}`,
      }
    })
  }, [alert])

  async function acknowledgeAlert() {
    if (!token || !alert || alert.acknowledged) return
    const data = await request(`/api/alerts/${alert._id}/acknowledge`, { method: 'PATCH', token })
    setAlert(data.alert)
  }

  if (loading) {
    return <div className="text-center py-12 text-brown-secondary">Loading alert...</div>
  }

  if (!alert) {
    return (
      <div className="text-center py-12">
        <p className="text-brown-secondary">Alert not found</p>
        <Link to="/" className="text-orange-DEFAULT hover:underline mt-4">
          Back to alerts
        </Link>
      </div>
    )
  }

  return (
    <div>
      <Link to="/" className="flex items-center gap-2 text-orange-DEFAULT hover:underline mb-6">
        <ArrowLeft className="w-4 h-4" />
        Back to alerts
      </Link>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card bg-gradient-to-r from-orange-tint to-white border mb-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <code className="text-xs font-mono text-brown-secondary">ALERT-{alert._id}</code>
            <h1 className="text-4xl font-bold text-brown-primary mt-2">{alert.attack_classification}</h1>
          </div>
          <SeverityBadge label={alert.severity_label} size="lg" />
        </div>

        <div className="flex flex-wrap gap-6 text-sm mt-4 pt-4 border-t border-border">
          <div>
            <p className="text-brown-secondary">Severity Score</p>
            <p className="font-bold text-2xl text-orange-DEFAULT">{Number(alert.severity_score || 0).toFixed(1)} / 10</p>
          </div>
          <div>
            <p className="text-brown-secondary">MITRE Techniques</p>
            <p className="font-bold text-lg text-brown-primary">{normalizedMitre.length} detected</p>
          </div>
          <div>
            <p className="text-brown-secondary">Created</p>
            <p className="font-medium text-brown-primary">{timeAgo(alert.created_at)}</p>
          </div>
          {alert.acknowledged && (
            <div className="ml-auto text-green-600 flex items-center gap-1">
              <CheckCircle className="w-5 h-5" />
              Acknowledged
            </div>
          )}
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card border-l-4 border-l-orange-DEFAULT mb-6">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles className="w-5 h-5 text-orange-DEFAULT" />
          <h3 className="font-semibold text-brown-primary">AI Analysis</h3>
        </div>
        <p className="text-base leading-relaxed text-brown-primary">{alert.attack_narrative || 'No narrative provided'}</p>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="card mb-6">
        <h3 className="font-semibold text-brown-primary mb-6">Event Timeline</h3>
        <div className="space-y-6">
          {(alert.timeline || []).map((event, idx) => (
            <div key={idx} className="relative flex gap-4">
              {idx < (alert.timeline || []).length - 1 && <div className="absolute left-4 top-8 bottom-0 w-0.5 bg-border"></div>}
              <div className="relative z-10">
                <div className="w-3 h-3 rounded-full mt-1.5 bg-orange-500"></div>
              </div>
              <div className="flex-1">
                <p className="font-mono text-xs text-brown-secondary mb-1">{new Date(event.at || event.timestamp || alert.created_at).toLocaleTimeString()}</p>
                <p className="text-sm font-medium text-brown-primary">{event.event}</p>
                <span className="inline-block text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded mt-2">{event.agent_source || 'Agent'}</span>
              </div>
            </div>
          ))}
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="mb-6">
        <h3 className="font-semibold text-brown-primary mb-4">Agent Findings</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Object.entries(alert.agent_findings || {}).map(([agentKey, findings]) => {
            const colors = agentColors[agentKey] || agentColors.network_agent
            return (
              <div key={agentKey} className={`card border-t-4 ${colors.border}`}>
                <h4 className={`font-semibold text-sm ${colors.text} mb-3`}>{agentNames[agentKey] || agentKey}</h4>
                <div className="mb-3">
                  <div className="flex justify-between items-center mb-1">
                    <p className="text-xs text-brown-secondary">Confidence</p>
                    <p className="text-sm font-bold text-brown-primary">{((findings.confidence || 0) * 100).toFixed(0)}%</p>
                  </div>
                  <div className="w-full h-2 bg-border rounded-full overflow-hidden">
                    <div className="h-full bg-orange-DEFAULT transition-all duration-300" style={{ width: `${(findings.confidence || 0) * 100}%` }}></div>
                  </div>
                </div>
                {(findings.anomaly_flags || []).length > 0 ? (
                  <div className="flex flex-wrap gap-2 mb-3">
                    {(findings.anomaly_flags || []).map((flag) => (
                      <span key={flag} className="text-xs bg-orange-50 text-orange-700 border border-orange-200 px-2 py-1 rounded">
                        {flag}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center gap-1 text-teal-600 text-xs mb-3">
                    <CheckCircle className="w-4 h-4" />
                    No anomalies detected
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="card mb-6">
        <h3 className="font-semibold text-brown-primary mb-4">MITRE ATT&CK Techniques Detected</h3>
        <div className="overflow-x-auto">
          <div className="flex gap-3 pb-3">
            {normalizedMitre.map((technique) => (
              <a key={technique.id} href={technique.url} target="_blank" rel="noopener noreferrer" className="card border-orange-300 border hover:border-orange-DEFAULT transition-colors flex-shrink-0 min-w-max group cursor-pointer">
                <p className="font-mono text-sm font-bold text-orange-DEFAULT mb-1">{technique.id}</p>
                <p className="text-sm font-medium text-brown-primary mb-2 group-hover:underline">{technique.name}</p>
                <span className="text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded">{technique.tactic}</span>
              </a>
            ))}
          </div>
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="card mb-6">
        <h3 className="font-semibold text-brown-primary mb-4">Recommended Actions</h3>
        <ol className="space-y-3">
          {(alert.recommended_actions || []).map((action, idx) => (
            <li key={idx} className="flex gap-4">
              <div className="w-7 h-7 rounded-full bg-orange-DEFAULT text-white flex items-center justify-center text-sm font-bold flex-shrink-0">{idx + 1}</div>
              <p className="text-brown-primary text-sm mt-0.5">{action}</p>
            </li>
          ))}
        </ol>
      </motion.div>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="flex gap-4 justify-between items-center py-6 border-t border-border">
        <div className="flex gap-2 flex-wrap">
          {(alert.affected_entities || []).map((entity) => (
            <span key={entity} className="text-xs bg-gray-100 text-gray-700 px-2.5 py-1 rounded">{entity}</span>
          ))}
        </div>

        <button
          onClick={acknowledgeAlert}
          className={`px-6 py-2 font-semibold rounded-lg transition-all ${
            alert.acknowledged
              ? 'bg-green-50 text-green-600 border border-green-300'
              : 'bg-orange-DEFAULT text-white hover:bg-orange-hover'
          }`}
        >
          {alert.acknowledged ? '✓ Acknowledged' : 'Acknowledge Alert'}
        </button>
      </motion.div>
    </div>
  )
}

import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { ExternalLink } from 'lucide-react'
import { useRealtime } from '../context/RealtimeContext'

export default function MitreView() {
  const { alerts } = useRealtime()
  const [selectedTechnique, setSelectedTechnique] = useState(null)

  const techniques = useMemo(() => {
    const counts = new Map()
    ;(alerts || []).forEach((alert) => {
      ;(alert.mitre_techniques || []).forEach((tech) => {
        const id = typeof tech === 'string' ? tech : tech.id
        if (!id) return
        const item = counts.get(id) || { id, name: typeof tech === 'object' ? tech.name : 'Technique', tactic: typeof tech === 'object' ? tech.tactic || 'Detection' : 'Detection', count: 0, alertIds: [] }
        item.count += 1
        item.alertIds.push(alert._id)
        counts.set(id, item)
      })
    })
    return [...counts.values()].sort((a, b) => b.count - a.count)
  }, [alerts])

  const detectedCount = techniques.length
  const detectedTactics = new Set(techniques.map((t) => t.tactic)).size

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-brown-primary">MITRE ATT&CK</h1>
        <p className="text-brown-secondary text-sm mt-1">Techniques detected in your environment</p>
      </div>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex gap-6 mb-8 flex-wrap">
        <div className="card flex-1 min-w-max">
          <p className="text-brown-secondary text-xs mb-1">Techniques Detected</p>
          <p className="text-3xl font-bold text-orange-DEFAULT">{detectedCount}</p>
        </div>
        <div className="card flex-1 min-w-max">
          <p className="text-brown-secondary text-xs mb-1">Tactics Affected</p>
          <p className="text-3xl font-bold text-orange-DEFAULT">{detectedTactics}</p>
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card overflow-x-auto">
        <div className="divide-y divide-border">
          {techniques.map((technique) => (
            <button
              key={technique.id}
              onClick={() => setSelectedTechnique(selectedTechnique?.id === technique.id ? null : technique)}
              className="w-full text-left p-3 hover:bg-orange-50 transition-colors"
            >
              <p className="font-mono text-sm font-bold text-orange-DEFAULT mb-1">{technique.id}</p>
              <p className="text-sm font-medium text-brown-primary">{technique.name}</p>
              <p className="text-xs text-brown-secondary mt-1">{technique.tactic} · {technique.count} alerts</p>
            </button>
          ))}
          {techniques.length === 0 && (
            <p className="text-sm text-brown-secondary p-4">No MITRE techniques detected yet.</p>
          )}
        </div>
      </motion.div>

      {selectedTechnique && (
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="card mt-6 border-l-4 border-l-orange-DEFAULT">
          <div className="flex items-start justify-between mb-4">
            <div>
              <p className="font-mono text-sm font-bold text-orange-DEFAULT mb-1">{selectedTechnique.id}</p>
              <h3 className="text-xl font-semibold text-brown-primary">{selectedTechnique.name}</h3>
            </div>
            <button onClick={() => setSelectedTechnique(null)} className="text-brown-secondary hover:text-brown-primary">✕</button>
          </div>

          <p className="text-sm text-brown-secondary mb-4">Tactic: <span className="font-semibold text-brown-primary">{selectedTechnique.tactic}</span></p>

          <div className="mb-4">
            <p className="text-sm font-semibold text-brown-primary mb-2">Triggered by:</p>
            <div className="flex flex-wrap gap-2">
              {selectedTechnique.alertIds.slice(0, 8).map((alertId) => (
                <a key={alertId} href={`/alerts/${alertId}`} className="text-xs bg-orange-50 text-orange-700 border border-orange-200 px-3 py-1 rounded hover:bg-orange-100 transition-colors">
                  {alertId}
                </a>
              ))}
            </div>
          </div>

          <a href={`https://attack.mitre.org/techniques/${selectedTechnique.id}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-orange-DEFAULT font-semibold hover:underline">
            View on MITRE <ExternalLink className="w-4 h-4" />
          </a>
        </motion.div>
      )}
    </div>
  )
}

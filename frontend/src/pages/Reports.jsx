import { motion } from 'framer-motion'
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis } from 'recharts'
import { useRealtime } from '../context/RealtimeContext'
import { AlertCard } from '../components/alerts/AlertCard'

export default function Reports() {
  const { stats, alerts, agents } = useRealtime()

  const counts = stats?.counts || { critical: 0, high: 0, medium: 0, low: 0 }
  const summaryCards = [
    { label: 'Total Alerts', value: alerts.length, color: 'text-orange-DEFAULT' },
    { label: 'Critical Incidents', value: counts.critical, color: 'text-red-600' },
    {
      label: 'Avg Severity',
      value: alerts.length ? (alerts.reduce((sum, a) => sum + Number(a.severity_score || 0), 0) / alerts.length).toFixed(1) : '0.0',
      color: 'text-orange-DEFAULT',
    },
    { label: 'Resolved', value: `${alerts.filter((a) => a.acknowledged).length}/${alerts.length}`, color: 'text-green-600' },
  ]

  const severityData = [
    { name: 'Critical', value: counts.critical, fill: '#DC2626' },
    { name: 'High', value: counts.high, fill: '#EA580C' },
    { name: 'Medium', value: counts.medium, fill: '#D97706' },
    { name: 'Low', value: counts.low, fill: '#0D9488' },
  ]

  const topUsersMap = new Map()
  const topIPsMap = new Map()
  alerts.forEach((alert) => {
    ;(alert.affected_entities || []).forEach((entity) => {
      if (typeof entity !== 'string') return
      if (entity.includes('@') || entity.toLowerCase().includes('user')) {
        topUsersMap.set(entity, (topUsersMap.get(entity) || 0) + 1)
      }
      if (/\b(?:\d{1,3}\.){3}\d{1,3}\b/.test(entity)) {
        topIPsMap.set(entity, (topIPsMap.get(entity) || 0) + 1)
      }
    })
  })

  const topUsers = [...topUsersMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)
  const topIPs = [...topIPsMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)
  const agentPerformanceData = agents.map((agent) => ({ name: agent.name.split(' ')[0], findings: agent.findings_today }))

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-brown-primary">Reports</h1>
        <p className="text-brown-secondary text-sm mt-1">Weekly security summary for {new Date().toLocaleDateString()}</p>
      </div>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        {summaryCards.map((card) => (
          <div key={card.label} className="card">
            <p className="text-brown-secondary text-xs mb-2">{card.label}</p>
            <p className={`text-3xl font-bold ${card.color}`}>{card.value}</p>
          </div>
        ))}
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <div className="card">
          <h3 className="font-semibold text-brown-primary mb-4">Alerts by Severity</h3>
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie data={severityData} cx="50%" cy="50%" outerRadius={80} dataKey="value">
                {severityData.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h3 className="font-semibold text-brown-primary text-center mb-4">Alert Types</h3>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={stats?.alerts_by_type || []} layout="vertical" margin={{ top: 4, right: 20, left: 28, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EDE8E0" horizontal={false} />
              <XAxis type="number" />
              <YAxis dataKey="type" type="category" width={120} />
              <Tooltip />
              <Bar dataKey="count" fill="#E8631A" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <h3 className="font-semibold text-brown-primary mb-4">Top Critical Alerts This Week</h3>
        <div className="space-y-4">
          {alerts.slice(0, 2).map((alert) => (
            <AlertCard key={alert._id} alert={alert} compact={false} />
          ))}
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <div className="card">
          <h3 className="font-semibold text-brown-primary mb-4">Most Targeted Users</h3>
          <div className="divide-y divide-border">
            {topUsers.map(([user, count]) => (
              <div key={user} className="py-3 flex items-center justify-between">
                <p className="font-mono text-sm text-brown-primary">{user}</p>
                <span className="text-sm font-bold text-orange-DEFAULT">{count}</span>
              </div>
            ))}
            {topUsers.length === 0 && <p className="text-sm text-brown-secondary py-3">No user entities found</p>}
          </div>
        </div>

        <div className="card">
          <h3 className="font-semibold text-brown-primary mb-4">Top Source IPs</h3>
          <div className="divide-y divide-border">
            {topIPs.map(([ip, count]) => (
              <div key={ip} className="py-3 flex items-center justify-between">
                <p className="font-mono text-sm text-brown-primary">{ip}</p>
                <span className="text-sm font-bold text-orange-DEFAULT">{count}</span>
              </div>
            ))}
            {topIPs.length === 0 && <p className="text-sm text-brown-secondary py-3">No source IP entities found</p>}
          </div>
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card">
        <h3 className="font-semibold text-brown-primary mb-4">Agent Performance This Week</h3>
        <ResponsiveContainer width="100%" height={300}>
          <RadarChart data={agentPerformanceData}>
            <PolarGrid stroke="#EDE8E0" />
            <PolarAngleAxis dataKey="name" />
            <PolarRadiusAxis />
            <Radar name="Findings Today" dataKey="findings" stroke="#E8631A" fill="#E8631A" fillOpacity={0.6} />
            <Tooltip />
          </RadarChart>
        </ResponsiveContainer>
      </motion.div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import api from '../lib/api'

export default function AdminLogs() {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    api.get('/api/admin/logs')
      .then((res) => {
        if (!active) return
        setLogs(res.data.logs || [])
      })
      .catch((err) => {
        if (!active) return
        setError(err.response?.data?.error || 'Failed to load admin logs')
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  return (
    <div className="card">
      <h2>Admin • Activity Logs</h2>
      <p className="text-muted">Recent academic and account activity snapshots.</p>

      {loading ? <p className="text-muted">Loading...</p> : null}
      {error ? <p className="error">{error}</p> : null}

      {!loading && !error && logs.length === 0 ? <p className="text-muted">No logs available.</p> : null}

      <div className="grid" style={{ marginTop: '1rem' }}>
        {logs.map((log, idx) => (
          <article key={`${log.kind}-${idx}`} className="card" style={{ padding: '0.75rem' }}>
            <div className="row-between">
              <strong>{log.event}</strong>
              <span className="text-muted">{new Date(log.at).toLocaleString()}</span>
            </div>
            <p className="text-muted" style={{ marginBottom: 0 }}>
              {log.kind} • {log.detail}
            </p>
          </article>
        ))}
      </div>
    </div>
  )
}

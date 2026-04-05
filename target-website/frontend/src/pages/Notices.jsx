import { useEffect, useState } from 'react'
import api from '../lib/api'

export default function Notices() {
  const [notices, setNotices] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    api.get('/api/notices')
      .then((res) => {
        if (!active) return
        setNotices(res.data.notices || [])
      })
      .catch((err) => {
        if (!active) return
        setError(err.response?.data?.error || 'Failed to fetch notices')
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
      <h2>Announcements & Notices</h2>
      <p className="text-muted">Latest updates from college administration.</p>

      {loading ? <p className="text-muted">Loading notices...</p> : null}
      {error ? <p className="error">{error}</p> : null}

      <div className="grid" style={{ marginTop: '1rem' }}>
        {notices.map((n) => (
          <article key={n._id} className="card" style={{ padding: '0.85rem' }}>
            <h3 style={{ marginTop: 0 }}>{n.title}</h3>
            <p>{n.content}</p>
            <p className="text-muted" style={{ marginBottom: 0 }}>
              {n.published_by} • {new Date(n.published_at || n.createdAt).toLocaleDateString()}
            </p>
          </article>
        ))}
      </div>
    </div>
  )
}

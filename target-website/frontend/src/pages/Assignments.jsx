import { useEffect, useState } from 'react'
import api from '../lib/api'

export default function Assignments() {
  const [assignments, setAssignments] = useState([])
  const [form, setForm] = useState({ title: '', course: '', content: '' })
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function loadAssignments() {
    const res = await api.get('/api/assignments')
    setAssignments(res.data.assignments || [])
  }

  useEffect(() => {
    let active = true

    loadAssignments()
      .catch((err) => {
        if (!active) return
        setError(err.response?.data?.error || 'Failed to load assignments')
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => { active = false }
  }, [])

  function onChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  async function onSubmit(e) {
    e.preventDefault()
    setSubmitting(true)
    setError('')
    setMessage('')

    try {
      await api.post('/api/assignments/submit', form)
      setMessage('Assignment submitted successfully.')
      setForm({ title: '', course: '', content: '' })
      await loadAssignments()
    } catch (err) {
      setError(err.response?.data?.error || 'Submission failed')
    } finally {
      setSubmitting(false)
    }
  }

  async function downloadLatestMaterial() {
    setDownloading(true)
    setError('')
    setMessage('')
    try {
      const res = await api.get('/api/assignments/download')
      const title = res.data?.assignment?.title || 'Course Material'
      setMessage(`Downloaded material for: ${title}`)
    } catch (err) {
      setError(err.response?.data?.error || 'Download failed')
    } finally {
      setDownloading(false)
    }
  }

  async function downloadById(assignmentId) {
    setError('')
    setMessage('')
    try {
      const res = await api.get(`/api/assignments/${assignmentId}/download`)
      const title = res.data?.assignment?.title || 'Assignment'
      setMessage(`Downloaded material for: ${title}`)
    } catch (err) {
      setError(err.response?.data?.error || 'Download failed')
    }
  }

  return (
    <div className="grid grid-2">
      <section className="card">
        <h2>Submit Assignment</h2>
        <form className="form" onSubmit={onSubmit}>
          <input className="input" name="title" placeholder="Assignment title" value={form.title} onChange={onChange} required />
          <input className="input" name="course" placeholder="Course" value={form.course} onChange={onChange} required />
          <textarea className="input" rows="5" name="content" placeholder="Submission notes" value={form.content} onChange={onChange} />
          {message && <p className="success">{message}</p>}
          {error && <p className="error">{error}</p>}
          <button className="btn" disabled={submitting} type="submit">{submitting ? 'Submitting...' : 'Submit'}</button>
        </form>
      </section>

      <section className="card">
        <div className="row-between">
          <h2>Recent Submissions</h2>
          <button className="btn btn-outline" onClick={downloadLatestMaterial} disabled={downloading}>
            {downloading ? 'Downloading...' : 'Download Latest Material'}
          </button>
        </div>
        {loading ? <p className="text-muted">Loading...</p> : null}
        {!loading && assignments.length === 0 ? <p className="text-muted">No submissions yet.</p> : null}
        <div className="grid">
          {assignments.map((a) => (
            <article key={a._id} className="card" style={{ padding: '0.75rem' }}>
              <div className="row-between">
                <strong>{a.title}</strong>
                <span>{new Date(a.submitted_at).toLocaleDateString()}</span>
              </div>
              <p className="text-muted">{a.course}</p>
              {a.content ? <p>{a.content}</p> : null}
              <button className="btn btn-outline" type="button" onClick={() => downloadById(a._id)}>
                Download Material
              </button>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}

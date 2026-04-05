import { useEffect, useState } from 'react'
import api from '../lib/api'

export default function Grades() {
  const [grades, setGrades] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function loadGrades() {
      try {
        const res = await api.get('/api/grades')
        if (!active) return
        setGrades(res.data.grades || [])
      } catch (err) {
        if (!active) return
        setError(err.response?.data?.error || 'Failed to load grades')
      } finally {
        if (!active) return
        setLoading(false)
      }
    }

    loadGrades()
    return () => { active = false }
  }, [])

  async function addDemoGrades() {
    setLoading(true)
    setError('')
    try {
      await api.post('/api/grades/seed-demo')
      const res = await api.get('/api/grades')
      setGrades(res.data.grades || [])
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to seed demo grades')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="card">
      <div className="row-between">
        <h2>Your Grades</h2>
        <button className="btn btn-outline" onClick={addDemoGrades}>Add Demo Grades</button>
      </div>

      {loading ? <p className="text-muted">Loading...</p> : null}
      {error ? <p className="error">{error}</p> : null}

      {!loading && grades.length === 0 ? <p className="text-muted">No grades found yet.</p> : null}

      {grades.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <table className="table">
            <thead>
              <tr>
                <th>Course</th>
                <th>Code</th>
                <th>Grade</th>
                <th>Credits</th>
                <th>Semester</th>
              </tr>
            </thead>
            <tbody>
              {grades.map((g) => (
                <tr key={g._id}>
                  <td>{g.course_name}</td>
                  <td>{g.course_code}</td>
                  <td>{g.grade}</td>
                  <td>{g.credits}</td>
                  <td>{g.semester}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

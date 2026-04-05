import { useEffect, useState } from 'react'
import api from '../lib/api'

export default function AdminStudents() {
  const [students, setStudents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    api.get('/api/admin/students')
      .then((res) => {
        if (!active) return
        setStudents(res.data.students || [])
      })
      .catch((err) => {
        if (!active) return
        setError(err.response?.data?.error || 'Failed to load students')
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
      <h2>Admin • Students</h2>
      <p className="text-muted">All student accounts visible to administrators.</p>

      {loading ? <p className="text-muted">Loading...</p> : null}
      {error ? <p className="error">{error}</p> : null}

      {!loading && !error && students.length === 0 ? <p className="text-muted">No students found.</p> : null}

      {students.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Roll No</th>
                <th>Department</th>
                <th>Role</th>
              </tr>
            </thead>
            <tbody>
              {students.map((student) => (
                <tr key={student._id}>
                  <td>{student.name}</td>
                  <td>{student.email}</td>
                  <td>{student.roll_number || 'N/A'}</td>
                  <td>{student.department || 'N/A'}</td>
                  <td>{student.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

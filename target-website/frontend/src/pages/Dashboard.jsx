import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function Dashboard() {
  const { student } = useAuth()
  const isAdmin = student?.role === 'admin'

  return (
    <div className="grid" style={{ gap: '1rem' }}>
      <div className="card">
        <h1>Welcome, {student?.name}</h1>
        <p className="text-muted">Roll No: {student?.roll_number || 'N/A'} • Department: {student?.department || 'N/A'}</p>
      </div>

      <div className="grid grid-3">
        <div className="card">
          <h3>Grades</h3>
          <p className="text-muted">Check latest grade updates and semester performance.</p>
          <Link to="/grades">Open Grades</Link>
        </div>
        <div className="card">
          <h3>Assignments</h3>
          <p className="text-muted">Submit coursework and track your submissions.</p>
          <Link to="/assignments">Open Assignments</Link>
        </div>
        <div className="card">
          <h3>Notices</h3>
          <p className="text-muted">Read recent announcements from faculty.</p>
          <Link to="/notices">Open Notices</Link>
        </div>
      </div>

      {isAdmin ? (
        <div className="grid grid-2">
          <div className="card">
            <h3>Admin Students</h3>
            <p className="text-muted">Review all registered student accounts.</p>
            <Link to="/admin/students">Open Admin Students</Link>
          </div>
          <div className="card">
            <h3>Admin Logs</h3>
            <p className="text-muted">Inspect recent academic and account activities.</p>
            <Link to="/admin/logs">Open Admin Logs</Link>
          </div>
        </div>
      ) : null}
    </div>
  )
}

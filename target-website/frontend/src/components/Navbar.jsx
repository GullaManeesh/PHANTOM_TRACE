import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function Navbar() {
  const { student, logout } = useAuth()
  const navigate = useNavigate()
  const isAdmin = student?.role === 'admin'

  async function handleLogout() {
    await logout()
    navigate('/login')
  }

  return (
    <header className="nav">
      <div className="container nav-inner">
        <Link className="brand" to="/">EduTrack</Link>
        <nav className="nav-links">
          <NavLink to="/">Dashboard</NavLink>
          <NavLink to="/grades">Grades</NavLink>
          <NavLink to="/assignments">Assignments</NavLink>
          <NavLink to="/profile">Profile</NavLink>
          <NavLink to="/notices">Notices</NavLink>
          {isAdmin ? <NavLink to="/admin/students">Admin Students</NavLink> : null}
          {isAdmin ? <NavLink to="/admin/logs">Admin Logs</NavLink> : null}
        </nav>
        <div className="nav-user">
          <span>{student?.name || 'Student'}</span>
          <button className="btn btn-outline" onClick={handleLogout}>Logout</button>
        </div>
      </div>
    </header>
  )
}

import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    roll_number: '',
    department: '',
    year: 1,
    semester: 1,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  function onChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      await register({
        ...form,
        year: Number(form.year),
        semester: Number(form.semester),
      })
      navigate('/')
    } catch (err) {
      setError(err.response?.data?.error || 'Registration failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-wrapper">
      <div className="card auth-card">
        <h1>Create EduTrack account</h1>
        <p className="text-muted">College portal registration</p>
        <form className="form" onSubmit={handleSubmit}>
          <input className="input" name="name" placeholder="Full name" value={form.name} onChange={onChange} required />
          <input className="input" name="email" placeholder="Email" type="email" value={form.email} onChange={onChange} required />
          <input className="input" name="password" placeholder="Password" type="password" value={form.password} onChange={onChange} required />
          <input className="input" name="roll_number" placeholder="Roll number" value={form.roll_number} onChange={onChange} />
          <input className="input" name="department" placeholder="Department" value={form.department} onChange={onChange} />
          <div className="grid grid-2">
            <input className="input" name="year" type="number" min="1" max="5" value={form.year} onChange={onChange} />
            <input className="input" name="semester" type="number" min="1" max="10" value={form.semester} onChange={onChange} />
          </div>
          {error && <p className="error">{error}</p>}
          <button disabled={loading} className="btn" type="submit">{loading ? 'Creating...' : 'Register'}</button>
        </form>
        <p className="text-muted">Already registered? <Link to="/login">Login</Link></p>
      </div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import api from '../lib/api'

export default function Profile() {
  const { student } = useAuth()
  const [form, setForm] = useState({ name: '', department: '', year: 1, semester: 1 })
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!student) return
    setForm({
      name: student.name || '',
      department: student.department || '',
      year: student.year || 1,
      semester: student.semester || 1,
    })
  }, [student])

  function onChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  async function onSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')
    try {
      await api.put('/api/profile', {
        ...form,
        year: Number(form.year),
        semester: Number(form.semester),
      })
      setMessage('Profile updated successfully')
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update profile')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="card">
      <h2>Profile Settings</h2>
      <p className="text-muted">Update your academic details.</p>
      <form className="form" onSubmit={onSubmit}>
        <input className="input" name="name" value={form.name} onChange={onChange} required />
        <input className="input" name="department" value={form.department} onChange={onChange} />
        <div className="grid grid-2">
          <input className="input" type="number" min="1" max="5" name="year" value={form.year} onChange={onChange} />
          <input className="input" type="number" min="1" max="10" name="semester" value={form.semester} onChange={onChange} />
        </div>
        {message ? <p className="success">{message}</p> : null}
        {error ? <p className="error">{error}</p> : null}
        <button className="btn" disabled={saving} type="submit">{saving ? 'Saving...' : 'Save Changes'}</button>
      </form>
    </div>
  )
}

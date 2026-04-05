import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import api from '../lib/api'

const AuthContext = createContext(null)

const TOKEN_KEY = 'edutrack_token'
const STUDENT_KEY = 'edutrack_student'

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY))
  const [student, setStudent] = useState(() => {
    try {
      const raw = localStorage.getItem(STUDENT_KEY)
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  })
  const [loading, setLoading] = useState(Boolean(token))

  const isAuthenticated = Boolean(token)

  function saveSession(nextToken, nextStudent) {
    if (nextToken) {
      localStorage.setItem(TOKEN_KEY, nextToken)
      setToken(nextToken)
    } else {
      localStorage.removeItem(TOKEN_KEY)
      setToken(null)
    }

    if (nextStudent) {
      localStorage.setItem(STUDENT_KEY, JSON.stringify(nextStudent))
      setStudent(nextStudent)
    } else {
      localStorage.removeItem(STUDENT_KEY)
      setStudent(null)
    }
  }

  useEffect(() => {
    if (!token) {
      setLoading(false)
      return
    }

    let active = true

    api.get('/api/auth/me')
      .then((res) => {
        if (!active) return
        saveSession(token, res.data.student)
      })
      .catch(() => {
        if (!active) return
        saveSession(null, null)
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [token])

  async function register(payload) {
    const res = await api.post('/api/auth/register', payload)
    saveSession(res.data.token, res.data.student)
    return res.data.student
  }

  async function login(email, password) {
    const res = await api.post('/api/auth/login', { email, password })
    saveSession(res.data.token, res.data.student)
    return res.data.student
  }

  async function logout() {
    try {
      await api.post('/api/auth/logout')
    } catch {
    }
    saveSession(null, null)
  }

  const value = useMemo(() => ({
    token,
    student,
    loading,
    isAuthenticated,
    register,
    login,
    logout,
  }), [token, student, loading, isAuthenticated])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}

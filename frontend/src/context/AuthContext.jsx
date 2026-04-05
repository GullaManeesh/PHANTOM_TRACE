import { createContext, useContext, useEffect, useState } from 'react'

const AuthContext = createContext(null)

const TOKEN_KEY = 'threatsense_token'
const CLIENT_KEY = 'threatsense_client'
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000'

function parseStoredClient() {
  try {
    const raw = localStorage.getItem(CLIENT_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function normalizeClient(payload) {
  const client = payload?.client || null
  if (!client) return null

  if (client.api_key) return client
  if (payload?.api_key) {
    return { ...client, api_key: payload.api_key }
  }

  return client
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY))
  const [client, setClient] = useState(() => parseStoredClient())
  const [authLoading, setAuthLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)))
  const isAuthenticated = Boolean(token)

  function setSession(nextToken, nextClient) {
    if (nextToken) {
      localStorage.setItem(TOKEN_KEY, nextToken)
      setToken(nextToken)
    } else {
      localStorage.removeItem(TOKEN_KEY)
      setToken(null)
    }

    if (nextClient) {
      localStorage.setItem(CLIENT_KEY, JSON.stringify(nextClient))
      setClient(nextClient)
    } else {
      localStorage.removeItem(CLIENT_KEY)
      setClient(null)
    }
  }

  useEffect(() => {
    if (!token) {
      setAuthLoading(false)
      return
    }

    let cancelled = false

    async function hydrateClient() {
      try {
        const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })

        if (!response.ok) {
          throw new Error('Session expired')
        }

        const data = await response.json()
        if (!cancelled) {
          const hydratedClient = normalizeClient(data)
          setSession(token, hydratedClient)
        }
      } catch {
        if (!cancelled) {
          setSession(null, null)
        }
      } finally {
        if (!cancelled) {
          setAuthLoading(false)
        }
      }
    }

    hydrateClient()

    return () => {
      cancelled = true
    }
  }, [token])

  async function login(email, password) {
    const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })

    const data = await response.json()
    if (!response.ok) {
      throw new Error(data?.error || 'Login failed')
    }

    const loggedInClient = normalizeClient(data)
    setSession(data.token, loggedInClient)
    return loggedInClient
  }

  async function register(payload) {
    const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })

    const data = await response.json()
    if (!response.ok) {
      throw new Error(data?.error || 'Registration failed')
    }

    const registeredClient = normalizeClient(data)
    setSession(data.token, registeredClient)
    return registeredClient
  }

  function logout() {
    setSession(null, null)
  }

  return (
    <AuthContext.Provider value={{ isAuthenticated, authLoading, client, token, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}

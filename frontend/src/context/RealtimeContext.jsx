import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { io } from 'socket.io-client'
import { useAuth } from './AuthContext'
import { API_BASE_URL, request } from '../lib/api'

const RealtimeContext = createContext(null)

export function RealtimeProvider({ children }) {
  const { token, isAuthenticated } = useAuth()

  const [stats, setStats] = useState({
    counts: { critical: 0, high: 0, medium: 0, low: 0 },
    logs_today: 0,
    agents_active: 0,
    alerts_by_hour: [],
    alerts_by_type: [],
  })
  const [alerts, setAlerts] = useState([])
  const [logs, setLogs] = useState([])
  const [agents, setAgents] = useState([])
  const [mapLocations, setMapLocations] = useState([])
  const [loading, setLoading] = useState(false)
  const [lastError, setLastError] = useState(null)

  const fetchStats = useCallback(async () => {
    if (!token) return
    const data = await request('/api/stats', { token })
    setStats(data)
  }, [token])

  const fetchAlerts = useCallback(async () => {
    if (!token) return
    const data = await request('/api/alerts?limit=100', { token })
    setAlerts(data.alerts || [])
  }, [token])

  const fetchLogs = useCallback(async () => {
    if (!token) return
    const data = await request('/api/logs?limit=200', { token })
    setLogs(data.logs || [])
  }, [token])

  const fetchAgents = useCallback(async () => {
    if (!token) return
    const data = await request('/api/agents/status', { token })
    setAgents(data.agents || [])
  }, [token])

  const fetchThreatMap = useCallback(async (timerange = '24h') => {
    if (!token) return
    const data = await request(`/api/threat-map?timerange=${timerange}`, { token })
    setMapLocations(data.locations || [])
  }, [token])

  const refreshAll = useCallback(async () => {
    if (!token) return
    setLoading(true)
    setLastError(null)
    try {
      await Promise.all([
        fetchStats(),
        fetchAlerts(),
        fetchLogs(),
        fetchAgents(),
        fetchThreatMap('24h'),
      ])
    } catch (err) {
      setLastError(err.message)
    } finally {
      setLoading(false)
    }
  }, [token, fetchStats, fetchAlerts, fetchLogs, fetchAgents, fetchThreatMap])

  useEffect(() => {
    if (!isAuthenticated || !token) {
      setAlerts([])
      setLogs([])
      setAgents([])
      setMapLocations([])
      return
    }

    refreshAll()
  }, [isAuthenticated, token, refreshAll])

  useEffect(() => {
    if (!isAuthenticated || !token) return

    const socket = io(API_BASE_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
    })

    const onLogReceived = () => {
      fetchLogs().catch(() => {})
      fetchStats().catch(() => {})
    }

    const onAgentComplete = () => {
      fetchAgents().catch(() => {})
    }

    const onAlertReady = () => {
      Promise.all([fetchAlerts(), fetchStats(), fetchThreatMap('24h')]).catch(() => {})
    }

    const onProcessingError = (payload) => {
      setLastError(payload?.error || 'Processing error')
    }

    socket.on('log_received', onLogReceived)
    socket.on('agent_complete', onAgentComplete)
    socket.on('alert_ready', onAlertReady)
    socket.on('processing_error', onProcessingError)

    return () => {
      socket.off('log_received', onLogReceived)
      socket.off('agent_complete', onAgentComplete)
      socket.off('alert_ready', onAlertReady)
      socket.off('processing_error', onProcessingError)
      socket.disconnect()
    }
  }, [isAuthenticated, token, fetchLogs, fetchStats, fetchAgents, fetchAlerts, fetchThreatMap])

  useEffect(() => {
    if (!isAuthenticated || !token) return
    const interval = setInterval(() => {
      Promise.all([fetchStats(), fetchAlerts(), fetchLogs(), fetchAgents()]).catch(() => {})
    }, 15000)
    return () => clearInterval(interval)
  }, [isAuthenticated, token, fetchStats, fetchAlerts, fetchLogs, fetchAgents])

  const value = useMemo(() => ({
    loading,
    lastError,
    stats,
    alerts,
    logs,
    agents,
    mapLocations,
    fetchStats,
    fetchAlerts,
    fetchLogs,
    fetchAgents,
    fetchThreatMap,
    refreshAll,
  }), [
    loading,
    lastError,
    stats,
    alerts,
    logs,
    agents,
    mapLocations,
    fetchStats,
    fetchAlerts,
    fetchLogs,
    fetchAgents,
    fetchThreatMap,
    refreshAll,
  ])

  return (
    <RealtimeContext.Provider value={value}>
      {children}
    </RealtimeContext.Provider>
  )
}

export function useRealtime() {
  return useContext(RealtimeContext)
}

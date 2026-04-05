// ThreatSense — Topbar
// White headers with page title and right-side status indicators

import { useLocation } from 'react-router-dom'
import { Bell } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { useRealtime } from '../../context/RealtimeContext'

export function Topbar() {
  const location = useLocation()
  const { client } = useAuth()
  const { alerts, stats } = useRealtime()

  // Map routes to titles
  const routeTitles = {
    '/': 'Dashboard',
    '/logs': 'Log Explorer',
    '/agents': 'Agent Monitor',
    '/map': 'Threat Map',
    '/mitre': 'MITRE ATT&CK',
    '/chat': 'AI Chat',
    '/reports': 'Reports',
  }

  const pageTitle = routeTitles[location.pathname] || 'Dashboard'

  // Count unacknowledged alerts
  const unacknowledgedCount = (alerts || []).filter(a => !a.acknowledged).length

  return (
    <header className="fixed top-0 right-0 left-0 md:left-60 h-16 bg-white border-b border-border px-3 sm:px-4 md:px-8 z-20">
      <div className="flex items-center justify-between h-full gap-3">
        <h2 className="text-lg md:text-xl font-bold text-brown-primary truncate pl-10 md:pl-0">{pageTitle}</h2>

        <div className="flex items-center gap-2 md:gap-4">
          <div className="hidden sm:flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
            <span className="text-sm text-brown-secondary whitespace-nowrap">{stats?.agents_active || 0} agents active</span>
          </div>

          <div className="relative">
            <Bell className="w-5 h-5 text-brown-secondary cursor-pointer hover:text-brown-primary transition-colors" />
            {unacknowledgedCount > 0 && (
              <span className="absolute -top-1 -right-2 bg-red-500 text-white text-xs rounded-full min-w-5 h-5 px-1 flex items-center justify-center font-bold">
                {unacknowledgedCount}
              </span>
            )}
          </div>

          <div className="hidden md:flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-orange-DEFAULT flex items-center justify-center text-white text-xs font-bold">
              {client?.name?.split(' ').map(n => n[0]).join('')}
            </div>
            <span className="text-sm font-medium text-brown-primary truncate max-w-36">{client?.website_name}</span>
          </div>

          <div className="md:hidden flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-orange-DEFAULT flex items-center justify-center text-white text-xs font-bold">
              {client?.name?.split(' ').map(n => n[0]).join('')}
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}

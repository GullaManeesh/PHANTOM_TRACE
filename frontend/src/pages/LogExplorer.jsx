// ThreatSense — LogExplorer
// Raw logs explorer with filtering and search
// Shows expandable table with JSON payloads

import { useState } from 'react'
import { motion } from 'framer-motion'
import { useRealtime } from '../context/RealtimeContext'
import { logTypeColors, truncate } from '../utils/helpers'
import { Search, ChevronDown, ChevronUp } from 'lucide-react'

export default function LogExplorer() {
  const { logs } = useRealtime()
  const [logTypeFilter, setLogTypeFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [expandedLog, setExpandedLog] = useState(null)

  const logTypes = ['all', 'auth', 'network', 'process', 'dns', 'behavioral']
  const statuses = ['all', 'processed', 'pending']

  const normalizedLogs = (logs || []).map((log) => {
    const payload = log.raw_payload || {}
    return {
      ...log,
      source_ip: payload.source_ip || 'unknown',
      user_id: payload.user_id || payload.email || payload.username || null,
      status: log.processed ? 'processed' : 'pending',
    }
  })

  // Filter logs
  let filtered = normalizedLogs
  if (logTypeFilter !== 'all') {
    filtered = filtered.filter(l => l.log_type === logTypeFilter)
  }
  if (statusFilter !== 'all') {
    filtered = filtered.filter(l => l.status === statusFilter)
  }
  if (searchTerm) {
    filtered = filtered.filter(l =>
      l.source_ip.includes(searchTerm) ||
      l.user_id?.includes(searchTerm) ||
      l.log_type.includes(searchTerm)
    )
  }

  return (
    <div>
      {/* Page header */}
      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-brown-primary">Log Explorer</h1>
        <p className="text-brown-secondary text-sm mt-1">Raw logs from your website</p>
      </div>

      {/* Filter bar */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="card mb-6 flex flex-col md:flex-row gap-4 flex-wrap"
      >
        {/* Log type select */}
        <select
          value={logTypeFilter}
          onChange={(e) => setLogTypeFilter(e.target.value)}
          className="w-full sm:w-auto px-3 py-2 bg-beige border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-DEFAULT"
        >
          {logTypes.map(type => (
            <option key={type} value={type}>
              {type === 'all' ? 'All Log Types' : type.charAt(0).toUpperCase() + type.slice(1)}
            </option>
          ))}
        </select>

        {/* Status select */}
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-full sm:w-auto px-3 py-2 bg-beige border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-DEFAULT"
        >
          {statuses.map(status => (
            <option key={status} value={status}>
              {status === 'all' ? 'All Statuses' : status.charAt(0).toUpperCase() + status.slice(1)}
            </option>
          ))}
        </select>

        {/* Search */}
        <div className="relative flex-1 min-w-full sm:min-w-[280px] md:min-w-[300px]">
          <Search className="absolute left-3 top-2.5 w-5 h-5 text-brown-secondary" />
          <input
            type="text"
            placeholder="Search IP, user, command..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-beige border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-DEFAULT"
          />
        </div>

        {/* Live indicator - right aligned */}
        <div className="flex items-center gap-2 text-sm text-orange-DEFAULT font-semibold sm:ml-auto">
          <span className="w-2 h-2 rounded-full bg-orange-DEFAULT animate-pulse"></span>
          Live
        </div>
      </motion.div>

      {/* Table */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="card"
      >
        <div className="overflow-x-auto">
          <div className="min-w-[720px]">
        {/* Table header */}
        <div className="grid grid-cols-5 gap-4 pb-3 mb-3 border-b border-border font-semibold text-sm text-brown-primary">
          <div>Timestamp</div>
          <div>Log Type</div>
          <div>Source IP</div>
          <div>User ID</div>
          <div>Status</div>
        </div>

        {/* Table body */}
        <div className="space-y-0">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-brown-secondary">
              <p>No logs match your filters</p>
            </div>
          ) : (
            filtered.map((log, idx) => (
              <motion.div
                key={log._id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: idx * 0.02 }}
                className="border-b border-border hover:bg-beige cursor-pointer transition-colors"
              >
                {/* Main row */}
                <button
                  onClick={() => setExpandedLog(expandedLog === log._id ? null : log._id)}
                  className="w-full grid grid-cols-5 gap-4 py-3 px-0 text-left text-sm items-center"
                >
                  <div className="font-mono text-brown-secondary text-xs">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </div>
                  <div>
                    <span
                      className={`text-xs font-semibold px-2 py-1 rounded ${
                        logTypeColors(log.log_type).bg
                      } ${logTypeColors(log.log_type).text}`}
                    >
                      {log.log_type}
                    </span>
                  </div>
                  <div className="font-mono text-brown-primary text-sm">
                    {truncate(log.source_ip, 20)}
                  </div>
                  <div className="text-brown-primary text-sm">
                    {log.user_id || '—'}
                  </div>
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-semibold px-2 py-1 rounded ${
                        log.status === 'processed'
                          ? 'bg-green-50 text-green-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {log.status}
                    </span>
                    {expandedLog === log._id ? (
                      <ChevronUp className="w-4 h-4 text-brown-secondary" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-brown-secondary" />
                    )}
                  </div>
                </button>

                {/* Expanded JSON view */}
                {expandedLog === log._id && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="bg-beige border-t border-border px-0 py-3"
                  >
                    <pre className="font-mono text-xs text-brown-primary bg-white border border-border rounded p-3 overflow-x-auto max-h-48 overflow-y-auto">
                      {JSON.stringify(log.raw_payload, null, 2)}
                    </pre>
                  </motion.div>
                )}
              </motion.div>
            ))
          )}
        </div>
          </div>
        </div>

        {/* Pagination footer */}
        <div className="flex flex-col sm:flex-row gap-3 sm:gap-0 justify-between sm:items-center mt-4 pt-4 border-t border-border text-sm text-brown-secondary">
          <span>Showing {filtered.length} logs</span>
          <div className="flex gap-2">
            <button className="px-3 py-1 border border-border rounded hover:bg-beige transition-colors">
              Previous
            </button>
            <span className="px-3 py-1 bg-orange-50 border border-orange-200 text-orange-700 rounded">
              1
            </span>
            <button className="px-3 py-1 border border-border rounded hover:bg-beige transition-colors">
              Next
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  )
}

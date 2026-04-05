# ThreatSense Backend — Complete Build Guide
# For GitHub Copilot — Node.js + Express + MongoDB + Redis + Socket.io + Gemini AI

---

## What This Service Does

- Accepts user registration/login → issues JWT tokens
- Auto-generates API keys on registration (user can regenerate)
- Receives logs from any target website via API key header
- If API key is invalid/missing → still accepts log, tags as `unknown_source`
- Queues logs to Bull (Redis) for async agent processing
- Emits real-time Socket.io events per client room
- Serves all dashboard API endpoints (alerts, logs, stats, chat)
- AI chat uses Gemini API (free via Google AI Studio)

---

## Folder Structure

```
backend/
├── src/
│   ├── server.js
│   ├── middleware/
│   │   ├── verifyToken.js
│   │   └── validateApiKey.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── ingest.js
│   │   ├── alerts.js
│   │   ├── logs.js
│   │   ├── agents.js
│   │   ├── stats.js
│   │   ├── threatmap.js
│   │   └── chat.js
│   ├── models/
│   │   ├── Client.js
│   │   ├── Log.js
│   │   ├── Alert.js
│   │   └── AgentFinding.js
│   ├── queues/
│   │   └── logQueue.js
│   └── socket/
│       └── socketHandler.js
├── package.json
└── .env.example
```

---

## package.json

```json
{
  "name": "threatsense-backend",
  "version": "1.0.0",
  "main": "src/server.js",
  "scripts": {
    "start": "node src/server.js",
    "dev": "nodemon src/server.js"
  },
  "dependencies": {
    "express": "^4.18.2",
    "mongoose": "^8.0.0",
    "bull": "^4.12.0",
    "ioredis": "^5.3.2",
    "socket.io": "^4.6.1",
    "jsonwebtoken": "^9.0.2",
    "bcryptjs": "^2.4.3",
    "cors": "^2.8.5",
    "dotenv": "^16.3.1",
    "axios": "^1.6.0",
    "uuid": "^9.0.0",
    "morgan": "^1.10.0",
    "@google/generative-ai": "^0.3.0"
  },
  "devDependencies": {
    "nodemon": "^3.0.1"
  }
}
```

---

## .env.example

```
PORT=5000
MONGODB_URI=mongodb://localhost:27017/threatsense
REDIS_URL=redis://localhost:6379
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
JWT_EXPIRES_IN=24h
PYTHON_AGENT_URL=http://localhost:8000
FRONTEND_URL=http://localhost:3000
GEMINI_API_KEY=your_google_ai_studio_key_here
```

---

## src/server.js

```js
// ThreatSense Backend — Entry Point
// Express + Socket.io + MongoDB + Bull queue
// PORT: 5000
// Routes:
//   /api/auth/*        → public (no JWT)
//   /api/ingest-log    → API key protected (target websites send logs here)
//   /api/*             → JWT protected (dashboard)
// Socket.io: each client joins room `client_{client_id}` for isolated real-time events

require('dotenv').config()
const express = require('express')
const http = require('http')
const { Server } = require('socket.io')
const mongoose = require('mongoose')
const cors = require('cors')
const morgan = require('morgan')

const app = express()
const server = http.createServer(app)

const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL,
    methods: ['GET', 'POST'],
    credentials: true,
  }
})

app.use(cors({ origin: process.env.FRONTEND_URL, credentials: true }))
app.use(express.json({ limit: '10mb' }))
app.use(morgan('dev'))

// Make io available in all routes via req.io
app.use((req, res, next) => { req.io = io; next() })

// Public routes
app.use('/api/auth', require('./routes/auth'))

// API key protected — for target websites sending logs
app.use('/api', require('./middleware/validateApiKey'), require('./routes/ingest'))

// JWT protected — dashboard routes
const verifyToken = require('./middleware/verifyToken')
app.use('/api/alerts',     verifyToken, require('./routes/alerts'))
app.use('/api/logs',       verifyToken, require('./routes/logs'))
app.use('/api/agents',     verifyToken, require('./routes/agents'))
app.use('/api/stats',      verifyToken, require('./routes/stats'))
app.use('/api/threat-map', verifyToken, require('./routes/threatmap'))
app.use('/api/chat',       verifyToken, require('./routes/chat'))

app.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date() }))

mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('✅ MongoDB connected'))
  .catch(err => { console.error('MongoDB error:', err); process.exit(1) })

require('./socket/socketHandler')(io)
require('./queues/logQueue')(io)

const PORT = process.env.PORT || 5000
server.listen(PORT, () => console.log(`🚀 ThreatSense backend on port ${PORT}`))
```

---

## src/middleware/verifyToken.js

```js
// JWT verification middleware for all dashboard routes
// Reads Authorization: Bearer <token>
// Decodes → finds client in MongoDB → attaches to req.client
// Returns 401 if missing, invalid, or expired

const jwt = require('jsonwebtoken')
const Client = require('../models/Client')

module.exports = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No token provided' })
    }
    const token = authHeader.split(' ')[1]
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    const client = await Client.findById(decoded.client_id).select('-password_hash')
    if (!client) return res.status(401).json({ error: 'Client not found' })
    req.client = client
    next()
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' })
  }
}
```

---

## src/middleware/validateApiKey.js

```js
// API key middleware — only for POST /api/ingest-log
// Reads x-api-key from request headers
// If key is valid → attaches client to req.ingestClient, sets req.isKnownSource = true
// If key is invalid or missing → sets req.isKnownSource = false, req.ingestClient = null
// IMPORTANT: Never returns 401 — unknown logs still get accepted and tagged as unknown_source
// This allows any website to send logs even if they misconfigured their key

const Client = require('../models/Client')

module.exports = async (req, res, next) => {
  if (!req.path.startsWith('/ingest-log')) return next()

  try {
    const apiKey = req.headers['x-api-key']
    if (apiKey) {
      const client = await Client.findOne({ api_key: apiKey })
      if (client) {
        req.ingestClient = client
        req.isKnownSource = true
        return next()
      }
    }
    // Unknown or missing API key — still process, tag as unknown
    req.ingestClient = null
    req.isKnownSource = false
    next()
  } catch (err) {
    req.ingestClient = null
    req.isKnownSource = false
    next()
  }
}
```

---

## src/routes/auth.js

```js
// Auth routes — all public (no JWT)
// POST /api/auth/register  → create account, auto-generate API key, return JWT
// POST /api/auth/login     → verify password, return JWT
// GET  /api/auth/me        → return current client (JWT protected inline)
// POST /api/auth/regenerate-key → generate new API key (JWT protected inline)

const express = require('express')
const router = express.Router()
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const crypto = require('crypto')
const Client = require('../models/Client')
const verifyToken = require('../middleware/verifyToken')

// Generate a secure API key
function generateApiKey() {
  return 'ts_live_' + crypto.randomBytes(16).toString('hex')
}

function signToken(clientId, email) {
  return jwt.sign(
    { client_id: clientId, email },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
  )
}

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, website_name, website_url } = req.body
    if (!name || !email || !password || !website_name) {
      return res.status(400).json({ error: 'name, email, password, website_name are required' })
    }

    const existing = await Client.findOne({ email })
    if (existing) return res.status(409).json({ error: 'Email already registered' })

    const password_hash = await bcrypt.hash(password, 12)
    const api_key = generateApiKey()

    const client = await Client.create({
      name,
      email,
      password_hash,
      website_name,
      website_url: website_url || '',
      api_key,
    })

    const token = signToken(client._id, client.email)
    res.status(201).json({
      token,
      api_key,
      client: {
        _id: client._id,
        name: client.name,
        email: client.email,
        website_name: client.website_name,
        website_url: client.website_url,
        created_at: client.created_at,
      }
    })
  } catch (err) {
    console.error('[Register Error]', err.message)
    res.status(500).json({ error: 'Registration failed' })
  }
})

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body
    const client = await Client.findOne({ email })
    if (!client) return res.status(401).json({ error: 'Invalid credentials' })

    const valid = await bcrypt.compare(password, client.password_hash)
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' })

    const token = signToken(client._id, client.email)
    res.json({
      token,
      client: {
        _id: client._id,
        name: client.name,
        email: client.email,
        website_name: client.website_name,
        website_url: client.website_url,
        api_key: client.api_key,
      }
    })
  } catch (err) {
    res.status(500).json({ error: 'Login failed' })
  }
})

// GET /api/auth/me
router.get('/me', verifyToken, (req, res) => {
  res.json({ client: req.client })
})

// POST /api/auth/regenerate-key
router.post('/regenerate-key', verifyToken, async (req, res) => {
  try {
    const api_key = generateApiKey()
    await Client.findByIdAndUpdate(req.client._id, { api_key })
    res.json({ api_key })
  } catch (err) {
    res.status(500).json({ error: 'Failed to regenerate key' })
  }
})

module.exports = router
```

---

## src/routes/ingest.js

```js
// Log ingestion endpoint — called by target websites
// POST /api/ingest-log
// Header: x-api-key (optional — unknown logs still accepted)
// Body: { log_type, source, payload }
// Tags log with client_id if API key is valid, else 'unknown_source'
// Emits socket event log_received to client's room
// Pushes to Bull queue for agent processing

const express = require('express')
const router = express.Router()
const { v4: uuidv4 } = require('uuid')
const Log = require('../models/Log')
const { getQueue } = require('../queues/logQueue')

router.post('/ingest-log', async (req, res) => {
  try {
    const { log_type, source, payload } = req.body
    const isKnown = req.isKnownSource
    const client = req.ingestClient

    const session_id = uuidv4()

    const log = await Log.create({
      client_id: isKnown ? client._id : null,
      client_name: isKnown ? client.website_name : 'unknown_source',
      log_type: log_type || 'unknown',
      source: source || 'unknown',
      raw_payload: payload || {},
      session_id,
      processed: false,
      timestamp: payload?.timestamp ? new Date(payload.timestamp) : new Date(),
    })

    // Emit to client's socket room (only if known)
    if (isKnown) {
      req.io.to(`client_${client._id}`).emit('log_received', {
        log_id: log._id,
        log_type: log.log_type,
        source: log.source,
        timestamp: log.timestamp,
      })
    }

    // Always queue for agent processing
    const queue = getQueue()
    if (queue) {
      await queue.add({
        log_id: log._id.toString(),
        client_id: isKnown ? client._id.toString() : null,
        session_id,
      }, {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        timeout: 120000,
      })
    }

    res.status(201).json({ log_id: log._id, session_id, accepted: true })
  } catch (err) {
    console.error('[Ingest Error]', err.message)
    res.status(500).json({ error: 'Ingestion failed' })
  }
})

module.exports = router
```

---

## src/routes/alerts.js

```js
// Alert routes — JWT protected
// GET    /api/alerts                  → paginated alerts for this client
// GET    /api/alerts/:id             → single alert with full agent findings
// PATCH  /api/alerts/:id/acknowledge → mark alert as acknowledged

const express = require('express')
const router = express.Router()
const Alert = require('../models/Alert')
const AgentFinding = require('../models/AgentFinding')

// GET /api/alerts
router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 20, severity_label, acknowledged, search } = req.query
    const query = { client_id: req.client._id }

    if (severity_label) query.severity_label = severity_label
    if (acknowledged !== undefined) query.acknowledged = acknowledged === 'true'
    if (search) {
      query.$or = [
        { attack_classification: { $regex: search, $options: 'i' } },
        { attack_narrative: { $regex: search, $options: 'i' } },
      ]
    }

    const [alerts, total] = await Promise.all([
      Alert.find(query)
        .sort({ created_at: -1 })
        .skip((page - 1) * limit)
        .limit(Number(limit))
        .lean(),
      Alert.countDocuments(query),
    ])

    res.json({ alerts, total, page: Number(page), pages: Math.ceil(total / limit) })
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch alerts' })
  }
})

// GET /api/alerts/:id
router.get('/:id', async (req, res) => {
  try {
    const alert = await Alert.findOne({
      _id: req.params.id,
      client_id: req.client._id,
    }).lean()

    if (!alert) return res.status(404).json({ error: 'Alert not found' })

    const findings = await AgentFinding.find({
      session_id: alert.session_id,
      client_id: req.client._id,
    }).lean()

    res.json({ alert, findings })
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch alert' })
  }
})

// PATCH /api/alerts/:id/acknowledge
router.patch('/:id/acknowledge', async (req, res) => {
  try {
    const alert = await Alert.findOneAndUpdate(
      { _id: req.params.id, client_id: req.client._id },
      { acknowledged: true, acknowledged_at: new Date() },
      { new: true }
    )
    if (!alert) return res.status(404).json({ error: 'Alert not found' })
    res.json({ success: true, alert })
  } catch (err) {
    res.status(500).json({ error: 'Failed to acknowledge alert' })
  }
})

module.exports = router
```

---

## src/routes/logs.js

```js
// Log routes — JWT protected
// GET /api/logs → paginated raw logs for this client
// Filters: log_type, status, search, page, limit

const express = require('express')
const router = express.Router()
const Log = require('../models/Log')

router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 50, log_type, status, search } = req.query
    const query = { client_id: req.client._id }

    if (log_type && log_type !== 'all') query.log_type = log_type
    if (status === 'processed') query.processed = true
    if (status === 'pending') query.processed = false
    if (search) {
      query.$or = [
        { 'raw_payload.source_ip': { $regex: search, $options: 'i' } },
        { 'raw_payload.user_id': { $regex: search, $options: 'i' } },
        { source: { $regex: search, $options: 'i' } },
      ]
    }

    const [logs, total] = await Promise.all([
      Log.find(query)
        .sort({ timestamp: -1 })
        .skip((page - 1) * limit)
        .limit(Number(limit))
        .lean(),
      Log.countDocuments(query),
    ])

    res.json({ logs, total, page: Number(page), pages: Math.ceil(total / limit) })
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch logs' })
  }
})

module.exports = router
```

---

## src/routes/stats.js

```js
// Stats route — JWT protected
// GET /api/stats → dashboard summary numbers
// Returns: alert counts by severity, logs today, agents active, alerts by hour, alerts by type

const express = require('express')
const router = express.Router()
const Alert = require('../models/Alert')
const Log = require('../models/Log')

router.get('/', async (req, res) => {
  try {
    const clientId = req.client._id
    const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0)

    const [criticalCount, highCount, mediumCount, lowCount, logsToday, alertsByHourRaw, alertsByTypeRaw] =
      await Promise.all([
        Alert.countDocuments({ client_id: clientId, severity_label: 'CRITICAL' }),
        Alert.countDocuments({ client_id: clientId, severity_label: 'HIGH' }),
        Alert.countDocuments({ client_id: clientId, severity_label: 'MEDIUM' }),
        Alert.countDocuments({ client_id: clientId, severity_label: 'LOW' }),
        Log.countDocuments({ client_id: clientId, timestamp: { $gte: todayStart } }),
        Alert.aggregate([
          { $match: { client_id: clientId, created_at: { $gte: todayStart } } },
          { $group: { _id: { $hour: '$created_at' }, count: { $sum: 1 } } },
          { $sort: { '_id': 1 } },
        ]),
        Alert.aggregate([
          { $match: { client_id: clientId } },
          { $group: { _id: '$attack_classification', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 8 },
        ]),
      ])

    // Build 24-hour array filled with zeros
    const alertsByHour = Array.from({ length: 24 }, (_, i) => {
      const found = alertsByHourRaw.find(a => a._id === i)
      return { hour: `${String(i).padStart(2, '0')}:00`, count: found?.count || 0 }
    })

    const alertsByType = alertsByTypeRaw.map(a => ({ type: a._id || 'Unknown', count: a.count }))

    res.json({
      counts: { critical: criticalCount, high: highCount, medium: mediumCount, low: lowCount },
      logs_today: logsToday,
      agents_active: 5,
      alerts_by_hour: alertsByHour,
      alerts_by_type: alertsByType,
    })
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch stats' })
  }
})

module.exports = router
```

---

## src/routes/agents.js

```js
// Agents status route — JWT protected
// GET /api/agents/status → per-agent stats from AgentFinding collection

const express = require('express')
const router = express.Router()
const AgentFinding = require('../models/AgentFinding')

router.get('/status', async (req, res) => {
  try {
    const clientId = req.client._id
    const agentNames = ['network_agent', 'auth_agent', 'malware_agent', 'behavioral_agent', 'explainer_agent']

    const stats = await Promise.all(agentNames.map(async (name) => {
      const findings = await AgentFinding.find({ client_id: clientId, agent_name: name })
        .sort({ completed_at: -1 })
        .limit(50)
        .lean()

      const withFlags = findings.filter(f => f.anomaly_flags?.length > 0)
      const avgConf = findings.length
        ? findings.reduce((s, f) => s + (f.confidence || 0), 0) / findings.length
        : 0

      // Count top flag
      const flagCounts = {}
      findings.forEach(f => (f.anomaly_flags || []).forEach(flag => {
        flagCounts[flag] = (flagCounts[flag] || 0) + 1
      }))
      const topFlag = Object.entries(flagCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null

      return {
        key: name,
        name: name.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase()),
        status: 'idle',
        findings_today: withFlags.length,
        avg_confidence: Math.round(avgConf * 100) / 100,
        top_flag: topFlag,
        last_active: findings[0]?.completed_at || null,
      }
    }))

    res.json({ agents: stats })
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch agent status' })
  }
})

module.exports = router
```

---

## src/routes/threatmap.js

```js
// Threat map route — JWT protected
// GET /api/threat-map → grouped source IPs with geo info and severity

const express = require('express')
const router = express.Router()
const Alert = require('../models/Alert')

router.get('/', async (req, res) => {
  try {
    const clientId = req.client._id
    const { timerange = '24h' } = req.query

    const hoursMap = { '1h': 1, '6h': 6, '24h': 24, '7d': 168 }
    const hours = hoursMap[timerange] || 24
    const since = new Date(Date.now() - hours * 60 * 60 * 1000)

    const alerts = await Alert.find({
      client_id: clientId,
      created_at: { $gte: since },
      'geo.lat': { $exists: true },
    }).lean()

    // Group by country
    const grouped = {}
    alerts.forEach(alert => {
      const country = alert.geo?.country || 'Unknown'
      if (!grouped[country]) {
        grouped[country] = {
          country,
          city: alert.geo?.city || '',
          lat: alert.geo?.lat,
          lon: alert.geo?.lon,
          alert_count: 0,
          top_severity: 'LOW',
          alert_ids: [],
        }
      }
      grouped[country].alert_count++
      grouped[country].alert_ids.push(alert._id)
      const severityOrder = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 }
      if ((severityOrder[alert.severity_label] || 0) > (severityOrder[grouped[country].top_severity] || 0)) {
        grouped[country].top_severity = alert.severity_label
      }
    })

    res.json({ locations: Object.values(grouped) })
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch threat map' })
  }
})

module.exports = router
```

---

## src/routes/chat.js

```js
// AI Chat route — JWT protected, SSE streaming
// POST /api/chat
// Body: { message, conversation_history, current_alert_id }
// Uses Gemini API (Google AI Studio — free)
// Injects live MongoDB data (alerts, logs, findings) as context
// Streams response word by word via SSE

const express = require('express')
const router = express.Router()
const { GoogleGenerativeAI } = require('@google/generative-ai')
const Alert = require('../models/Alert')
const Log = require('../models/Log')
const AgentFinding = require('../models/AgentFinding')

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY)

router.post('/', async (req, res) => {
  try {
    const { message, conversation_history = [], current_alert_id } = req.body
    const clientId = req.client._id

    // Fetch live data for context
    const [recentAlerts, recentLogs, recentFindings] = await Promise.all([
      Alert.find({ client_id: clientId }).sort({ created_at: -1 }).limit(20).lean(),
      Log.find({ client_id: clientId }).sort({ timestamp: -1 }).limit(50).lean(),
      AgentFinding.find({ client_id: clientId }).sort({ completed_at: -1 }).limit(30).lean(),
    ])

    const currentAlertContext = current_alert_id
      ? `\nThe analyst is currently viewing ALERT-${current_alert_id}. Prioritize context about this alert.`
      : ''

    const systemPrompt = `You are ThreatSense AI, a senior cybersecurity analyst assistant for ${req.client.website_name}.
You have real-time access to this website's threat detection data.${currentAlertContext}

INSTRUCTIONS:
- Reference specific alert IDs as ALERT-{id} so the frontend can auto-link them
- Always use exact IPs, usernames, timestamps from the data provided
- Keep answers concise and actionable
- For CRITICAL threats: always lead with immediate action required
- If information is not in the provided data, say so clearly

=== LIVE DATA FOR ${req.client.website_name.toUpperCase()} ===

RECENT ALERTS (last 20):
${JSON.stringify(recentAlerts, null, 2)}

RECENT LOGS (last 50):
${JSON.stringify(recentLogs, null, 2)}

AGENT FINDINGS (last 30):
${JSON.stringify(recentFindings, null, 2)}
`

    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream')
    res.setHeader('Cache-Control', 'no-cache')
    res.setHeader('Connection', 'keep-alive')
    res.flushHeaders()

    // Build Gemini conversation history
    // Gemini uses { role: 'user'|'model', parts: [{text}] }
    const history = conversation_history.map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }))

    const model = genAI.getGenerativeModel({
      model: 'gemini-1.5-flash',
      systemInstruction: systemPrompt,
    })

    const chat = model.startChat({ history })
    const result = await chat.sendMessageStream(message)

    for await (const chunk of result.stream) {
      const text = chunk.text()
      if (text) res.write(`data: ${text}\n\n`)
    }

    res.write('data: [DONE]\n\n')
    res.end()
  } catch (err) {
    console.error('[Chat Error]', err.message)
    res.write(`data: Error generating response. Please try again.\n\n`)
    res.end()
  }
})

module.exports = router
```

---

## src/models/Client.js

```js
// Client model — registered website owners
// Each client has a unique API key used by their target website to send logs
// api_key format: ts_live_{32 hex chars}

const mongoose = require('mongoose')

const clientSchema = new mongoose.Schema({
  name:         { type: String, required: true, trim: true },
  email:        { type: String, required: true, unique: true, lowercase: true, trim: true },
  password_hash:{ type: String, required: true },
  website_name: { type: String, required: true, trim: true },
  website_url:  { type: String, default: '' },
  api_key:      { type: String, required: true, unique: true, index: true },
  plan:         { type: String, enum: ['free', 'pro'], default: 'free' },
  created_at:   { type: Date, default: Date.now },
})

module.exports = mongoose.model('Client', clientSchema)
```

---

## src/models/Log.js

```js
// Log model — raw logs received from target websites
// Every log has client_id (null if unknown API key)
// log_type: auth | network | process | behavioral | dns | unknown

const mongoose = require('mongoose')

const logSchema = new mongoose.Schema({
  client_id:   { type: mongoose.Schema.Types.ObjectId, ref: 'Client', index: true, default: null },
  client_name: { type: String, default: 'unknown_source' },
  session_id:  { type: String, required: true },
  log_type:    { type: String, enum: ['auth', 'network', 'process', 'behavioral', 'dns', 'unknown'], default: 'unknown' },
  source:      { type: String, default: 'unknown' },
  raw_payload: { type: mongoose.Schema.Types.Mixed, default: {} },
  processed:   { type: Boolean, default: false },
  alert_id:    { type: mongoose.Schema.Types.ObjectId, ref: 'Alert', default: null },
  timestamp:   { type: Date, default: Date.now, index: true },
})

module.exports = mongoose.model('Log', logSchema)
```

---

## src/models/Alert.js

```js
// Alert model — final processed alert from agent pipeline
// Includes full attack narrative, MITRE techniques, remediation, agent breakdown

const mongoose = require('mongoose')

const alertSchema = new mongoose.Schema({
  client_id:             { type: mongoose.Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
  session_id:            { type: String, required: true },
  log_id:                { type: mongoose.Schema.Types.ObjectId, ref: 'Log' },
  severity_label:        { type: String, enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'], required: true },
  severity_score:        { type: Number, required: true, min: 0, max: 10 },
  attack_classification: { type: String, required: true },
  attack_narrative:      { type: String, default: '' },
  mitre_techniques:      { type: Array, default: [] },
  recommended_actions:   { type: Array, default: [] },
  affected_entities:     { type: Array, default: [] },
  timeline:              { type: Array, default: [] },
  agent_findings:        { type: mongoose.Schema.Types.Mixed, default: {} },
  severity_breakdown:    { type: mongoose.Schema.Types.Mixed, default: {} },
  geo: {
    country: String,
    city: String,
    lat: Number,
    lon: Number,
  },
  acknowledged:    { type: Boolean, default: false },
  acknowledged_at: { type: Date, default: null },
  created_at:      { type: Date, default: Date.now, index: true },
})

module.exports = mongoose.model('Alert', alertSchema)
```

---

## src/models/AgentFinding.js

```js
// AgentFinding model — per-agent findings for each log processed
// agent_name: network_agent | auth_agent | malware_agent | behavioral_agent | explainer_agent

const mongoose = require('mongoose')

const agentFindingSchema = new mongoose.Schema({
  client_id:     { type: mongoose.Schema.Types.ObjectId, ref: 'Client', index: true },
  session_id:    { type: String, required: true },
  agent_name:    { type: String, required: true },
  anomaly_flags: { type: [String], default: [] },
  confidence:    { type: Number, default: 0 },
  severity:      { type: Number, default: 0 },
  raw_state:     { type: mongoose.Schema.Types.Mixed, default: {} },
  completed_at:  { type: Date, default: Date.now },
})

module.exports = mongoose.model('AgentFinding', agentFindingSchema)
```

---

## src/queues/logQueue.js

```js
// Bull queue worker — processes logs async
// Queue name: logProcessingQueue
// Concurrency: 5 parallel jobs
// On job: fetches log from MongoDB → calls Python agent pipeline → saves alert → emits socket events
// On failure: emits processing_error socket event, Bull retries up to 3 times

const Queue = require('bull')
const axios = require('axios')
const Log = require('../models/Log')
const Alert = require('../models/Alert')
const AgentFinding = require('../models/AgentFinding')

let queue = null

module.exports = function(io) {
  queue = new Queue('logProcessingQueue', process.env.REDIS_URL)

  queue.process(5, async (job) => {
    const { log_id, client_id, session_id } = job.data

    const log = await Log.findById(log_id).lean()
    if (!log) throw new Error(`Log ${log_id} not found`)

    // Call Python agent pipeline
    const { data } = await axios.post(
      `${process.env.PYTHON_AGENT_URL}/process-log`,
      { log, session_id, client_id },
      { timeout: 120000 }
    )

    // Save agent findings
    for (const [agentName, finding] of Object.entries(data.agent_findings || {})) {
      if (!finding || !Object.keys(finding).length) continue
      await AgentFinding.create({
        client_id,
        session_id,
        agent_name: agentName,
        anomaly_flags: finding.anomaly_flags || [],
        confidence: finding.confidence || 0,
        severity: finding.severity || 0,
        raw_state: finding,
        completed_at: new Date(),
      })
      if (client_id) {
        io.to(`client_${client_id}`).emit('agent_complete', {
          log_id,
          agent_name: agentName,
          flags: finding.anomaly_flags || [],
          confidence: finding.confidence || 0,
        })
      }
    }

    // Save alert if meaningful threat found
    if (data.alert && data.alert.severity_score > 0) {
      const alert = await Alert.create({
        client_id,
        session_id,
        log_id,
        ...data.alert,
        created_at: new Date(),
      })
      await Log.findByIdAndUpdate(log_id, { processed: true, alert_id: alert._id })
      if (client_id) {
        io.to(`client_${client_id}`).emit('alert_ready', {
          alert_id: alert._id,
          severity: alert.severity_score,
          severity_label: alert.severity_label,
          classification: alert.attack_classification,
          narrative: (alert.attack_narrative || '').slice(0, 200) + '...',
          mitre: alert.mitre_techniques,
        })
      }
    } else {
      await Log.findByIdAndUpdate(log_id, { processed: true })
    }
  })

  queue.on('failed', (job, err) => {
    console.error(`[Queue] Job ${job.id} failed:`, err.message)
    const { client_id, log_id } = job.data
    if (client_id) {
      io.to(`client_${client_id}`).emit('processing_error', { log_id, error: err.message })
    }
  })

  return queue
}

// Export getter so ingest.js can add jobs
module.exports.getQueue = () => queue
```

---

## src/socket/socketHandler.js

```js
// Socket.io handler — per-client room isolation
// Every dashboard client joins room: client_{client_id}
// All socket emits in other files target this room — no cross-client leakage
// Verifies JWT on WebSocket connection — refuses if invalid

const jwt = require('jsonwebtoken')
const Client = require('../models/Client')

module.exports = function(io) {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token
      if (!token) return next(new Error('No token'))
      const decoded = jwt.verify(token, process.env.JWT_SECRET)
      const client = await Client.findById(decoded.client_id)
      if (!client) return next(new Error('Client not found'))
      socket.client = client
      next()
    } catch {
      next(new Error('Invalid token'))
    }
  })

  io.on('connection', (socket) => {
    const clientId = socket.client._id.toString()
    socket.join(`client_${clientId}`)
    console.log(`[Socket] ${socket.client.website_name} connected → room client_${clientId}`)
    socket.on('disconnect', () => {
      console.log(`[Socket] ${socket.client.website_name} disconnected`)
    })
  })
}
```

---

## All API Endpoints

### Auth (public — no JWT)
| Method | Endpoint | Body |
|---|---|---|
| POST | /api/auth/register | name, email, password, website_name, website_url |
| POST | /api/auth/login | email, password |
| GET | /api/auth/me | — (needs JWT) |
| POST | /api/auth/regenerate-key | — (needs JWT) |

### Ingestion (API key — target websites)
| Method | Endpoint | Header | Body |
|---|---|---|---|
| POST | /api/ingest-log | x-api-key (optional) | log_type, source, payload |

### Dashboard (JWT required)
| Method | Endpoint | Notes |
|---|---|---|
| GET | /api/alerts | ?page&limit&severity_label&acknowledged&search |
| GET | /api/alerts/:id | full alert + findings |
| PATCH | /api/alerts/:id/acknowledge | — |
| GET | /api/logs | ?page&limit&log_type&status&search |
| GET | /api/agents/status | — |
| GET | /api/stats | — |
| GET | /api/threat-map | ?timerange=1h|6h|24h|7d |
| POST | /api/chat | message, conversation_history, current_alert_id (SSE) |

### Socket.io Events (server → client, per room)
| Event | Payload |
|---|---|
| log_received | log_id, log_type, source, timestamp |
| agent_complete | log_id, agent_name, flags, confidence |
| alert_ready | alert_id, severity, severity_label, classification, narrative |
| processing_error | log_id, error |

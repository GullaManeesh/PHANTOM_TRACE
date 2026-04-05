require('dotenv').config()
const express = require('express')
const http = require('http')
const { Server } = require('socket.io')
const mongoose = require('mongoose')
const cors = require('cors')

const { logger, httpLogger } = require('./utils/logger')
const { errorHandler, asyncHandler, AppError } = require('./middleware/errorHandler')
const {
  authLimiter,
  ingestLimiter,
  apiLimiter,
  chatLimiter,
  securityHeaders,
} = require('./middleware/security')

const app = express()
const server = http.createServer(app)

const frontendOrigins = (process.env.FRONTEND_URLS || process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean)

const corsOptions = {
  origin: frontendOrigins,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  credentials: true,
}

const io = new Server(server, {
  cors: corsOptions,
  transports: ['websocket', 'polling'],
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
})

// Security middleware
app.use(securityHeaders())
app.use(cors(corsOptions))

// logging & parsing
app.use(express.json({ limit: '10mb' }))
app.use(httpLogger)

// Make io available in all routes
app.use((req, res, next) => {
  req.io = io
  next()
})

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV,
  })
})

// Readiness check endpoint
app.get('/ready', asyncHandler(async (req, res) => {
  const mongoState = mongoose.connection.readyState === 1 ? 'ready' : 'not-ready'
  if (mongoState !== 'ready') {
    return res.status(503).json({ status: 'not-ready', mongodb: mongoState })
  }
  res.json({ status: 'ready' })
}))

// Public routes with auth rate limiting
app.use('/api/auth', authLimiter, require('./routes/auth'))

// Log ingestion routes with API key validation and rate limiting
app.use('/api', ingestLimiter, require('./middleware/validateApiKey'), require('./routes/ingest'))

// Protected routes with JWT verification and rate limiting
const verifyToken = require('./middleware/verifyToken')
app.use('/api/alerts', apiLimiter, verifyToken, require('./routes/alerts'))
app.use('/api/logs', apiLimiter, verifyToken, require('./routes/logs'))
app.use('/api/agents', apiLimiter, verifyToken, require('./routes/agents'))
app.use('/api/stats', apiLimiter, verifyToken, require('./routes/stats'))
app.use('/api/threat-map', apiLimiter, verifyToken, require('./routes/threatmap'))
app.use('/api/chat', chatLimiter, verifyToken, require('./routes/chat'))
app.use('/api/chat-history', apiLimiter, verifyToken, require('./routes/chat-history'))

// 404 handler
app.use((req, res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.path}`, 404, 'NOT_FOUND'))
})

// Global error handler (must be last)
app.use(errorHandler)

// Database connection
mongoose.connect(process.env.MONGODB_URI)
  .then(() => {
    logger.info('✅ MongoDB connected')
  })
  .catch(err => {
    logger.error('MongoDB connection failed:', err)
    process.exit(1)
  })

// Initialize socket and queue handlers
require('./socket/socketHandler')(io)
require('./queues/logQueue')(io)

const PORT = process.env.PORT || 5000

const startServer = async () => {
  try {
    server.listen(PORT, () => {
      logger.info({
        message: '🚀 PhantomTrace backend started',
        port: PORT,
        environment: process.env.NODE_ENV,
        nodeVersion: process.version,
      })
    })
  } catch (error) {
    logger.error('Failed to start server:', error)
    process.exit(1)
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully')
  server.close(async () => {
    await mongoose.disconnect()
    logger.info('Server and database connection closed')
    process.exit(0)
  })
})

process.on('SIGINT', async () => {
  logger.info('SIGINT received, shutting down gracefully')
  server.close(async () => {
    await mongoose.disconnect()
    logger.info('Server and database connection closed')
    process.exit(0)
  })
})

startServer()

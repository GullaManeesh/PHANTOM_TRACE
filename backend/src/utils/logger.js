const pino = require('pino')
const path = require('path')

const isDevelopment = process.env.NODE_ENV === 'development'
const isTest = process.env.NODE_ENV === 'test'
const logLevel = process.env.LOG_LEVEL || (isDevelopment ? 'debug' : 'info')

// Create logger instance
const logger = pino({
  level: isTest ? 'silent' : logLevel,
  transport: isDevelopment && !isTest ? {
    target: 'pino-pretty',
    options: {
      colorize: true,
      translateTime: 'SYS:standard',
      ignore: 'pid,hostname',
      singleLine: false,
    },
  } : undefined,
  timestamp: pino.stdTimeFunctions.isoTime,
})

// Create child loggers for different modules
const createLogger = (module) => {
  return logger.child({ module: path.basename(module) })
}

// Error formatter
const formatError = (error) => {
  return {
    message: error.message,
    code: error.code,
    statusCode: error.statusCode || 500,
    stack: isDevelopment ? error.stack : undefined,
    originalError: error.originalError ? formatError(error.originalError) : undefined,
  }
}

// Request/Response middleware
const httpLogger = (req, res, next) => {
  const startTime = Date.now()
  const requestId = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

  req.id = requestId
  res.locals.requestId = requestId

  res.on('finish', () => {
    const duration = Date.now() - startTime
    const level = res.statusCode >= 400 ? 'warn' : 'info'

    const logData = {
      requestId,
      method: req.method,
      path: req.path,
      query: Object.keys(req.query).length > 0 ? req.query : undefined,
      statusCode: res.statusCode,
      contentLength: res.get('content-length') || 0,
      duration: `${duration}ms`,
      userAgent: req.get('user-agent'),
      ip: req.ip,
    }

    if (res.statusCode >= 400) {
      logData.error = res.locals.error ? formatError(res.locals.error) : undefined
    }

    logger[level](logData)
  })

  next()
}

module.exports = {
  logger,
  createLogger,
  httpLogger,
  formatError,
}

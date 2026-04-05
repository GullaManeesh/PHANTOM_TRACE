const { createLogger } = require('../utils/logger')

const logger = createLogger(__filename)

class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message)
    this.statusCode = statusCode
    this.code = code
    this.timestamp = new Date().toISOString()
    Error.captureStackTrace(this, this.constructor)
  }
}

// Validation error handler
const handleValidationError = (error) => {
  if (error.errors) {
    const formatted = error.errors.map(err => ({
      path: err.path.join('.'),
      message: err.message,
      code: err.code,
    }))
    return new AppError(
      `Validation failed: ${formatted.map(e => e.message).join(', ')}`,
      400,
      'VALIDATION_ERROR'
    )
  }
  return error
}

// Global error handler middleware
const errorHandler = (err, req, res, next) => {
  const error = err instanceof AppError ? err : new AppError(err.message || 'Internal Server Error', 500)

  // Log error
  logger.error({
    requestId: req.id,
    error: {
      message: error.message,
      code: error.code,
      statusCode: error.statusCode,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
    },
    request: {
      method: req.method,
      path: req.path,
    },
  })

  // Send response
  res.status(error.statusCode).json({
    error: {
      message: error.message,
      code: error.code,
      statusCode: error.statusCode,
      requestId: req.id,
      timestamp: error.timestamp,
    },
  })
}

// Async error wrapper
const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next)
  }
}

// Validation middleware
const validate = (schema) => {
  return asyncHandler((req, res, next) => {
    const result = schema.safeParse({
      ...req.body,
      ...req.query,
      ...req.params,
    })

    if (!result.success) {
      const error = new AppError('Validation failed', 400, 'VALIDATION_ERROR')
      error.details = result.error.errors.map(err => ({
        path: err.path.join('.'),
        message: err.message,
      }))
      throw error
    }

    // Attach validated data to request
    req.validated = result.data
    next()
  })
}

module.exports = {
  AppError,
  errorHandler,
  asyncHandler,
  validate,
  handleValidationError,
}

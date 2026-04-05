const rateLimit = require('express-rate-limit')
const helmet = require('helmet')

// Rate limiters for different endpoints

// Strict rate limit for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'development' ? 100 : 5, // Relaxed for dev, strict for prod
  handler: (req, res) => {
    res.status(429).json({ error: 'Too many login attempts, please try again later' })
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => process.env.NODE_ENV === 'test',
})

// Log ingestion rate limit (per API key)
const ingestLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 1000, // 1000 requests per minute
  keyGenerator: (req) => {
    return req.headers['x-api-key'] || req.ip
  },
  handler: (req, res) => {
    res.status(429).json({ error: 'Too many log submissions, please try again later' })
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => process.env.NODE_ENV === 'test',
})

// API rate limit (per user/token)
const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 100, // 100 requests per minute
  keyGenerator: (req) => {
    return req.client?._id?.toString() || req.ip
  },
  handler: (req, res) => {
    res.status(429).json({ error: 'Too many requests, please try again later' })
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => process.env.NODE_ENV === 'test',
})

// Chat endpoint rate limit (more restrictive)
const chatLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 10, // 10 requests per minute
  keyGenerator: (req) => {
    return req.client?._id?.toString() || req.ip
  },
  handler: (req, res) => {
    res.status(429).json({ error: 'Chat rate limit exceeded, please try again later' })
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => process.env.NODE_ENV === 'test',
})

// Security headers middleware
const securityHeaders = () => {
  return helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        fontSrc: ["'self'"],
        connectSrc: ["'self'", process.env.FRONTEND_URL],
      },
    },
    hsts: {
      maxAge: 31536000, // 1 year
      includeSubDomains: true,
      preload: true,
    },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    noSniff: true,
    xssFilter: true,
  })
}

// CORS validation
const corsValidator = (req, res, next) => {
  const allowedOrigins = (process.env.FRONTEND_URLS || process.env.FRONTEND_URL || '').split(',').map(s => s.trim()).filter(Boolean)

  if (process.env.NODE_ENV === 'development') {
    // Allow all in development
    return next()
  }

  const origin = req.headers.origin
  if (origin && allowedOrigins.some(allowed => origin.includes(allowed))) {
    return next()
  }

  if (req.method === 'OPTIONS') {
    return res.status(403).json({ error: 'CORS not allowed' })
  }

  next()
}

module.exports = {
  authLimiter,
  ingestLimiter,
  apiLimiter,
  chatLimiter,
  securityHeaders,
  corsValidator,
}

const dotenv = require('dotenv')

// Load test environment variables
dotenv.config({ path: '.env.test' })

// Set test database
if (!process.env.MONGODB_URI) {
  process.env.MONGODB_URI = 'mongodb://localhost:27017/threatsense-test'
}

// Mock logger in tests
process.env.LOG_LEVEL = 'silent'

// Set short timeouts for tests
process.env.JWT_EXPIRES_IN = '1h'
process.env.JWT_SECRET = 'test-secret-key-12345'

// Suppress console logs in tests
if (process.env.VERBOSE_TESTS !== 'true') {
  global.console = {
    ...console,
    log: jest.fn(),
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    // Keep error for debugging
    error: console.error,
  }
}

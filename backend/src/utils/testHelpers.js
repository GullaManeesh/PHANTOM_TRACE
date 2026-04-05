const mongoose = require('mongoose')
const { MongoMemoryServer } = require('mongodb-memory-server')
const jwt = require('jsonwebtoken')
const bcrypt = require('bcryptjs')
const Client = require('../models/Client')

let mongoServer

// Setup test database
const connectTestDB = async () => {
  try {
    mongoServer = await MongoMemoryServer.create()
    const mongoUri = mongoServer.getUri()
    await mongoose.connect(mongoUri)
  } catch (error) {
    console.error('Failed to connect to test database:', error)
    throw error
  }
}

// Teardown test database
const disconnectTestDB = async () => {
  try {
    await mongoose.disconnect()
    if (mongoServer) {
      await mongoServer.stop()
    }
  } catch (error) {
    console.error('Failed to disconnect from test database:', error)
    throw error
  }
}

// Clear all collections
const clearDB = async () => {
  const collections = mongoose.connection.collections
  for (const key in collections) {
    const collection = collections[key]
    await collection.deleteMany({})
  }
}

// Create test client
const createTestClient = async (overrides = {}) => {
  const clientData = {
    name: 'Test Client',
    email: 'test@example.com',
    password_hash: await bcrypt.hash('password123', 12),
    website_name: 'Test Website',
    website_url: 'http://localhost:3000',
    api_key: 'ts_live_test_key_12345',
    ...overrides,
  }

  const client = await Client.create(clientData)
  return client
}

// Create test JWT
const createTestJWT = (clientId) => {
  return jwt.sign(
    { client_id: clientId, email: 'test@example.com' },
    process.env.JWT_SECRET || 'test-secret-key-12345',
    { expiresIn: '1h' }
  )
}

// Test user data
const testUsers = {
  validUser: {
    name: 'John Doe',
    email: 'john@example.com',
    password: 'password123',
    website_name: 'Test Site',
    website_url: 'http://localhost:3000',
  },
  invalidUser: {
    email: 'invalid@example.com',
    password: 'wrongpassword',
  },
}

// Test log data
const testLogs = {
  authLog: {
    log_type: 'auth',
    source: 'web',
    payload: {
      user_id: 'user123',
      status: 'success',
      source_ip: '192.168.1.1',
    },
  },
  networkLog: {
    log_type: 'network',
    source: 'firewall',
    payload: {
      source_ip: '185.220.101.45',
      destination_ip: '10.0.0.1',
      port: 443,
      protocol: 'HTTPS',
    },
  },
  unknownLog: {
    log_type: 'unknown',
    source: 'unknown',
    payload: {
      data: 'some random data',
    },
  },
}

module.exports = {
  connectTestDB,
  disconnectTestDB,
  clearDB,
  createTestClient,
  createTestJWT,
  testUsers,
  testLogs,
}

const request = require('supertest')
const express = require('express')
const { connectTestDB, disconnectTestDB, clearDB, createTestClient, testLogs } = require('../utils/testHelpers')
const ingestRouter = require('../routes/ingest')
const validateApiKey = require('../middleware/validateApiKey')
const Log = require('../models/Log')

const app = express()
app.use(express.json())
app.use('/api', validateApiKey, ingestRouter)

describe('Ingest Routes', () => {
  let testClient
  let apiKey

  beforeAll(async () => {
    await connectTestDB()
  })

  afterAll(async () => {
    await disconnectTestDB()
  })

  beforeEach(async () => {
    await clearDB()
    testClient = await createTestClient()
    apiKey = testClient.api_key
  })

  describe('POST /api/ingest-log', () => {
    it('should accept log with valid API key', async () => {
      const res = await request(app)
        .post('/api/ingest-log')
        .set('x-api-key', apiKey)
        .send(testLogs.authLog)

      expect(res.status).toBe(201)
      expect(res.body).toHaveProperty('log_id')
      expect(res.body).toHaveProperty('session_id')
      expect(res.body.accepted).toBe(true)
    })

    it('should accept log without API key (unknown source)', async () => {
      const res = await request(app)
        .post('/api/ingest-log')
        .send(testLogs.authLog)

      expect(res.status).toBe(201)
      expect(res.body).toHaveProperty('log_id')
      expect(res.body.accepted).toBe(true)
    })

    it('should reject invalid API key but still accept log', async () => {
      const res = await request(app)
        .post('/api/ingest-log')
        .set('x-api-key', 'invalid-key')
        .send(testLogs.authLog)

      expect(res.status).toBe(201)
      expect(res.body.accepted).toBe(true)
    })

    it('should create log in database', async () => {
      await request(app)
        .post('/api/ingest-log')
        .set('x-api-key', apiKey)
        .send({
          log_type: 'auth',
          source: 'web',
          payload: { user: 'test' },
        })

      const logs = await Log.find({ client_id: testClient._id })
      expect(logs.length).toBe(1)
      expect(logs[0].log_type).toBe('auth')
    })

    it('should tag unknown source logs correctly', async () => {
      await request(app)
        .post('/api/ingest-log')
        .send(testLogs.authLog)

      const logs = await Log.find()
      expect(logs[0].client_id).toBeNull()
      expect(logs[0].client_name).toBe('unknown_source')
    })

    it('should handle missing payload gracefully', async () => {
      const res = await request(app)
        .post('/api/ingest-log')
        .set('x-api-key', apiKey)
        .send({
          log_type: 'auth',
          source: 'web',
        })

      expect(res.status).toBe(201)
      expect(res.body.accepted).toBe(true)
    })

    it('should accept various log types', async () => {
      const logTypes = ['auth', 'network', 'process', 'behavioral', 'dns', 'unknown']

      for (const logType of logTypes) {
        const res = await request(app)
          .post('/api/ingest-log')
          .set('x-api-key', apiKey)
          .send({
            log_type: logType,
            source: 'test',
            payload: {},
          })

        expect(res.status).toBe(201)
      }

      const logs = await Log.find()
      expect(logs.length).toBe(logTypes.length)
    })

    it('should generate unique session IDs', async () => {
      const res1 = await request(app)
        .post('/api/ingest-log')
        .set('x-api-key', apiKey)
        .send(testLogs.authLog)

      const res2 = await request(app)
        .post('/api/ingest-log')
        .set('x-api-key', apiKey)
        .send(testLogs.authLog)

      expect(res1.body.session_id).not.toBe(res2.body.session_id)
    })

    it('should use auth_token from headers if provided', async () => {
      const res = await request(app)
        .post('/api/ingest-log')
        .set('x-api-key', apiKey)
        .send(testLogs.authLog)

      const log = await Log.findById(res.body.log_id)
      expect(log.client_id.toString()).toBe(testClient._id.toString())
    })

    it('should handle large payloads', async () => {
      const largePayload = {
        log_type: 'network',
        source: 'test',
        payload: {
          data: 'x'.repeat(1000000), // 1MB of data
        },
      }

      const res = await request(app)
        .post('/api/ingest-log')
        .set('x-api-key', apiKey)
        .send(largePayload)

      expect(res.status).toBe(413)
    })
  })
})

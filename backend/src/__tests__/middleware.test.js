const { connectTestDB, disconnectTestDB, clearDB, createTestClient, createTestJWT } = require('../utils/testHelpers')
const verifyToken = require('../middleware/verifyToken')
const validateApiKey = require('../middleware/validateApiKey')

describe('Middleware', () => {
  beforeAll(async () => {
    await connectTestDB()
  })

  afterAll(async () => {
    await disconnectTestDB()
  })

  beforeEach(async () => {
    await clearDB()
  })

  describe('verifyToken', () => {
    it('should verify valid JWT token', async () => {
      const testClient = await createTestClient()
      const token = createTestJWT(testClient._id)

      const req = {
        headers: {
          authorization: `Bearer ${token}`,
        },
      }

      const res = {}
      const next = jest.fn()

      await verifyToken(req, res, next)

      expect(next).toHaveBeenCalled()
      expect(req.client).toBeDefined()
      expect(req.client._id.toString()).toBe(testClient._id.toString())
    })

    it('should reject request without token', async () => {
      const req = {
        headers: {},
      }

      const res = {
        status: jest.fn().mockReturnValue({
          json: jest.fn(),
        }),
      }

      const next = jest.fn()

      await verifyToken(req, res, next)

      expect(res.status).toHaveBeenCalledWith(401)
      expect(next).not.toHaveBeenCalled()
    })

    it('should reject invalid token', async () => {
      const req = {
        headers: {
          authorization: 'Bearer invalid-token',
        },
      }

      const res = {
        status: jest.fn().mockReturnValue({
          json: jest.fn(),
        }),
      }

      const next = jest.fn()

      await verifyToken(req, res, next)

      expect(res.status).toHaveBeenCalledWith(401)
      expect(next).not.toHaveBeenCalled()
    })

    it('should reject expired token', async () => {
      const testClient = await createTestClient()
      const expiredToken = require('jsonwebtoken').sign(
        { client_id: testClient._id },
        process.env.JWT_SECRET || 'test-secret-key-12345',
        { expiresIn: '-1h' }
      )

      const req = {
        headers: {
          authorization: `Bearer ${expiredToken}`,
        },
      }

      const res = {
        status: jest.fn().mockReturnValue({
          json: jest.fn(),
        }),
      }

      const next = jest.fn()

      await verifyToken(req, res, next)

      expect(res.status).toHaveBeenCalledWith(401)
    })
  })

  describe('validateApiKey', () => {
    it('should validate correct API key', async () => {
      const testClient = await createTestClient()

      const req = {
        path: '/ingest-log',
        headers: {
          'x-api-key': testClient.api_key,
        },
      }

      const res = {}
      const next = jest.fn()

      await validateApiKey(req, res, next)

      expect(next).toHaveBeenCalled()
      expect(req.isKnownSource).toBe(true)
      expect(req.ingestClient).toBeDefined()
      expect(req.ingestClient._id.toString()).toBe(testClient._id.toString())
    })

    it('should handle missing API key gracefully', async () => {
      const req = {
        path: '/ingest-log',
        headers: {},
      }

      const res = {}
      const next = jest.fn()

      await validateApiKey(req, res, next)

      expect(next).toHaveBeenCalled()
      expect(req.isKnownSource).toBe(false)
      expect(req.ingestClient).toBeDefined()
      expect(req.ingestClient.website_name).toBe('unknown_source')
    })

    it('should handle invalid API key', async () => {
      const req = {
        path: '/ingest-log',
        headers: {
          'x-api-key': 'invalid-key',
        },
      }

      const res = {}
      const next = jest.fn()

      await validateApiKey(req, res, next)

      expect(next).toHaveBeenCalled()
      expect(req.isKnownSource).toBe(false)
      expect(req.ingestClient).toBeDefined()
      expect(req.ingestClient.website_name).toBe('unknown_source')
    })

    it('should skip validation for non-ingest endpoints', async () => {
      const req = {
        path: '/alerts',
        headers: {
          'x-api-key': 'ignored',
        },
      }

      const res = {}
      const next = jest.fn()

      await validateApiKey(req, res, next)

      expect(next).toHaveBeenCalled()
      expect(req.ingestClient).toBeUndefined()
      expect(req.isKnownSource).toBeUndefined()
    })
  })
})

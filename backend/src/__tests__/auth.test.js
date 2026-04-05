const request = require('supertest')
const express = require('express')
const mongoose = require('mongoose')
const { connectTestDB, disconnectTestDB, clearDB, createTestClient, testUsers } = require('../utils/testHelpers')
const authRouter = require('../routes/auth')
const Client = require('../models/Client')

const app = express()
app.use(express.json())
app.use('/api/auth', authRouter)

describe('Auth Routes', () => {
  beforeAll(async () => {
    await connectTestDB()
  })

  afterAll(async () => {
    await disconnectTestDB()
  })

  beforeEach(async () => {
    await clearDB()
  })

  describe('POST /api/auth/register', () => {
    it('should register a new client successfully', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send(testUsers.validUser)

      expect(res.status).toBe(201)
      expect(res.body).toHaveProperty('token')
      expect(res.body).toHaveProperty('api_key')
      expect(res.body.client).toHaveProperty('email', testUsers.validUser.email)
      expect(res.body.api_key).toMatch(/^ts_live_/)
    })

    it('should reject duplicate email', async () => {
      await request(app)
        .post('/api/auth/register')
        .send(testUsers.validUser)

      const res = await request(app)
        .post('/api/auth/register')
        .send(testUsers.validUser)

      expect(res.status).toBe(409)
      expect(res.body.error).toContain('already registered')
    })

    it('should reject missing required fields', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test@example.com',
          password: 'password123',
        })

      expect(res.status).toBe(400)
      expect(res.body.error).toContain('invalid or required')
    })

    it('should reject invalid email', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          ...testUsers.validUser,
          email: 'invalid-email',
        })

      expect(res.status).toBe(400)
    })

    it('should reject short password', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          ...testUsers.validUser,
          password: 'short',
        })

      expect(res.status).toBe(400)
    })
  })

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app)
        .post('/api/auth/register')
        .send(testUsers.validUser)
    })

    it('should login successfully with valid credentials', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: testUsers.validUser.email,
          password: testUsers.validUser.password,
        })

      expect(res.status).toBe(200)
      expect(res.body).toHaveProperty('token')
      expect(res.body.client).toHaveProperty('email', testUsers.validUser.email)
    })

    it('should reject invalid email', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'nonexistent@example.com',
          password: testUsers.validUser.password,
        })

      expect(res.status).toBe(401)
      expect(res.body.error).toContain('Invalid')
    })

    it('should reject invalid password', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: testUsers.validUser.email,
          password: 'wrongpassword',
        })

      expect(res.status).toBe(401)
      expect(res.body.error).toContain('Invalid')
    })

    it('should return api_key on successful login', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: testUsers.validUser.email,
          password: testUsers.validUser.password,
        })

      expect(res.body.client).toHaveProperty('api_key')
      expect(res.body.client.api_key).toMatch(/^ts_live_/)
    })
  })

  describe('POST /api/auth/regenerate-key', () => {
    let token

    beforeEach(async () => {
      const registerRes = await request(app)
        .post('/api/auth/register')
        .send(testUsers.validUser)

      token = registerRes.body.token
    })

    it('should regenerate API key with valid token', async () => {
      const oldKeyRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`)

      const oldKey = oldKeyRes.body.client.api_key

      const res = await request(app)
        .post('/api/auth/regenerate-key')
        .set('Authorization', `Bearer ${token}`)

      expect(res.status).toBe(200)
      expect(res.body).toHaveProperty('api_key')
      expect(res.body.api_key).not.toBe(oldKey)
      expect(res.body.api_key).toMatch(/^ts_live_/)
    })

    it('should reject request without token', async () => {
      const res = await request(app)
        .post('/api/auth/regenerate-key')

      expect(res.status).toBe(401)
    })

    it('should reject invalid token', async () => {
      const res = await request(app)
        .post('/api/auth/regenerate-key')
        .set('Authorization', 'Bearer invalid-token')

      expect(res.status).toBe(401)
    })
  })

  describe('GET /api/auth/me', () => {
    let token

    beforeEach(async () => {
      const registerRes = await request(app)
        .post('/api/auth/register')
        .send(testUsers.validUser)

      token = registerRes.body.token
    })

    it('should return current client profile', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`)

      expect(res.status).toBe(200)
      expect(res.body.client).toHaveProperty('email', testUsers.validUser.email)
      expect(res.body.client.password_hash).toBeUndefined()
    })

    it('should reject request without token', async () => {
      const res = await request(app)
        .get('/api/auth/me')

      expect(res.status).toBe(401)
    })
  })
})

const express = require('express')
const router = express.Router()
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const crypto = require('crypto')
const Client = require('../models/Client')
const verifyToken = require('../middleware/verifyToken')
const { registerSchema, loginSchema } = require('../validators')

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

router.post('/register', async (req, res) => {
  try {
    const validData = registerSchema.parse(req.body)
    const { name, email, password, website_name, website_url } = validData

    const existing = await Client.findOne({ email })
    if (existing) return res.status(409).json({ error: 'Email already registered' })

    const password_hash = await bcrypt.hash(password, 12)
    const api_key = generateApiKey()

    const client = await Client.create({ name, email, password_hash, website_name, website_url: website_url || '', api_key })
    const token = signToken(client._id, client.email)

    res.status(201).json({
      token,
      api_key,
      client: { _id: client._id, name: client.name, email: client.email, website_name: client.website_name, website_url: client.website_url }
    })
  } catch (err) {
    if (err.name === 'ZodError') {
      const fieldErrors = err.errors.map(e => `${e.path[0]}: ${e.message}`).join('; ')
      return res.status(400).json({ error: fieldErrors })
    }
    console.error('[Register]', err.message)
    res.status(500).json({ error: 'Registration failed' })
  }
})

router.post('/login', async (req, res) => {
  try {
    const validData = loginSchema.parse(req.body)
    const { email, password } = validData

    const client = await Client.findOne({ email })
    if (!client || !(await bcrypt.compare(password, client.password_hash))) {
      return res.status(401).json({ error: 'Invalid credentials' })
    }
    const token = signToken(client._id, client.email)
    res.json({
      token,
      client: { _id: client._id, name: client.name, email: client.email, website_name: client.website_name, website_url: client.website_url, api_key: client.api_key }
    })
  } catch (err) {
    if (err.name === 'ZodError') {
      return res.status(400).json({ error: 'Validation failed' })
    }
    res.status(500).json({ error: 'Login failed' })
  }
})

router.get('/me', verifyToken, (req, res) => {
  res.json({ client: req.client })
})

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

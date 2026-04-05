const jwt = require('jsonwebtoken')
const Client = require('../models/Client')

module.exports = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No token provided' })
    }
    const token = authHeader.split(' ')[1]
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    const client = await Client.findById(decoded.client_id).select('-password_hash')
    if (!client) return res.status(401).json({ error: 'Client not found' })
    req.client = client
    next()
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' })
  }
}

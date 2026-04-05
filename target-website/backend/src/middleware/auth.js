const jwt = require('jsonwebtoken')
const Student = require('../models/Student')

module.exports = async function authMiddleware(req, res, next) {
  try {
    const token = req.headers.authorization?.split(' ')[1]
    if (!token) {
      return res.status(401).json({ error: 'No token provided' })
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    const student = await Student.findById(decoded.id).select('-password_hash')

    if (!student) {
      return res.status(401).json({ error: 'Student not found' })
    }

    req.student = student
    next()
  } catch (error) {
    return res.status(401).json({ error: 'Invalid token' })
  }
}

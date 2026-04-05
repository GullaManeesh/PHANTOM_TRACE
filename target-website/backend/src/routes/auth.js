const express = require('express')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const Student = require('../models/Student')
const sendLog = require('../utils/sendLog')
const auth = require('../middleware/auth')

const router = express.Router()

function signToken(student) {
  return jwt.sign(
    { id: student._id, email: student.email, role: student.role },
    process.env.JWT_SECRET,
    { expiresIn: '24h' }
  )
}

router.post('/register', async (req, res) => {
  try {
    const { name, email, password, roll_number, department, year, semester } = req.body

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'name, email and password are required' })
    }

    const existing = await Student.findOne({ email })
    if (existing) {
      sendLog('auth', {
        event: 'registration',
        user_id: email,
        status: 'failed',
        reason: 'duplicate_email',
      }, req)
      return res.status(409).json({ error: 'Email already registered' })
    }

    const password_hash = await bcrypt.hash(password, 10)

    const student = await Student.create({
      name,
      email,
      password_hash,
      roll_number: roll_number || '',
      department: department || '',
      year: year || 1,
      semester: semester || 1,
    })

    const token = signToken(student)

    sendLog('auth', {
      event: 'registration',
      user_id: student.email,
      roll_number: student.roll_number,
      status: 'success',
    }, req)

    return res.status(201).json({
      token,
      student: {
        _id: student._id,
        name: student.name,
        email: student.email,
        roll_number: student.roll_number,
        department: student.department,
        year: student.year,
        semester: student.semester,
        role: student.role,
      },
    })
  } catch (error) {
    return res.status(500).json({ error: 'Registration failed' })
  }
})

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body

    const student = await Student.findOne({ email })
    if (!student || !(await bcrypt.compare(password, student.password_hash))) {
      sendLog('auth', {
        event: 'login',
        user_id: email || 'unknown',
        status: 'failed',
      }, req)
      return res.status(401).json({ error: 'Invalid credentials' })
    }

    const token = signToken(student)

    sendLog('auth', {
      event: 'login',
      user_id: student.email,
      status: 'success',
    }, req)

    return res.json({
      token,
      student: {
        _id: student._id,
        name: student.name,
        email: student.email,
        roll_number: student.roll_number,
        department: student.department,
        year: student.year,
        semester: student.semester,
        role: student.role,
      },
    })
  } catch (error) {
    return res.status(500).json({ error: 'Login failed' })
  }
})

router.get('/me', auth, (req, res) => {
  res.json({ student: req.student })
})

router.post('/logout', auth, (req, res) => {
  sendLog('auth', {
    event: 'logout',
    user_id: req.student.email,
    status: 'success',
  }, req)

  res.json({ success: true })
})

module.exports = router

const express = require('express')
const Student = require('../models/Student')
const sendLog = require('../utils/sendLog')

const router = express.Router()

router.get('/', (req, res) => {
  sendLog('behavioral', {
    event: 'view_profile',
    user_id: req.student.email,
    status: 'success',
  }, req)

  res.json({ student: req.student })
})

router.put('/', async (req, res) => {
  try {
    const { name, department, year, semester } = req.body

    const updated = await Student.findByIdAndUpdate(
      req.student._id,
      {
        ...(name !== undefined ? { name } : {}),
        ...(department !== undefined ? { department } : {}),
        ...(year !== undefined ? { year } : {}),
        ...(semester !== undefined ? { semester } : {}),
      },
      { new: true }
    ).select('-password_hash')

    sendLog('behavioral', {
      event: 'profile_update',
      user_id: req.student.email,
      status: 'success',
    }, req)

    res.json({ student: updated })
  } catch (error) {
    res.status(500).json({ error: 'Failed to update profile' })
  }
})

module.exports = router

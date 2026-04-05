const express = require('express')
const Notice = require('../models/Notice')
const sendLog = require('../utils/sendLog')

const router = express.Router()

router.get('/', async (req, res) => {
  try {
    let notices = await Notice.find().sort({ published_at: -1 }).limit(30)

    if (notices.length === 0) {
      notices = await Notice.insertMany([
        {
          title: 'Mid-Semester Exam Schedule',
          content: 'Mid-semester exams begin next Monday. Please check the exam portal for room numbers.',
          published_by: 'Controller of Examinations',
        },
        {
          title: 'Assignment Portal Maintenance',
          content: 'Assignment uploads will be unavailable from 2:00 AM to 4:00 AM on Sunday.',
          published_by: 'IT Department',
        },
      ])
    }

    sendLog('network', {
      event: 'view_notices',
      status: 'success',
      notice_count: notices.length,
    }, req)

    res.json({ notices })
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch notices' })
  }
})

module.exports = router

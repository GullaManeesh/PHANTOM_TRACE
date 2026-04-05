const express = require('express')
const Grade = require('../models/Grade')
const sendLog = require('../utils/sendLog')
const Student = require('../models/Student')

const router = express.Router()

router.get('/', async (req, res) => {
  try {
    const grades = await Grade.find({ student_id: req.student._id }).sort({ createdAt: -1 })

    sendLog('behavioral', {
      event: 'view_grades',
      user_id: req.student.email,
      grade_count: grades.length,
      status: 'success',
    }, req)

    res.json({ grades })
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch grades' })
  }
})

router.get('/all', async (req, res) => {
  try {
    if (req.student.role !== 'admin') {
      sendLog('behavioral', {
        event: 'privilege_escalation_attempt',
        user_id: req.student.email,
        status: 'blocked',
        endpoint: '/api/grades/all',
      }, req)
      return res.status(403).json({ error: 'Forbidden: admin access required' })
    }

    const grades = await Grade.find({})
      .sort({ updatedAt: -1 })
      .limit(300)
      .lean()

    const studentIds = [...new Set(grades.map((g) => String(g.student_id)))]
    const students = await Student.find({ _id: { $in: studentIds } }).select('name email roll_number department').lean()
    const byId = new Map(students.map((s) => [String(s._id), s]))

    sendLog('behavioral', {
      event: 'admin_grade_export',
      user_id: req.student.email,
      status: 'success',
      record_count: grades.length,
    }, req)

    res.json({
      grades: grades.map((grade) => ({
        ...grade,
        student: byId.get(String(grade.student_id)) || null,
      })),
    })
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch all grades' })
  }
})

router.post('/seed-demo', async (req, res) => {
  try {
    const existing = await Grade.find({ student_id: req.student._id })
    if (existing.length > 0) {
      return res.json({ message: 'Demo grades already exist' })
    }

    const demo = [
      { course_code: 'CS101', course_name: 'Data Structures', grade: 'A', credits: 4, semester: 'Sem 1' },
      { course_code: 'MA201', course_name: 'Discrete Mathematics', grade: 'B+', credits: 3, semester: 'Sem 1' },
      { course_code: 'CS204', course_name: 'Computer Networks', grade: 'A-', credits: 4, semester: 'Sem 2' },
    ].map((item) => ({ ...item, student_id: req.student._id }))

    await Grade.insertMany(demo)

    sendLog('process', {
      event: 'seed_demo_grades',
      user_id: req.student.email,
      count: demo.length,
      status: 'success',
    }, req)

    res.status(201).json({ message: 'Demo grades created' })
  } catch (error) {
    res.status(500).json({ error: 'Failed to seed demo grades' })
  }
})

module.exports = router

const express = require('express')
const Student = require('../models/Student')
const Assignment = require('../models/Assignment')
const Grade = require('../models/Grade')
const sendLog = require('../utils/sendLog')

const router = express.Router()

router.get('/overview', async (req, res) => {
  try {
    if (req.student.role !== 'admin') {
      sendLog('behavioral', {
        event: 'privilege_escalation_attempt',
        user_id: req.student.email,
        status: 'blocked',
        endpoint: '/api/admin/overview',
      }, req)
      return res.status(403).json({ error: 'Forbidden: admin access required' })
    }

    const studentCount = await Student.countDocuments()

    sendLog('behavioral', {
      event: 'admin_overview_access',
      user_id: req.student.email,
      status: 'success',
    }, req)

    res.json({
      total_students: studentCount,
      generated_at: new Date().toISOString(),
    })
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch admin overview' })
  }
})

router.get('/students', async (req, res) => {
  try {
    if (req.student.role !== 'admin') {
      sendLog('behavioral', {
        event: 'privilege_escalation_attempt',
        user_id: req.student.email,
        status: 'blocked',
        endpoint: '/api/admin/students',
      }, req)
      return res.status(403).json({ error: 'Forbidden: admin access required' })
    }

    const students = await Student.find({}).select('-password_hash').sort({ createdAt: -1 }).limit(300).lean()

    sendLog('behavioral', {
      event: 'admin_students_access',
      user_id: req.student.email,
      status: 'success',
      record_count: students.length,
    }, req)

    res.json({ students })
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch students' })
  }
})

router.get('/logs', async (req, res) => {
  try {
    if (req.student.role !== 'admin') {
      sendLog('behavioral', {
        event: 'privilege_escalation_attempt',
        user_id: req.student.email,
        status: 'blocked',
        endpoint: '/api/admin/logs',
      }, req)
      return res.status(403).json({ error: 'Forbidden: admin access required' })
    }

    const [recentAssignments, recentGrades, recentStudents] = await Promise.all([
      Assignment.find({}).sort({ updatedAt: -1 }).limit(80).select('title course student_id status updatedAt').lean(),
      Grade.find({}).sort({ updatedAt: -1 }).limit(80).select('course_code course_name grade student_id updatedAt').lean(),
      Student.find({}).sort({ updatedAt: -1 }).limit(80).select('email role updatedAt').lean(),
    ])

    const logs = [
      ...recentAssignments.map((a) => ({
        kind: 'assignment',
        event: 'assignment_activity',
        at: a.updatedAt,
        student_id: a.student_id,
        detail: `${a.title} (${a.course}) - ${a.status}`,
      })),
      ...recentGrades.map((g) => ({
        kind: 'grade',
        event: 'grade_activity',
        at: g.updatedAt,
        student_id: g.student_id,
        detail: `${g.course_code} ${g.course_name} => ${g.grade}`,
      })),
      ...recentStudents.map((s) => ({
        kind: 'student',
        event: 'account_activity',
        at: s.updatedAt,
        detail: `${s.email} (${s.role})`,
      })),
    ]
      .sort((a, b) => new Date(b.at) - new Date(a.at))
      .slice(0, 200)

    sendLog('behavioral', {
      event: 'admin_logs_access',
      user_id: req.student.email,
      status: 'success',
      record_count: logs.length,
    }, req)

    res.json({ logs })
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch logs' })
  }
})

module.exports = router

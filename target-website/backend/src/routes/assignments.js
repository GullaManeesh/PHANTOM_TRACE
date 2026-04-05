const express = require('express')
const multer = require('multer')
const Assignment = require('../models/Assignment')
const sendLog = require('../utils/sendLog')

const router = express.Router()
const upload = multer({ storage: multer.memoryStorage() })

router.get('/', async (req, res) => {
  try {
    const assignments = await Assignment.find({ student_id: req.student._id }).sort({ submitted_at: -1 })

    sendLog('behavioral', {
      event: 'view_assignments',
      user_id: req.student.email,
      assignment_count: assignments.length,
      status: 'success',
    }, req)

    res.json({ assignments })
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch assignments' })
  }
})

router.post('/submit', upload.single('file'), async (req, res) => {
  try {
    const { title, course, content } = req.body

    if (!title || !course) {
      return res.status(400).json({ error: 'title and course are required' })
    }

    const assignment = await Assignment.create({
      student_id: req.student._id,
      title,
      course,
      content: content || '',
      file_name: req.file?.originalname || '',
      status: 'submitted',
    })

    sendLog('process', {
      event: 'assignment_submit',
      user_id: req.student.email,
      assignment_title: title,
      course,
      has_file: Boolean(req.file),
      status: 'success',
    }, req)

    res.status(201).json({ assignment })
  } catch (error) {
    res.status(500).json({ error: 'Failed to submit assignment' })
  }
})

router.post('/:id/submit', upload.single('file'), async (req, res) => {
  try {
    const { title, course, content } = req.body

    const assignment = await Assignment.create({
      student_id: req.student._id,
      title: title || `Assignment ${req.params.id}`,
      course: course || 'General',
      content: content || '',
      file_name: req.file?.originalname || '',
      status: 'submitted',
    })

    sendLog('process', {
      event: 'assignment_submit',
      user_id: req.student.email,
      assignment_title: assignment.title,
      assignment_ref: req.params.id,
      has_file: Boolean(req.file),
      status: 'success',
    }, req)

    res.status(201).json({ assignment })
  } catch (error) {
    res.status(500).json({ error: 'Failed to submit assignment' })
  }
})

router.get('/download', async (req, res) => {
  try {
    const assignment = await Assignment.findOne({ student_id: req.student._id })
      .sort({ submitted_at: -1 })
      .lean()

    const material = assignment || {
      title: 'Course Material Pack',
      course: 'General',
      file_name: 'course_material.pdf',
    }

    const bytes = material.file_name ? (8 * 1024 * 1024) : (1024 * 1024)

    sendLog('behavioral', {
      event: 'material_downloaded',
      user_id: req.student.email,
      assignment_title: material.title,
      bytes_downloaded: bytes,
      baseline_bytes: 2 * 1024 * 1024,
      status: 'success',
    }, req)

    res.json({ success: true, assignment: material })
  } catch (error) {
    res.status(500).json({ error: 'Download failed' })
  }
})

router.get('/:id/download', async (req, res) => {
  try {
    const assignment = await Assignment.findOne({
      _id: req.params.id,
      student_id: req.student._id,
    }).lean()

    if (!assignment) {
      return res.status(404).json({ error: 'Assignment not found' })
    }

    const bytes = assignment.file_name ? (8 * 1024 * 1024) : (1024 * 1024)

    sendLog('behavioral', {
      event: 'material_downloaded',
      user_id: req.student.email,
      assignment_title: assignment.title,
      bytes_downloaded: bytes,
      baseline_bytes: 2 * 1024 * 1024,
      status: 'success',
    }, req)

    res.json({ success: true, assignment })
  } catch (error) {
    res.status(500).json({ error: 'Download failed' })
  }
})

module.exports = router

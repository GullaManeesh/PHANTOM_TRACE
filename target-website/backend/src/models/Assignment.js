const mongoose = require('mongoose')

const assignmentSchema = new mongoose.Schema({
  student_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  title: { type: String, required: true },
  course: { type: String, required: true },
  content: { type: String, default: '' },
  file_name: { type: String, default: '' },
  status: { type: String, enum: ['submitted', 'pending'], default: 'submitted' },
  submitted_at: { type: Date, default: Date.now },
}, { timestamps: true })

module.exports = mongoose.model('Assignment', assignmentSchema)

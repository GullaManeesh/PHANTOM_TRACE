const mongoose = require('mongoose')

const gradeSchema = new mongoose.Schema({
  student_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  course_code: { type: String, required: true },
  course_name: { type: String, required: true },
  grade: { type: String, required: true },
  credits: { type: Number, default: 3 },
  semester: { type: String, default: 'Sem 1' },
}, { timestamps: true })

module.exports = mongoose.model('Grade', gradeSchema)

const mongoose = require('mongoose')

const studentSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password_hash: { type: String, required: true },
  roll_number: { type: String, default: '' },
  department: { type: String, default: '' },
  year: { type: Number, default: 1 },
  semester: { type: Number, default: 1 },
  role: { type: String, enum: ['student', 'admin'], default: 'student' },
}, { timestamps: true })

module.exports = mongoose.model('Student', studentSchema)

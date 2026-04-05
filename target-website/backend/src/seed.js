require('dotenv').config()
const mongoose = require('mongoose')
const bcrypt = require('bcryptjs')
const Student = require('./models/Student')
const Grade = require('./models/Grade')
const Notice = require('./models/Notice')

async function runSeed() {
  await mongoose.connect(process.env.MONGODB_URI)

  let student = await Student.findOne({ email: 'student@edutrack.local' })
  if (!student) {
    student = await Student.create({
      name: 'Demo Student',
      email: 'student@edutrack.local',
      password_hash: await bcrypt.hash('password123', 10),
      roll_number: 'EDU2026CS01',
      department: 'Computer Science',
      year: 2,
      semester: 4,
      role: 'student',
    })
  }

  const admin = await Student.findOne({ email: 'admin@edutrack.local' })
  if (!admin) {
    await Student.create({
      name: 'Demo Admin',
      email: 'admin@edutrack.local',
      password_hash: await bcrypt.hash('admin12345', 10),
      roll_number: 'ADMIN001',
      department: 'Administration',
      year: 1,
      semester: 1,
      role: 'admin',
    })
  }

  const gradeCount = await Grade.countDocuments({ student_id: student._id })
  if (gradeCount === 0) {
    await Grade.insertMany([
      { student_id: student._id, course_code: 'CS101', course_name: 'Data Structures', grade: 'A', credits: 4, semester: 'Sem 1' },
      { student_id: student._id, course_code: 'CS203', course_name: 'Operating Systems', grade: 'A-', credits: 4, semester: 'Sem 2' },
      { student_id: student._id, course_code: 'MA201', course_name: 'Discrete Math', grade: 'B+', credits: 3, semester: 'Sem 1' },
    ])
  }

  const noticeCount = await Notice.countDocuments()
  if (noticeCount === 0) {
    await Notice.insertMany([
      {
        title: 'Campus Placement Drive',
        content: 'Placement orientation starts Friday at 10 AM in auditorium A.',
        published_by: 'Placement Cell',
      },
      {
        title: 'Library Extended Hours',
        content: 'Library remains open till 11 PM during exam week.',
        published_by: 'Dean Office',
      },
    ])
  }

  console.log('✅ EduTrack seed completed')
  await mongoose.disconnect()
}

runSeed().catch((err) => {
  console.error('Seed failed:', err)
  process.exit(1)
})

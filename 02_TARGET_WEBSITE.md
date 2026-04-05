# EduTrack — Target Website Build Guide
# For GitHub Copilot — College Portal that sends logs to ThreatSense
# Backend: Node.js + Express + MongoDB (edutrack db)
# Frontend: React + Vite + Tailwind CSS

---

## What EduTrack Is

A college student portal where students can:
- Register and login
- View their grades and attendance
- Submit assignments
- Download course materials
- Update profile settings
- View notices and announcements

This is the **target website** — the one being monitored by ThreatSense. Every user action fires a `sendLog()` call that sends a structured log to the ThreatSense ingestion endpoint.

---

## Folder Structure

```
target-website/
├── backend/
│   ├── src/
│   │   ├── server.js
│   │   ├── utils/
│   │   │   └── sendLog.js          ← ThreatSense integration
│   │   ├── routes/
│   │   │   ├── auth.js             ← login, register, logout
│   │   │   ├── grades.js           ← view grades
│   │   │   ├── assignments.js      ← submit/download assignments
│   │   │   ├── profile.js          ← update profile
│   │   │   ├── notices.js          ← view notices
│   │   │   └── admin.js            ← admin panel (privilege escalation target)
│   │   ├── models/
│   │   │   ├── Student.js
│   │   │   ├── Grade.js
│   │   │   ├── Assignment.js
│   │   │   └── Notice.js
│   │   └── middleware/
│   │       └── auth.js             ← JWT middleware for EduTrack
│   ├── package.json
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── main.jsx
│   │   ├── App.jsx
│   │   ├── pages/
│   │   │   ├── Login.jsx
│   │   │   ├── Register.jsx
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Grades.jsx
│   │   │   ├── Assignments.jsx
│   │   │   ├── Profile.jsx
│   │   │   └── Notices.jsx
│   │   └── components/
│   │       ├── Navbar.jsx
│   │       └── ProtectedRoute.jsx
│   ├── package.json
│   └── .env.example
└── simulate_attacks.py             ← attack simulator script
```

---

## Backend package.json

```json
{
  "name": "edutrack-backend",
  "version": "1.0.0",
  "main": "src/server.js",
  "scripts": {
    "start": "node src/server.js",
    "dev": "nodemon src/server.js",
    "seed": "node src/seed.js"
  },
  "dependencies": {
    "express": "^4.18.2",
    "mongoose": "^8.0.0",
    "bcryptjs": "^2.4.3",
    "jsonwebtoken": "^9.0.2",
    "cors": "^2.8.5",
    "dotenv": "^16.3.1",
    "axios": "^1.6.0",
    "morgan": "^1.10.0",
    "multer": "^1.4.5-lts.1"
  },
  "devDependencies": {
    "nodemon": "^3.0.1"
  }
}
```

---

## Backend .env.example

```
PORT=4000
MONGODB_URI=mongodb://localhost:27017/edutrack
JWT_SECRET=edutrack_jwt_secret_change_this
FRONTEND_URL=http://localhost:4001

# ThreatSense integration — paste your API key from ThreatSense dashboard
THREATSENSE_API_KEY=ts_live_paste_your_key_here
THREATSENSE_INGEST_URL=http://localhost:5000/api/ingest-log
WEBSITE_NAME=EduTrack
```

---

## src/utils/sendLog.js

```js
// ThreatSense integration helper
// Called after every significant user action in EduTrack routes
// Fire-and-forget — never blocks or throws — EduTrack must never crash due to ThreatSense being down
// log_type: 'auth' | 'network' | 'process' | 'behavioral' | 'dns'
// payload: any object relevant to that event — IPs, user IDs, file names, etc.

const axios = require('axios')

async function sendLog(logType, payload, req) {
  // Always add source IP and user-agent from the original request
  const enrichedPayload = {
    ...payload,
    source_ip: req?.ip || req?.connection?.remoteAddress || '127.0.0.1',
    user_agent: req?.headers?.['user-agent'] || 'unknown',
    timestamp: new Date().toISOString(),
  }

  // Fire and forget — do NOT await this at the call site
  axios.post(process.env.THREATSENSE_INGEST_URL, {
    log_type: logType,
    source: process.env.WEBSITE_NAME || 'EduTrack',
    payload: enrichedPayload,
  }, {
    headers: {
      'x-api-key': process.env.THREATSENSE_API_KEY,
      'Content-Type': 'application/json',
    },
    timeout: 3000,
  }).catch(err => {
    // Silent fail — log to console only, never propagate
    console.error('[ThreatSense] Log send failed:', err.message)
  })
}

module.exports = sendLog
```

---

## src/server.js

```js
// EduTrack Backend — Entry Point
// College portal backend — PORT 4000
// MongoDB database: edutrack (separate from ThreatSense)
// Every route fires sendLog() to ThreatSense on significant events
// JWT protected routes: /api/grades, /api/assignments, /api/profile, /api/admin
// Public routes: /api/auth/register, /api/auth/login

require('dotenv').config()
const express = require('express')
const mongoose = require('mongoose')
const cors = require('cors')
const morgan = require('morgan')

const app = express()
app.use(cors({ origin: process.env.FRONTEND_URL, credentials: true }))
app.use(express.json())
app.use(morgan('dev'))

// Routes
app.use('/api/auth',        require('./routes/auth'))
app.use('/api/grades',      require('./middleware/auth'), require('./routes/grades'))
app.use('/api/assignments', require('./middleware/auth'), require('./routes/assignments'))
app.use('/api/profile',     require('./middleware/auth'), require('./routes/profile'))
app.use('/api/notices',     require('./routes/notices'))
app.use('/api/admin',       require('./middleware/auth'), require('./routes/admin'))

app.get('/health', (req, res) => res.json({ status: 'ok' }))

mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('✅ EduTrack MongoDB connected'))
  .catch(err => { console.error(err); process.exit(1) })

const PORT = process.env.PORT || 4000
app.listen(PORT, () => console.log(`🎓 EduTrack backend on port ${PORT}`))
```

---

## src/middleware/auth.js

```js
// EduTrack JWT middleware — protects student-only routes
// Reads Authorization: Bearer <token>
// Attaches student to req.student

const jwt = require('jsonwebtoken')
const Student = require('../models/Student')

module.exports = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1]
    if (!token) return res.status(401).json({ error: 'No token' })
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    const student = await Student.findById(decoded.id).select('-password_hash')
    if (!student) return res.status(401).json({ error: 'Not found' })
    req.student = student
    next()
  } catch {
    res.status(401).json({ error: 'Invalid token' })
  }
}
```

---

## src/routes/auth.js

```js
// EduTrack Auth Routes
// POST /api/auth/register → create student account
// POST /api/auth/login    → login, send logs to ThreatSense (success + failure)
// POST /api/auth/logout   → logout event log

const express = require('express')
const router = express.Router()
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const Student = require('../models/Student')
const sendLog = require('../utils/sendLog')

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, roll_number, department } = req.body
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Missing required fields' })
    }
    const existing = await Student.findOne({ email })
    if (existing) return res.status(409).json({ error: 'Email already registered' })

    const password_hash = await bcrypt.hash(password, 10)
    const student = await Student.create({ name, email, password_hash, roll_number, department })

    // Log registration event to ThreatSense
    sendLog('auth', {
      event: 'registration',
      user_id: student.email,
      roll_number: student.roll_number,
      status: 'success',
    }, req)

    const token = jwt.sign({ id: student._id }, process.env.JWT_SECRET, { expiresIn: '24h' })
    res.status(201).json({ token, student: { _id: student._id, name: student.name, email: student.email } })
  } catch (err) {
    res.status(500).json({ error: 'Registration failed' })
  }
})

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body
    const student = await Student.findOne({ email })

    if (!student || !(await bcrypt.compare(password, student.password_hash))) {
      // IMPORTANT: Log failed login to ThreatSense — triggers brute force detection
      sendLog('auth', {
        event: 'login_failed',
        user_id: email,
        status: 'failure',
        reason: !student ? 'user_not_found' : 'wrong_password',
      }, req)
      return res.status(401).json({ error: 'Invalid credentials' })
    }

    // Log successful login
    sendLog('auth', {
      event: 'login_success',
      user_id: student.email,
      roll_number: student.roll_number,
      status: 'success',
    }, req)

    const token = jwt.sign({ id: student._id }, process.env.JWT_SECRET, { expiresIn: '24h' })
    res.json({ token, student: { _id: student._id, name: student.name, email: student.email, role: student.role } })
  } catch (err) {
    res.status(500).json({ error: 'Login failed' })
  }
})

// POST /api/auth/logout
router.post('/logout', async (req, res) => {
  const { email } = req.body
  sendLog('auth', { event: 'logout', user_id: email, status: 'success' }, req)
  res.json({ success: true })
})

module.exports = router
```

---

## src/routes/grades.js

```js
// EduTrack Grades Routes — JWT protected
// GET /api/grades         → student's own grades
// GET /api/grades/all     → admin: all students' grades (privilege escalation target)
// Logs large data access to ThreatSense as behavioral event

const express = require('express')
const router = express.Router()
const Grade = require('../models/Grade')
const sendLog = require('../utils/sendLog')

// GET /api/grades — student's own grades
router.get('/', async (req, res) => {
  try {
    const grades = await Grade.find({ student_id: req.student._id }).lean()

    sendLog('behavioral', {
      event: 'grades_viewed',
      user_id: req.student.email,
      records_accessed: grades.length,
      status: 'success',
    }, req)

    res.json({ grades })
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch grades' })
  }
})

// GET /api/grades/all — admin only (intentionally weak check for demo)
router.get('/all', async (req, res) => {
  try {
    const isAdmin = req.student.role === 'admin'

    // Log privilege escalation attempt whether or not it succeeds
    sendLog('behavioral', {
      event: isAdmin ? 'admin_data_access' : 'privilege_escalation_attempt',
      user_id: req.student.email,
      role: req.student.role,
      endpoint: '/api/grades/all',
      status: isAdmin ? 'success' : 'blocked',
    }, req)

    if (!isAdmin) {
      return res.status(403).json({ error: 'Admin access required' })
    }

    const grades = await Grade.find().lean()
    res.json({ grades, count: grades.length })
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch all grades' })
  }
})

module.exports = router
```

---

## src/routes/assignments.js

```js
// EduTrack Assignments Routes — JWT protected
// GET  /api/assignments           → list assignments
// POST /api/assignments/:id/submit → submit assignment (file upload)
// GET  /api/assignments/:id/download → download material
// Logs all file operations to ThreatSense — large downloads trigger behavioral agent

const express = require('express')
const router = express.Router()
const multer = require('multer')
const Assignment = require('../models/Assignment')
const sendLog = require('../utils/sendLog')

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } })

// GET /api/assignments
router.get('/', async (req, res) => {
  try {
    const assignments = await Assignment.find().lean()
    res.json({ assignments })
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch assignments' })
  }
})

// POST /api/assignments/:id/submit
router.post('/:id/submit', upload.single('file'), async (req, res) => {
  try {
    const fileSize = req.file?.size || 0

    sendLog('process', {
      event: 'assignment_submitted',
      user_id: req.student.email,
      assignment_id: req.params.id,
      file_name: req.file?.originalname || 'unknown',
      file_size_bytes: fileSize,
      status: 'success',
    }, req)

    res.json({ success: true, message: 'Assignment submitted' })
  } catch (err) {
    res.status(500).json({ error: 'Submission failed' })
  }
})

// GET /api/assignments/:id/download
router.get('/:id/download', async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id)
    if (!assignment) return res.status(404).json({ error: 'Not found' })

    // Log download — large downloads will trigger behavioral agent
    sendLog('behavioral', {
      event: 'material_downloaded',
      user_id: req.student.email,
      assignment_id: req.params.id,
      file_name: assignment.material_file || 'course_material.pdf',
      bytes_downloaded: assignment.file_size_bytes || 1024 * 1024,
      status: 'success',
    }, req)

    res.json({ success: true, download_url: `/files/${assignment.material_file}` })
  } catch (err) {
    res.status(500).json({ error: 'Download failed' })
  }
})

module.exports = router
```

---

## src/routes/profile.js

```js
// EduTrack Profile Routes — JWT protected
// GET   /api/profile        → view profile
// PATCH /api/profile        → update profile — logs sensitive field changes

const express = require('express')
const router = express.Router()
const Student = require('../models/Student')
const sendLog = require('../utils/sendLog')

router.get('/', async (req, res) => {
  res.json({ student: req.student })
})

router.patch('/', async (req, res) => {
  try {
    const { name, phone, address, email } = req.body
    const sensitiveFields = []
    if (email && email !== req.student.email) sensitiveFields.push('email')

    await Student.findByIdAndUpdate(req.student._id, { name, phone, address, email })

    sendLog('behavioral', {
      event: 'profile_updated',
      user_id: req.student.email,
      fields_changed: Object.keys(req.body),
      sensitive_fields_changed: sensitiveFields,
      status: 'success',
    }, req)

    res.json({ success: true })
  } catch (err) {
    res.status(500).json({ error: 'Update failed' })
  }
})

module.exports = router
```

---

## src/routes/admin.js

```js
// EduTrack Admin Routes — intentionally sensitive (for attack simulation)
// GET /api/admin/students  → all students data
// GET /api/admin/logs      → system logs
// Accessing these as a non-admin triggers privilege escalation alerts

const express = require('express')
const router = express.Router()
const Student = require('../models/Student')
const sendLog = require('../utils/sendLog')

router.get('/students', async (req, res) => {
  try {
    const isAdmin = req.student.role === 'admin'
    sendLog('behavioral', {
      event: isAdmin ? 'admin_panel_access' : 'privilege_escalation_attempt',
      user_id: req.student.email,
      role: req.student.role,
      endpoint: '/api/admin/students',
      status: isAdmin ? 'success' : 'blocked',
    }, req)
    if (!isAdmin) return res.status(403).json({ error: 'Forbidden' })
    const students = await Student.find().select('-password_hash').lean()
    res.json({ students, count: students.length })
  } catch (err) {
    res.status(500).json({ error: 'Failed' })
  }
})

router.get('/logs', async (req, res) => {
  try {
    const isAdmin = req.student.role === 'admin'
    sendLog('behavioral', {
      event: isAdmin ? 'system_logs_accessed' : 'privilege_escalation_attempt',
      user_id: req.student.email,
      endpoint: '/api/admin/logs',
      status: isAdmin ? 'success' : 'blocked',
    }, req)
    if (!isAdmin) return res.status(403).json({ error: 'Forbidden' })
    res.json({ logs: [], message: 'System logs endpoint' })
  } catch (err) {
    res.status(500).json({ error: 'Failed' })
  }
})

module.exports = router
```

---

## src/routes/notices.js

```js
// Public notices endpoint — no auth required
const express = require('express')
const router = express.Router()
const Notice = require('../models/Notice')

router.get('/', async (req, res) => {
  try {
    const notices = await Notice.find().sort({ created_at: -1 }).limit(20).lean()
    res.json({ notices })
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch notices' })
  }
})

module.exports = router
```

---

## src/models/Student.js

```js
const mongoose = require('mongoose')

const studentSchema = new mongoose.Schema({
  name:          { type: String, required: true },
  email:         { type: String, required: true, unique: true, lowercase: true },
  password_hash: { type: String, required: true },
  roll_number:   { type: String, default: '' },
  department:    { type: String, default: 'Computer Science' },
  phone:         { type: String, default: '' },
  address:       { type: String, default: '' },
  role:          { type: String, enum: ['student', 'admin'], default: 'student' },
  created_at:    { type: Date, default: Date.now },
})

module.exports = mongoose.model('Student', studentSchema)
```

---

## src/models/Grade.js

```js
const mongoose = require('mongoose')

const gradeSchema = new mongoose.Schema({
  student_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Student' },
  subject:    { type: String, required: true },
  marks:      { type: Number, required: true },
  total:      { type: Number, default: 100 },
  grade:      { type: String },
  semester:   { type: Number, default: 1 },
})

module.exports = mongoose.model('Grade', gradeSchema)
```

---

## src/models/Assignment.js

```js
const mongoose = require('mongoose')

const assignmentSchema = new mongoose.Schema({
  title:           { type: String, required: true },
  subject:         { type: String, required: true },
  description:     { type: String },
  due_date:        { type: Date },
  material_file:   { type: String, default: 'lecture_notes.pdf' },
  file_size_bytes: { type: Number, default: 2 * 1024 * 1024 },
  created_at:      { type: Date, default: Date.now },
})

module.exports = mongoose.model('Assignment', assignmentSchema)
```

---

## src/models/Notice.js

```js
const mongoose = require('mongoose')

const noticeSchema = new mongoose.Schema({
  title:      { type: String, required: true },
  content:    { type: String, required: true },
  category:   { type: String, default: 'general' },
  created_at: { type: Date, default: Date.now },
})

module.exports = mongoose.model('Notice', noticeSchema)
```

---

## src/seed.js — Seed EduTrack Database

```js
// Run: node src/seed.js
// Seeds students, grades, assignments, and notices into edutrack MongoDB

require('dotenv').config()
const mongoose = require('mongoose')
const bcrypt = require('bcryptjs')
const Student = require('./models/Student')
const Grade = require('./models/Grade')
const Assignment = require('./models/Assignment')
const Notice = require('./models/Notice')

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI)
  console.log('Connected to MongoDB')

  await Promise.all([
    Student.deleteMany({}),
    Grade.deleteMany({}),
    Assignment.deleteMany({}),
    Notice.deleteMany({}),
  ])

  // Create students
  const passwordHash = await bcrypt.hash('password123', 10)
  const adminHash = await bcrypt.hash('admin123', 10)

  const students = await Student.insertMany([
    { name: 'Alice Johnson',  email: 'alice@college.edu',  password_hash: passwordHash, roll_number: 'CS001', department: 'CSE' },
    { name: 'Bob Smith',      email: 'bob@college.edu',    password_hash: passwordHash, roll_number: 'CS002', department: 'CSE' },
    { name: 'Carol White',    email: 'carol@college.edu',  password_hash: passwordHash, roll_number: 'CS003', department: 'ECE' },
    { name: 'David Kumar',    email: 'david@college.edu',  password_hash: passwordHash, roll_number: 'CS004', department: 'CSE' },
    { name: 'Admin User',     email: 'admin@college.edu',  password_hash: adminHash,    roll_number: 'ADM01', department: 'Admin', role: 'admin' },
  ])

  // Create grades for each student
  const subjects = ['Data Structures', 'DBMS', 'OS', 'Networks', 'Algorithms']
  const gradeData = []
  for (const student of students.slice(0, 4)) {
    for (const subject of subjects) {
      const marks = Math.floor(Math.random() * 40) + 55
      gradeData.push({
        student_id: student._id,
        subject,
        marks,
        total: 100,
        grade: marks >= 90 ? 'A+' : marks >= 80 ? 'A' : marks >= 70 ? 'B' : 'C',
        semester: 5,
      })
    }
  }
  await Grade.insertMany(gradeData)

  // Create assignments
  await Assignment.insertMany([
    { title: 'DSA Assignment 1', subject: 'Data Structures', description: 'Implement AVL Tree', due_date: new Date(Date.now() + 7 * 86400000), file_size_bytes: 2 * 1024 * 1024 },
    { title: 'DBMS Lab Report', subject: 'DBMS', description: 'SQL queries report', due_date: new Date(Date.now() + 3 * 86400000), file_size_bytes: 5 * 1024 * 1024 },
    { title: 'Network Protocols Study', subject: 'Networks', description: 'TCP/IP layer analysis', due_date: new Date(Date.now() + 10 * 86400000), file_size_bytes: 8 * 1024 * 1024 },
    { title: 'OS Lab 3', subject: 'Operating Systems', description: 'Process scheduling simulation', due_date: new Date(Date.now() + 5 * 86400000), file_size_bytes: 1 * 1024 * 1024 },
  ])

  // Create notices
  await Notice.insertMany([
    { title: 'Semester Exam Schedule Released', content: 'End semester exams begin from April 15th. Hall tickets available on portal.', category: 'exam' },
    { title: 'Campus Placement Drive — TCS', content: 'TCS is visiting campus on April 2nd. Register before March 30.', category: 'placement' },
    { title: 'College Holiday — April 14th', content: 'College will remain closed on April 14th for Ugadi celebrations.', category: 'holiday' },
  ])

  console.log('✅ EduTrack seed complete')
  console.log('Seeded: 5 students (4 regular + 1 admin), grades, assignments, notices')
  console.log('Login: alice@college.edu / password123')
  console.log('Admin: admin@college.edu / admin123')
  await mongoose.disconnect()
}

seed().catch(console.error)
```

---

## Frontend package.json

```json
{
  "name": "edutrack-frontend",
  "version": "1.0.0",
  "scripts": {
    "dev": "vite --port 4001",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "react-router-dom": "^6.21.0",
    "axios": "^1.6.0"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.2.1",
    "vite": "^5.0.8",
    "tailwindcss": "^3.4.0",
    "autoprefixer": "^10.4.17",
    "postcss": "^8.4.33"
  }
}
```

## Frontend .env.example

```
VITE_API_URL=http://localhost:4000
```

---

## GitHub Copilot Prompt — EduTrack Frontend

Build the EduTrack college portal frontend. React 18 + Vite + Tailwind + React Router v6. API URL from import.meta.env.VITE_API_URL. Store JWT token in localStorage as 'edutrack_token'.

COLOR PALETTE:
Primary blue:  #1E40AF
Light blue:    #EFF6FF
Accent:        #3B82F6
Dark:          #1E293B
Gray bg:       #F8FAFC
Card bg:       #FFFFFF
Card border:   #E2E8F0
Text primary:  #1E293B
Text secondary:#64748B
Success:       #10B981
Warning:       #F59E0B
Danger:        #EF4444

PAGES TO BUILD:

1. Login.jsx — /login
   Clean centered card, blue accent, email + password fields
   On submit: POST /api/auth/login → save token → redirect to /dashboard
   Show error message on failure
   Link to Register page

2. Register.jsx — /register
   Fields: name, email, password, roll_number, department (select: CSE/ECE/EEE/ME/Civil)
   POST /api/auth/register → redirect to /dashboard

3. Dashboard.jsx — /dashboard
   Welcome card with student name
   4 stat cards: Subjects Enrolled, Avg Grade, Assignments Due, Notices
   Recent notices list (GET /api/notices)
   Quick links grid to all pages

4. Grades.jsx — /grades
   Table of grades from GET /api/grades
   Columns: Subject | Marks | Total | Grade | Semester
   Grade colored: A+ = green, A = blue, B = amber, C = red
   Average score card at top

5. Assignments.jsx — /assignments
   Cards for each assignment from GET /api/assignments
   Shows: title, subject, description, due date (colored red if past due)
   "Submit" button → file upload modal → POST /api/assignments/:id/submit
   "Download Material" button → GET /api/assignments/:id/download

6. Profile.jsx — /profile
   Show current student info
   Editable form: name, phone, address
   Save → PATCH /api/profile
   Show success toast on save

7. Notices.jsx — /notices
   Full list of notices from GET /api/notices
   Category badges: exam = red, placement = green, holiday = amber, general = blue

COMPONENTS:
- Navbar.jsx — horizontal top navbar, "EduTrack" logo left, nav links, logout button right
- ProtectedRoute.jsx — redirect to /login if no token in localStorage

RULES:
- axios instance with base URL and Authorization header from localStorage token
- All pages have loading skeleton while fetching
- Tailwind only — no other CSS libraries
- React Router Links for navigation
- Default export all components

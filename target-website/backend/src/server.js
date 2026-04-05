require('dotenv').config()
const express = require('express')
const mongoose = require('mongoose')
const cors = require('cors')
const morgan = require('morgan')

const app = express()

app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:4001', credentials: true }))
app.use(express.json({ limit: '10mb' }))
app.use(morgan('dev'))

app.use('/api/auth', require('./routes/auth'))
app.use('/api/notices', require('./routes/notices'))
app.use('/api/grades', require('./middleware/auth'), require('./routes/grades'))
app.use('/api/assignments', require('./middleware/auth'), require('./routes/assignments'))
app.use('/api/profile', require('./middleware/auth'), require('./routes/profile'))
app.use('/api/admin', require('./middleware/auth'), require('./routes/admin'))

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'edutrack', timestamp: new Date().toISOString() })
})

const mongoUri = process.env.MONGODB_URI

async function connectWithRetry() {
  try {
    await mongoose.connect(mongoUri)
    console.log('✅ EduTrack MongoDB connected')
  } catch (err) {
    console.error('MongoDB connection error:', err.message)
    console.log('↻ Retrying MongoDB connection in 5s...')
    setTimeout(connectWithRetry, 5000)
  }
}

connectWithRetry()

const PORT = process.env.PORT || 4000
app.listen(PORT, () => {
  console.log(`🎓 EduTrack backend running on port ${PORT}`)
})

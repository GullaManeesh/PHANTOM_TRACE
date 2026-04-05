const mongoose = require('mongoose')

const noticeSchema = new mongoose.Schema({
  title: { type: String, required: true },
  content: { type: String, required: true },
  audience: { type: String, default: 'all' },
  published_by: { type: String, default: 'Administration' },
  published_at: { type: Date, default: Date.now },
}, { timestamps: true })

module.exports = mongoose.model('Notice', noticeSchema)

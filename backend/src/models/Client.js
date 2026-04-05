const mongoose = require('mongoose')

const clientSchema = new mongoose.Schema({
  name:          { type: String, required: true, trim: true },
  email:         { type: String, required: true, unique: true, lowercase: true, trim: true },
  password_hash: { type: String, required: true },
  website_name:  { type: String, required: true, trim: true },
  website_url:   { type: String, default: '' },
  api_key:       { type: String, required: true, unique: true, index: true },
  plan:          { type: String, enum: ['free', 'pro'], default: 'free' },
  created_at:    { type: Date, default: Date.now },
})

module.exports = mongoose.model('Client', clientSchema)

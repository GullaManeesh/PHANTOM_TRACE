const mongoose = require('mongoose')

const chatHistorySchema = new mongoose.Schema({
  client_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
  session_id: { type: String, required: true },
  messages: [
    {
      text: { type: String, required: true },
      isUser: { type: Boolean, required: true },
      timestamp: { type: Date, default: Date.now },
    },
  ],
  created_at: { type: Date, default: Date.now, index: true },
  updated_at: { type: Date, default: Date.now, index: true },
})

module.exports = mongoose.model('ChatHistory', chatHistorySchema)

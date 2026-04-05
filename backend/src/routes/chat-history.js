const express = require('express')
const router = express.Router()
const ChatHistory = require('../models/ChatHistory')

// GET /api/chat-history - fetch saved chat messages
router.get('/', async (req, res) => {
  try {
    const clientId = req.client._id
    const sessionId = req.client.session_id || 'default'

    let chatHistory = await ChatHistory.findOne({ client_id: clientId, session_id: sessionId }).lean()

    if (!chatHistory) {
      return res.json({ messages: [] })
    }

    res.json({ messages: chatHistory.messages || [] })
  } catch (err) {
    console.error('[ChatHistory GET]', err.message)
    res.status(500).json({ error: 'Failed to fetch chat history' })
  }
})

// POST /api/chat-history - save chat messages
router.post('/', async (req, res) => {
  try {
    const clientId = req.client._id
    const sessionId = req.client.session_id || 'default'
    const { messages } = req.body

    if (!Array.isArray(messages)) {
      return res.status(400).json({ error: 'Messages must be an array' })
    }

    const now = new Date()
    let chatHistory = await ChatHistory.findOne({ client_id: clientId, session_id: sessionId })

    if (!chatHistory) {
      chatHistory = new ChatHistory({
        client_id: clientId,
        session_id: sessionId,
        messages: messages.slice(-100), // Keep only last 100 messages
        created_at: now,
        updated_at: now,
      })
    } else {
      chatHistory.messages = messages.slice(-100) // Keep only last 100 messages
      chatHistory.updated_at = now
    }

    await chatHistory.save()
    res.json({ success: true, savedCount: chatHistory.messages.length })
  } catch (err) {
    console.error('[ChatHistory POST]', err.message)
    res.status(500).json({ error: 'Failed to save chat history' })
  }
})

// DELETE /api/chat-history - clear chat history
router.delete('/', async (req, res) => {
  try {
    const clientId = req.client._id
    const sessionId = req.client.session_id || 'default'

    await ChatHistory.deleteOne({ client_id: clientId, session_id: sessionId })
    res.json({ success: true })
  } catch (err) {
    console.error('[ChatHistory DELETE]', err.message)
    res.status(500).json({ error: 'Failed to delete chat history' })
  }
})

module.exports = router

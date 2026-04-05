import { useState, useRef, useEffect } from 'react'
import { motion } from 'framer-motion'
import { SendHorizontal, Trash2, Shield } from 'lucide-react'
import { ChatMessage } from '../components/chat/ChatMessage'
import { SuggestedPrompts } from '../components/chat/SuggestedPrompts'
import { useAuth } from '../hooks/useAuth'
import { API_BASE_URL } from '../lib/api'

function getChatStorageKey(client, token) {
  const scope = client?._id || client?.email || token || 'anonymous'
  return `threatsense_chat_history_${scope}`
}

function loadStoredMessages(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export default function Chat() {
  const { token, client } = useAuth()
  const storageKey = getChatStorageKey(client, token)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [rows, setRows] = useState(1)
  const [isLoadingHistory, setIsLoadingHistory] = useState(true)
  const messagesEndRef = useRef(null)

  // Load chat history from backend on mount
  useEffect(() => {
    const loadChatHistory = async () => {
      if (!token) return
      try {
        setIsLoadingHistory(true)
        const response = await fetch(`${API_BASE_URL}/api/chat-history`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })
        if (response.ok) {
          const data = await response.json()
          if (data.messages && Array.isArray(data.messages)) {
            setMessages(data.messages)
          } else {
            // Fallback to localStorage if no backend history
            setMessages(loadStoredMessages(storageKey))
          }
        }
      } catch (err) {
        console.error('[Chat History Load Error]', err)
        // Fallback to localStorage
        setMessages(loadStoredMessages(storageKey))
      } finally {
        setIsLoadingHistory(false)
      }
    }

    loadChatHistory()
  }, [token])

  // Save messages to backend and localStorage
  useEffect(() => {
    const saveMessages = async () => {
      if (isLoadingHistory) return // Don't save while loading
      try {
        const trimmed = (messages || []).slice(-100)
        
        // Save to backend
        if (token) {
          await fetch(`${API_BASE_URL}/api/chat-history`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ messages: trimmed }),
          }).catch(err => console.error('[Chat History Save Error]', err))
        }
        
        // Also save to localStorage as fallback
        localStorage.setItem(storageKey, JSON.stringify(trimmed))
      } catch {
        // ignore storage failures
      }
    }

    const debounceTimer = setTimeout(saveMessages, 500)
    return () => clearTimeout(debounceTimer)
  }, [messages, token, storageKey, isLoadingHistory])

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages, isTyping])

  const handleInputChange = (e) => {
    setInput(e.target.value)
    const newRows = Math.min(e.target.value.split('\n').length, 4)
    setRows(Math.max(newRows, 1))
  }

  const streamAssistantReply = async (messageText, historySnapshot) => {
    if (!token) return

    setIsTyping(true)
    setMessages((prev) => [...prev, { text: '', isUser: false }])

    try {
      const response = await fetch(`${API_BASE_URL}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: messageText,
          conversation_history: historySnapshot.map((m) => ({
            role: m.isUser ? 'user' : 'assistant',
            content: m.text,
          })),
        }),
      })

      if (!response.ok || !response.body) {
        throw new Error('Chat request failed')
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let assistantText = ''
      let buffer = ''
      let eventDataLines = []

      while (true) {
        const { value, done } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            eventDataLines.push(line.slice(6))
            continue
          }

          if (line.trim() === '') {
            const data = eventDataLines.join('\n')
            eventDataLines = []

            if (!data || data === '[DONE]') continue

            assistantText += data
            setMessages((prev) => {
              const next = [...prev]
              next[next.length - 1] = { text: assistantText, isUser: false }
              return next
            })
          }
        }
      }

      if (eventDataLines.length) {
        const tailData = eventDataLines.join('\n')
        if (tailData && tailData !== '[DONE]') {
          assistantText += tailData
          setMessages((prev) => {
            const next = [...prev]
            next[next.length - 1] = { text: assistantText, isUser: false }
            return next
          })
        }
      }
    } catch {
      setMessages((prev) => {
        const next = [...prev]
        next[next.length - 1] = {
          text: 'Sorry, I encountered an error while generating a response.',
          isUser: false,
        }
        return next
      })
    } finally {
      setIsTyping(false)
    }
  }

  const handleSend = async (text = null) => {
    const messageText = text || input.trim()
    if (!messageText || isTyping) return

    const historySnapshot = [...messages, { text: messageText, isUser: true }]
    setMessages(historySnapshot)
    setInput('')
    setRows(1)

    await streamAssistantReply(messageText, historySnapshot)
  }

  const handleClearChat = async () => {
    setMessages([])
    try {
      // Clear from backend
      if (token) {
        await fetch(`${API_BASE_URL}/api/chat-history`, {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }).catch(err => console.error('[Chat History Delete Error]', err))
      }
      // Clear from localStorage
      localStorage.removeItem(storageKey)
    } catch {
      // ignore storage failures
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="flex flex-col h-[calc(100dvh-140px)] min-h-[520px]">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="pb-4 border-b border-border flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-orange-DEFAULT flex items-center justify-center">
            <Shield className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="font-semibold text-brown-primary">ThreatSense AI</h2>
            <span className="text-xs bg-orange-DEFAULT text-white px-2 py-0.5 rounded">Powered by Groq</span>
          </div>
        </div>
        <button onClick={handleClearChat} className="p-2 text-brown-secondary hover:text-red-600 transition-colors">
          <Trash2 className="w-5 h-5" />
        </button>
      </motion.div>

      <div className="flex-1 overflow-y-auto py-4 sm:py-6 px-2 sm:px-4 bg-beige">
        {messages.length === 0 ? (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col items-center justify-center h-full text-center">
            <Shield className="w-12 h-12 text-orange-DEFAULT mb-4 opacity-50" />
            <h3 className="text-xl font-semibold text-brown-primary mb-2">Ask me anything about your threats</h3>
            <p className="text-brown-secondary mb-8">I have access to your live alerts, logs, and agent findings</p>
            <SuggestedPrompts onPromptClick={handleSend} />
          </motion.div>
        ) : (
          <>
            <div className="space-y-4 max-w-3xl mx-auto">
              {messages.map((msg, idx) => (
                <ChatMessage key={idx} message={msg} isUser={msg.isUser} />
              ))}
            </div>
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="border-t border-border bg-white px-2 sm:px-4 py-3 sm:py-4">
        <div className="flex gap-3 max-w-3xl mx-auto">
          <textarea
            value={input}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder="Ask about threats, alerts, or request a summary..."
            rows={rows}
            className="flex-1 px-4 py-3 bg-beige border border-border rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-orange-DEFAULT"
          />
          <button
            onClick={() => handleSend()}
            disabled={!input.trim() || isTyping}
            className="flex-shrink-0 p-3 bg-orange-DEFAULT text-white rounded-xl hover:bg-orange-hover disabled:bg-gray-300 transition-colors flex items-center justify-center h-12 w-12"
          >
            <SendHorizontal className="w-5 h-5" />
          </button>
        </div>
      </motion.div>
    </div>
  )
}

const jwt = require('jsonwebtoken')
const Client = require('../models/Client')

module.exports = function (io) {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token
      if (!token) return next(new Error('No token'))
      const decoded = jwt.verify(token, process.env.JWT_SECRET)
      const client = await Client.findById(decoded.client_id)
      if (!client) return next(new Error('Client not found'))
      socket.authClient = client
      next()
    } catch {
      next(new Error('Invalid token'))
    }
  })

  io.on('connection', (socket) => {
    const clientId = socket.authClient._id.toString()
    socket.join(`client_${clientId}`)
    console.log(`[Socket] ${socket.authClient.website_name} connected → room: client_${clientId}`)
    socket.on('disconnect', () => {
      console.log(`[Socket] ${socket.authClient.website_name} disconnected`)
    })
  })
}

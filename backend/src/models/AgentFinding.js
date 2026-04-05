const mongoose = require('mongoose')

const agentFindingSchema = new mongoose.Schema({
  client_id:    { type: mongoose.Schema.Types.ObjectId, ref: 'Client', index: true },
  session_id:   { type: String, required: true },
  agent_name:   { type: String, required: true },
  anomaly_flags:{ type: [String], default: [] },
  confidence:   { type: Number, default: 0, min: 0, max: 1 },
  severity:     { type: Number, default: 0, min: 0, max: 10 },
  processing_ms:{ type: Number, default: null },
  raw_state:    { type: mongoose.Schema.Types.Mixed, default: {} },
  completed_at: { type: Date, default: Date.now, index: true },
})

module.exports = mongoose.model('AgentFinding', agentFindingSchema)

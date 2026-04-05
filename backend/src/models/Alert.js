const mongoose = require('mongoose')

const alertSchema = new mongoose.Schema({
  client_id:             { type: mongoose.Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
  session_id:            { type: String, required: true },
  log_id:                { type: mongoose.Schema.Types.ObjectId, ref: 'Log' },
  severity_label:        { type: String, enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'], required: true },
  severity_score:        { type: Number, required: true, min: 0, max: 10 },
  attack_classification: { type: String, required: true },
  attack_narrative:      { type: String, default: '' },
  mitre_techniques:      { type: Array, default: [] },
  recommended_actions:   { type: Array, default: [] },
  affected_entities:     { type: Array, default: [] },
  timeline:              { type: Array, default: [] },
  agent_findings:        { type: mongoose.Schema.Types.Mixed, default: {} },
  severity_breakdown:    { type: mongoose.Schema.Types.Mixed, default: {} },
  geo: {
    country: { type: String },
    city:    { type: String },
    lat:     { type: Number },
    lon:     { type: Number },
  },
  acknowledged:    { type: Boolean, default: false },
  acknowledged_at: { type: Date, default: null },
  created_at:      { type: Date, default: Date.now, index: true },
})

module.exports = mongoose.model('Alert', alertSchema)

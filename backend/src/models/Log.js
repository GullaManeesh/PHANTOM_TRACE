const mongoose = require('mongoose')

const logSchema = new mongoose.Schema({
  client_id:   { type: mongoose.Schema.Types.ObjectId, ref: 'Client', index: true, default: null },
  client_name: { type: String, default: 'unknown_source' },
  session_id:  { type: String, required: true },
  log_type:    { type: String, enum: ['auth', 'network', 'process', 'behavioral', 'dns', 'splunk_alert', 'unknown'], default: 'unknown' },
  source:      { type: String, default: 'unknown' },
  raw_payload: { type: mongoose.Schema.Types.Mixed, default: {} },
  processed:   { type: Boolean, default: false, index: true },
  splunk_forwarded: { type: Boolean, default: false },
  splunk_ack_id: { type: mongoose.Schema.Types.Mixed, default: null },
  splunk_error: { type: String, default: null },
  alert_id:    { type: mongoose.Schema.Types.ObjectId, ref: 'Alert', default: null },
  timestamp:   { type: Date, default: Date.now, index: true },
})

module.exports = mongoose.model('Log', logSchema)

const express = require('express')
const router = express.Router()
const { v4: uuidv4 } = require('uuid')
const Log = require('../models/Log')
const Client = require('../models/Client')
const { getQueue, processInline } = require('../queues/logQueue')
const { sendLogToSplunk, extractSplunkClientIdentity } = require('../services/splunkService')

async function resolveClientFromSplunkPayload(payload, fallbackClient) {
  if (fallbackClient?._id) return fallbackClient

  const identity = extractSplunkClientIdentity(payload)

  if (identity.client_id) {
    const byId = await Client.findById(identity.client_id).lean().catch(() => null)
    if (byId?._id) return byId
  }

  if (identity.client_api_key) {
    const byApiKey = await Client.findOne({ api_key: identity.client_api_key }).lean()
    if (byApiKey?._id) return byApiKey
  }

  if (identity.client_name) {
    const byName = await Client.findOne({ website_name: identity.client_name }).lean()
    if (byName?._id) return byName
  }

  return null
}

router.post('/ingest-log', async (req, res) => {
  try {
    const { log_type, source, payload } = req.body
    const client = req.ingestClient
    const clientId = client?._id ? String(client._id) : null
    const session_id = uuidv4()

    const log = await Log.create({
      client_id: clientId,
      client_name: client.website_name,
      log_type:    log_type || 'unknown',
      source:      source || 'unknown',
      raw_payload: payload || {},
      session_id,
      processed:   false,
      timestamp:   payload?.timestamp ? new Date(payload.timestamp) : new Date(),
    })

    const splunkResult = await sendLogToSplunk({
      logType: log.log_type,
      source: log.source,
      payload: log.raw_payload,
      sessionId: session_id,
      clientName: client.website_name,
      clientId,
      logId: log._id.toString(),
      timestamp: log.timestamp,
    })

    await Log.findByIdAndUpdate(log._id, {
      processed: true,
      splunk_forwarded: Boolean(splunkResult.forwarded),
      splunk_ack_id: splunkResult.ack_id || null,
      splunk_error: splunkResult.forwarded ? null : (splunkResult.reason || 'splunk_forward_failed'),
    })

    let processingMode = 'skipped'
    const queue = getQueue()
    if (clientId) {
      if (queue) {
        await queue.add(
          { log_id: log._id.toString(), client_id: clientId, session_id },
          { attempts: 3, backoff: { type: 'exponential', delay: 5000 }, timeout: 120000 }
        )
        processingMode = 'queued'
      } else {
        try {
          await processInline({ log_id: log._id.toString(), client_id: clientId, session_id })
          processingMode = 'inline'
        } catch (err) {
          console.warn('[Ingest] inline processing unavailable:', err.message)
          processingMode = 'deferred'
        }
      }
    }

    // Only emit socket events if req.io is available (will be in production, not in tests)
    if (req.io) {
      req.io.to(`client_${clientId}`).emit('log_received', {
        log_id:    log._id,
        log_type:  log.log_type,
        source:    log.source,
        timestamp: log.timestamp,
        splunk_forwarded: Boolean(splunkResult.forwarded),
      })
    }

    res.status(201).json({
      log_id: log._id,
      session_id,
      accepted: true,
      mode: processingMode,
      splunk_forwarded: Boolean(splunkResult.forwarded),
    })
  } catch (err) {
    console.error('[Ingest]', err.message)
    res.status(500).json({ error: 'Ingestion failed' })
  }
})

router.post('/splunk-alert', async (req, res) => {
  try {
    const client = await resolveClientFromSplunkPayload(req.body || {}, req.ingestClient)
    if (!client?._id) {
      return res.status(400).json({
        error: 'Unable to resolve client identity from Splunk alert payload',
        hint: 'Include result.client_id (or tenant.client_id) in Splunk webhook payload',
      })
    }

    const session_id = req.body?.session_id || uuidv4()

    const log = await Log.create({
      client_id: client._id,
      client_name: client.website_name,
      log_type: 'splunk_alert',
      source: 'splunk',
      raw_payload: req.body || {},
      session_id,
      processed: false,
      splunk_forwarded: true,
      timestamp: new Date(),
    })

    let processingMode = 'skipped'
    const queue = getQueue()
    if (queue) {
      await queue.add(
        { log_id: log._id.toString(), client_id: client._id.toString(), session_id },
        { attempts: 3, backoff: { type: 'exponential', delay: 5000 }, timeout: 120000 }
      )
      processingMode = 'queued'
    } else {
      try {
        await processInline({ log_id: log._id.toString(), client_id: client._id.toString(), session_id })
        processingMode = 'inline'
      } catch (err) {
        console.warn('[Splunk Alert Ingest] inline processing unavailable:', err.message)
        processingMode = 'deferred'
      }
    }

    res.status(201).json({
      accepted: true,
      session_id,
      log_id: log._id,
      mode: processingMode,
    })
  } catch (err) {
    console.error('[Splunk Alert Ingest]', err.message)
    res.status(500).json({ error: 'Splunk alert ingestion failed' })
  }
})

module.exports = router

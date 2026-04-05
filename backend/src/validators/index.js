const { z } = require('zod')

// Auth schemas
const registerSchema = z.object({
  name: z.string().min(2).max(255).trim(),
  email: z.string().email().toLowerCase(),
  password: z.string().min(8).max(255),
  website_name: z.string().min(2).max(255).trim(),
  website_url: z.string().url().optional().or(z.literal('')),
})

const loginSchema = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(1),
})

// Log ingestion schemas
const ingestLogSchema = z.object({
  log_type: z.enum(['auth', 'network', 'process', 'behavioral', 'dns', 'splunk_alert', 'unknown']).optional(),
  source: z.string().max(255).optional(),
  payload: z.record(z.any()).optional(),
})

const splunkAlertSchema = z.object({
  result: z.record(z.any()).optional(),
  severity: z.string().optional(),
  anomaly_flags: z.array(z.string()).optional(),
  description: z.string().optional(),
  attack_classification: z.string().optional(),
  affected_entities: z.array(z.string()).optional(),
  recommended_actions: z.array(z.string()).optional(),
  source_ip: z.string().optional(),
  destination_ip: z.string().optional(),
  user_id: z.string().optional(),
})

// Alert routes schemas
const alertQuerySchema = z.object({
  page: z.string().regex(/^\d+$/).transform(Number).optional().default('1'),
  limit: z.string().regex(/^\d+$/).transform(Number).optional().default('20'),
  severity_label: z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']).optional(),
  acknowledged: z.enum(['true', 'false']).optional(),
  search: z.string().max(255).optional(),
})

const acknowledgeAlertSchema = z.object({
  acknowledged: z.boolean().optional().default(true),
})

// Log routes schemas
const logsQuerySchema = z.object({
  page: z.string().regex(/^\d+$/).transform(Number).optional().default('1'),
  limit: z.string().regex(/^\d+$/).transform(Number).optional().default('50'),
  log_type: z.string().optional(),
  status: z.enum(['processed', 'pending']).optional(),
  search: z.string().max(255).optional(),
})

// Chat schemas
const chatSchema = z.object({
  message: z.string().min(1).max(5000),
  conversation_history: z.array(
    z.object({
      role: z.enum(['user', 'assistant']),
      content: z.string(),
    })
  ).optional().default([]),
  current_alert_id: z.string().optional(),
})

// Threat map schema
const threatMapQuerySchema = z.object({
  timerange: z.enum(['1h', '6h', '24h', '7d']).optional().default('24h'),
})

module.exports = {
  registerSchema,
  loginSchema,
  ingestLogSchema,
  splunkAlertSchema,
  alertQuerySchema,
  acknowledgeAlertSchema,
  logsQuerySchema,
  chatSchema,
  threatMapQuerySchema,
}

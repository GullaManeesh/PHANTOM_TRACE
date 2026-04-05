const swaggerJsdoc = require('swagger-jsdoc')
const swaggerUi = require('swagger-ui-express')

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'PhantomTrace API',
      version: '1.0.0',
      description: 'Comprehensive threat detection and SOC platform API',
      contact: {
        name: 'Support',
        email: 'support@phantomtrace.local',
      },
      license: {
        name: 'MIT',
      },
    },
    servers: [
      {
        url: process.env.API_URL || 'http://localhost:5000',
        description: 'API Server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
        apiKeyAuth: {
          type: 'apiKey',
          in: 'header',
          name: 'x-api-key',
        },
      },
      schemas: {
        Client: {
          type: 'object',
          properties: {
            _id: { type: 'string', format: 'uuid' },
            name: { type: 'string' },
            email: { type: 'string', format: 'email' },
            website_name: { type: 'string' },
            website_url: { type: 'string', format: 'uri' },
            api_key: { type: 'string' },
            plan: { type: 'string', enum: ['free', 'pro'] },
            created_at: { type: 'string', format: 'date-time' },
          },
        },
        Alert: {
          type: 'object',
          properties: {
            _id: { type: 'string', format: 'uuid' },
            client_id: { type: 'string', format: 'uuid' },
            severity_label: { type: 'string', enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] },
            severity_score: { type: 'number', minimum: 0, maximum: 10 },
            attack_classification: { type: 'string' },
            attack_narrative: { type: 'string' },
            mitre_techniques: { type: 'array', items: { type: 'string' } },
            recommended_actions: { type: 'array', items: { type: 'string' } },
            acknowledged: { type: 'boolean' },
            created_at: { type: 'string', format: 'date-time' },
          },
        },
        Log: {
          type: 'object',
          properties: {
            _id: { type: 'string', format: 'uuid' },
            client_id: { type: 'string', format: 'uuid', nullable: true },
            log_type: { type: 'string', enum: ['auth', 'network', 'process', 'behavioral', 'dns', 'splunk_alert', 'unknown'] },
            source: { type: 'string' },
            raw_payload: { type: 'object' },
            processed: { type: 'boolean' },
            timestamp: { type: 'string', format: 'date-time' },
          },
        },
        ErrorResponse: {
          type: 'object',
          properties: {
            error: {
              type: 'object',
              properties: {
                message: { type: 'string' },
                code: { type: 'string' },
                statusCode: { type: 'number' },
                requestId: { type: 'string' },
                timestamp: { type: 'string', format: 'date-time' },
              },
            },
          },
        },
      },
      responses: {
        UnauthorizedError: {
          description: 'Authentication information is missing or invalid',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ErrorResponse' },
            },
          },
        },
        NotFound: {
          description: 'The specified resource was not found',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ErrorResponse' },
            },
          },
        },
        ValidationError: {
          description: 'Validation failed',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
    },
    security: [
      {
        bearerAuth: [],
      },
    ],
  },
  apis: [
    './src/routes/auth.js',
    './src/routes/ingest.js',
    './src/routes/alerts.js',
    './src/routes/logs.js',
    './src/routes/agents.js',
    './src/routes/stats.js',
    './src/routes/threatmap.js',
    './src/routes/chat.js',
  ],
}

const specs = swaggerJsdoc(options)

module.exports = (app) => {
  app.use('/api-docs', swaggerUi.serve)
  app.get('/api-docs', swaggerUi.setup(specs, { explorer: true }))
  app.get('/api-docs.json', (req, res) => {
    res.setHeader('Content-Type', 'application/json')
    res.send(specs)
  })
}

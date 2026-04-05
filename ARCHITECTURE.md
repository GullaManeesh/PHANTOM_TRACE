# PhantomTrace Architecture & Infrastructure

## System Overview

```
┌─────────────────────────────────────────────────────────────┐
│                        Frontend Layer                        │
├────────────────────────────┬────────────────────────────────┤
│  ThreatSense Dashboard     │    EduTrack (Target Website)   │
│  (Port 3000)               │    (Port 4001)                 │
│  - React + Vite            │    - React + Vite              │
│  - TailwindCSS             │    - Student Portal            │
│  - Socket.io Client        │    - Log Generation            │
└────────────────┬───────────┴───────────────┬────────────────┘
                 │                           │
                 │ HTTPS/WebSocket            │ HTTPS
                 │                           │
┌────────────────▼───────────────────────────▼────────────────┐
│                    API Gateway Layer                        │
│                  (Nginx/Reverse Proxy)                      │
├─────────────────────────────────────────────────────────────┤
│  - TLS/SSL Termination                                      │
│  - Rate Limiting (240 req/min per IP)                       │
│  - Load Balancing                                           │
│  - Request Routing                                          │
│  - Response Compression (Gzip)                              │
└──────────────────────┬──────────────────────────────────────┘
                       │
┌──────────────────────▼──────────────────────────────────────┐
│                Application Layer                             │
├─────────────────────┬──────────────────────────────────────┤
│  ThreatSense Backend │    EduTrack Backend                 │
│  (Port 5000)         │    (Port 4000)                      │
├─────────────────────┴──────────────────────────────────────┤
│                                                              │
│  Express.js Server                                          │
│  ├─ Auth Service (JWT)                                      │
│  ├─ Log Ingestion Service                                   │
│  ├─ Alert Processing Pipeline                              │
│  ├─ Agent Orchestration                                    │
│  ├─ Real-time Events (Socket.io)                           │
│  ├─ Error Handling & Structured Logging                     │
│  ├─ Rate Limiting (per endpoint)                            │
│  ├─ Security Headers (Helmet)                               │
│  └─ Input Validation (Zod)                                  │
│                                                              │
└──────────────────────┬──────────────────────────────────────┘
                       │
        ┌──────────────┼──────────────┐
        │              │              │
┌───────▼─┐  ┌────────▼──────┐  ┌────▼────────┐
│  Data   │  │  Processing   │  │   Cache     │
│  Layer  │  │   Layer       │  │   Layer     │
└─────────┘  └───────────────┘  └─────────────┘
    │              │                  │
┌───▼────────┐ ┌──▼──────────┐ ┌────▼────────┐
│ MongoDB    │ │ Bull Queue  │ │ Redis       │
│ (Primary)  │ │ (Job Queue) │ │ (Cache)     │
│ - Alerts   │ │ - Workers   │ │ - Sessions  │
│ - Logs     │ │ - Retries   │ │ - Tokens    │
│ - Clients  │ │ - Scheduling│ │             │
│ - Findings │ │             │ │             │
└────────────┘ └─────────────┘ └─────────────┘
```

## Component Architecture

### Frontend Architecture (React)

```
ThreatSense Dashboard
├── Pages/
│   ├── Dashboard (Stats, Alert Feed, Charts)
│   ├── Alerts (Detail, Explorer, Map)
│   ├── Logs (Explorer, Filters)
│   ├── Agents (Status, Findings)
│   ├── Reports (Export)
│   ├── Chat (AI Assistant)
│   ├── Auth (Login, Register)
│   └── MITRE (Technique Lookup)
│
├── Components/
│   ├── Alerts (Card, Detail, Feed)
│   ├── Charts (Severity, Timeline, Threats)
│   ├── Layout (Sidebar, Topbar, MainContent)
│   ├── Chat (Message, Input, History)
│   ├── Auth (ProtectedRoute, Login)
│   └── Maps (ThreatMap, Geolocation)
│
├── Context/
│   ├── AuthContext (User, Token, Login/Logout)
│   └── RealtimeContext (Stats, Alerts, Events via Socket.io)
│
├── Hooks/
│   ├── useAuth()
│   ├── useRealtime()
│   ├── useAPI()
│   └── useLocalStorage()
│
└── Utils/
    ├── api.js (Fetch wrapper, JWT headers)
    ├── socket.io.js (WebSocket connection, reconnection)
    ├── formatters.js (Date, Severity, Classification)
    └── validators.js (Input validation)
```

### Backend Architecture (Express)

```
ThreatSense Backend
├── Routes/
│   ├── auth.js (Register, Login, Key Regeneration)
│   ├── ingest.js (Log ingestion, Splunk alerts)
│   ├── alerts.js (CRUD, Acknowledgement)
│   ├── logs.js (Query, Filter)
│   ├── agents.js (Status, Findings)
│   ├── stats.js (Aggregations)
│   ├── threatmap.js (Geolocation)
│   └── chat.js (AI Assistant)
│
├── Middleware/
│   ├── verifyToken.js (JWT validation)
│   ├── validateApiKey.js (API key auth)
│   ├── errorHandler.js (Global error handling)
│   ├── security.js (Rate limiting, Helmet, CSP)
│   └── logger.js (Structured logging)
│
├── Models/
│   ├── Client (Users, API keys)
│   ├── Alert (Threat alerts with MITRE)
│   ├── Log (Raw events)
│   └── AgentFinding (Per-agent analysis)
│
├── Services/
│   ├── alertAgentEngine.js (Agent simulation)
│   ├── splunkService.js (Splunk HEC integration)
│   └── llmService.js (Gemini AI integration)
│
├── Queues/
│   ├── logQueue.js (Bull queue for async processing)
│   └── workers.js (Job processors)
│
├── Socket/
│   └── socketHandler.js (WebSocket event handlers)
│
├── Utils/
│   ├── logger.js (Pino structured logging)
│   └── testHelpers.js (Testing utilities)
│
└── Validators/
    └── index.js (Zod schemas for input validation)
```

## Data Flow

### Log Ingestion Flow

```
1. POST /api/ingest-log (from EduTrack or external source)
   ↓
2. API Key Validation (validateApiKey middleware)
   ├─ Valid: Attach client to req.ingestClient
   └─ Invalid: Mark as unknown_source
   ↓
3. Input Validation (Zod schema)
   ├─ Valid: Extract log data
   └─ Invalid: Return 400 error
   ↓
4. Create Log document in MongoDB
   ├─ With client_id if known
   └─ With 'unknown_source' if not
   ↓
5. Emit Socket.io event: "log_received"
   └─ Only to authenticated client rooms
   ↓
6. Queue log for processing
   ├─ Add job to Bull queue
   ├─ Or inline process if no Redis
   └─ Return 201 with log_id
   ↓
7. Queue Worker Processes:
   ├─ Call Python agents for analysis
   ├─ Save AgentFindings
   ├─ Emit "agent_complete" events
   ├─ Create Alert if threat detected
   ├─ Emit "alert_ready" event
   └─ Update Log status to processed
   ↓
8. Alert appears on Dashboard
   └─ Real-time via Socket.io
```

### Authentication Flow

```
1. User: POST /api/auth/register
   ├─ Validate input (email, password, name)
   ├─ Hash password with bcrypt
   ├─ Generate API key (crypto.randomBytes)
   ├─ Create Client document
   └─ Return JWT token
   ↓
2. Frontend: Store JWT in localStorage
   ├─ Include in Authorization header: "Bearer <token>"
   └─ Include in Socket.io handshake auth
   ↓
3. Protected Routes:
   ├─ verifyToken middleware
   ├─ Extract JWT from header
   ├─ Verify signature with JWT_SECRET
   ├─ Load Client from MongoDB
   ├─ Attach to req.client
   └─ Call route handler
   ↓
4. Token Expiry:
   ├─ Frontend checks exp claim
   ├─ Redirect to login if expired
   └─ Refresh flow (to implement)
   ↓
5. Logout:
   ├─ Frontend: Clear JWT from localStorage
   ├─ Backend: Socket disconnects (separate)
   └─ No server-side revocation needed (stateless JWT)
```

## Security Architecture

### Defense Layers

```
Layer 1: Transport Security
├─ HTTPS/TLS 1.2+
├─ HSTS Headers
└─ Secure WebSocket (WSS)

Layer 2: API Security
├─ Rate Limiting (per endpoint)
│  ├─ Auth: 5/15min
│  ├─ Ingest: 1000/min
│  ├─ General API: 100/min
│  └─ Chat: 10/min
├─ Input Validation (Zod)
├─ CORS (Restricted origins)
├─ CSRF Protection
└─ Security Headers (Helmet)

Layer 3: Authentication & Authorization
├─ JWT Tokens
│  ├─ Signed with JWT_SECRET
│  ├─ 24hr expiry
│  └─ Contain client_id
├─ API Keys
│  ├─ For service-to-service
│  ├─ Stored hashed
│  └─ Rotatable
├─ Socket.io Auth
│  ├─ JWT verification on connect
│  └─ Per-client room isolation
└─ Password Hashing (bcryptjs, 12 rounds)

Layer 4: Data Security
├─ Database Authentication
├─ Encrypted connections
├─ Access control (client_id filtering)
└─ Audit logging (to implement)

Layer 5: Application Security
├─ Error handling (no stack traces exposed)
├─ Structured logging (no secrets logged)
├─ Dependency scanning (npm audit)
├─ SQL/NoSQL injection prevention
└─ XSS prevention (sanitization in frontend)
```

## Scalability Architecture

### Horizontal Scaling

```
Load Balancer (Nginx)
├─ Backend Instance 1
├─ Backend Instance 2
└─ Backend Instance N

Shared Resources:
├─ MongoDB (primary)
├─ Redis (session cache, queue)
└─ Logs (centralized)

Stateless:
├─ No session files on disk
├─ JWT for authentication
├─ Socket.io with Redis adapter
└─ Queue jobs distributed across workers
```

### Vertical Scaling

```
Increase Resources:
├─ Database: Upgrade MongoDB instance
├─ Cache: Increase Redis memory
├─ Processing: Add cores/memory to server
└─ Network: Increase bandwidth
```

## Error Handling & Recovery

### Error Classification

```
4xx - Client Errors
├─ 400: Validation failed
├─ 401: Unauthorized
├─ 403: Forbidden
├─ 404: Not found
└─ 429: Rate limited

5xx - Server Errors
├─ 500: Internal error
├─ 503: Service unavailable
└─ Custom error codes (VALIDATION_ERROR, etc.)
```

### Recovery Mechanisms

```
Auto-Recovery:
├─ Circuit Breaker (Gemini API)
├─ Retry Logic (Bull queue, 3 attempts)
├─ Graceful Degradation (chat fallback)
└─ Connection Pooling (MongoDB)

Manual Recovery:
├─ Health checks (/health, /ready)
├─ Database backup/restore
├─ Cache clearing
└─ Service restart
```

## Monitoring & Observability

### Metrics Collected

```
Application:
├─ Request rate (req/sec)
├─ Response time (p50, p95, p99)
├─ Error rate (4xx, 5xx %)
├─ Active users
└─ Queue depth

Infrastructure:
├─ CPU usage
├─ Memory usage
├─ Disk I/O
├─ Network bandwidth
└─ Connection count

Database:
├─ Query time
├─ Connection pool
├─ Disk space
├─ Lock contention
└─ Index usage
```

### Alerting Thresholds

```
Critical (Page on-call):
├─ Service down (health check fails)
├─ Error rate > 5%
├─ Response time > 5s (p95)
└─ Database connection errors

Warning (Slack notification):
├─ Error rate > 1%
├─ Response time > 1s (p95)
├─ CPU > 80%
├─ Memory > 85%
├─ Disk > 90%
└─ Queue depth > 10,000
```

## Deployment Environments

### Development

```
- Localhost
- SQLite/MongoDB in-memory
- No HTTPS
- Verbose logging
- Active rebuilding on file change
- Jest tests with hot reloading
```

### Staging

```
- Same infrastructure as production
- Real databases (not production data)
- HTTPS with self-signed cert
- Local Docker Compose
- Pre-deployment testing
```

### Production

```
- Cloud infrastructure (AWS, GCP, Azure)
- Containerized (Docker)
- Orchestrated (Docker Swarm or Kubernetes)
- Load balancers
- Firewalls + WAF
- CDN for static content
- Centralized logging (ELK, Datadog)
- Monitoring & alerting
- Auto-scaling
- Backup & disaster recovery
```

## Technology Stack

```
Frontend:
├─ React 18
├─ Vite (build tool)
├─ TailwindCSS (styling)
├─ Socket.io (real-time)
├─ Recharts (charting)
└─ React Router (navigation)

Backend:
├─ Node.js 20 LTS
├─ Express.js
├─ MongoDB
├─ Redis
├─ Socket.io
├─ Bull (job queue)
├─ Zod (validation)
├─ Pino (logging)
├─ Jest (testing)
└─ Docker (containerization)

Python (Agents):
├─ FastAPI
├─ LangChain
├─ LanGraph
├─ Uvicorn
└─ aiohttp

DevOps:
├─ Docker & Docker Compose
├─ GitHub Actions (CI/CD)
├─ Nginx (reverse proxy)
├─ Prometheus (metrics)
└─ Grafana (visualization)
```

---

**Last Updated**: 2024
**Version**: 1.0
**Maintainer**: DevOps Team

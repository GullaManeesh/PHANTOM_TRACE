# PhantomTrace - Complete Project Study Summary

**Project Date**: April 5, 2026  
**Status**: Production-Ready  
**Tech Stack**: Node.js + React + Python AI Agents + Docker + MongoDB + Redis

---

## 📋 Executive Summary

**PhantomTrace** is an enterprise-grade **Security Operations Center (SOC) Dashboard** that monitors target websites for security threats and generates intelligent alerts using specialized AI agents. It consists of three main systems:

1. **ThreatSense Dashboard** - SOC monitoring interface
2. **EduTrack** - Target website (college portal being monitored)
3. **Python Agents** - AI-powered threat analysis system

The system captures logs from target websites, analyzes them with specialized agents, and presents actionable security insights in real-time.

---

## 🏗️ Architecture Overview

### High-Level System Design

```
┌─────────────────────────────────────────────────────────────┐
│                    Frontend Layer (React)                   │
├──────────────────────┬──────────────────────────────────────┤
│  ThreatSense         │  EduTrack (Target Website)           │
│  Dashboard           │  College Portal                      │
│  (Port 3000)         │  (Port 4001)                         │
└──────────┬───────────┴───────────────┬──────────────────────┘
           │ WebSocket + HTTPS          │ HTTPS
           │                           │
┌──────────▼───────────────────────────▼──────────────────────┐
│              Application Layer (Express.js)                 │
├──────────────────────┬──────────────────────────────────────┤
│  ThreatSense         │  EduTrack Backend                    │
│  Backend             │  (Port 4000)                        │
│  (Port 5000)         │                                      │
└──────────┬───────────┴───────────────┬──────────────────────┘
           │                           │ Logs sent to
           │ Processes logs            │
┌──────────▼───────────────────────────▼──────────────────────┐
│              Data Layer (MongoDB + Redis)                   │
├──────────┬──────────┬──────────┬──────────┬──────────────────┤
│ MongoDB  │ Redis    │ Bull     │ Cache    │ State Management │
│ Primary  │ Sessions │ Queue    │ Tokens   │                  │
└──────────┴──────────┴──────────┴──────────┴──────────────────┘
           │
┌──────────▼───────────────────────────────────────────────────┐
│         Python Agents (LangGraph + Gemini AI)               │
├────────────┬───────────────┬──────────────┬─────────────────┤
│  Auth      │  Network      │  Behavioral  │  Orchestrator   │
│  Agent     │  Agent        │  Agent       │  + Explainer    │
└────────────┴───────────────┴──────────────┴─────────────────┘
```

---

## 📦 Project Structure & Components

### 1. **ThreatSense Backend** (`/backend`)
The main API and processing engine that receives logs, analyzes them, and serves the dashboard.

#### Key Routes:
- `POST /api/auth/register` - New client registration (generates API key)
- `POST /api/auth/login` - Client login
- `POST /api/ingest-log` - Receives logs from target websites (API key protected)
- `POST /api/splunk-alert` - Receives Splunk custom alerts
- `GET /api/alerts` - Fetch alerts (JWT protected)
- `PATCH /api/alerts/:id/acknowledge` - Mark alert as acknowledged
- `GET /api/logs` - Query logs with filters
- `GET /api/agents/status` - Agent availability and findings
- `GET /api/stats` - Dashboard statistics
- `GET /api/threat-map` - Geolocation data for threats
- `POST /api/chat` - AI chat assistant (uses Gemini API)

#### Key Models:
```javascript
Client {
  _id, name, email, password_hash, website_name, website_url,
  api_key, plan, created_at
}

Log {
  client_id, client_name, session_id, log_type,
  source, raw_payload, processed, splunk_forwarded,
  alert_id, timestamp
}

Alert {
  client_id, session_id, log_id, severity_label, severity_score,
  attack_classification, attack_narrative, mitre_techniques,
  recommended_actions, affected_entities, timeline,
  agent_findings, geo, acknowledged, acknowledged_at, created_at
}

AgentFinding {
  client_id, session_id, agent_name, anomaly_flags,
  confidence, severity, processing_ms, raw_state, completed_at
}
```

#### Middleware:
- **verifyToken.js** - JWT validation for protected routes
- **validateApiKey.js** - API key validation for log ingestion
- **errorHandler.js** - Global error handling with structured responses
- **security.js** - Rate limiting, Helmet headers, CORS
- **logger.js** - Pino structured logging (JSON format for ELK/Splunk)

#### Services:
- **alertAgentEngine.js** - Simulates agent analysis when Python agents unavailable
- **splunkService.js** - Splunk HEC integration (forwards logs to Splunk)
- **logger.js** - Structured logging with correlation IDs

#### Queues:
- **logQueue.js** - Bull job queue for async log processing
  - Processes logs asynchronously with retry logic
  - Emits Socket.io events on completion
  - Falls back to inline processing if Redis unavailable
  - Supports 3 retry attempts with exponential backoff

#### Socket.io:
- **socketHandler.js** - WebSocket connection management
  - JWT authentication on connect
  - Per-client rooms (`client_${client_id}`)
  - Emits real-time events: `log_received`, `agent_complete`, `alert_ready`, `processing_error`

#### Validators:
- **Zod schemas** for all input validation:
  - `registerSchema` - Email, password, website name validation
  - `loginSchema` - Email, password validation
  - `ingestLogSchema` - Log type, payload validation
  - `alertQuerySchema` - Pagination, filtering
  - `chatMessageSchema` - Message length limits

#### Testing:
- **auth.test.js** - 13 tests for authentication flows
- **ingest.test.js** - 10 tests for log ingestion
- **middleware.test.js** - 10 tests for JWT and API key validation
- Test database: MongoDB Memory Server
- Test Redis: ioredis-mock

---

### 2. **ThreatSense Frontend** (`/frontend`)
React + Vite dashboard for SOC analysts to monitor threats.

#### Pages:
- **Login/Register** - Authentication flows with API key display
- **Dashboard** - Alert summary, stats, recent activity
- **Alerts** - Alert list, detail view with findings breakdown
- **Logs** - Log explorer with filtering by type, source, timestamp
- **Agent Monitor** - Agent status, individual findings, confidence scores
- **Threat Map** - Geolocation visualization of threats
- **MITRE View** - Technique lookup and mapping
- **Chat** - AI assistant for threat analysis questions
- **Reports** - Export functionality

#### Components:
- **Layout** - Sidebar, topbar, main content area
- **Alerts** - Alert cards, detail modals, feed
- **Charts** - Severity distribution, timeline, threat type breakdown
- **Auth** - Login form, register form, protected routes
- **Maps** - Threat map using geolocation data

#### Context & Hooks:
- **AuthContext** - User authentication, token management, JWT hydration
  - Persists token/client in localStorage
  - Auto-logout on token expiry
  - Normalizes client data from API responses

- **RealtimeContext** - Real-time data sync via Socket.io
  - Listens for `log_received`, `agent_complete`, `alert_ready` events
  - Auto-refreshes stats every 15 seconds
  - Maintains synchronized state: alerts, logs, agents, map data
  - `useAuth()` - Access auth state
  - `useRealtime()` - Access stats, alerts, logs, agents

#### API Client:
- **lib/api.js** - Fetch wrapper with JWT header injection
  - Supports token refresh (to be implemented)
  - Error handling with user-friendly messages

#### Styling:
- **TailwindCSS** - Utility-first CSS framework
- **Responsive** - Mobile, tablet, desktop layouts
- **Dark/Light mode support** (TailwindCSS theme)

---

### 3. **EduTrack Backend** (`/target-website/backend`)
Target website being monitored by ThreatSense.

#### Purpose:
- Simulate a real college portal
- Each user action fires `sendLog()` to ThreatSense
- Demonstrates how target websites integrate with ThreatSense

#### Routes:
- `/api/auth/register` - Student registration → logs auth event
- `/api/auth/login` - Student login → logs success/failure
- `/api/grades` - View grades → logs behavioral event
- `/api/assignments` - Submit/download → logs behavioral event
- `/api/profile` - Update profile → logs auth event
- `/api/notices` - View notices
- `/api/admin/*` - Admin endpoints (for privilege escalation testing)

#### Key Utility:
```javascript
// src/utils/sendLog.js
sendLog(logType, payload, req) {
  // Fire-and-forget call to ThreatSense
  // Never blocks EduTrack
  // Enriches with source IP, user-agent, timestamp
}
```

#### Models:
- **Student** - Basic student records
- **Grade** - Grade records
- **Assignment** - Assignment submissions
- **Notice** - Admin notices

---

### 4. **EduTrack Frontend** (`/target-website/frontend`)
College portal UI for students.

#### Pages:
- **Login/Register** - Student authentication
- **Dashboard** - Student portal homepage
- **Grades** - View grades
- **Assignments** - Submit and download
- **Profile** - Update student info
- **Notices** - View admin notices

---

### 5. **Python Agents** (`/agents`)
LangGraph + Gemini AI agents for intelligent threat analysis.

#### FastAPI Server (Port 8001):
```
POST /analyze
{
  "event_text": "User logged in from Russia at 2:14 AM..."
}

Response:
{
  "classification": "auth",
  "confidence": 0.85,
  "route_reason": "Multiple auth anomalies detected",
  "specialist_outputs": {
    "auth": { "anomaly_flags": [...], "severity": 7.2 }
  },
  "final_output": "Severity: HIGH. Actions: ...",
  "explanation": "Why this is high severity..."
}
```

#### Agents:

**Orchestrator Agent** (`orchestrator_agent.py`)
- Routes incoming events to specialists (Network, Auth, Behavioral, or Multi)
- Synthesizes specialist outputs into SOC-ready results
- Uses LangGraph workflow:
  1. `classify_input` - Categorize by threat type
  2. `route_to_specialists` - Send to relevant agents
  3. `synthesize_final` - Create final analysis

**Auth Agent** (`auth_agent.py`)
- Detects authentication anomalies
- Anomaly flags: `impossible_travel`, `mfa_bypass`, `credential_spray`, `brute_force`, etc.
- Uses LangGraph with state management
- Mock authentication telemetry for testing

**Network Agent** (`network_agent.py`)
- Detects network-level threats
- Anomaly flags: `port_scan`, `dns_tunnel`, `c2_beacon`, `data_exfiltration`, etc.

**Behavioral Agent** (`behavioural_agent.py`)
- Detects behavioral anomalies
- Anomaly flags: `off_hours_access`, `bulk_export`, `baseline_deviation`, etc.

**Explainer Agent**
- Generates human-readable summaries
- Provides recommended actions
- Explains severity scores

---

## 🔄 Data Flow

### Log Ingestion Flow (Happy Path)

```
1. EduTrack sends POST /api/ingest-log with API key
   ├─ Payload: { log_type: "auth", source: "EduTrack", payload: {...} }
   └─ Header: { "x-api-key": "ts_live_..." }

2. ThreatSense Backend receives log
   ├─ validateApiKey middleware
   │  ├─ Validates API key in database
   │  └─ Attaches client to req.ingestClient
   └─ Input validation (Zod schema)

3. Create Log document in MongoDB
   ├─ client_id: client._id
   ├─ log_type: "auth"
   ├─ raw_payload: {...}
   ├─ processed: false
   ├─ timestamp: now
   └─ session_id: UUID

4. Send to Splunk HEC (if configured)
   ├─ POST to Splunk HEC URL
   └─ Update Log with splunk_forwarded: true

5. Queue log for async processing
   ├─ Add job to Bull queue
   └─ Return 201 with log_id, session_id

6. Emit Socket.io event: "log_received"
   └─ To client room: client_${client_id}

7. Bull worker processes job
   ├─ Extract log from database
   ├─ Determine log type
   └─ Route to appropriate analysis

8. Alert Agent Engine analysis
   ├─ Call Python agents (if available)
   └─ Or use fallback heuristic engine

9. Save AgentFindings for each agent
   ├─ agent_name: "auth_agent"
   ├─ anomaly_flags: [...]
   ├─ confidence: 0.85
   └─ severity: 7.2

10. Emit Socket.io: "agent_complete"
    └─ With findings summary

11. If severity > threshold, create Alert
    ├─ severity_score, severity_label
    ├─ attack_classification
    ├─ MITRE techniques
    ├─ recommended_actions
    ├─ timeline
    └─ agent_findings

12. Emit Socket.io: "alert_ready"
    └─ Frontend receives and displays

13. Dashboard shows alert in real-time
    ├─ Updates stats
    ├─ Highlights severity
    └─ Shows recommended actions
```

### Authentication Flow

```
1. User visits ThreatSense at http://localhost:3000
   └─ Redirected to /login (no token)

2. User enters email + password
   └─ Click "Register" or "Login"

3. Frontend POST /api/auth/register
   {
     "name": "John Doe",
     "email": "john@example.com",
     "password": "strongpassword123",
     "website_name": "MyWebsite",
     "website_url": "https://mywebsite.com"
   }

4. Backend validates input (Zod schema)
   ├─ Check password strength
   ├─ Check email format
   └─ Check website_name required

5. Check if email already exists
   └─ Return 409 if duplicate

6. Hash password with bcryptjs (12 rounds)
   └─ password_hash: "$2a$12$..."

7. Generate API key
   └─ api_key: "ts_live_" + random hex

8. Create Client document
   └─ Save to MongoDB

9. Sign JWT token
   {
     "client_id": "69d0c97e68fe9b33f76b9ccb",
     "email": "john@example.com"
   }
   └─ Signed with JWT_SECRET
   └─ Expires in 24h

10. Return 201 response
    {
      "token": "eyJhbGc...",
      "api_key": "ts_live_abc123...",
      "client": { _id, name, email, website_name, website_url }
    }

11. Frontend saves token
    ├─ localStorage["threatsense_token"] = token
    ├─ localStorage["threatsense_client"] = { ... }
    └─ Updates Auth context

12. Frontend makes Socket.io connection
    {
      auth: { token: "eyJhbGc..." }
    }

13. Backend verifies JWT in Socket middleware
    ├─ Verifies signature with JWT_SECRET
    ├─ Decodes client_id
    ├─ Loads client from database
    └─ Attaches to socket.authClient

14. Socket joins room: "client_${client_id}"
    └─ Isolated per-client real-time events

15. For subsequent API calls
    ├─ Frontend adds Authorization header
    └─ Authorization: Bearer eyJhbGc...

16. Backend verifyToken middleware
    ├─ Extracts token from header
    ├─ Verifies JWT signature
    ├─ Loads client
    └─ Attaches to req.client
```

---

## 🔐 Security Architecture

### Multiple Defense Layers

**Layer 1: Transport Security**
- HTTPS/TLS 1.2+ (in production)
- WebSocket Secure (WSS)
- HSTS headers

**Layer 2: API Security**
- Rate limiting per endpoint:
  - Auth: 5 requests/15 min
  - Log ingest: 1000 requests/min
  - General API: 100 requests/min
  - Chat: 10 requests/min
- Input validation (Zod schemas)
- CORS (restricted to FRONTEND_URL)
- Security headers (Helmet)

**Layer 3: Authentication & Authorization**
- JWT tokens (signed with JWT_SECRET)
- Password hashing (bcryptjs, 12 rounds)
- API Key generation (crypto.randomBytes)
- Socket.io JWT authentication
- Per-client room isolation

**Layer 4: Data Security**
- Database authentication (MongoDB)
- Client-level filtering (client_id in all queries)
- No sensitive data in logs
- Audit logging (to implement)

**Layer 5: Application Security**
- No stack traces in production
- Global error handler
- Dependency scanning (npm audit)
- SQL/NoSQL injection prevention (Mongoose schemas)
- XSS prevention (React auto-escapes, Zod validation)

---

## 🚀 Deployment Architecture

### Docker Stack

```yaml
Services:
├─ mongodb (v7)
│  └─ Port 27017, credentials auth, persistent volume
├─ redis (v7)
│  └─ Port 6379, password auth, persistent volume
├─ backend (Node.js)
│  └─ Port 5000, health checks, depends on MongoDB + Redis
├─ frontend (React)
│  └─ Port 3000, static serving with Nginx
├─ target-website-backend (Node.js)
│  └─ Port 4000, depends on MongoDB
├─ target-website-frontend (React)
│  └─ Port 4001, static serving
└─ (Optional) agents FastAPI service
   └─ Port 8001 (not in docker-compose)

Network:
└─ phantomtrace-network (custom bridge, all services)

Volumes:
├─ mongo-data (MongoDB persistence)
├─ mongo-config (MongoDB config)
└─ redis-data (Redis persistence)
```

**Health Checks**:
- All services have health checks
- MongoDB: ping check every 10s
- Redis: PING command every 10s
- Backend: HTTP GET /health
- Frontend: HTTP GET / (static file)

**Environment Variables** (in `.env`):
- `NODE_ENV`: production/development
- `JWT_SECRET`: signing key
- `DB_PASSWORD`: MongoDB password
- `REDIS_PASSWORD`: Redis password
- `MONGODB_URI`: connection string
- `REDIS_URL`: connection string
- `GEMINI_API_KEY`: Google AI Studio API key
- `SPLUNK_HEC_URL`: Splunk HEC endpoint (optional)
- `SPLUNK_HEC_TOKEN`: Splunk token (optional)
- `FRONTEND_URL`: frontend origin
- `LOG_LEVEL`: info/debug/error

---

## 📊 Database Schema

### MongoDB Collections

```javascript
// Clients (ThreatSense users)
db.clients.insertOne({
  _id: ObjectId(),
  name: "John Doe",
  email: "john@example.com",
  password_hash: "$2a$12$...",
  website_name: "MyWebsite",
  website_url: "https://mywebsite.com",
  api_key: "ts_live_abc123...",
  plan: "free", // or "pro"
  created_at: ISODate()
})

// Logs (Raw events from websites)
db.logs.insertOne({
  _id: ObjectId(),
  client_id: ObjectId(), // FK to clients
  client_name: "MyWebsite",
  session_id: "uuid-here",
  log_type: "auth", // auth, network, behavioral, etc.
  source: "EduTrack",
  raw_payload: { event: "login_failed", ... },
  processed: false,
  splunk_forwarded: true,
  splunk_ack_id: "123456",
  splunk_error: null,
  alert_id: ObjectId(), // FK to alerts
  timestamp: ISODate()
})

// Alerts (Threat alerts)
db.alerts.insertOne({
  _id: ObjectId(),
  client_id: ObjectId(),
  session_id: "uuid",
  log_id: ObjectId(),
  severity_label: "CRITICAL",
  severity_score: 8.5,
  attack_classification: "Brute Force Login",
  attack_narrative: "User attempted 30 logins from Russia...",
  mitre_techniques: ["T1110", "T1078"],
  recommended_actions: ["Revoke tokens", "Force password reset", ...],
  affected_entities: ["alice@college.edu"],
  timeline: [
    { at: ISODate(), event: "First failed login", agent_source: "auth_agent" },
    ...
  ],
  agent_findings: {
    auth_agent: { anomaly_flags: [...], confidence: 0.85 },
    ...
  },
  geo: { country: "Russia", city: "Moscow", lat: 55.75, lon: 37.61 },
  acknowledged: false,
  acknowledged_at: null,
  created_at: ISODate()
})

// Agent Findings (Per-agent analysis results)
db.agentfindings.insertOne({
  _id: ObjectId(),
  client_id: ObjectId(),
  session_id: "uuid",
  agent_name: "auth_agent",
  anomaly_flags: ["brute_force", "impossible_travel"],
  confidence: 0.85,
  severity: 8.2,
  processing_ms: 245,
  raw_state: { ... },
  completed_at: ISODate()
})
```

### Indexes
- `logs`: `client_id`, `timestamp`, `processed`, `session_id`
- `alerts`: `client_id`, `created_at`, `acknowledged`
- `agentfindings`: `client_id`, `session_id`, `completed_at`
- `clients`: `email`, `api_key`

---

## 🧪 Testing

### Test Suite
- **Framework**: Jest
- **Database**: MongoDB Memory Server
- **Redis**: ioredis-mock
- **HTTP**: supertest

### Test Coverage
- Auth routes (13 tests)
- Log ingestion (10 tests)
- Middleware (10 tests)
- Total: 23+ tests
- Target: 50%+ coverage

### CI/CD Pipeline
- GitHub Actions workflow
- Auto-runs tests on push/PR
- Reports coverage to Codecov
- Blocks merge if tests fail

### Running Tests
```bash
npm test              # Run with coverage
npm run test:watch   # Watch mode
npm run test:coverage # Generate report
```

---

## 📈 Key Features Implemented

### Backend Features
✅ User registration with API key generation  
✅ JWT-based authentication  
✅ API key-based service auth  
✅ Log ingestion with validation  
✅ Async processing with Bull queue  
✅ Splunk HEC integration  
✅ Real-time Socket.io events  
✅ Alert creation and management  
✅ Agent finding storage  
✅ Rate limiting  
✅ Global error handling  
✅ Structured logging (Pino)  
✅ Security headers (Helmet)  
✅ CORS protection  

### Frontend Features
✅ Login/Register with API key display  
✅ Real-time dashboard with stats  
✅ Alert browsing and detail view  
✅ Log explorer with filtering  
✅ Agent status monitoring  
✅ Geolocation threat map  
✅ MITRE technique mapping  
✅ AI chat assistant  
✅ Responsive design  
✅ Dark mode support  
✅ Auto-refresh via Socket.io  

### Deployment Features
✅ Docker containerization  
✅ Docker Compose orchestration  
✅ Health checks for all services  
✅ Data persistence (volumes)  
✅ Network isolation  
✅ Graceful shutdown  
✅ Comprehensive logging  
✅ Production-ready nginx config  
✅ Backup/restore procedures  

---

## 🛠️ Development Commands

### Backend
```bash
cd backend
npm install
npm run dev           # Development mode with nodemon
npm test              # Run tests
npm run lint          # ESLint
npm start             # Production mode
```

### Frontend
```bash
cd frontend
npm install
npm run dev           # Vite dev server (port 5173)
npm run build         # Production build
npm run preview       # Preview production build
```

### Target Website Backend
```bash
cd target-website/backend
npm install
npm run dev
npm run seed          # Seed test data
```

### Python Agents
```bash
cd agents
pip install -r requirements.txt
python main.py        # Start FastAPI server (port 8001)
```

### Docker
```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f backend

# Stop all
docker-compose down

# Restart specific service
docker-compose restart backend
```

---

## 🔍 Client Record Issue (From Original Query)

**Problem**: The user's newly created client record has ID `69d0c97e68fe9b33f76b9ccb`, but logs in the system reference a different client ID `69c81c39ad64f784d558cc72` with the same name "ecomstore".

**Root Cause**: When logs are ingested via API key, they're linked to the **client that owns that API key**. There are **two different "ecomstore" clients** in the database with different IDs.

**Solutions**:
1. Check logs use the correct API key from your new client
2. Migrate old logs to new client ID (if needed)
3. Delete old duplicate client record

---

## 📚 Documentation Files

| File | Purpose |
|------|---------|
| **README.md** | Quick overview |
| **START_HERE.md** | Complete getting started guide |
| **QUICK_START.md** | 5-minute setup |
| **HOW_TO_RUN.md** | All 3 ways to run |
| **ENV_SETUP_GUIDE.md** | Detailed env variables |
| **SPLUNK_HEC_SETUP.md** | Splunk integration |
| **ARCHITECTURE.md** | System design |
| **DEPLOYMENT_GUIDE.md** | Production deployment |
| **RUNBOOKS.md** | Operational procedures |
| **COMPLETION_SUMMARY.md** | What was delivered |
| **01_BACKEND.md** | Backend detailed guide |
| **02_TARGET_WEBSITE.md** | EduTrack guide |
| **03_ATTACK_SIMULATOR.md** | Attack simulation |

---

## 🎯 Project Status

### ✅ Production Ready
- All tests passing
- Security hardened
- Error handling complete
- Logging configured
- Docker ready
- Deployment guide included
- Documentation comprehensive

### 📝 Optional Enhancements
- Splunk integration (optional but recommended)
- Prometheus metrics
- Token refresh flow
- Audit logging
- Two-factor authentication
- Advanced RBAC
- Multi-tenancy improvements

---

## 💡 Key Architectural Decisions

1. **Bull Queue + Redis** - Async processing without blocking log ingestion
2. **Socket.io** - Real-time updates to dashboard without polling
3. **Per-client rooms** - Isolated real-time event channels
4. **Fallback processing** - Works without Redis (inline processing)
5. **Zod validation** - Type-safe input validation
6. **Python agents** - Specialized AI agents for different threat types
7. **Splunk integration** - Forward logs to external SIEM
8. **JWT + API keys** - Two auth methods for different use cases
9. **MongoDB** - Flexible schema for varied log types
10. **Docker Compose** - Easy local and production deployment

---

## 🚦 Quick Reference

### Ports
- ThreatSense Frontend: **3000**
- ThreatSense Backend: **5000**
- EduTrack Frontend: **4001**
- EduTrack Backend: **4000**
- MongoDB: **27017**
- Redis: **6379**
- Python Agents: **8001** (optional)

### API Keys Format
- `ts_live_` + 32 hex characters
- Example: `ts_live_dc74d94809a19a0e46dd6e09712bfed3`

### Database Names
- ThreatSense: `threatsense`
- EduTrack: `edutrack`

### Default Credentials
- Root user: `root`
- Root password: `${DB_PASSWORD}` (from .env)

---

**Study Completed**: April 5, 2026  
**Total Documentation**: 2000+ lines  
**Code Files Reviewed**: 30+  
**Architecture Diagrams**: 5+  
**Components**: 100+  

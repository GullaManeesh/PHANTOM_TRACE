# Deployment Guide — Local Dev + Render + Vercel
# For GitHub Copilot — Complete setup from zero to live

---

## Project Folder Structure (root level)

```
threatsense/
├── backend/                    ← ThreatSense Node.js backend (port 5000)
├── frontend/                   ← ThreatSense React dashboard (port 3000) — ALREADY BUILT
├── target-website/
│   ├── backend/                ← EduTrack Node.js backend (port 4000)
│   └── frontend/               ← EduTrack React frontend (port 4001)
├── simulate_attacks.py         ← Attack simulator (run from root)
├── docker-compose.yml
└── .gitignore
```

---

## .gitignore (root)

```
node_modules/
.env
__pycache__/
*.pyc
.venv/
dist/
.DS_Store
*.log
.env.local
```

---

## docker-compose.yml (for local dev)

```yaml
version: '3.8'

services:

  mongodb:
    image: mongo:7
    container_name: ts-mongo
    ports:
      - '27017:27017'
    volumes:
      - mongo_data:/data/db
    healthcheck:
      test: echo 'db.runCommand("ping").ok' | mongosh localhost:27017/test --quiet
      interval: 10s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    container_name: ts-redis
    ports:
      - '6379:6379'
    healthcheck:
      test: ['CMD', 'redis-cli', 'ping']
      interval: 10s
      retries: 5

volumes:
  mongo_data:
```

---

## Local Setup — Step by Step

### Fast Path (recommended)

From project root:

```bash
./scripts/bootstrap.sh
./scripts/dev-up.sh
```

Useful commands:

```bash
./scripts/dev-status.sh
./scripts/dev-down.sh
```

### Prerequisites
- Node.js 20+
- Python 3.11+
- Docker Desktop (for MongoDB + Redis)
- Git

---

### Step 1 — Start MongoDB and Redis

```bash
# From project root
docker-compose up mongodb redis -d

# Verify both running
docker-compose ps
```

---

### Step 2 — Setup ThreatSense Backend

```bash
cd backend
cp .env.example .env

# Fill in .env:
# PORT=5000
# MONGODB_URI=mongodb://localhost:27017/threatsense
# REDIS_URL=redis://localhost:6379
# JWT_SECRET=any_long_random_string_here
# FRONTEND_URL=http://localhost:3000
# GEMINI_API_KEY=your_google_ai_studio_key_here  ← get free at aistudio.google.com
# SPLUNK_HEC_URL=http://localhost:8088
# SPLUNK_HEC_TOKEN=your_splunk_hec_token

npm install
npm run dev
# Should say: ThreatSense backend on port 5000

# Verify:
curl http://localhost:5000/health
# Expected: {"status":"ok"}
```

---

### Step 3 — Setup EduTrack Backend

```bash
cd target-website/backend
cp .env.example .env

# Fill in .env:
# PORT=4000
# MONGODB_URI=mongodb://localhost:27017/edutrack
# JWT_SECRET=edutrack_secret_here
# FRONTEND_URL=http://localhost:4001
# THREATSENSE_API_KEY=   ← LEAVE BLANK FOR NOW — fill after Step 6
# THREATSENSE_INGEST_URL=http://localhost:5000/api/ingest-log
# WEBSITE_NAME=EduTrack

npm install
npm run dev
# Should say: EduTrack backend on port 4000

# Seed the database with test data
node src/seed.js
# Expected: Seeded 5 students, grades, assignments, notices
```

---

### Step 4 — Setup EduTrack Frontend

```bash
cd target-website/frontend
cp .env.example .env

# Fill in .env:
# VITE_API_URL=http://localhost:4000

npm install
npm run dev
# Runs on port 4001
# Open http://localhost:4001
```

---

### Step 5 — Register on ThreatSense + Get API Key

```bash
# ThreatSense frontend should already be running on port 3000
# If not: cd frontend && npm run dev

# 1. Open http://localhost:3000/register
# 2. Register:
#    Name: Your Name
#    Email: you@example.com
#    Password: anything
#    Website Name: EduTrack
#    Website URL: http://localhost:4001
# 3. COPY the API key shown on the next page — looks like: ts_live_abc123...

# 4. Add it to EduTrack backend .env:
#    THREATSENSE_API_KEY=ts_live_abc123...

# 5. Restart EduTrack backend:
#    Ctrl+C in that terminal, then: npm run dev
```

---

### Step 6 — Configure Splunk Alert Webhook

In Splunk, configure your custom alert action to send POST requests to:

`http://localhost:5000/api/splunk-alert`

With header:

`x-api-key: <ThreatSense client api key>`

Payload can include `result`, `severity`, `anomaly_flags`, `description`, and entity fields.

---

### Step 7 — Verify Everything Works End-to-End

```bash
# Test 1: Login to EduTrack — should generate a log in ThreatSense
# Go to http://localhost:4001/login
# Enter wrong password 5 times → check ThreatSense dashboard for auth events

# Test 2: Run the brute force simulator
cd ..  # back to root
python simulate_attacks.py --scenario brute_force
# Should see alerts appearing live on ThreatSense dashboard
```

---

### All Services Summary

| Service | Command | URL |
|---|---|---|
| MongoDB | `docker-compose up mongodb -d` | localhost:27017 |
| Redis | `docker-compose up redis -d` | localhost:6379 |
| ThreatSense Backend | `cd backend && npm run dev` | http://localhost:5000 |
| EduTrack Backend | `cd target-website/backend && npm run dev` | http://localhost:4000 |
| EduTrack Frontend | `cd target-website/frontend && npm run dev` | http://localhost:4001 |
| ThreatSense Frontend | `cd frontend && npm run dev` | http://localhost:3000 |

---

## Production Deployment — Render + Vercel

### What goes where

| Service | Platform | Free tier |
|---|---|---|
| ThreatSense Frontend | Vercel | Yes |
| EduTrack Frontend | Vercel | Yes — second project |
| ThreatSense Backend | Render | Yes (512MB) |
| EduTrack Backend | Render | Yes (512MB) |
| MongoDB | MongoDB Atlas | Yes (512MB) |
| Redis | Upstash | Yes (free tier) |

---

### Step A — MongoDB Atlas

```
1. Go to mongodb.com/atlas → Create free account
2. Create M0 Free Cluster (any region)
3. Database Access → Add User → username: threatsense, password: (generate), role: readWrite
4. Network Access → Add IP → 0.0.0.0/0 (allow all — needed for Render's dynamic IPs)
5. Connect → Compass / App → Copy connection string:
   mongodb+srv://threatsense:PASSWORD@cluster0.xxxxx.mongodb.net/
6. ThreatSense DB: append /threatsense to connection string
7. EduTrack DB: append /edutrack to connection string
```

---

### Step B — Upstash Redis

```
1. Go to upstash.com → Create free account
2. Create Redis database → pick region (prefer same as Render)
3. Copy the REST URL — starts with rediss:// (double s = TLS)
4. Use this in all .env files as REDIS_URL
```

---

### Step D — Deploy ThreatSense Backend to Render

```
1. New Web Service → same GitHub repo
2. Root directory: backend
3. Runtime: Node
4. Build: npm install
5. Start: node src/server.js
6. Env vars:
   PORT=5000
   MONGODB_URI=mongodb+srv://...mongodb.net/threatsense
   REDIS_URL=rediss://...
   JWT_SECRET=long_random_secret_for_production
   FRONTEND_URL=https://threatsense.vercel.app   ← fill after Vercel deploy
   GEMINI_API_KEY=your_google_ai_studio_key
   SPLUNK_HEC_URL=https://<your-splunk-host>:8088
   SPLUNK_HEC_TOKEN=<your-splunk-hec-token>
7. Deploy → note URL: https://threatsense-backend.onrender.com
```

---

### Step E — Deploy EduTrack Backend to Render

```
1. New Web Service → same GitHub repo
2. Root directory: target-website/backend
3. Runtime: Node
4. Build: npm install
5. Start: node src/server.js
6. Env vars:
   PORT=4000
   MONGODB_URI=mongodb+srv://...mongodb.net/edutrack
   JWT_SECRET=edutrack_prod_secret
   FRONTEND_URL=https://edutrack.vercel.app
   THREATSENSE_API_KEY=ts_live_...   ← get after registering on ThreatSense
   THREATSENSE_INGEST_URL=https://threatsense-backend.onrender.com/api/ingest-log
   WEBSITE_NAME=EduTrack
7. Deploy → note URL: https://edutrack-backend.onrender.com
```

---

### Step F — Deploy ThreatSense Frontend to Vercel

```
1. vercel.com → Add New Project → Import GitHub repo
2. Root directory: frontend
3. Framework: Vite
4. Build: npm run build
5. Output: dist
6. Env vars:
   VITE_API_URL=https://threatsense-backend.onrender.com
   VITE_SOCKET_URL=https://threatsense-backend.onrender.com
7. Deploy → note URL: https://threatsense.vercel.app
8. Go back to Render → ThreatSense Backend → Env → Update FRONTEND_URL to this URL
9. Redeploy backend
```

---

### Step G — Deploy EduTrack Frontend to Vercel

```
1. vercel.com → Add New Project → same GitHub repo
2. Root directory: target-website/frontend
3. Env vars:
   VITE_API_URL=https://edutrack-backend.onrender.com
4. Deploy → note URL: https://edutrack.vercel.app
5. Go back to Render → EduTrack Backend → Env → Update FRONTEND_URL
6. Redeploy EduTrack backend
```

---

### Step H — Post-Deployment Setup

```
1. Open https://threatsense.vercel.app/register
2. Register with website_name = EduTrack
3. Copy the API key shown (ts_live_...)
4. Render → EduTrack Backend → Environment
5. Set THREATSENSE_API_KEY = ts_live_...
6. Redeploy EduTrack Backend
7. Seed EduTrack:
   - Render → EduTrack Backend → Shell
   - Run: node src/seed.js

Test it:
8. Go to https://edutrack.vercel.app/login
9. Try wrong password 10 times
10. Check https://threatsense.vercel.app → alerts should appear!
```

---

## Getting Gemini API Key (Free)

```
1. Go to aistudio.google.com
2. Sign in with Google account
3. Click "Get API Key" → Create API Key
4. Copy the key (starts with AIza...)
5. Add to backend .env as GEMINI_API_KEY=AIza...
Note: Gemini Flash model (gemini-1.5-flash) is free with generous limits
```

---

## Common Issues

**CORS error in production:**
```
Make sure FRONTEND_URL in backend .env exactly matches Vercel URL
No trailing slash: https://threatsense.vercel.app ✅
With trailing slash: https://threatsense.vercel.app/ ❌
```

**Render free tier cold starts (30 sec delay):**
```
Free tier services sleep after 15 min of inactivity
Fix: Use UptimeRobot (free) to ping /health every 5 minutes
Add: https://threatsense-backend.onrender.com/health
```

**Bull queue not processing:**
```
Upstash URL must start with rediss:// (double s = TLS required)
redis:// will fail — always use rediss://
```

**MongoDB Atlas connection refused:**
```
Network Access → must have 0.0.0.0/0 whitelisted
Render uses dynamic IPs — cannot whitelist a specific one
```

**Agents timing out:**
```
LangGraph + Claude API can take 15-20 seconds
Bull job timeout is set to 120000ms (2 min) — should be fine
If still timing out, increase to 180000ms in logQueue.js
```

**Socket.io not connecting:**
```
Check VITE_SOCKET_URL matches backend URL exactly
Make sure frontend socket connects with: { auth: { token } }
```

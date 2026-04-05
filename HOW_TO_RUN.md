# 🚀 How to Run PhantomTrace - Complete Guide

## ✨ Choose Your Path

### 🐳 **Option 1: Docker (Recommended - 5 minutes)**
Best for production, all services together, easiest setup

### 💻 **Option 2: Local Development (10 minutes)**
Each service in separate terminal, hot reload, easier debugging

### ⚡ **Option 3: Automated (1 click)**
Just run the deployment script

---

## 🐳 Option 1: Docker (Recommended)

### Prerequisites
- Docker installed: https://docs.docker.com/get-docker/
- Docker Compose: https://docs.docker.com/compose/install/

### Step 1: Setup Environment Files

```bash
cd /Users/gowthamgulla/Documents/MANEESH/phantomTrace

# Follow the quick setup guide
cat ENV_QUICK_SETUP.md

# Create .env files (copy-paste the commands from the guide)
# This should create:
# - .env (root)
# - backend/.env
# - frontend/.env
# - target-website/backend/.env
# - target-website/frontend/.env
```

### Step 2: Run Automated Deployment Script

**Easiest method - recommended!**

```bash
# From root directory
./deploy-production.sh
```

The script will:
1. ✅ Check all requirements
2. ✅ Build Docker images
3. ✅ Start all services
4. ✅ Wait for startup (30 seconds)
5. ✅ Run health checks
6. ✅ Show you the URLs

### Step 3: Access Your Services

**Once the script completes successfully:**

```
ThreatSense Dashboard:  http://localhost:3000
EduTrack Portal:        http://localhost:4001
API Documentation:      http://localhost:5000/api-docs
API Health Check:       http://localhost:5000/health
```

### Step 4: Verify Everything Works

```bash
# Check all services running
docker-compose ps

# Should show:
# - phantomtrace-mongodb (healthy)
# - phantomtrace-redis (healthy)
# - phantomtrace-backend (healthy)
# - phantomtrace-frontend (healthy)
# - phantomtrace-edutrack-backend (healthy)
# - phantomtrace-edutrack-frontend (healthy)

# View logs
docker-compose logs -f backend

# Test API
curl http://localhost:5000/health
# Should return: {"status":"ok",...}
```

### Step 5: First Time Setup

```bash
# 1. Register account
# Open: http://localhost:3000/register
# Fill in:
#   Name: Your Name
#   Email: you@example.com
#   Password: any password
#   Website Name: My Website
#   Website URL: http://localhost:4001

# 2. Copy API Key from confirmation page
# (Looks like: ts_live_xxxxxxxxxxxx)

# 3. Add to target-website backend .env
# nano target-website/backend/.env
# Find: THREATSENSE_API_KEY=
# Paste: ts_live_xxxxxxxxxxxx

# 4. Restart services
docker-compose restart target-website-backend
```

### Stop Services

```bash
# Stop all services
docker-compose down

# Stop and remove volumes (clean slate)
docker-compose down -v

# View remaining containers
docker-compose ps
```

### View Logs

```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f backend
docker-compose logs -f frontend

# Last 50 lines
docker-compose logs backend --tail=50

# Follow in real-time
docker-compose logs -f backend
```

---

## 💻 Option 2: Local Development (Node.js)

### Prerequisites
- Node.js 20+: https://nodejs.org/
- MongoDB running locally or Docker
- Redis running locally or Docker

### Step 1: Start Database Services

```bash
# Start MongoDB and Redis (Docker only)
docker run -d --name mongo -p 27017:27017 \
  -e MONGO_INITDB_ROOT_USERNAME=root \
  -e MONGO_INITDB_ROOT_PASSWORD=password \
  mongo:7

docker run -d --name redis -p 6379:6379 redis:7-alpine
```

### Step 2: Configure Environment Files

```bash
cd /Users/gowthamgulla/Documents/MANEESH/phantomTrace

# Create .env files (follow ENV_QUICK_SETUP.md)
```

### Step 3: Start Backend (Terminal 1)

```bash
cd backend

# Install dependencies (first time only)
npm install

# Start development server
npm run dev

# Should see:
# ✅ MongoDB connected
# 🚀 PhantomTrace backend running on port 5000
```

### Step 4: Start Frontend (Terminal 2)

```bash
cd frontend

# Install dependencies (first time only)
npm install

# Start dev server
npm run dev

# Should see:
# VITE v... ready in XXX ms
# ➜ Local: http://localhost:5173
```

### Step 5: Start Target Website Backend (Terminal 3)

```bash
cd target-website/backend

# Install dependencies (first time only)
npm install

# Start development server
npm run dev

# Should see:
# 🚀 EduTrack backend on port 4000
```

### Step 6: Start Target Website Frontend (Terminal 4)

```bash
cd target-website/frontend

# Install dependencies (first time only)
npm install

# Start dev server
npm run dev

# Should see:
# VITE v... ready in XXX ms
# ➜ Local: http://localhost:4001
```

### Access Services

```
ThreatSense Dashboard:  http://localhost:5173  (dev port)
EduTrack Portal:        http://localhost:4001
API Documentation:      http://localhost:5000/api-docs
API Health Check:       http://localhost:5000/health
```

### Run Tests

```bash
cd backend

# Run all tests
npm test

# Watch mode (re-runs on file changes)
npm run test:watch

# Coverage report
npm run test:coverage

# Linting
npm run lint
```

### Stop Services

```bash
# Press Ctrl+C in each terminal to stop
```

---

## ⚡ Option 3: Automated One-Command

```bash
# From root directory
./deploy-production.sh
```

This does everything:
- ✅ Checks requirements
- ✅ Builds images
- ✅ Starts services
- ✅ Waits for startup
- ✅ Verifies health
- ✅ Shows URLs

---

## 📊 Comparison

| Method | Time | Setup | Best For |
|--------|------|-------|----------|
| **Docker Script** | 5 min | Easiest | Production, Demo |
| **Docker Manual** | 10 min | Easy | Production |
| **Local Dev** | 10 min | Medium | Development |
| **One Command** | 5 min | Easiest | Quick start |

---

## 🎯 Recommended Quick Start (5 minutes)

```bash
# 1. Navigate to project
cd /Users/gowthamgulla/Documents/MANEESH/phantomTrace

# 2. Create one .env file (use defaults for localhost)
cat > .env << 'EOF'
NODE_ENV=production
LOG_LEVEL=info
DB_USER=root
DB_PASSWORD=password
REDIS_PASSWORD=redispassword
JWT_SECRET=$(openssl rand -base64 32)
EDUTRACK_JWT_SECRET=$(openssl rand -base64 32)
FRONTEND_URL=http://localhost:3000
FRONTEND_URLS=http://localhost:3000
FRONTEND_API_URL=http://localhost:5000
FRONTEND_SOCKET_URL=http://localhost:5000
EDUTRACK_FRONTEND_URL=http://localhost:4001
EDUTRACK_API_URL=http://localhost:4000
BACKEND_PORT=5000
FRONTEND_PORT=3000
EDUTRACK_BACKEND_PORT=4000
EDUTRACK_FRONTEND_PORT=4001
GEMINI_API_KEY=
SPLUNK_HEC_URL=
SPLUNK_HEC_TOKEN=
THREATSENSE_API_KEY=ts_live_test
THREATSENSE_INGEST_URL=http://backend:5000/api/ingest-log
EOF

# 3. Create backend .env
cat > backend/.env << 'EOF'
NODE_ENV=production
PORT=5000
LOG_LEVEL=info
MONGODB_URI=mongodb://root:password@mongodb:27017/threatsense?authSource=admin
REDIS_URL=redis://:redispassword@redis:6379
JWT_SECRET=$(openssl rand -base64 32)
JWT_EXPIRES_IN=24h
FRONTEND_URL=http://localhost:3000
FRONTEND_URLS=http://localhost:3000
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.0-flash
SPLUNK_HEC_URL=
SPLUNK_HEC_TOKEN=
EOF

# 4. Create frontend .env
cat > frontend/.env << 'EOF'
VITE_API_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
EOF

# 5. Create target-website backend .env
cat > target-website/backend/.env << 'EOF'
NODE_ENV=production
PORT=4000
LOG_LEVEL=info
MONGODB_URI=mongodb://root:password@mongodb:27017/edutrack?authSource=admin
JWT_SECRET=$(openssl rand -base64 32)
FRONTEND_URL=http://localhost:4001
FRONTEND_URLS=http://localhost:4001
THREATSENSE_API_KEY=ts_live_test
THREATSENSE_INGEST_URL=http://backend:5000/api/ingest-log
WEBSITE_NAME=EduTrack
EOF

# 6. Create target-website frontend .env
cat > target-website/frontend/.env << 'EOF'
VITE_API_URL=http://localhost:4000
EOF

# 7. Run deployment
./deploy-production.sh

# 8. Wait for services to start (watch the output)
# 9. Open http://localhost:3000 in browser
# 10. Register account
```

---

## 🔍 Verify It's Running

### Docker Method
```bash
# Check containers
docker-compose ps

# Should show all 6 services as "Up" with "healthy" status

# Check backend health
curl http://localhost:5000/health

# Should return:
# {"status":"ok","timestamp":"2024-01-15T...","uptime":...}
```

### Local Dev Method
```bash
# Check each service is responding
curl http://localhost:5000/health      # Backend
curl http://localhost:5173             # Frontend (dev)
curl http://localhost:4000/health      # Target Website Backend
curl http://localhost:4001             # Target Website Frontend

# All should return successful responses
```

---

## 🎓 First Steps After Running

### 1. Register on ThreatSense

```
1. Go to: http://localhost:3000/register
2. Fill in:
   - Name: Your Name
   - Email: test@example.com
   - Password: anything
   - Website Name: Test Site
   - Website URL: http://localhost:4001
3. Click Register
4. Copy API Key from next page
```

### 2. Add API Key to Target Website

```bash
# Edit target-website/backend/.env
nano target-website/backend/.env

# Find this line:
# THREATSENSE_API_KEY=ts_live_test

# Replace with your copied key:
# THREATSENSE_API_KEY=ts_live_xxxxxxxxxxxx

# Save and restart (if running locally, restart the service)
docker-compose restart target-website-backend
```

### 3. Start Using

```
ThreatSense Dashboard: http://localhost:3000
(login with your registered email)

Generate test logs: http://localhost:4001
(Test student portal)

API Docs: http://localhost:5000/api-docs
```

---

## 🧪 Test Everything Works

### Generate Test Data

```bash
# Login to EduTrack (http://localhost:4001)
# Use these test credentials:
Email: alice@college.edu
Password: password123

# Normal actions (generates auth logs):
- Try wrong password 5 times
- Login successfully
- View grades
- View assignments
```

### Check Alerts Were Generated

```bash
# Go to ThreatSense Dashboard
# http://localhost:3000

# Login with your registered account
# You should see alerts in the dashboard

# Specifically look for:
- Auth anomalies (brute force attempts)
- New login alerts
- Access patterns
```

### Run Tests

```bash
cd backend
npm test

# Should show:
# PASS src/__tests__/auth.test.js
# PASS src/__tests__/ingest.test.js
# PASS src/__tests__/middleware.test.js
# Test Suites: 3 passed, 3 total
```

---

## 🐛 Troubleshooting

### "Port already in use"

```bash
# Port 5000 (backend) in use?
lsof -i :5000
kill -9 <PID>

# Port 3000 (frontend) in use?
lsof -i :3000
kill -9 <PID>

# Or change port in .env files
BACKEND_PORT=5001
FRONTEND_PORT=3001
```

### "MongoDB connection refused"

```bash
# Docker method
docker-compose ps mongodb

# Should be running. If not:
docker-compose restart mongodb
docker-compose logs mongodb

# Local method
# Make sure MongoDB is running on localhost:27017
```

### "Redis connection timeout"

```bash
# Docker method
docker-compose ps redis

# Should be running. If not:
docker-compose restart redis

# Test Redis
docker exec phantomtrace-redis redis-cli ping
# Should return: PONG
```

### "API returns CORS error"

```bash
# Check FRONTEND_URL in backend/.env
# Should match where frontend is running:
# - Development: http://localhost:5173
# - Production: http://localhost:3000 (or your domain)

# Restart backend after changing
docker-compose restart backend
```

### "502 Bad Gateway" in Docker

```bash
# Wait longer - services take 30 seconds to start
docker-compose logs backend | grep "ready"

# Or restart
docker-compose restart
```

---

## 📋 Service Checklist

After running, verify:

- [ ] MongoDB running and healthy
- [ ] Redis running and healthy
- [ ] Backend starting on port 5000
- [ ] Frontend running on port 3000 (Docker) or 5173 (Dev)
- [ ] Target Website Backend on port 4000
- [ ] Target Website Frontend on port 4001
- [ ] Can access ThreatSense at http://localhost:3000
- [ ] Can access EduTrack at http://localhost:4001
- [ ] Can view API docs at http://localhost:5000/api-docs
- [ ] Can register account at http://localhost:3000/register
- [ ] Received API key from registration
- [ ] Tests pass: `npm test` in backend/

---

## 🎉 You're Ready!

### Now What?

1. **Explore Dashboard**: http://localhost:3000
2. **Use Student Portal**: http://localhost:4001
3. **View API Docs**: http://localhost:5000/api-docs
4. **Read Guides**: See ARCHITECTURE.md or DEPLOYMENT_GUIDE.md
5. **Run Tests**: `cd backend && npm test`
6. **Generate Alerts**: Login to EduTrack and try different actions

---

## 📚 Quick Reference

| Task | Command |
|------|---------|
| Start everything | `./deploy-production.sh` |
| Stop everything | `docker-compose down` |
| View logs | `docker-compose logs -f backend` |
| Run tests | `cd backend && npm test` |
| Check health | `curl http://localhost:5000/health` |
| Open dashboard | `http://localhost:3000` |
| API docs | `http://localhost:5000/api-docs` |

---

## 🚀 Next Steps

1. ✅ Run the project (choose your method above)
2. ✅ Register account at http://localhost:3000/register
3. ✅ Generate test alerts via EduTrack portal
4. ✅ Explore dashboard and features
5. ✅ Read DEPLOYMENT_GUIDE.md for production setup

**Recommended: Use Option 1 (Docker Script) for fastest results!**

```bash
./deploy-production.sh
```

That's it! Everything should be running in 5 minutes! 🎉

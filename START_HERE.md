# 📖 Complete PhantomTrace Project - Everything You Need

## 🎯 Get Started in 5 Minutes

### Fastest Way to Run

```bash
cd /Users/gowthamgulla/Documents/MANEESH/phantomTrace
cat QUICK_START.md
# Follow the 3 steps
```

---

## 📚 Full Documentation Map

### 🌟 Start Here

| Document | Purpose | Read Time |
|----------|---------|-----------|
| **QUICK_START.md** | 5-min setup (copy-paste) | 5 min |
| **HOW_TO_RUN.md** | All 3 ways to run project | 10 min |
| **ENV_QUICK_SETUP.md** | Fast env setup | 5 min |

### 📋 Reference Guides

| Document | Purpose | Read Time |
|----------|---------|-----------|
| **ENV_SETUP_GUIDE.md** | Detailed env variables | 15 min |
| **SPLUNK_HEC_SETUP.md** | How to get Splunk token (optional) | 10 min |
| **README_PRODUCTION.md** | Complete user guide | 15 min |
| **DEPLOYMENT_GUIDE.md** | Production deployment | 20 min |

### 🏗️ Architecture & Operations

| Document | Purpose | Read Time |
|----------|---------|-----------|
| **ARCHITECTURE.md** | System design & data flows | 20 min |
| **RUNBOOKS.md** | How to operate & troubleshoot | 25 min |
| **FILES_CREATED.md** | List of all new files | 5 min |

### 📝 Summaries

| Document | Purpose | Read Time |
|----------|---------|-----------|
| **COMPLETION_SUMMARY.md** | What was implemented | 5 min |
| **PRODUCTION_SUMMARY.md** | Feature breakdown | 10 min |
| **README_DOCS.md** | Documentation index | 5 min |

---

## 🚀 The Absolute Fastest Way (5 Minutes)

### Copy-Paste These Commands

```bash
# 1. Navigate to project
cd /Users/gowthamgulla/Documents/MANEESH/phantomTrace

# 2. Generate secrets (save the output)
echo "=== JWT Secret ===" && openssl rand -base64 32
echo "=== DB Password ===" && openssl rand -base64 20
echo "=== Redis Password ===" && openssl rand -base64 20
echo "=== EduTrack JWT ===" && openssl rand -base64 32

# 3. Create .env (replace PASTE_HERE with values from step 2)
cat > .env << 'EOF'
NODE_ENV=production
LOG_LEVEL=info
DB_USER=root
DB_PASSWORD=PASTE_DB_PASSWORD_HERE
REDIS_PASSWORD=PASTE_REDIS_PASSWORD_HERE
JWT_SECRET=PASTE_JWT_SECRET_HERE
EDUTRACK_JWT_SECRET=PASTE_EDUTRACK_JWT_SECRET_HERE
FRONTEND_URL=http://localhost:3000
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

# 4. Create remaining .env files
cat > backend/.env << 'EOF'
NODE_ENV=production
PORT=5000
LOG_LEVEL=info
MONGODB_URI=mongodb://root:PASTE_DB_PASSWORD_HERE@mongodb:27017/threatsense?authSource=admin
REDIS_URL=redis://:PASTE_REDIS_PASSWORD_HERE@redis:6379
JWT_SECRET=PASTE_JWT_SECRET_HERE
JWT_EXPIRES_IN=24h
FRONTEND_URL=http://localhost:3000
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.0-flash
SPLUNK_HEC_URL=
SPLUNK_HEC_TOKEN=
EOF

cat > frontend/.env << 'EOF'
VITE_API_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
EOF

cat > target-website/backend/.env << 'EOF'
NODE_ENV=production
PORT=4000
LOG_LEVEL=info
MONGODB_URI=mongodb://root:PASTE_DB_PASSWORD_HERE@mongodb:27017/edutrack?authSource=admin
JWT_SECRET=PASTE_EDUTRACK_JWT_SECRET_HERE
FRONTEND_URL=http://localhost:4001
THREATSENSE_API_KEY=ts_live_test
THREATSENSE_INGEST_URL=http://backend:5000/api/ingest-log
WEBSITE_NAME=EduTrack
EOF

cat > target-website/frontend/.env << 'EOF'
VITE_API_URL=http://localhost:4000
EOF

# 5. Run it!
./deploy-production.sh

# 6. Wait 30 seconds for services to start...
# 7. Open in browser:
# ThreatSense: http://localhost:3000
# EduTrack: http://localhost:4001
# API Docs: http://localhost:5000/api-docs
```

**That's it! Everything should be running! 🎉**

---

## ✅ Your Project Status

### What You Have

✅ **Production-Ready Code**
- 23+ automated tests
- Security hardening (rate limiting, validation, headers)
- Structured logging (JSON, correlation IDs)
- Global error handling
- Input validation (Zod schemas)

✅ **Docker Setup**
- Complete docker-compose.yml
- 4 Dockerfiles (multi-stage, optimized)
- Health checks for all services
- Graceful shutdown handling

✅ **Documentation** (8 guides, 2000+ lines)
- Complete setup guides
- Deployment procedures
- Operational runbooks
- Architecture diagrams
- Troubleshooting procedures

✅ **Infrastructure**
- CI/CD pipeline (GitHub Actions)
- Automated deployment script
- Monitoring endpoints
- Health checks (liveness & readiness)

✅ **Testing**
- Jest test framework
- 23+ test cases
- CI/CD integration
- Coverage tracking

---

## 🎯 What to Do Next

### Immediate (Today)

1. ✅ Read: `QUICK_START.md` (5 min)
2. ✅ Run: `./deploy-production.sh` (5 min)
3. ✅ Verify: Visit http://localhost:3000 (30 sec)

### Short-term (This Week)

1. Register account at http://localhost:3000
2. Copy API key from registration
3. Update `target-website/backend/.env` with key
4. Generate test alerts via http://localhost:4001
5. Explore dashboard and features

### Medium-term (This Month)

1. Run tests: `cd backend && npm test`
2. Configure Splunk (optional)
3. Setup monitoring/alerting
4. Security audit
5. Plan production deployment

---

## 📋 Checklist: Before Going to Production

```
Environment Setup:
☐ All .env files created
☐ JWT_SECRET is random (32+ chars)
☐ DB_PASSWORD is strong (20+ chars)
☐ REDIS_PASSWORD is strong (20+ chars)
☐ No default values in .env

Testing:
☐ All tests passing (npm test)
☐ No ESLint errors (npm run lint)
☐ Health checks respond (curl /health)
☐ All services starting correctly

Infrastructure:
☐ Docker installed and running
☐ All containers healthy (docker-compose ps)
☐ Ports not in use (lsof -i :5000)
☐ Disk space available (20GB+ recommended)

Monitoring:
☐ Health endpoints configured
☐ Logging working (docker-compose logs)
☐ Error tracking setup
☐ Backup procedures tested

Security:
☐ HTTPS/SSL configured
☐ Secrets in secure location
☐ .env not committed to Git
☐ Database authentication enabled
```

---

## 🚨 Critical Variables (Don't Forget!)

```
MUST SET WITH RANDOM VALUES:
✅ JWT_SECRET        → openssl rand -base64 32
✅ EDUTRACK_JWT_SECRET → openssl rand -base64 32
✅ DB_PASSWORD       → openssl rand -base64 20
✅ REDIS_PASSWORD    → openssl rand -base64 20

OPTIONAL (Can leave empty):
- GEMINI_API_KEY     (for AI chat feature)
- SPLUNK_HEC_URL     (for Splunk integration)
- SPLUNK_HEC_TOKEN   (for Splunk integration)
```

---

## 🔗 Quick Links

### Local Development
```
Frontend (Dev):     http://localhost:5173
Frontend (Docker):  http://localhost:3000
Backend API:        http://localhost:5000
API Docs:           http://localhost:5000/api-docs
Target Website:     http://localhost:4001
Health Check:       http://localhost:5000/health
```

### Test Data
```
Email: alice@college.edu
Password: password123
```

### Common Commands
```bash
./deploy-production.sh          # Start everything
docker-compose ps               # View running services
docker-compose logs -f backend  # View logs
docker-compose down             # Stop everything
cd backend && npm test          # Run tests
curl http://localhost:5000/health  # Health check
```

---

## 📞 Emergency Quick Fixes

### "Port already in use"
```bash
lsof -i :5000 | grep LISTEN | awk '{print $2}' | xargs kill -9
```

### "Services not starting"
```bash
docker-compose down -v
docker-compose up -d
```

### "Database connection error"
```bash
docker-compose restart mongodb
docker-compose logs mongodb
```

### "CORS errors"
```bash
# Check FRONTEND_URL matches where frontend is running
# Restart backend: docker-compose restart backend
```

---

## 🎓 Learning Path

1. **Understand the project** → Read `ARCHITECTURE.md`
2. **Learn how to deploy** → Read `DEPLOYMENT_GUIDE.md`
3. **Learn operations** → Read `RUNBOOKS.md`
4. **Explore the code** → Read tests in `backend/src/__tests__/`
5. **Advanced topics** → Read full documentation guides

---

## ✨ You're All Set!

### In This Folder You Have:

📦 **Complete, Production-Ready Platform**
- ✅ Frontend dashboard (React)
- ✅ Backend API (Express.js)
- ✅ Target website (EduTrack)
- ✅ Database (MongoDB)
- ✅ Cache (Redis)
- ✅ Testing (Jest)
- ✅ Documentation (8 guides)
- ✅ Docker setup (complete)
- ✅ CI/CD pipeline (GitHub Actions)

### What's Ready
- ✅ Development environment
- ✅ Testing framework
- ✅ Docker containers
- ✅ Documentation
- ✅ Security hardening
- ✅ Error handling
- ✅ Logging infrastructure

### To Get Running
1. Create .env files (5 min)
2. Run `./deploy-production.sh` (5 min)
3. Open http://localhost:3000 (30 sec)

**Total time: ~10 minutes** ⏱️

---

## 🚀 Start Now!

### Choose Your Path:

**Fast (5 min):**
```bash
cat QUICK_START.md
# Follow 3 steps
```

**Detailed (15 min):**
```bash
cat HOW_TO_RUN.md
# Choose your method
```

**Complete (1 hour):**
```bash
cat ENV_SETUP_GUIDE.md
cat HOW_TO_RUN.md
cat DEPLOYMENT_GUIDE.md
# Full understanding
```

---

**Ready? Let's go! 🎉**

```bash
cd /Users/gowthamgulla/Documents/MANEESH/phantomTrace
cat QUICK_START.md
```

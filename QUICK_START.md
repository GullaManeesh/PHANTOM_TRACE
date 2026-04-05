# ⚡ Quick Start (Copy-Paste Ready)

**Time: 5 minutes | Difficulty: Easy**

---

## 🚀 3-Step Quick Start

### Step 1: Navigate to Project

```bash
cd /Users/gowthamgulla/Documents/MANEESH/phantomTrace
```

### Step 2: Create Environment Files

```bash
# Generate secure values (save the output)
echo "JWT Secret:"
openssl rand -base64 32

echo "DB Password:"
openssl rand -base64 20

echo "Redis Password:"
openssl rand -base64 20

echo "EduTrack JWT Secret:"
openssl rand -base64 32
```

Now create `.env` file:

```bash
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
```

Create `backend/.env`:

```bash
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
```

Create `frontend/.env`:

```bash
cat > frontend/.env << 'EOF'
VITE_API_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
EOF
```

Create `target-website/backend/.env`:

```bash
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
```

Create `target-website/frontend/.env`:

```bash
cat > target-website/frontend/.env << 'EOF'
VITE_API_URL=http://localhost:4000
EOF
```

### Step 3: Run It!

```bash
./deploy-production.sh
```

**Wait 30 seconds for services to start...**

✅ Done! Now open in browser:

```
ThreatSense:  http://localhost:3000
EduTrack:     http://localhost:4001
API Docs:     http://localhost:5000/api-docs
```

---

## 🎯 First Time Setup

### Register Account

1. Go to: http://localhost:3000/register
2. Fill in:
   - Name: Your Name
   - Email: test@example.com
   - Password: anything
   - Website Name: My Website
3. Click Register
4. **Copy the API Key shown**
5. Edit `target-website/backend/.env` and update:
   ```env
   THREATSENSE_API_KEY=ts_live_YOUR_COPIED_KEY
   ```
6. Restart: `docker-compose restart target-website-backend`

### Generate Test Alerts

1. Go to: http://localhost:4001
2. Login with: `alice@college.edu` / `password123`
3. Try logging in wrong 5 times → This creates alerts!
4. View alerts in dashboard: http://localhost:3000

---

## 🛑 Stop Everything

```bash
docker-compose down
```

---

## 🔧 Commands

| Command | Does |
|---------|------|
| `./deploy-production.sh` | Start everything |
| `docker-compose ps` | View running services |
| `docker-compose logs -f backend` | View backend logs |
| `docker-compose down` | Stop everything |
| `curl http://localhost:5000/health` | Check backend health |

---

## ✅ Verify Working

```bash
# All should respond successfully

curl http://localhost:5000/health
# Returns: {"status":"ok",...}

curl http://localhost:3000
# Returns HTML (dashboard)

curl http://localhost:4001
# Returns HTML (EduTrack)
```

---

## 🆘 Issues?

| Problem | Solution |
|---------|----------|
| Port already in use | Kill process: `lsof -i :5000 && kill -9 <PID>` |
| Services not starting | Wait 30 sec, check logs: `docker-compose logs` |
| API connection error | Check `FRONTEND_URL` in `.env` matches your setup |
| MongoDB error | Restart: `docker-compose restart mongodb` |
| Redis error | Restart: `docker-compose restart redis` |

---

## 📚 Read More

- **Full setup guide**: `ENV_SETUP_GUIDE.md`
- **How to run guide**: `HOW_TO_RUN.md`
- **Deployment guide**: `DEPLOYMENT_GUIDE.md`
- **Troubleshooting**: `RUNBOOKS.md`

---

## 🎉 That's It!

You now have:
- ✅ ThreatSense Dashboard (http://localhost:3000)
- ✅ EduTrack Target Website (http://localhost:4001)
- ✅ REST API (http://localhost:5000)
- ✅ Real-time alerts
- ✅ AI-powered analysis
- ✅ Full test suite

**Happy threat hunting! 🔍👁️**

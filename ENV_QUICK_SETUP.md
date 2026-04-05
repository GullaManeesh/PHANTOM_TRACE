# 🚀 Quick ENV Setup (Copy-Paste Ready)

## ⚡ 5-Minute Setup

### Step 1: Generate Secrets

```bash
# Run these in terminal to generate secure values
echo "JWT_SECRET: $(openssl rand -base64 32)"
echo "DB_PASSWORD: $(openssl rand -base64 20)"
echo "REDIS_PASSWORD: $(openssl rand -base64 20)"
echo "EDUTRACK_JWT_SECRET: $(openssl rand -base64 32)"
```

**Save the 4 values above!**

### Step 2: Create Root `.env`

```bash
cd /Users/gowthamgulla/Documents/MANEESH/phantomTrace

cat > .env << 'EOF'
# ===== Environment =====
NODE_ENV=production
LOG_LEVEL=info

# ===== Database =====
DB_USER=threatsense_user
DB_PASSWORD=PASTE_YOUR_DB_PASSWORD_HERE
MONGO_PORT=27017

# ===== Redis =====
REDIS_PASSWORD=PASTE_YOUR_REDIS_PASSWORD_HERE
REDIS_PORT=6379

# ===== Security =====
JWT_SECRET=PASTE_YOUR_JWT_SECRET_HERE
EDUTRACK_JWT_SECRET=PASTE_YOUR_EDUTRACK_JWT_SECRET_HERE

# ===== URLs =====
FRONTEND_URL=http://localhost:3000
FRONTEND_URLS=http://localhost:3000
FRONTEND_API_URL=http://localhost:5000
FRONTEND_SOCKET_URL=http://localhost:5000
EDUTRACK_FRONTEND_URL=http://localhost:4001
EDUTRACK_API_URL=http://localhost:4000

# ===== Ports =====
BACKEND_PORT=5000
FRONTEND_PORT=3000
EDUTRACK_BACKEND_PORT=4000
EDUTRACK_FRONTEND_PORT=4001

# ===== External Services =====
GEMINI_API_KEY=
SPLUNK_HEC_URL=
SPLUNK_HEC_TOKEN=

# ===== ThreatSense Integration =====
THREATSENSE_API_KEY=ts_live_will_be_set_after_registration
THREATSENSE_INGEST_URL=http://backend:5000/api/ingest-log
EOF
```

### Step 3: Create Backend `.env`

```bash
cd backend

cat > .env << 'EOF'
NODE_ENV=production
PORT=5000
LOG_LEVEL=info

MONGODB_URI=mongodb://threatsense_user:PASTE_YOUR_DB_PASSWORD_HERE@mongodb:27017/threatsense?authSource=admin
REDIS_URL=redis://:PASTE_YOUR_REDIS_PASSWORD_HERE@redis:6379

JWT_SECRET=PASTE_YOUR_JWT_SECRET_HERE
JWT_EXPIRES_IN=24h

FRONTEND_URL=http://localhost:3000
FRONTEND_URLS=http://localhost:3000

GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.0-flash

SPLUNK_HEC_URL=
SPLUNK_HEC_TOKEN=
EOF
```

### Step 4: Create Frontend `.env`

```bash
cd ../frontend

cat > .env << 'EOF'
VITE_API_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
EOF
```

### Step 5: Create Target Website Backend `.env`

```bash
cd ../target-website/backend

cat > .env << 'EOF'
NODE_ENV=production
PORT=4000
LOG_LEVEL=info

MONGODB_URI=mongodb://edutrack_user:PASTE_YOUR_DB_PASSWORD_HERE@mongodb:27017/edutrack?authSource=admin

JWT_SECRET=PASTE_YOUR_EDUTRACK_JWT_SECRET_HERE

FRONTEND_URL=http://localhost:4001
FRONTEND_URLS=http://localhost:4001

THREATSENSE_API_KEY=ts_live_will_be_set_after_registration
THREATSENSE_INGEST_URL=http://backend:5000/api/ingest-log
WEBSITE_NAME=EduTrack
EOF
```

### Step 6: Create Target Website Frontend `.env`

```bash
cd ../frontend

cat > .env << 'EOF'
VITE_API_URL=http://localhost:4000
EOF
```

## ✅ Verify Setup

```bash
# Check all .env files exist
ls -la /.env
ls -la backend/.env
ls -la frontend/.env
ls -la target-website/backend/.env
ls -la target-website/frontend/.env

# Check for required variables
grep "JWT_SECRET=" .env
grep "DB_PASSWORD=" .env
grep "REDIS_PASSWORD=" .env
```

## 🚀 Deploy

```bash
# Go back to root
cd /Users/gowthamgulla/Documents/MANEESH/phantomTrace

# Deploy
./deploy-production.sh

# Verify
curl http://localhost:5000/health
```

---

## 📝 Copy-Paste These Variables (Replace XXX)

### For Root `.env`

```
DB_PASSWORD=REPLACE_WITH_STEP_1_VALUE
REDIS_PASSWORD=REPLACE_WITH_STEP_1_VALUE
JWT_SECRET=REPLACE_WITH_STEP_1_VALUE
EDUTRACK_JWT_SECRET=REPLACE_WITH_STEP_1_VALUE
```

### For Backend `.env`

```
MONGODB_URI=mongodb://threatsense_user:REPLACE_DB_PASSWORD@mongodb:27017/threatsense?authSource=admin
REDIS_URL=redis://:REPLACE_REDIS_PASSWORD@redis:6379
JWT_SECRET=REPLACE_WITH_JWT_SECRET
```

### For Target Website Backend `.env`

```
MONGODB_URI=mongodb://edutrack_user:REPLACE_DB_PASSWORD@mongodb:27017/edutrack?authSource=admin
JWT_SECRET=REPLACE_WITH_EDUTRACK_JWT_SECRET
```

---

## 🎯 What Each Variable Does

| Variable | Purpose | Example |
|----------|---------|---------|
| `JWT_SECRET` | Signs login tokens | 32-char random string |
| `DB_PASSWORD` | MongoDB access | Strong random password |
| `REDIS_PASSWORD` | Redis access | Strong random password |
| `FRONTEND_URL` | CORS origin | `http://localhost:3000` |
| `MONGODB_URI` | Database connection | Full connection string |
| `REDIS_URL` | Cache connection | Redis connection string |
| `GEMINI_API_KEY` | AI feature | Get from aistudio.google.com |
| `THREATSENSE_API_KEY` | Log ingestion | Generated after registration |

---

## 🔒 Security Tips

✅ **DO**:
- Use random values (openssl rand -base64)
- Use strong passwords (20+ characters)
- Keep .env files secure (never commit)
- Rotate secrets every 90 days

❌ **DON'T**:
- Use default values (password123, admin)
- Share secrets in Slack/email
- Commit .env to Git
- Use same password everywhere

---

## 🚨 If Values Still Have XXX

1. Generate new values: `openssl rand -base64 32`
2. Edit each .env file: `nano <file>`
3. Replace `REPLACE_WITH_XXX` with actual value
4. Save and exit (Ctrl+X, Y, Enter)
5. Restart services: `docker-compose restart`

---

**Ready? Run `/Users/gowthamgulla/Documents/MANEESH/phantomTrace/deploy-production.sh`**

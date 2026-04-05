# PhantomTrace Environment Variables Setup Guide

Complete guide for configuring all `.env` files for production.

---

## 🎯 Quick Start (Copy-Paste Ready)

### Generate Secure Values First

```bash
# Generate JWT Secret (32+ random characters)
openssl rand -base64 32

# Generate database password
openssl rand -base64 20

# Generate Redis password
openssl rand -base64 20

# Save these values - you'll need them for all env files
```

---

## 📋 Backend `.env` (backend/.env)

### Required Variables

```env
# Application
NODE_ENV=production
PORT=5000
LOG_LEVEL=info

# Database
MONGODB_URI=mongodb://threatsense_user:YOUR_DB_PASSWORD@localhost:27017/threatsense?authSource=admin
REDIS_URL=redis://:YOUR_REDIS_PASSWORD@localhost:6379

# Security - CRITICAL: Use random values generated above
JWT_SECRET=YOUR_32_CHARACTER_RANDOM_STRING_HERE_CHANGE_THIS
JWT_EXPIRES_IN=24h

# Frontend URLs (where your frontend is hosted)
FRONTEND_URL=http://localhost:3000
FRONTEND_URLS=http://localhost:3000,https://yourdomain.com

# Google Gemini API (for AI chat feature)
GEMINI_API_KEY=YOUR_GEMINI_API_KEY_HERE
GEMINI_MODEL=gemini-2.0-flash

# Splunk Integration (optional)
SPLUNK_HEC_URL=https://your-splunk-instance:8088
SPLUNK_HEC_TOKEN=YOUR_SPLUNK_HEC_TOKEN_HERE
SPLUNK_HEC_INDEX=phantomtrace
SPLUNK_HEC_SOURCETYPE=phantomtrace:log
SPLUNK_HEC_TIMEOUT_MS=5000

# Optional: API Rate Limits (adjust if needed)
RATE_LIMIT_AUTH_WINDOW_MS=900000
RATE_LIMIT_AUTH_MAX=5
RATE_LIMIT_INGEST_WINDOW_MS=60000
RATE_LIMIT_INGEST_MAX=1000
RATE_LIMIT_API_WINDOW_MS=60000
RATE_LIMIT_API_MAX=100
```

### Environment-Specific Values

**Development**:
```env
NODE_ENV=development
LOG_LEVEL=debug
MONGODB_URI=mongodb://localhost:27017/threatsense
REDIS_URL=redis://localhost:6379
FRONTEND_URL=http://localhost:5173
```

**Production**:
```env
NODE_ENV=production
LOG_LEVEL=info
MONGODB_URI=mongodb://user:password@mongo-prod:27017/threatsense?authSource=admin&ssl=true
REDIS_URL=redis://:password@redis-prod:6379?ssl=true
FRONTEND_URL=https://threatsense.yourdomain.com
```

**Docker Compose**:
```env
NODE_ENV=production
LOG_LEVEL=info
MONGODB_URI=mongodb://threatsense_user:${DB_PASSWORD}@mongodb:27017/threatsense?authSource=admin
REDIS_URL=redis://:${REDIS_PASSWORD}@redis:6379
FRONTEND_URL=http://localhost:3000
```

---

## 🎨 Frontend `.env` (frontend/.env)

### Minimal Required

```env
# API Server URLs
VITE_API_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
```

### Environment-Specific

**Development**:
```env
VITE_API_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
```

**Production**:
```env
VITE_API_URL=https://api.yourdomain.com
VITE_SOCKET_URL=https://api.yourdomain.com
```

**Docker Compose**:
```env
VITE_API_URL=http://backend:5000
VITE_SOCKET_URL=http://localhost:5000
```

---

## 🎓 Target Website Backend `.env` (target-website/backend/.env)

### Required Variables

```env
# Application
NODE_ENV=production
PORT=4000
LOG_LEVEL=info

# Database (separate from ThreatSense)
MONGODB_URI=mongodb://edutrack_user:YOUR_DB_PASSWORD@localhost:27017/edutrack?authSource=admin

# Security
JWT_SECRET=YOUR_DIFFERENT_32_CHARACTER_RANDOM_STRING_HERE
FRONTEND_URL=http://localhost:4001
FRONTEND_URLS=http://localhost:4001,https://edutrack.yourdomain.com

# ThreatSense Integration (this is where logs are sent)
THREATSENSE_API_KEY=ts_live_YOUR_API_KEY_FROM_THREATSENSE
THREATSENSE_INGEST_URL=http://backend:5000/api/ingest-log
WEBSITE_NAME=EduTrack

# Optional: Database Seeding
SEED_DATABASE=true
```

### Environment-Specific

**Development**:
```env
NODE_ENV=development
PORT=4000
LOG_LEVEL=debug
MONGODB_URI=mongodb://localhost:27017/edutrack
JWT_SECRET=dev-secret-key-123
FRONTEND_URL=http://localhost:4001
THREATSENSE_API_KEY=ts_live_dev_key_here
THREATSENSE_INGEST_URL=http://localhost:5000/api/ingest-log
```

**Production**:
```env
NODE_ENV=production
PORT=4000
LOG_LEVEL=info
MONGODB_URI=mongodb://edutrack_user:password@mongo-prod:27017/edutrack?authSource=admin&ssl=true
JWT_SECRET=prod-secret-generated-with-openssl
FRONTEND_URL=https://edutrack.yourdomain.com
THREATSENSE_API_KEY=ts_live_xxxxxxxxxxxx
THREATSENSE_INGEST_URL=https://threatsense.yourdomain.com/api/ingest-log
```

**Docker Compose**:
```env
NODE_ENV=production
PORT=4000
LOG_LEVEL=info
MONGODB_URI=mongodb://edutrack_user:${DB_PASSWORD}@mongodb:27017/edutrack?authSource=admin
JWT_SECRET=${EDUTRACK_JWT_SECRET}
FRONTEND_URL=http://localhost:4001
THREATSENSE_API_KEY=${THREATSENSE_API_KEY}
THREATSENSE_INGEST_URL=http://backend:5000/api/ingest-log
WEBSITE_NAME=EduTrack
```

---

## 🌐 Target Website Frontend `.env` (target-website/frontend/.env)

### Minimal Required

```env
VITE_API_URL=http://localhost:4000
```

### Environment-Specific

**Development**:
```env
VITE_API_URL=http://localhost:4000
```

**Production**:
```env
VITE_API_URL=https://api-edutrack.yourdomain.com
```

**Docker Compose**:
```env
VITE_API_URL=http://target-website-backend:4000
```

---

## 🐳 Docker Compose Root `.env` (.env in root directory)

### Complete Configuration

```env
# ===== Environment =====
NODE_ENV=production
LOG_LEVEL=info

# ===== Database Credentials =====
# Change these to secure values!
DB_USER=threatsense_user
DB_PASSWORD=GENERATE_WITH_openssl_rand_-base64_20
MONGO_PORT=27017

# ===== Redis Credentials =====
REDIS_PASSWORD=GENERATE_WITH_openssl_rand_-base64_20
REDIS_PORT=6379

# ===== Security Secrets =====
# Generate with: openssl rand -base64 32
JWT_SECRET=GENERATE_WITH_openssl_rand_-base64_32
EDUTRACK_JWT_SECRET=GENERATE_WITH_openssl_rand_-base64_32

# ===== Frontend URLs =====
FRONTEND_URL=http://localhost:3000
FRONTEND_URLS=http://localhost:3000
FRONTEND_API_URL=http://localhost:5000
FRONTEND_SOCKET_URL=http://localhost:5000

# ===== EduTrack URLs =====
EDUTRACK_FRONTEND_URL=http://localhost:4001
EDUTRACK_API_URL=http://localhost:4000

# ===== Container Ports =====
BACKEND_PORT=5000
FRONTEND_PORT=3000
EDUTRACK_BACKEND_PORT=4000
EDUTRACK_FRONTEND_PORT=4001

# ===== External Services =====
# Get Gemini API key: https://aistudio.google.com
GEMINI_API_KEY=YOUR_GOOGLE_AI_KEY_HERE

# ===== Splunk Integration (Optional) =====
SPLUNK_HEC_URL=https://your-splunk:8088
SPLUNK_HEC_TOKEN=your-splunk-token
SPLUNK_HEC_INDEX=phantomtrace
SPLUNK_HEC_SOURCETYPE=phantomtrace:log

# ===== ThreatSense API Key (from EduTrack registration) =====
THREATSENSE_API_KEY=ts_live_your_api_key_here
THREATSENSE_INGEST_URL=http://backend:5000/api/ingest-log
```

---

## 🧪 Test Environment `.env.test` (backend/.env.test)

### Pre-configured (Don't Change)

```env
NODE_ENV=test
PORT=5000
MONGODB_URI=mongodb://localhost:27017/threatsense-test
REDIS_URL=redis://localhost:6379
JWT_SECRET=test-secret-key-12345
JWT_EXPIRES_IN=1h
FRONTEND_URL=http://localhost:3000
GEMINI_API_KEY=test-key-only
SPLUNK_HEC_URL=http://localhost:8088
SPLUNK_HEC_TOKEN=test-token
LOG_LEVEL=silent
```

---

## 📝 Complete Setup Instructions

### Step 1: Generate Secure Values

```bash
# Generate 3 random strings and save them
JWT_SECRET=$(openssl rand -base64 32)
DB_PASSWORD=$(openssl rand -base64 20)
REDIS_PASSWORD=$(openssl rand -base64 20)
EDUTRACK_JWT_SECRET=$(openssl rand -base64 32)

echo "JWT_SECRET=$JWT_SECRET"
echo "DB_PASSWORD=$DB_PASSWORD"
echo "REDIS_PASSWORD=$REDIS_PASSWORD"
echo "EDUTRACK_JWT_SECRET=$EDUTRACK_JWT_SECRET"
```

### Step 2: Create Root `.env`

```bash
cd /Users/gowthamgulla/Documents/MANEESH/phantomTrace
cp .env.example .env
```

Edit `.env`:
```bash
nano .env
```

Paste:
```env
NODE_ENV=production
LOG_LEVEL=info

DB_USER=threatsense_user
DB_PASSWORD=YOUR_GENERATED_DB_PASSWORD
MONGO_PORT=27017

REDIS_PASSWORD=YOUR_GENERATED_REDIS_PASSWORD
REDIS_PORT=6379

JWT_SECRET=YOUR_GENERATED_JWT_SECRET
EDUTRACK_JWT_SECRET=YOUR_GENERATED_EDUTRACK_JWT_SECRET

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

GEMINI_API_KEY=AIzaXXXXXXXXXXXXXXXXX
SPLUNK_HEC_URL=
SPLUNK_HEC_TOKEN=
THREATSENSE_API_KEY=
THREATSENSE_INGEST_URL=http://backend:5000/api/ingest-log
```

### Step 3: Create Backend `.env`

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env`:
```env
NODE_ENV=production
PORT=5000
LOG_LEVEL=info

MONGODB_URI=mongodb://threatsense_user:YOUR_DB_PASSWORD@mongodb:27017/threatsense?authSource=admin
REDIS_URL=redis://:YOUR_REDIS_PASSWORD@redis:6379

JWT_SECRET=YOUR_JWT_SECRET
JWT_EXPIRES_IN=24h

FRONTEND_URL=http://localhost:3000
FRONTEND_URLS=http://localhost:3000

GEMINI_API_KEY=YOUR_GEMINI_KEY
GEMINI_MODEL=gemini-2.0-flash

SPLUNK_HEC_URL=
SPLUNK_HEC_TOKEN=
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

MONGODB_URI=mongodb://edutrack_user:YOUR_DB_PASSWORD@mongodb:27017/edutrack?authSource=admin
JWT_SECRET=YOUR_EDUTRACK_JWT_SECRET
FRONTEND_URL=http://localhost:4001
FRONTEND_URLS=http://localhost:4001

THREATSENSE_API_KEY=ts_live_your_key_here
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

---

## 🔐 Where to Get Each Value

### `JWT_SECRET` and `EDUTRACK_JWT_SECRET`
```bash
# Generate with:
openssl rand -base64 32

# Then paste the output into .env
```

### `DB_PASSWORD`
```bash
# Generate with:
openssl rand -base64 20

# Use for both:
# - MONGODB_URI username password part
# - Docker Compose DB_PASSWORD
```

### `REDIS_PASSWORD`
```bash
# Generate with:
openssl rand -base64 20

# Use for both:
# - REDIS_URL password part
# - Docker Compose REDIS_PASSWORD
```

### `GEMINI_API_KEY`
1. Go to https://aistudio.google.com
2. Click "Get API Key"
3. Create a new API Key
4. Copy the key (starts with `AIza...`)
5. Paste into `.env`

### `THREATSENSE_API_KEY`
1. Register account at http://localhost:3000/register
2. Copy API key from confirmation page
3. Paste into:
   - Root `.env` as `THREATSENSE_API_KEY`
   - Target website backend `.env` as `THREATSENSE_API_KEY`

### `SPLUNK_HEC_URL` and `SPLUNK_HEC_TOKEN`
1. Configure in Splunk Settings
2. Create HEC token
3. Paste connection details (optional - only if using Splunk)

### Frontend URLs
- **Development**: `http://localhost:3000` and `http://localhost:5000`
- **Production**: Use your actual domain (e.g., `https://threatsense.yourdomain.com`)

---

## ✅ Validation Checklist

### After Creating All `.env` Files

- [ ] Root `.env` has `JWT_SECRET`, `DB_PASSWORD`, `REDIS_PASSWORD`, `EDUCATION_JWT_SECRET`
- [ ] All passwords are random (generated with openssl)
- [ ] No default/example values remain in `.env` files
- [ ] Backend `.env` has correct `MONGODB_URI` and `REDIS_URL`
- [ ] Frontend `.env` has correct `VITE_API_URL`
- [ ] Target Website Backend has `THREATSENSE_API_KEY`
- [ ] Gemini API key is set (or comment it out if not using chat)
- [ ] All sensitive files are in `.gitignore` (never commit `.env`)

### Verify Configuration

```bash
# Check if variables are accessible in docker-compose
docker-compose config | grep "JWT_SECRET"
docker-compose config | grep "DB_PASSWORD"

# Test backend can start
docker-compose up backend -d
docker-compose logs backend | head -20
```

---

## 🚨 Security Warnings

### ⚠️ CRITICAL

1. **Never commit `.env` files** to Git
2. **Never share JWT_SECRET** with anyone
3. **Use strong random values** (not readable words)
4. **Rotate secrets every 90 days** in production
5. **Use HTTPS in production** (not HTTP)
6. **Change all default passwords**

### ✅ DO THIS

```bash
# Add to .gitignore (should already be there)
echo ".env" >> .gitignore
echo ".env.*.local" >> .gitignore

# Keep secrets in a secure location
# Write them down and store in password manager
```

### ❌ DON'T DO THIS

```bash
# ❌ Don't use these values:
JWT_SECRET=mysecret
DB_PASSWORD=password123
DB_PASSWORD=admin

# ❌ Don't commit .env:
git add .env  # WRONG!

# ❌ Don't share in messages:
# "Here's my JWT_SECRET: xyz123..."
```

---

## 🚀 Quick Copy-Paste (Localhost)

If you just want to test locally:

```bash
cd /path/to/phantomTrace

# Create root .env
cat > .env << 'EOF'
NODE_ENV=production
LOG_LEVEL=info
DB_USER=threatsense_user
DB_PASSWORD=localdevpassword123
MONGO_PORT=27017
REDIS_PASSWORD=localdredispass456
REDIS_PORT=6379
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
GEMINI_API_KEY=test-key
THREATSENSE_API_KEY=ts_live_test_key
THREATSENSE_INGEST_URL=http://backend:5000/api/ingest-log
EOF

# Create backend .env
cd backend
cat > .env << 'EOF'
NODE_ENV=production
PORT=5000
LOG_LEVEL=info
MONGODB_URI=mongodb://threatsense_user:localdevpassword123@mongodb:27017/threatsense?authSource=admin
REDIS_URL=redis://:localdredispass456@redis:6379
JWT_SECRET=$(openssl rand -base64 32)
JWT_EXPIRES_IN=24h
FRONTEND_URL=http://localhost:3000
FRONTEND_URLS=http://localhost:3000
GEMINI_API_KEY=test-key
EOF

# Create frontend .env
cd ../frontend
cat > .env << 'EOF'
VITE_API_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
EOF

# Create target-website backend .env
cd ../target-website/backend
cat > .env << 'EOF'
NODE_ENV=production
PORT=4000
LOG_LEVEL=info
MONGODB_URI=mongodb://edutrack_user:localdevpassword123@mongodb:27017/edutrack?authSource=admin
JWT_SECRET=$(openssl rand -base64 32)
FRONTEND_URL=http://localhost:4001
FRONTEND_URLS=http://localhost:4001
THREATSENSE_API_KEY=ts_live_test_key
THREATSENSE_INGEST_URL=http://backend:5000/api/ingest-log
WEBSITE_NAME=EduTrack
EOF

# Create target-website frontend .env
cd ../frontend
cat > .env << 'EOF'
VITE_API_URL=http://localhost:4000
EOF

echo "✅ All .env files created!"
```

---

## 📞 Common Issues

### "MONGODB_URI connection refused"
- Check MongoDB is running: `docker-compose ps mongodb`
- Check DB_PASSWORD matches in all files
- Check `@mongodb` hostname (if using Docker Compose)

### "Redis connection timeout"
- Check Redis is running: `docker-compose ps redis`
- Check REDIS_PASSWORD is correct
- Check `@redis` hostname (if using Docker Compose)

### "JWT_SECRET is undefined"
- Make sure `.env` file exists
- Restart service: `docker-compose restart backend`
- Check JWT_SECRET line has no spaces: `JWT_SECRET=value` (not `JWT_SECRET = value`)

### "CORS errors"
- Update `FRONTEND_URL` to match where frontend is running
- Restart backend after changing

### "Gemini API returns 401"
- Check `GEMINI_API_KEY` is correct
- Generate new key from https://aistudio.google.com
- Allow 1 minute for key to activate

---

## 📊 Summary Table

| Variable | Example | Where Used | Required |
|----------|---------|-----------|----------|
| `JWT_SECRET` | `aF3k9x...` | Root, Backend | ✅ Yes |
| `DB_PASSWORD` | `mK7pL9...` | Root, Docker | ✅ Yes |
| `REDIS_PASSWORD` | `bN2qR8...` | Root, Docker | ✅ Yes |
| `FRONTEND_URL` | `http://localhost:3000` | Backend | ✅ Yes |
| `VITE_API_URL` | `http://localhost:5000` | Frontend | ✅ Yes |
| `GEMINI_API_KEY` | `AIza...` | Backend | 🟡 Optional |
| `SPLUNK_HEC_URL` | `https://splunk:8088` | Backend | 🟡 Optional |
| `THREATSENSE_API_KEY` | `ts_live_...` | Target Website | ✅ Yes* |

*Yes = Required after first registration

---

**Ready to set up your `.env` files?** Follow the steps above!

For questions: See DEPLOYMENT_GUIDE.md or README_PRODUCTION.md

# How to Get Splunk HEC Token

## 📋 Overview

**SPLUNK_HEC_TOKEN** is used to send logs from PhantomTrace to Splunk via the HTTP Event Collector (HEC).

**Status**: ✅ **OPTIONAL** - Only needed if you're using Splunk integration

---

## 🚀 Quick Answer

### If You Don't Have Splunk Yet

**Option 1: Skip It (Easiest)**
```env
# Leave these empty in your .env files
SPLUNK_HEC_URL=
SPLUNK_HEC_TOKEN=
```
Applications will work fine without Splunk.

**Option 2: Use Splunk Cloud (Recommended for Production)**
1. Sign up at https://www.splunk.com/en_us/download/splunk-cloud-trial.html
2. Get 14-day free trial
3. Follow steps below

**Option 3: Run Splunk Locally (For Testing)**
1. Download Docker image: `splunk/splunk:latest`
2. Follow setup below

---

## 📝 Step-by-Step: Get HEC Token (Splunk Cloud or On-Premise)

### Prerequisites
- Splunk instance running (Cloud or local)
- Admin access to Splunk

### Step 1: Navigate to Data Inputs

```
Splunk Home
  → Settings
    → Data Inputs
      → HTTP Event Collector
```

Or direct URL (replace `splunk.example.com` with your instance):
```
https://splunk.example.com:8000/en-US/manager/search/http-eventcollector
```

### Step 2: Create New HEC Token

1. Click **"New Token"** button (top right)
2. Fill in form:

| Field | Value |
|-------|-------|
| **Name** | `PhantomTrace` |
| **Description** | `PhantomTrace threat detection logs` |
| **Source name override** | Leave blank |
| **Default Index** | `main` (or create new index) |

3. Click **"Next"**

### Step 3: Configure Input Settings

1. **Source Type**: Select `_json` (for JSON logs)
   - Or keep as `Automatic`
2. **Index**: Select `main` or create `phantomtrace`
3. **Output Group**: Leave blank (unless specific)
4. Click **"Review"**

### Step 4: Review & Create

1. Review settings
2. Click **"Create Token"**
3. **Copy the token** (shown in green box)

### Step 5: Find HEC URL

The HEC URL follows this format:
```
https://your-splunk-instance:8088
```

**Examples**:
- Cloud: `https://input-abc123.cloud.splunk.com:8088`
- On-Premise: `https://splunk.yourcompany.com:8088`
- Local Docker: `https://localhost:8088`

---

## 🐳 Local Splunk Setup (Docker)

### Quick Start with Docker

```bash
# 1. Run Splunk container
docker run -d \
  --name splunk \
  -p 8000:8000 \
  -p 8088:8088 \
  -e SPLUNK_START_ARGS='--accept-license' \
  -e SPLUNK_PASSWORD='your-password' \
  splunk/splunk:latest

# 2. Wait 1-2 minutes for startup
docker logs -f splunk | grep "Splunk is ready"

# 3. Access Splunk UI
# Open: http://localhost:8000
# Username: admin
# Password: your-password
```

### Get HEC Token from Docker Splunk

```bash
# Enter container
docker exec -it splunk /bin/bash

# Create HEC token via CLI
cd /opt/splunk/bin
./splunk http-event-collector enable -auth admin:your-password

# Create new token
./splunk http-event-collector create phantomtrace \
  -auth admin:your-password \
  -index main
```

---

## 📍 Where to Put the Values

### In Root `.env`

```env
SPLUNK_HEC_URL=https://your-splunk-instance:8088
SPLUNK_HEC_TOKEN=your-hec-token-12345abc-def6789
SPLUNK_HEC_INDEX=phantomtrace
SPLUNK_HEC_SOURCETYPE=phantomtrace:log
SPLUNK_HEC_TIMEOUT_MS=5000
```

### In Backend `backend/.env`

```env
SPLUNK_HEC_URL=https://your-splunk-instance:8088
SPLUNK_HEC_TOKEN=your-hec-token-12345abc-def6789
SPLUNK_HEC_INDEX=phantomtrace
SPLUNK_HEC_SOURCETYPE=phantomtrace:log
SPLUNK_HEC_TIMEOUT_MS=5000
```

---

## 🔍 Example HEC Tokens

### What a Real Token Looks Like

```
11111111-2222-3333-4444-555555555555
```

### Full Example

```env
SPLUNK_HEC_URL=https://input-pf1a2b3c4d5e6f7g8.cloud.splunk.com:8088
SPLUNK_HEC_TOKEN=11111111-2222-3333-4444-555555555555
SPLUNK_HEC_INDEX=phantomtrace
SPLUNK_HEC_SOURCETYPE=phantomtrace:log
```

---

## ✅ Verify HEC Token Works

### Using curl (Test HEC)

```bash
# Replace with your values
HEC_URL="https://your-splunk-instance:8088"
HEC_TOKEN="your-hec-token"

# Send test event
curl -k -X POST \
  "$HEC_URL/services/collector" \
  -H "Authorization: Splunk $HEC_TOKEN" \
  -d '{
    "event": "Test message from PhantomTrace",
    "sourcetype": "phantomtrace:log",
    "index": "main"
  }'
```

### Expected Response

```json
{
  "code": 0,
  "text": "Success"
}
```

If you get an error, check:
1. Token is correct
2. URL is accessible
3. HEC is enabled
4. Firewall allows port 8088

---

## 🚨 Troubleshooting

### "Invalid Token" Error
```
Solution:
1. Copy token again from Splunk UI
2. Paste without extra spaces
3. Restart PhantomTrace: docker-compose restart backend
```

### "Connection Refused"
```
Solution:
1. Check Splunk is running
2. Verify URL and port correct
3. Check firewall allows 8088
4. Try: curl -k https://your-url:8088/services/collector
```

### "SSL Certificate Error"
```
Solution:
# For self-signed certs, use -k flag in curl
curl -k -X POST https://localhost:8088/...

# Or disable SSL verification (NOT recommended for production):
# Set in backend code if needed
```

### "Splunk is not saving logs"
```
Solution:
1. Check HEC token is enabled
2. Verify index exists and is writable
3. Check /opt/splunk/var/log/splunk/metrics.log for errors
4. Verify SPLUNK_HEC_INDEX value exists
```

---

## 🎯 Common Splunk URLs

### Splunk Cloud (Easiest)
```
Host: input-xxx.cloud.splunk.com
Port: 8088
Protocol: HTTPS (no ssl verification needed)

Full URL: https://input-xxx.cloud.splunk.com:8088
```

### Splunk On-Premise
```
Host: splunk.yourcompany.com (or internal IP)
Port: 8088
Protocol: HTTPS or HTTP

Full URL: https://splunk.yourcompany.com:8088
```

### Local Docker
```
Host: localhost or 127.0.0.1
Port: 8088
Protocol: HTTPS (self-signed)

Full URL: https://localhost:8088
```

---

## 📋 Complete Splunk Configuration Checklist

- [ ] Splunk instance created (Cloud or Docker)
- [ ] Admin access to Splunk UI
- [ ] Navigated to Data Inputs > HTTP Event Collector
- [ ] Created new HEC token named "PhantomTrace"
- [ ] Copied the token value
- [ ] Found HEC URL (https://xxx:8088)
- [ ] Selected index (main or phantomtrace)
- [ ] Selected sourcetype (_json)
- [ ] Tested HEC with curl command
- [ ] Added values to .env files
- [ ] Restarted PhantomTrace: `docker-compose restart backend`
- [ ] Verified logs appear in Splunk

---

## 🔄 Integration Flow

```
PhantomTrace Backend
    ↓
SPLUNK_HEC_URL
SPLUNK_HEC_TOKEN
    ↓
Splunk HEC Endpoint (port 8088)
    ↓
Splunk Index (phantomtrace)
    ↓
Splunk UI (search & visualize)
```

---

## 💡 Pro Tips

### Create Custom Splunk Index

**In Splunk UI**:
```
Settings → Indexes → New Index

Name: phantomtrace
MaxKBps: 100 (adjust as needed)
Retention: 30 days (adjust as needed)
```

### Monitor HEC Performance

**In Splunk UI**:
```
Settings → Data Inputs → HTTP Event Collector → Monitoring
```

### Enable HEC Acknowledgment

For guaranteed delivery:
```
Settings → Data Inputs → HTTP Event Collector →
Global Settings → Enable token acknowledgements
```

---

## ❌ If You Don't Want Splunk

Just leave these blank:

```env
# backend/.env
SPLUNK_HEC_URL=
SPLUNK_HEC_TOKEN=

# .env (root)
SPLUNK_HEC_URL=
SPLUNK_HEC_TOKEN=
```

PhantomTrace will work fine without Splunk. Logs will only be in:
- MongoDB (stored alerts/logs)
- Console output
- File logs (if configured)

---

## 🚀 Next Steps

### If Using Splunk:
1. Get HEC URL and token from Splunk
2. Add to `.env` files
3. Restart backend: `docker-compose restart backend`
4. Check logs in Splunk UI
5. Create dashboards in Splunk

### If Not Using Splunk:
1. Leave SPLUNK variables empty
2. Deploy normally
3. Logs stored in MongoDB
4. Access via PhantomTrace dashboard

---

## 📞 Reference

| Component | URL | Port |
|-----------|-----|------|
| Splunk Web UI | https://splunk:8000 | 8000 |
| HEC Endpoint | https://splunk:8088 | 8088 |
| Splunk CLI | /opt/splunk/bin/splunk | N/A |

---

**Need help?** See DEPLOYMENT_GUIDE.md → Splunk Integration section

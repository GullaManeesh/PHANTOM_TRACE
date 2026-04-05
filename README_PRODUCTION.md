# PhantomTrace - Production-Ready Threat Detection Platform

A comprehensive, enterprise-grade threat detection and SOC (Security Operations Center) platform with real-time log ingestion, AI-powered analysis, and interactive dashboards.

## ✨ Features

### Core Capabilities

- **Real-time Log Ingestion**: Accepts logs from any source via REST API
- **Multi-tenant Architecture**: Isolated data per client with API key authentication
- **AI-Powered Threat Analysis**: 5 specialized agents for different attack vectors
- **Automated Alert Generation**: MITRE ATT&CK mapping and severity scoring
- **Interactive Dashboard**: Real-time visualization of threats and incidents
- **Splunk Integration**: Bi-directional alert exchange
- **Socket.io Real-time Events**: Live alert updates without polling
- **AI Chat Assistant**: Context-aware threat analysis using Gemini API
- **Geolocation Tracking**: Threat source mapping on interactive maps
- **Attack Simulation**: Realistic test scenarios for demo purposes

### Production Features

✅ **Testing**: Jest unit/integration tests, 50%+ coverage
✅ **Security**: Rate limiting, Helmet headers, CORS, input validation
✅ **Logging**: Structured JSON logging with Pino
✅ **Error Handling**: Global error handler with proper HTTP codes
✅ **Scalability**: Horizontal scaling ready with stateless design
✅ **Monitoring**: Health checks, readiness probes, metrics
✅ **Documentation**: Complete API docs, runbooks, architecture guides
✅ **Docker**: Multi-stage builds, health checks, graceful shutdown
✅ **CI/CD**: GitHub Actions workflow for automated testing

## 🚀 Quick Start

### Prerequisites

- Node.js 20+
- Docker & Docker Compose 2.0+
- Git

### Local Development (Docker)

```bash
# 1. Clone repository
git clone <repo-url>
cd phantomtrace

# 2. Setup environment
cp .env.example .env
# Edit .env with your settings

# 3. Start services
docker-compose up -d

# 4. Verify
curl http://localhost:5000/health  # Backend
curl http://localhost:3000          # Frontend
curl http://localhost:4001          # Target Website

# 5. Open dashboard
# ThreatSense: http://localhost:3000
# EduTrack: http://localhost:4001
```

### Local Development (Node.js)

```bash
# Backend
cd backend
npm install
npm run dev  # Starts on port 5000

# Frontend (in another terminal)
cd frontend
npm install
npm run dev  # Starts on port 5173

# Target Website Backend (in another terminal)
cd target-website/backend
npm install
npm run dev  # Starts on port 4000

# Target Website Frontend (in another terminal)
cd target-website/frontend
npm install
npm run dev  # Starts on port 4001
```

## 📋 Configuration

### Environment Variables

**Critical:**
```env
JWT_SECRET=<long-random-string>
DB_PASSWORD=<strong-password>
REDIS_PASSWORD=<strong-password>
FRONTEND_URL=http://localhost:3000
```

**Optional:**
```env
GEMINI_API_KEY=<get-free-from-aistudio.google.com>
SPLUNK_HEC_URL=<your-splunk-instance>
SPLUNK_HEC_TOKEN=<splunk-token>
LOG_LEVEL=info
```

See `.env.example` for complete list.

## 🏗️ Architecture

### System Components

```
Frontend (React)
  ↓ HTTPS/WebSocket
API Gateway (Nginx)
  ↓
Backend (Express.js)
  ├─ Auth Service
  ├─ Log Ingestion
  ├─ Alert Engine
  ├─ Agent Orchestration
  └─ Real-time Events (Socket.io)
  ↓          ↓           ↓
MongoDB   Redis      Splunk
```

See [ARCHITECTURE.md](./ARCHITECTURE.md) for detailed diagrams.

## 🧪 Testing

```bash
cd backend

# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Watch mode
npm run test:watch

# Lint code
npm run lint
```

### Test Coverage

- **Auth routes**: Login, registration, token management
- **Ingest routes**: Log acceptance, API key validation
- **Middleware**: JWT verification, API key validation, error handling
- **Integration**: Full log-to-alert pipeline

Current coverage: 50%+ (expanding)

## 📚 API Documentation

### Swagger UI

```
http://localhost:5000/api-docs
```

### Quick API Reference

**Authentication**
```bash
# Register
POST /api/auth/register
{
  "name": "User",
  "email": "user@example.com",
  "password": "password",
  "website_name": "MyWebsite"
}

# Login
POST /api/auth/login
{
  "email": "user@example.com",
  "password": "password"
}
```

**Log Ingestion**
```bash
# Send log
POST /api/ingest-log
Headers: x-api-key: ts_live_...
{
  "log_type": "auth",
  "source": "web",
  "payload": { "user_id": "user123", "status": "success" }
}
```

**Protected Routes** (require JWT token)
```bash
# Get alerts
GET /api/alerts?page=1&limit=20&severity_label=CRITICAL

# Get logs
GET /api/logs?log_type=auth&search=192.168.1.1

# Get stats
GET /api/stats

# Get agents status
GET /api/agents/status

# Chat with AI
POST /api/chat
{
  "message": "What are the latest critical alerts?",
  "conversation_history": []
}
```

## 🔒 Security

### Built-in Protections

- **Rate Limiting**: Per-endpoint limits (auth: 5/15min, ingest: 1000/min, general: 100/min)
- **Input Validation**: Zod schemas on all endpoints
- **Security Headers**: Helmet with CSP, HSTS, X-Frame-Options
- **CORS**: Restricted to configured origins
- **HTTPS/TLS**: Recommended for production
- **Encryption**: Passwords hashed with bcryptjs (12 rounds)
- **JWT**: Signed with secret, 24h expiry
- **API Keys**: Crypto-generated, rotatable

### Security Best Practices

1. **Never commit `.env` file** - add to `.gitignore`
2. **Use strong JWT_SECRET** - min 32 random characters
3. **Rotate secrets quarterly** - especially in production
4. **Enable HTTPS everywhere** - use Let's Encrypt
5. **Update dependencies** - run `npm audit` regularly
6. **Monitor access logs** - look for suspicious patterns

## 🚢 Deployment

### Docker Deployment (Recommended)

```bash
# Production setup
cp .env.example .env
# Edit .env with production values
nano .env

# Start services
docker-compose up -d

# Monitor
docker-compose ps
docker-compose logs -f backend

# Stop services
docker-compose down
```

See [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) for detailed instructions.

### Kubernetes Deployment

```bash
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/secrets.yaml
kubectl apply -f k8s/configmaps.yaml
kubectl apply -f k8s/deployments.yaml
kubectl apply -f k8s/services.yaml
```

## 🔧 Troubleshooting

### Service Won't Start

```bash
# Check logs
docker-compose logs backend

# Check health
curl -v http://localhost:5000/health

# Verify MongoDB
docker exec phantomtrace-mongodb mongosh -u root -p password --authenticationDatabase admin
```

### Database Issues

```bash
# Connect to MongoDB
docker exec -it phantomtrace-mongodb mongosh -u root -p password --authenticationDatabase admin

# Check collections
use threatsense;
db.alerts.count();
db.logs.count();

# Rebuild indexes
db.alerts.reIndex();
```

See [RUNBOOKS.md](./RUNBOOKS.md) for detailed troubleshooting.

## 📊 Monitoring

### Health Checks

```bash
# Application health
curl http://localhost:5000/health

# Application readiness
curl http://localhost:5000/ready

# MongoDB health
docker exec phantomtrace-mongodb mongosh -u root -p password --authenticationDatabase admin -c "db.adminCommand('ping')"

# Redis health
docker exec phantomtrace-redis redis-cli ping
```

### Key Metrics

- **Request latency** (p50, p95, p99)
- **Error rate** (4xx, 5xx %)
- **Queue depth** (pending jobs)
- **Database connections**
- **Memory usage**
- **Disk space**

## 📖 Documentation

| Document | Purpose |
|----------|---------|
| [ARCHITECTURE.md](./ARCHITECTURE.md) | System design, data flows, tech stack |
| [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) | Production deployment, scaling, backup |
| [RUNBOOKS.md](./RUNBOOKS.md) | Operational procedures, incident response |
| [SECURITY.md](./SECURITY.md) | Security practices, threat models |
| [API.md](./API.md) | Detailed API reference |

## 🤝 Contributing

1. Fork repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Run tests (`npm test`)
5. Push to branch (`git push origin feature/amazing-feature`)
6. Open Pull Request

### Code Standards

- ESLint configured
- Jest tests required for new features
- 50%+ test coverage
- JSDoc comments for complex logic
- No console.log (use logger instead)

## 📝 Git Workflow

```bash
# Feature development
git checkout -b feature/new-feature
# ... make changes ...
npm test  # Ensure tests pass
git commit -m "Add new feature"
git push origin feature/new-feature

# Create pull request on GitHub
# After review and approval:
git checkout main
git pull origin main
git merge feature/new-feature
git push origin main
```

## 🔄 CI/CD Pipeline

Automated on push to `main` or `develop`:

1. **Tests**: Jest coverage checks
2. **Lint**: ESLint code quality
3. **Build**: Docker image build
4. **Publish**: Push to registry (optional)

See `.github/workflows/backend-tests.yml` for details.

## 📊 Traffic Simulation

Generate realistic threats for testing:

```bash
# All attack scenarios
python simulate_attacks.py

# Specific scenario
python simulate_attacks.py --scenario brute_force

# Loop continuously
python simulate_attacks.py --loop --delay 5

# Coordinated attack (CRITICAL alert)
python simulate_attacks.py --scenario coordinated_attack
```

## 🆘 Support

### Getting Help

- **Documentation**: Check relevant `.md` files
- **API Docs**: http://localhost:5000/api-docs
- **Logs**: `docker-compose logs <service-name>`
- **Issues**: GitHub Issues or email support

### Common Issues

| Problem | Solution |
|---------|----------|
| Port already in use | Change port in `.env` or docker-compose.yml |
| MongoDB connection error | Check `MONGODB_URI` in `.env` |
| Redis timeout | Check `REDIS_URL` and connection string |
| CORS error | Update `FRONTEND_URL` to match your domain |
| Out of memory | Increase Docker memory allocation |

## 📜 License

MIT License - see LICENSE file for details

## ✅ Production Readiness Checklist

- [x] Testing infrastructure (Jest + CI/CD)
- [x] Security hardening (rate limiting, headers, validation)
- [x] Error handling & logging
- [x] Documentation (API, deployment, runbooks)
- [x] Docker & containerization
- [x] Health checks & monitoring
- [x] Graceful shutdown
- [x] Input validation (Zod)
- [ ] Database audit logging
- [ ] User action audit trail
- [ ] Webhook integrations
- [ ] Advanced caching strategy
- [ ] Multi-region deployment
- [ ] Disaster recovery automation

## 🎯 Roadmap

### Q1 2024
- [ ] User audit logging
- [ ] Webhook integrations (Slack, PagerDuty)
- [ ] Advanced MITRE filtering
- [ ] Database replication

### Q2 2024
- [ ] Multi-region deployment
- [ ] Kubernetes operators
- [ ] Web-based admin panel
- [ ] Custom alert rules UI

### Q3 2024
- [ ] ML-based anomaly detection
- [ ] API versioning
- [ ] GraphQL layer
- [ ] Mobile app

### Q4 2024
- [ ] Enterprise features (SSO, LDAP)
- [ ] Advanced reporting/compliance
- [ ] Incident management integration
- [ ] Threat intelligence feeds

---

**Built with** ❤️ by the Security Team

**Latest Version**: 1.0.0
**Last Updated**: 2024
**Node.js**: 20 LTS
**MongoDB**: 7+
**Redis**: 7+

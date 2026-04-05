# PhantomTrace Production Deployment Guide

## Prerequisites

- Docker and Docker Compose 2.0+
- Git
- Domain name (for HTTPS deployment)
- SSL certificates (for HTTPS)
- Backup strategy in place

## Deployment Checklist

### Pre-Deployment

- [ ] All tests passing locally (`npm test`)
- [ ] Environment variables configured in `.env`
- [ ] Database backups enabled
- [ ] Monitoring/alerting configured
- [ ] Team trained on runbooks
- [ ] Security audit completed
- [ ] Capacity planning done

### Quick Start (Docker)

```bash
# 1. Clone repository
git clone <repo-url> phantomtrace
cd phantomtrace

# 2. Setup environment
cp .env.example .env
# Edit .env with production values
nano .env

# 3. Generate secure secrets
openssl rand -base64 32  # For JWT_SECRET
openssl rand -base64 32  # For DB_PASSWORD
openssl rand -base64 32  # For REDIS_PASSWORD

# 4. Start services
docker-compose up -d

# 5. Verify health
docker-compose ps
curl http://localhost:5000/health
curl http://localhost:3000

# 6. Seed database (first time only)
docker-compose exec target-website-backend node src/seed.js
```

## Environment Variables

### Critical Variables

```env
JWT_SECRET=<generate-with-openssl>
DB_PASSWORD=<strong-password>
REDIS_PASSWORD=<strong-password>
FRONTEND_URL=https://threatsense.yourdomain.com
EDUTRACK_FRONTEND_URL=https://edutrack.yourdomain.com
GEMINI_API_KEY=<get-from-aistudio.google.com>
```

### Optional but Recommended

```env
SPLUNK_HEC_URL=https://your-splunk:8088
SPLUNK_HEC_TOKEN=<splunk-hec-token>
LOG_LEVEL=info
```

## Docker Deployment

### Production Docker Compose

The included `docker-compose.yml` is production-ready with:

- Health checks for all services
- Resource limits
- Proper logging configuration
- Network isolation
- Data persistence
- Graceful shutdown handling

### Scale Services

```bash
# Scale backend workers
docker-compose up -d --scale backend=3

# Monitor services
docker-compose logs -f backend
docker stats
```

## Nginx Reverse Proxy Setup

For HTTPS termination and load balancing:

```nginx
upstream phantomtrace_backend {
  least_conn;
  server backend:5000 max_fails=3 fail_timeout=30s;
}

upstream phantomtrace_frontend {
  server frontend:3000;
}

server {
  listen 80;
  server_name threatsense.yourdomain.com;
  return 301 https://$server_name$request_uri;
}

server {
  listen 443 ssl http2;
  server_name threatsense.yourdomain.com;

  ssl_certificate /etc/letsencrypt/live/threatsense.yourdomain.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/threatsense.yourdomain.com/privkey.pem;

  ssl_protocols TLSv1.3 TLSv1.2;
  ssl_ciphers HIGH:!aNULL:!MD5;
  ssl_prefer_server_ciphers on;
  ssl_session_cache shared:SSL:10m;
  ssl_session_timeout 10m;

  gzip on;
  gzip_types text/plain text/css text/javascript application/json application/javascript;

  location /api {
    proxy_pass http://phantomtrace_backend;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection 'upgrade';
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_cache_bypass $http_upgrade;
    proxy_read_timeout 120s;
  }

  location / {
    proxy_pass http://phantomtrace_frontend;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

## Monitoring & Logging

### Log Aggregation

Logs are saved to the host machine:

```bash
# View logs
docker-compose logs -f backend
docker-compose logs -f frontend

# Export logs
docker-compose logs backend > backend.log
```

### Health Checks

```bash
# Backend health
curl http://localhost:5000/health

# Backend readiness
curl http://localhost:5000/ready

# Check all services
docker-compose ps
```

### Metrics (Optional)

Add Prometheus monitoring:

```yaml
# Add to docker-compose.yml
prometheus:
  image: prom/prometheus:latest
  ports:
    - '9090:9090'
  volumes:
    - ./prometheus.yml:/etc/prometheus/prometheus.yml
```

## Backup & Recovery

### Database Backup

```bash
# Automated daily backup
# Add to crontab:
0 2 * * * docker exec phantomtrace-mongodb mongodump \
  --uri="mongodb://root:password@localhost:27017" \
  --out="/backup/mongodb/$(date +\%Y\%m\%d)"

# Manual backup
docker exec phantomtrace-mongodb mongodump \
  --uri="mongodb://root:password@localhost:27017" \
  --out="/backup/mongodb/$(date +%Y%m%d)"

# Restore from backup
docker exec phantomtrace-mongodb mongorestore \
  --uri="mongodb://root:password@localhost:27017" \
  /backup/mongodb/20240101
```

### Redis Backup

```bash
# Manual backup
docker exec phantomtrace-redis redis-cli --rdb /data/dump.rdb

# Copy to host
docker cp phantomtrace-redis:/data/dump.rdb ./backup/redis.rdb
```

## Security Best Practices

1. **Secrets Management**
   - Use environment variables (never commit .env)
   - Rotate secrets every 90 days
   - Use strong passwords (min 32 characters)

2. **Network Security**
   - Enable HTTPS everywhere
   - Use security headers (Helmet middleware enabled)
   - Implement rate limiting (enabled by default)

3. **Database Security**
   - Enable authentication
   - Use strong credentials
   - Regular backups
   - Encrypt connections

4. **Access Control**
   - Change default credentials
   - Use IP whitelisting for Admin API
   - Implement audit logging

## Troubleshooting

### Service Won't Start

```bash
# Check logs
docker-compose logs backend

# Check resource usage
docker stats

# Verify network connectivity
docker network ls
docker network inspect phantomtrace-network
```

### Database Connection Issues

```bash
# Test MongoDB connection
docker exec phantomtrace-mongodb mongosh -u root -p password --authenticationDatabase admin

# Check MongoDB status
docker-compose ps mongodb
```

### Memory Issues

```bash
# Increase Docker memory
# Edit docker-compose.yml:
services:
  backend:
    deploy:
      resources:
        limits:
          memory: 1g
        reservations:
          memory: 512m
```

## Maintenance

### Update Services

```bash
# Pull latest images
docker-compose pull

# Restart services
docker-compose down
docker-compose up -d

# Check status
docker-compose ps
curl http://localhost:5000/health
```

### Database Optimization

```bash
# Rebuild indexes
docker exec phantomtrace-mongodb mongosh -u root -p password --authenticationDatabase admin <<EOF
use threatsense;
db.alerts.reIndex();
db.logs.reIndex();
db.clients.reIndex();
EOF
```

## Disaster Recovery

### Full System Restore

```bash
# 1. Stop services
docker-compose down

# 2. Restore data volumes
docker volume rm phantomtrace_mongo-data
# Copy your backup
docker volume create phantomtrace_mongo-data
docker run -v backup:/backup -v phantomtrace_mongo-data:/data \
  alpine cp -r /backup/mongodb/* /data/

# 3. Start services
docker-compose up -d

# 4. Verify
docker-compose exec mongodb mongosh -u root -p --authenticationDatabase admin
```

## Support & Escalation

- **Critical Issue**: Contact DevOps team
- **Data Loss**: Restore from backup (see Disaster Recovery)
- **Performance**: Check monitoring dashboards
- **Security Incident**: Follow incident response plan

## Rollback Procedure

```bash
# Keep previous version tagged
docker tag phantomtrace-backend:latest phantomtrace-backend:v1.0.0
docker push phantomtrace-backend:v1.0.0

# Rollback to previous version
docker-compose down
# Edit docker-compose.yml to use v1.0.0
docker-compose up -d
```

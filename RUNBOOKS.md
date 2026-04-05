# PhantomTrace Operational Runbooks

## Table of Contents

1. [Alert Storm Response](#alert-storm-response)
2. [Database Performance Issues](#database-performance-issues)
3. [Service Restart Procedure](#service-restart-procedure)
4. [Emergency Data Recovery](#emergency-data-recovery)
5. [Security Incident Response](#security-incident-response)
6. [Scaling Operations](#scaling-operations)

---

## Alert Storm Response

### Symptoms

- Thousands of alerts being generated rapidly
- UI becomes unresponsive
- High CPU usage on backend
- Queue processing lag increasing

### Investigation Steps

```bash
# 1. Check alert volume
docker exec phantomtrace-mongodb mongosh -u root -p password --authenticationDatabase admin <<EOF
use threatsense;
db.alerts.countDocuments();
db.alerts.find().sort({created_at: -1}).limit(1);
EOF

# 2. Check queue depth
docker compose logs backend | grep -i "queue"

# 3. Monitor resource usage
docker stats

# 4. Check for malicious API keys
docker exec phantomtrace-mongodb mongosh -u root -p password --authenticationDatabase admin <<EOF
use threatsense;
db.logs.aggregate([
  {$match: {client_id: null}},
  {$group: {_id: null, count: {$sum: 1}}},
  {$sort: {count: -1}}
])
EOF
```

### Response Actions

```bash
# 1. Limit ingestion rate (adjust the number in security.js)
# Edit backend/src/middleware/security.js:
# ingestLimiter max: 100  (reduce from 1000)

# 2. Rebuild backend with new rate limit
docker-compose build --no-cache backend

# 3. Update and restart
docker-compose up -d backend

# 4. Delete unknown source logs if needed (careful!)
docker exec phantomtrace-mongodb mongosh -u root -p password --authenticationDatabase admin <<EOF
use threatsense;
db.logs.deleteMany({client_id: null, timestamp: {$gt: ISODate("2024-01-01")}});
EOF

# 5. Monitor recovery
docker-compose logs -f backend

# 6. After recovery, investigate source
# Check /api/ingest-log access logs to identify IP
```

### Escalation

- If cannot control rate limit → Scale to multiple backend instances
- If database performance issues → Contact DBA

---

## Database Performance Issues

### Symptoms

- Slow API response times (>1s)
- High CPU on MongoDB
- Connection timeouts
- High memory usage

### Diagnosis

```bash
# 1. Check MongoDB logs
docker-compose logs mongodb | tail -100

# 2. Check connection count
docker exec phantomtrace-mongodb mongosh -u root -p password --authenticationDatabase admin <<EOF
db.serverStatus().connections;
EOF

# 3. Check slow queries
docker exec phantomtrace-mongodb mongosh -u root -p password --authenticationDatabase admin <<EOF
use threatsense;
db.system.profile.find({millis: {$gt: 1000}}).sort({ts: -1}).limit(10).pretty();
EOF

# 4. Check index usage
docker exec phantomtrace-mongodb mongosh -u root -p password --authenticationDatabase admin <<EOF
use threatsense;
db.alerts.aggregate([{$indexStats: {}}]).pretty();
EOF
```

### Remediation

```bash
# Option 1: Restart MongoDB (if stuck connections)
docker-compose restart mongodb

# Option 2: Kill long-running queries
docker exec phantomtrace-mongodb mongosh -u root -p password --authenticationDatabase admin <<EOF
use admin;
db.currentOp().inprog.forEach(function(op) {
  if (op.secs_running > 30) db.killOp(op.opid);
});
EOF

# Option 3: Rebuild indexes
docker exec phantomtrace-mongodb mongosh -u root -p password --authenticationDatabase admin <<EOF
use threatsense;
db.alerts.reIndex();
db.logs.reIndex();
db.clients.reIndex();
db.agentFindings.reIndex();
EOF

# Option 4: Delete old logs (after 30 days)
docker exec phantomtrace-mongodb mongosh -u root -p password --authenticationDatabase admin <<EOF
use threatsense;
const thirtyDaysAgo = new Date(new Date().setDate(new Date().getDate() - 30));
db.logs.deleteMany({timestamp: {$lt: thirtyDaysAgo}, processed: true});
EOF
```

---

## Service Restart Procedure

### Graceful Restart (Preferred)

```bash
# 1. Stop accepting new connections
# (Optional: maintenance mode notification to users)

# 2. Graceful shutdown (60 second timeout)
docker-compose down --timeout 60

# 3. Start services
docker-compose up -d

# 4. Verify health
sleep 10
curl http://localhost:5000/health
curl http://localhost:3000

# 5. Run smoke tests
node smoke_check.js
```

### Emergency Restart

```bash
# 1. Force stop all services
docker-compose kill

# 2. Force delete containers
docker-compose rm -f

# 3. Check status
docker-compose ps

# 4. Start fresh
docker-compose up -d

# 5. Monitor logs
docker-compose logs -f
```

### Cold Start Checklist

```bash
# 1. Check MongoDB is ready
for i in {1..30}; do
  docker exec phantomtrace-mongodb mongosh -u root -p password --authenticationDatabase admin <<EOF
  db.adminCommand("ping")
EOF
  if [ $? -eq 0 ]; then break; fi
  sleep 1
done

# 2. Check Redis is ready
docker exec phantomtrace-redis redis-cli ping

# 3. Verify all services are running
docker-compose ps

# 4. Check logs for errors
docker-compose logs --tail=50 | grep -i error

# 5. Test API connectivity
curl -I http://localhost:5000/health
curl -I http://localhost:5000/ready
```

---

## Emergency Data Recovery

### Scenario: Accidental Data Deletion

```bash
# 1. STOP services immediately to prevent more writes
docker-compose down

# 2. List available backups
ls -la /backup/mongodb/

# 3. Restore from most recent backup
docker-compose up -d mongodb redis

# Wait for MongoDB to be ready
sleep 10

# 4. Restore data
docker run -v /backup/mongodb/20240115:/backup \
  -v phantomtrace_mongo-data:/data \
  -e MONGO_INITDB_ROOT_USERNAME=root \
  -e MONGO_INITDB_ROOT_PASSWORD=password \
  mongo:7-alpine \
  bash -c "mongorestore --uri='mongodb://root:password@mongodb:27017?authSource=admin' /backup --drop"

# 5. Verify data
docker exec phantomtrace-mongodb mongosh -u root -p password --authenticationDatabase admin <<EOF
use threatsense;
db.alerts.count();
db.logs.count();
EOF

# 6. Start full stack
docker-compose up -d

# 7. Verify
curl http://localhost:5000/health
```

### Scenario: Corrupted Database

```bash
# 1. Backup current corrupted data
docker volume inspect phantomtrace_mongo-data

# 2. Remove corrupted volume
docker-compose down
docker volume rm phantomtrace_mongo-data

# 3. Restore from backup
docker volume create phantomtrace_mongo-data
# (Use backup restore steps above)

# 4. Restart services
docker-compose up -d
```

---

## Security Incident Response

### Suspicious API Activity

```bash
# 1. Identify the source
docker exec phantomtrace-mongodb mongosh -u root -p password --authenticationDatabase admin <<EOF
use threatsense;
db.logs.aggregate([
  {$group: {_id: {client_name: "$client_name", source_ip: "$raw_payload.source_ip"}, count: {$sum: 1}}},
  {$sort: {count: -1}},
  {$limit: 20}
])
EOF

# 2. Block the API key
docker exec phantomtrace-mongodb mongosh -u root -p password --authenticationDatabase admin <<EOF
use threatsense;
db.clients.updateOne({api_key: "ts_live_suspicious_key"}, {$set: {blocked: true}});
EOF

# 3. Rotate all API keys
# Contact all users to use /api/auth/regenerate-key

# 4. Review logs for exfiltration
docker exec phantomtrace-mongodb mongosh -u root -p password --authenticationDatabase admin <<EOF
use threatsense;
db.logs.find({
  "raw_payload.bytes_downloaded": {$gt: 1000000000},
  timestamp: {$gt: ISODate("2024-01-14")}
}).pretty();
EOF
```

### Compromised User Account

```bash
# 1. Force password reset
# Admin can reset via API (implement user management endpoint)

# 2. Invalidate all sessions
# Blacklist user's JWT tokens (implement token blacklist)

# 3. Audit user activity
docker exec phantomtrace-mongodb mongosh -u root -p password --authenticationDatabase admin <<EOF
use threatsense;
db.logs.find({client_id: ObjectId("user_id_here")}).sort({timestamp: -1}).limit(100).pretty();
EOF

# 4. If compromise confirmed
# Disable account and notify user
```

---

## Scaling Operations

### Horizontal Scaling (Add Backend Instances)

```bash
# 1. Update docker-compose.yml
# Add replicas to backend service

# 2. Restart with scaling
docker-compose up -d --scale backend=3

# 3. Verify all instances
docker-compose ps | grep backend

# 4. Monitor load distribution
docker stats

# 5. Check queue is processing faster
docker-compose logs backend | grep -i "processed"
```

### Autoscaling (if using Kubernetes)

```bash
# Create HorizontalPodAutoscaler
kubectl autoscale deployment phantomtrace-backend \
  --min=2 --max=10 \
  --cpu-percent=70
```

### Database Scaling

```bash
# 1. Monitor current usage
du -sh /var/lib/docker/volumes/phantomtrace_mongo-data/

# 2. Increase volume size (Docker)
# Stop services, backup, resize

# 3. For MongoDB sharding
# Contact DBA - requires MongoDB expert
```

---

## Common Issues & Fixes

### Redis Connection Timeout

```bash
# Check Redis
docker exec phantomtrace-redis redis-cli ping

# Restart Redis
docker-compose restart redis

# Update REDIS_URL if credentials wrong
# Check docker-compose.yml for correct password
```

### Memory Leak Suspected

```bash
# Monitor memory over time
docker stats --no-stream phantomtrace-backend

# Check for leaking processes
docker exec phantomtrace-backend ps aux

# Restart backend
docker-compose restart backend

# If persists, check code for memory leaks
docker-compose logs backend | grep -i memory
```

### Disk Space Critical

```bash
# Check disk usage
df -h /var/lib/docker/

# Clean up old logs
docker system prune -a

# Delete old backups
find /backup -mtime +30 -delete

# If still low, scale down Redis/MongoDB cache:
# Reduce LRU memory policy in docker-compose.yml
```

---

## After-Action Items

After any incident:

1. **Document** what happened and how it was resolved
2. **Root cause analysis** - prevent recurrence
3. **Update runbooks** with learnings
4. **Alert on-call team** - log incident ticket
5. **Schedule postmortem** with team
6. **Update monitoring** to catch earlier next time

---

## Escalation Matrix

| Issue | Response Time | Contact |
|-------|----------------|----------|
| Service Down | Immediate | DevOps Lead |
| Data Loss Risk | 15 min | Database Team |
| Security Breach | Immediate | Security Team |
| Performance Degradation | 30 min | DevOps Team |
| General Questions | 4 hours | DevOps Team |

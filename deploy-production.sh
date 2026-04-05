#!/bin/bash
# PhantomTrace Production Deployment Script
# Usage: ./deploy-production.sh

set -e

echo "╔══════════════════════════════════════════════════════════════╗"
echo "║   PhantomTrace Production Deployment Script                  ║"
echo "║   Version 1.0 - Production Ready                             ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
DOCKER_COMPOSE_FILE="docker-compose.yml"
ENV_FILE=".env"

# Functions
log_info() {
  echo -e "${BLUE}ℹ${NC} $1"
}

log_success() {
  echo -e "${GREEN}✓${NC} $1"
}

log_warning() {
  echo -e "${YELLOW}⚠${NC} $1"
}

log_error() {
  echo -e "${RED}✗${NC} $1"
}

# Pre-deployment checks
echo ""
log_info "Running pre-deployment checks..."
echo ""

# Check if .env exists
if [ ! -f "$ENV_FILE" ]; then
  log_error ".env file not found!"
  log_info "Creating .env from .env.example..."
  cp .env.example "$ENV_FILE"
  log_warning "Please edit .env with your production values!"
  exit 1
fi

# Check Docker
if ! command -v docker &> /dev/null; then
  log_error "Docker is not installed"
  exit 1
fi
log_success "Docker is installed"

# Check Docker Compose
if ! command -v docker-compose &> /dev/null; then
  log_error "Docker Compose is not installed"
  exit 1
fi
log_success "Docker Compose is installed"

# Check if docker-compose.yml exists
if [ ! -f "$DOCKER_COMPOSE_FILE" ]; then
  log_error "docker-compose.yml not found in current directory"
  exit 1
fi
log_success "docker-compose.yml found"

# Validate .env
echo ""
log_info "Validating environment configuration..."
REQUIRED_VARS=("JWT_SECRET" "DB_PASSWORD" "REDIS_PASSWORD" "FRONTEND_URL")
MISSING_VARS=()

for var in "${REQUIRED_VARS[@]}"; do
  if ! grep -q "^$var=" "$ENV_FILE"; then
    MISSING_VARS+=("$var")
  fi
done

if [ ${#MISSING_VARS[@]} -gt 0 ]; then
  log_error "Missing required environment variables:"
  for var in "${MISSING_VARS[@]}"; do
    echo "  - $var"
  done
  exit 1
fi

log_success "All required environment variables present"

# Verify sensitive values are not defaults
if grep -q "JWT_SECRET=your-secret" "$ENV_FILE"; then
  log_error "JWT_SECRET is still set to default value!"
  log_warning "Please set a secure JWT_SECRET in .env"
  exit 1
fi

log_success "Sensitive values appear to be configured"

# Docker checks
echo ""
log_info "Checking Docker daemon..."
if ! docker info &> /dev/null; then
  log_error "Docker daemon is not running"
  exit 1
fi
log_success "Docker daemon is running"

# Pull latest images
echo ""
log_info "Pulling latest Docker images..."
docker-compose pull || {
  log_warning "Could not pull all images (may be using local builds)"
}

# Build services
echo ""
log_info "Building Docker images..."
docker-compose build

# Check disk space
echo ""
log_info "Checking available disk space..."
AVAILABLE_GB=$(df -BG / | awk 'NR==2 {print $4}' | sed 's/G//')
if [ "$AVAILABLE_GB" -lt 10 ]; then
  log_warning "Less than 10GB disk space available (${AVAILABLE_GB}GB)"
  log_warning "Recommend at least 20GB for production use"
fi
log_success "Disk space check complete"

# Stop existing services
echo ""
log_info "Stopping any existing services..."
docker-compose down --remove-orphans || {
  log_warning "No existing services running"
}

# Start services
echo ""
log_info "Starting PhantomTrace services..."
docker-compose up -d

# Wait for services to start
echo ""
log_info "Waiting for services to initialize..."
sleep 10

# Health checks
echo ""
log_info "Performing health checks..."
HEALTH_CHECKS=0
MAX_ATTEMPTS=30

# Check backend
for i in $(seq 1 $MAX_ATTEMPTS); do
  if curl -s http://localhost:5000/health > /dev/null 2>&1; then
    log_success "Backend is healthy"
    HEALTH_CHECKS=$((HEALTH_CHECKS + 1))
    break
  fi
  if [ $i -eq $MAX_ATTEMPTS ]; then
    log_error "Backend failed health check"
  else
    echo -ne "\rChecking backend: attempt $i/$MAX_ATTEMPTS"
    sleep 2
  fi
done

# Check frontend
for i in $(seq 1 $MAX_ATTEMPTS); do
  if curl -s http://localhost:3000 > /dev/null 2>&1; then
    log_success "Frontend is healthy"
    HEALTH_CHECKS=$((HEALTH_CHECKS + 1))
    break
  fi
  if [ $i -eq $MAX_ATTEMPTS ]; then
    log_error "Frontend failed health check"
  else
    echo -ne "\rChecking frontend: attempt $i/$MAX_ATTEMPTS"
    sleep 2
  fi
done

# Check Target Website
for i in $(seq 1 $MAX_ATTEMPTS); do
  if curl -s http://localhost:4001 > /dev/null 2>&1; then
    log_success "Target Website is healthy"
    HEALTH_CHECKS=$((HEALTH_CHECKS + 1))
    break
  fi
  if [ $i -eq $MAX_ATTEMPTS ]; then
    log_error "Target Website failed health check"
  else
    echo -ne "\rChecking Target Website: attempt $i/$MAX_ATTEMPTS"
    sleep 2
  fi
done

# Service status
echo ""
log_info "Service status:"
docker-compose ps

# Summary
echo ""
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║                  Deployment Complete!                        ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

if [ $HEALTH_CHECKS -ge 3 ]; then
  log_success "All services are running"
  echo ""
  log_info "Access your services at:"
  echo "  ThreatSense Dashboard: http://localhost:3000"
  echo "  EduTrack (Target Website): http://localhost:4001"
  echo "  API Documentation: http://localhost:5000/api-docs"
  echo ""
  log_info "Next steps:"
  echo "  1. Register a new account at http://localhost:3000/register"
  echo "  2. Copy the API key from the registration confirmation"
  echo "  3. Use the API key to start sending logs"
  echo "  4. Check logs: docker-compose logs -f backend"
  echo "  5. View API docs: http://localhost:5000/api-docs"
  echo ""
  log_info "For production deployment, see DEPLOYMENT_GUIDE.md"
else
  log_error "Some services failed to start"
  log_info "Checking service logs..."
  docker-compose logs --tail=20 backend
  exit 1
fi

echo ""
log_info "Deployment script completed successfully!"
log_info "Save this output for your records"
echo ""

exit 0

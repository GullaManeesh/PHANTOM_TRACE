# PhantomTrace Workspace

This workspace contains two full applications:
- **ThreatSense** (SOC dashboard + detection backend)
- **EduTrack** (target website that sends telemetry/logs)

## Quick Start (One Command)

From repo root:

```bash
./scripts/bootstrap.sh
./scripts/dev-up.sh
```

Then open:
- ThreatSense frontend: http://localhost:5173
- EduTrack frontend: http://localhost:4001

## Stop / Status

```bash
./scripts/dev-status.sh
./scripts/dev-down.sh
```

## Environment Setup

Copy and edit:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
cp target-website/backend/.env.example target-website/backend/.env
cp target-website/frontend/.env.example target-website/frontend/.env
```

Notes:
- Set `THREATSENSE_API_KEY` in `target-website/backend/.env` after registering in ThreatSense.
- Configure Splunk in `backend/.env` (`SPLUNK_HEC_URL`, `SPLUNK_HEC_TOKEN`, optional index/sourcetype values).
- Configure Splunk custom alert action to POST to `http://localhost:5000/api/splunk-alert` and include `result.client_id` (or `tenant.client_id`) in the webhook payload so ThreatSense can map alerts to the right tenant.
- `REDIS_URL` is optional for local use; backend falls back to inline processing if missing.

Pipeline:
- EduTrack logs → ThreatSense `/api/ingest-log` → forwarded to Splunk HEC
- Splunk custom alerts → ThreatSense `/api/splunk-alert` → agent analysis + dashboard alerts

## Verification

With services running:

```bash
node smoke_check.js
```

Expected: endpoint status lines with `200` / `201`.

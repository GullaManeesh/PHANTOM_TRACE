# Python Agents Service

This directory contains optional Python specialist agents used for SOC event analysis.

## Files
- `main.py` - FastAPI service (`/health`, `/analyze`)
- `orchestrator_agent.py` - routes event text to specialist agents and synthesizes output
- `network_agent.py` - network anomaly specialist
- `auth_agent.py` - authentication anomaly specialist
- `behavioural_agent.py` - behavioural anomaly specialist
- `explainer_agent.py` - converts outputs into analyst-friendly summary

## Setup
1. Create and activate a Python virtual environment.
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Copy env template and set keys:
   ```bash
   cp .env.example .env
   ```
4. Set `GROQ_API_KEY` in `.env`.

## Run
```bash
uvicorn main:app --host 0.0.0.0 --port 8001 --reload
```

## Notes
- This service is optional and does not interfere with the backend Splunk-first alert pipeline.
- `VIRUSTOTAL_API_KEY` is optional; only required for `get_ip_reputation` tool.

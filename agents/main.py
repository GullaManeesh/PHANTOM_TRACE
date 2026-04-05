import os
from typing import Any, Dict

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from dotenv import load_dotenv


def _load_env() -> None:
    base_dir = os.path.dirname(__file__)
    if not load_dotenv(os.path.join(base_dir, ".env")):
        load_dotenv(os.path.join(base_dir, ".env.example"))


_load_env()


app = FastAPI(title="ThreatSense Python Agents", version="1.0.0")


class AnalyzeRequest(BaseModel):
    event_text: str


class AnalyzeResponse(BaseModel):
    classification: str
    confidence: float
    route_reason: str
    specialist_outputs: Dict[str, Any]
    final_output: str
    explanation: str


@app.get("/health")
def health_check():
    return {"ok": True, "service": "python-agents"}


@app.post("/analyze", response_model=AnalyzeResponse)
def analyze(req: AnalyzeRequest):
    event_text = (req.event_text or "").strip()
    if not event_text:
        raise HTTPException(status_code=400, detail="event_text is required")

    try:
        from orchestrator_agent import invoke_orchestrator
        from explainer_agent import explain_findings

        orchestrator_output = invoke_orchestrator(event_text)
        explanation = explain_findings(orchestrator_output)

        return AnalyzeResponse(
            classification=orchestrator_output.get("classification", "unknown"),
            confidence=float(orchestrator_output.get("confidence", 0.0) or 0.0),
            route_reason=orchestrator_output.get("route_reason", ""),
            specialist_outputs=orchestrator_output.get("specialist_outputs", {}),
            final_output=orchestrator_output.get("final_output", ""),
            explanation=explanation,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8001, reload=True)

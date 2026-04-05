import os
import json
import re
from typing import TypedDict, Dict, Any

from dotenv import load_dotenv


def _load_env() -> None:
    base_dir = os.path.dirname(__file__)
    if not load_dotenv(os.path.join(base_dir, ".env")):
        load_dotenv(os.path.join(base_dir, ".env.example"))


_load_env()

from groq_utils import build_groq_model
from langgraph.graph import StateGraph, START, END
from langchain_core.messages import HumanMessage

from network_agent import invoke_network_agent
from behavioural_agent import invoke_behavioural_agent
from auth_agent import invoke_auth_agent

router_model = build_groq_model(0.2)


class OrchestratorState(TypedDict):
    user_input: str
    classification: str
    confidence: float
    route_reason: str
    specialist_outputs: Dict[str, Any]
    final_output: str


def _extract_json(text: str) -> Dict[str, Any]:
    try:
        return json.loads(text)
    except Exception:
        pass

    match = re.search(r"\{.*\}", text, re.DOTALL)
    if match:
        try:
            return json.loads(match.group(0))
        except Exception:
            pass

    return {
        "category": "unknown",
        "confidence": 0.0,
        "reason": "Failed to parse router output.",
    }


def classify_input(state: OrchestratorState) -> OrchestratorState:
    prompt = (
        "Classify the security event into one category: network, auth, behavioural, multi, unknown.\n"
        "Return strict JSON with keys: category, confidence, reason.\n"
        f"Event:\n{state['user_input']}"
    )

    raw = router_model.invoke([HumanMessage(content=prompt)])
    parsed = _extract_json(getattr(raw, "content", "") or "")

    state["classification"] = str(parsed.get("category", "unknown")).lower().strip()
    try:
        state["confidence"] = float(parsed.get("confidence", 0.0))
    except Exception:
        state["confidence"] = 0.0
    state["route_reason"] = str(parsed.get("reason", ""))
    state["specialist_outputs"] = {}
    return state


def route_to_specialists(state: OrchestratorState) -> OrchestratorState:
    category = state.get("classification", "unknown")
    user_input = state.get("user_input", "")

    outputs: Dict[str, Any] = {}

    if category in ("network", "multi"):
        outputs["network"] = invoke_network_agent(user_input)
    if category in ("auth", "multi"):
        outputs["auth"] = invoke_auth_agent(user_input)
    if category in ("behavioural", "multi"):
        outputs["behavioural"] = invoke_behavioural_agent(user_input)

    if not outputs:
        outputs["fallback"] = (
            "No specialist matched confidently. Treating as unknown; recommend manual triage."
        )

    state["specialist_outputs"] = outputs
    return state


def synthesize_final(state: OrchestratorState) -> OrchestratorState:
    synthesis_prompt = (
        "You are a SOC orchestrator. Synthesize specialist outputs into concise SOC-ready result.\n"
        "Return:\n"
        "1) Severity (low/medium/high/critical)\n"
        "2) Why\n"
        "3) Immediate actions (3 bullets)\n"
        "4) Suggested containment\n"
        "5) Confidence (0-1)\n\n"
        f"Router classification: {state.get('classification')}\n"
        f"Router confidence: {state.get('confidence')}\n"
        f"Router reason: {state.get('route_reason')}\n"
        f"Specialist outputs:\n{json.dumps(state.get('specialist_outputs', {}), indent=2)}"
    )

    final = router_model.invoke([HumanMessage(content=synthesis_prompt)])
    state["final_output"] = getattr(final, "content", "") or ""
    return state


workflow = StateGraph(OrchestratorState)
workflow.add_node("classify_input", classify_input)
workflow.add_node("route_to_specialists", route_to_specialists)
workflow.add_node("synthesize_final", synthesize_final)
workflow.add_edge(START, "classify_input")
workflow.add_edge("classify_input", "route_to_specialists")
workflow.add_edge("route_to_specialists", "synthesize_final")
workflow.add_edge("synthesize_final", END)
orchestrator_graph = workflow.compile()


def invoke_orchestrator(event_text: str) -> Dict[str, Any]:
    initial_state: OrchestratorState = {
        "user_input": event_text,
        "classification": "unknown",
        "confidence": 0.0,
        "route_reason": "",
        "specialist_outputs": {},
        "final_output": "",
    }

    result = orchestrator_graph.invoke(initial_state)
    return {
        "classification": result.get("classification", "unknown"),
        "confidence": result.get("confidence", 0.0),
        "route_reason": result.get("route_reason", ""),
        "specialist_outputs": result.get("specialist_outputs", {}),
        "final_output": result.get("final_output", ""),
    }

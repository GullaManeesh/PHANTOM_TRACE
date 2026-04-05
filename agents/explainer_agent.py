import os
import json
from typing import Dict, Any

from dotenv import load_dotenv


def _load_env() -> None:
    base_dir = os.path.dirname(__file__)
    if not load_dotenv(os.path.join(base_dir, ".env")):
        load_dotenv(os.path.join(base_dir, ".env.example"))


_load_env()

from groq_utils import build_groq_model
from langchain_core.messages import HumanMessage

explainer_model = build_groq_model(0.3)


def explain_findings(orchestrator_output: Dict[str, Any]) -> str:
    prompt = (
        "You are a security explainer agent. Convert SOC findings into clear analyst-facing summary.\n"
        "Output format:\n"
        "- Executive Summary (2-3 lines)\n"
        "- Key Indicators\n"
        "- MITRE ATT&CK Mapping (if possible)\n"
        "- Recommended Next Steps\n"
        "- False Positive Checks\n\n"
        f"Input:\n{json.dumps(orchestrator_output, indent=2)}"
    )

    response = explainer_model.invoke([HumanMessage(content=prompt)])
    return getattr(response, "content", "") or ""

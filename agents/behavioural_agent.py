import os
import math
from typing import List, Dict, Annotated, TypedDict
from dotenv import load_dotenv


def _load_env() -> None:
    """Load backend environment variables from .env, then .env.example as fallback."""
    base_dir = os.path.dirname(__file__)
    if not load_dotenv(os.path.join(base_dir, ".env")):
        load_dotenv(os.path.join(base_dir, ".env.example"))


_load_env()

from groq_utils import build_groq_model
from langchain_core.messages import BaseMessage
from langgraph.graph import add_messages
from langchain.tools import tool, ToolRuntime
from langchain.messages import ToolMessage, HumanMessage
from langchain.agents import create_agent
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.types import Command

model = build_groq_model(1.0)


class BehaviouralAgentState(TypedDict):
    session_id: str
    entity_id: str
    entity_type: str
    observation_window_hours: int
    current_feature_vector: List[float]
    baseline_feature_vector: List[float]
    feature_labels: List[str]
    deviation_score: float
    peer_group_id: str
    peer_group_deviation_score: float
    anomalous_features: List[str]
    data_access_delta: dict
    bytes_out_delta: dict
    new_resource_access: List[str]
    temporal_anomalies: List[str]
    anomaly_flags: List[str]
    confidence: float
    messages: Annotated[List[BaseMessage], add_messages]


MOCK_BEHAVIOURAL_STATE = {
    "session_id": "beh-mock-001",
    "entity_id": "u-7781",
    "entity_type": "user",
    "observation_window_hours": 24,
    "current_feature_vector": [4.8, 2.9, 0.92, 0.83],
    "baseline_feature_vector": [1.1, 0.9, 0.22, 0.17],
    "feature_labels": [
        "login_frequency",
        "avg_bytes_moved",
        "new_resource_ratio",
        "off_hours_activity",
    ],
    "deviation_score": 4.2,
    "peer_group_id": "finance-admins",
    "peer_group_deviation_score": 3.7,
    "anomalous_features": ["avg_bytes_moved", "off_hours_activity"],
    "data_access_delta": {"percent_change": 290, "records_accessed": 15423},
    "bytes_out_delta": {"percent_change": 420, "bytes_out": 18230444},
    "new_resource_access": ["/admin/finance/export", "/billing/raw-ledger"],
    "temporal_anomalies": ["02:14 local login", "03:01 bulk export"],
    "anomaly_flags": ["data_exfiltration", "off_hours_access"],
    "confidence": 0.91,
}


def safe_invoke(agent, input_dict, config):
    input_dict["messages"] = [
        m for m in input_dict["messages"]
        if m.content and m.content.strip()
    ]
    return agent.invoke(input_dict, config)


def read(response):
    readable_output = []

    if isinstance(response, dict) and "messages" in response:
        for message in response["messages"]:
            if not hasattr(message, "content"):
                continue

            content = message.content

            if isinstance(content, str):
                readable_output.append(content)
            elif isinstance(content, list):
                text_parts = []
                for part in content:
                    if isinstance(part, dict) and part.get("type") == "text":
                        txt = part.get("text", "")
                        if txt:
                            text_parts.append(txt)
                if text_parts:
                    readable_output.append("\n".join(text_parts))
            else:
                readable_output.append(str(content))

        return "\n".join(readable_output)

    return str(response)


@tool
def set_behavioural_agent_state(data: Dict, runtime: ToolRuntime) -> Command:
    """
    Initializes BehaviouralAgentState from parsed behaviour telemetry.
    """
    return Command(update={
        "session_id": data.get("session_id"),
        "entity_id": data.get("entity_id"),
        "entity_type": data.get("entity_type"),
        "observation_window_hours": data.get("observation_window_hours"),
        "current_feature_vector": data.get("current_feature_vector"),
        "baseline_feature_vector": data.get("baseline_feature_vector"),
        "feature_labels": data.get("feature_labels"),
        "deviation_score": data.get("deviation_score"),
        "peer_group_id": data.get("peer_group_id"),
        "peer_group_deviation_score": data.get("peer_group_deviation_score"),
        "anomalous_features": data.get("anomalous_features"),
        "data_access_delta": data.get("data_access_delta"),
        "bytes_out_delta": data.get("bytes_out_delta"),
        "new_resource_access": data.get("new_resource_access"),
        "temporal_anomalies": data.get("temporal_anomalies"),
        "anomaly_flags": data.get("anomaly_flags"),
        "confidence": data.get("confidence"),
        "messages": [
            ToolMessage(
                "Behavioural agent state initialized successfully",
                tool_call_id=runtime.tool_call_id,
            )
        ],
    })


@tool
def get_behavioural_agent_state(runtime: ToolRuntime) -> str:
    """
    Returns the current BehaviouralAgentState for downstream analysis.
    """
    return (
        f"Session ID: {runtime.state.get('session_id')}, "
        f"Entity ID: {runtime.state.get('entity_id')}, "
        f"Entity Type: {runtime.state.get('entity_type')}, "
        f"Observation Window Hours: {runtime.state.get('observation_window_hours')}, "
        f"Current Feature Vector: {runtime.state.get('current_feature_vector')}, "
        f"Baseline Feature Vector: {runtime.state.get('baseline_feature_vector')}, "
        f"Feature Labels: {runtime.state.get('feature_labels')}, "
        f"Deviation Score: {runtime.state.get('deviation_score')}, "
        f"Peer Group ID: {runtime.state.get('peer_group_id')}, "
        f"Peer Group Deviation Score: {runtime.state.get('peer_group_deviation_score')}, "
        f"Anomalous Features: {runtime.state.get('anomalous_features')}, "
        f"Data Access Delta: {runtime.state.get('data_access_delta')}, "
        f"Bytes Out Delta: {runtime.state.get('bytes_out_delta')}, "
        f"New Resource Access: {runtime.state.get('new_resource_access')}, "
        f"Temporal Anomalies: {runtime.state.get('temporal_anomalies')}, "
        f"Anomaly Flags: {runtime.state.get('anomaly_flags')}, "
        f"Confidence: {runtime.state.get('confidence')}"
    )


@tool
def get_mock_behavioural_log() -> dict:
    """Returns representative mock behavioural telemetry for testing without a database."""
    return MOCK_BEHAVIOURAL_STATE


@tool
def load_mock_behavioural_state(runtime: ToolRuntime) -> Command:
    """Loads predefined mock behavioural telemetry into the current agent state."""
    return Command(update={
        **MOCK_BEHAVIOURAL_STATE,
        "messages": [
            ToolMessage(
                "Mock behavioural state loaded successfully",
                tool_call_id=runtime.tool_call_id,
            )
        ],
    })


@tool
def fetch_entity_baseline(entity_id: str, entity_type: str) -> dict:
    return {
        "entity_id": entity_id,
        "entity_type": entity_type,
        "observation_window_days": 30,
        "baseline_feature_vector": [1.0, 0.8, 0.2, 0.4],
        "feature_labels": [
            "login_frequency",
            "avg_bytes_moved",
            "new_resource_ratio",
            "off_hours_activity",
        ],
    }


@tool
def compute_deviation_score(current_vector: List[float], baseline_vector: List[float]) -> dict:
    if len(current_vector) != len(baseline_vector):
        raise ValueError("Vector shape mismatch")

    n_features = len(current_vector)
    diff = [current_vector[i] - baseline_vector[i] for i in range(n_features)]

    dist_sq = sum(d * d for d in diff)
    distance = math.sqrt(dist_sq)

    total = sum(abs(d) for d in diff) or 1.0
    feature_contributions = []

    for i in range(n_features):
        feature_contributions.append({
            "feature_index": i,
            "raw_diff": diff[i],
            "contribution_pct": 100 * abs(diff[i]) / total,
        })

    feature_contributions.sort(key=lambda x: abs(x["raw_diff"]), reverse=True)

    return {
        "deviation_score": distance,
        "n_features": n_features,
        "feature_contributions": feature_contributions,
        "top_anomaly_feature": feature_contributions[0]["feature_index"] if feature_contributions else None,
    }


@tool
def update_entity_baseline(entity_id: str, new_observations: dict) -> bool:
    return True


tools = [
    set_behavioural_agent_state,
    get_behavioural_agent_state,
    get_mock_behavioural_log,
    load_mock_behavioural_state,
    fetch_entity_baseline,
    compute_deviation_score,
    update_entity_baseline,
]

behavioural_agent = create_agent(
    model=model,
    tools=tools,
    system_prompt=(
        "You are a behavioural anomaly detection agent. You analyze login events for signs of compromise. "
        "You use your tools to perform tasks. If the user asks for mock/demo data, call "
        "load_mock_behavioural_state before analysis."
    ),
    state_schema=BehaviouralAgentState,
    checkpointer=InMemorySaver(),
)


def invoke_behavioural_agent(user_message: str, thread_id: str = "1"):
    """
    Invokes the behavioural agent with a user message and returns the response.
    """
    config = {"configurable": {"thread_id": thread_id}}
    response = safe_invoke(
        behavioural_agent,
        {"messages": [HumanMessage(content=user_message)]},
        config,
    )
    return read(response)

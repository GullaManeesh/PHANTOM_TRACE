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


import os
from dotenv import load_dotenv


def _load_env() -> None:
    """Load backend environment variables from .env, then .env.example as fallback."""
    base_dir = os.path.dirname(__file__)
    if not load_dotenv(os.path.join(base_dir, ".env")):
        load_dotenv(os.path.join(base_dir, ".env.example"))


_load_env()

from groq_utils import build_groq_model


model = build_groq_model(1.0)

from typing import List, Optional, Annotated, TypedDict
from langchain_core.messages import BaseMessage
from langgraph.graph import add_messages


class AuthAgentState(TypedDict):
    user_id: str
    source_ip: str
    auth_method: str
    auth_result: str
    target_resource: Optional[str]
    mfa_bypassed: bool
    login_timestamp: str
    user_baseline: dict
    failed_attempt_count: int
    unique_users_from_ip: int
    privilege_level: str
    post_login_actions: List[str]
    anomaly_flags: List[str]
    confidence: float
    messages: Annotated[List[BaseMessage], add_messages]


MOCK_AUTH_STATE = {
    "user_id": "u-7781",
    "source_ip": "45.155.205.233",
    "auth_method": "mfa",
    "auth_result": "success",
    "target_resource": "/admin/finance/export",
    "mfa_bypassed": True,
    "login_timestamp": "2026-04-01T02:14:00",
    "user_baseline": {
        "typical_country": "IN",
        "typical_login_hours": [9, 20],
    },
    "failed_attempt_count": 14,
    "unique_users_from_ip": 4,
    "privilege_level": "admin",
    "post_login_actions": ["export_payroll_csv", "disable_audit_webhook"],
    "anomaly_flags": ["impossible_travel", "mfa_bypass", "credential_spray"],
    "confidence": 0.9,
}


def fetchDB(source_ip: str, user_id: str, time_window: int) -> dict:
    """Mock DB fetch used when no database is connected."""
    return {
        "source_ip": source_ip,
        "user_id": user_id,
        "time_window": time_window,
        "successful_login": True,
        "failed_attempts": 23,
        "distinct_accounts_targeted": 6,
    }


from langchain.tools import tool, ToolRuntime
from langgraph.types import Command
from langchain.messages import ToolMessage


@tool
def set_auth_agent_state(
    user_id: str,
    source_ip: str,
    auth_method: str,
    auth_result: str,
    target_resource: Optional[str],
    mfa_bypassed: bool,
    login_timestamp: str,
    runtime: ToolRuntime,
) -> Command:
    """
    Initializes AuthAgentState after parsing authentication logs if the user reveals it.
    If any data is missing, update the state for whose data is provided and mention to the user that they have to provide the missing data.
    """

    return Command(update={
        "user_id": user_id,
        "source_ip": source_ip,
        "auth_method": auth_method,
        "auth_result": auth_result,
        "target_resource": target_resource,
        "mfa_bypassed": mfa_bypassed,
        "login_timestamp": login_timestamp,
        "user_baseline": {},
        "failed_attempt_count": 0,
        "unique_users_from_ip": 0,
        "privilege_level": "standard",
        "post_login_actions": [],
        "anomaly_flags": [],
        "confidence": 0.0,
        "messages": [
            ToolMessage(
                "Auth agent state initialized successfully",
                tool_call_id=runtime.tool_call_id,
            )
        ],
    })


@tool
def get_auth_agent_state(runtime: ToolRuntime) -> str:
    """
    Returns the current AuthAgentState so that agent which require the state information can access it by using this tool.
    """

    return (
        f"User: {runtime.state['user_id']}, IP: {runtime.state['source_ip']}, "
        f"Method: {runtime.state['auth_method']}, Result: {runtime.state['auth_result']}, "
        f"MFA bypassed: {runtime.state['mfa_bypassed']}, "
        f"Failed attempts: {runtime.state['failed_attempt_count']}, "
        f"Unique users from IP: {runtime.state['unique_users_from_ip']}, "
        f"Privilege: {runtime.state['privilege_level']}, "
        f"Flags: {runtime.state['anomaly_flags']}, Confidence: {runtime.state['confidence']}"
    )


@tool
def get_mock_auth_log() -> dict:
    """Returns a representative mock authentication log payload for testing without a database."""
    return MOCK_AUTH_STATE


@tool
def load_mock_auth_state(runtime: ToolRuntime) -> Command:
    """Loads predefined mock authentication telemetry into the current agent state."""
    return Command(update={
        **MOCK_AUTH_STATE,
        "messages": [
            ToolMessage(
                "Mock auth state loaded successfully",
                tool_call_id=runtime.tool_call_id,
            )
        ],
    })


from datetime import datetime
import requests


@tool
def check_time_and_location_anamoly(user_id: str, login_timestamp: str, source_ip: str) -> dict:
    """This tool returns the date and time at which login occured using login_timestamp and fetches the location of the device using the ip address so that the network anamoly agent can detect an impossible travel anamoly."""
    date = datetime.fromisoformat(login_timestamp)

    response = requests.get(f"https://ipinfo.io/{source_ip}/json", timeout=10)
    data = response.json()
    location = {
        "city": data.get("city"),
        "country": data.get("country"),
        "coords": data.get("loc"),
    }

    return {"date": str(date), "location": location}


@tool
def check_mfa_anamoly(user_id: str, auth_method: str, mfa_bypassed: bool) -> dict:
    "Checks if there is a multifactor authentication anamoly taking place"
    if auth_method == "mfa" and mfa_bypassed:
        return {"mfa_anamoly": True}
    return {"mfa_anamoly": False}


@tool
def detect_brute_force_attack(source_ip: str, user_id: str, time_window: int) -> dict:
    """
    Detects a brute force attack and alerts the agent about the
    current state of the attack and whether a breach has occurred.
    """
    attack_data = fetchDB(source_ip=source_ip, user_id=user_id, time_window=time_window)

    is_logged_in = attack_data["successful_login"]
    failed_attempts = attack_data["failed_attempts"]
    distinct_accounts = attack_data["distinct_accounts_targeted"]

    if distinct_accounts > 1:
        attack_type = "credential_spray"
    else:
        attack_type = "targeted_brute_force"

    if is_logged_in:
        message = f"{user_id} has successfully logged in after a {attack_type} — possible breach."
    else:
        message = f"{user_id} is actively performing a {attack_type} with {failed_attempts} failed attempts."

    return {
        "is_logged_in": is_logged_in,
        "attack_type": attack_type,
        "failed_attempts": failed_attempts,
        "distinct_accounts_targeted": distinct_accounts,
        "message": message,
    }


from langchain.messages import HumanMessage
from langchain.agents import create_agent
from langgraph.checkpoint.memory import InMemorySaver


auth_agent = create_agent(
    model=model,
    tools=[
        set_auth_agent_state,
        get_auth_agent_state,
        get_mock_auth_log,
        load_mock_auth_state,
        detect_brute_force_attack,
        check_time_and_location_anamoly,
        check_mfa_anamoly,
    ],
    system_prompt=(
        "You are an authentication anomaly detection agent. You analyze login events for signs of compromise. "
        "You use your tools to perform tasks. If the user asks for mock/demo data, call load_mock_auth_state "
        "before analysis."
    ),
    state_schema=AuthAgentState,
    checkpointer=InMemorySaver(),
)


def invoke_auth_agent(user_message: str, thread_id: str = "1"):
    """
    Invokes the authentication agent with a user message and returns the response.
    """
    config = {"configurable": {"thread_id": thread_id}}
    response = safe_invoke(
        auth_agent,
        {"messages": [HumanMessage(content=user_message)]},
        config,
    )
    return read(response)

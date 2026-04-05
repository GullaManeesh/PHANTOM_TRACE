import os

from dotenv import load_dotenv
from langchain_groq import ChatGroq


def _load_env() -> None:
    base_dir = os.path.dirname(__file__)
    if not load_dotenv(os.path.join(base_dir, ".env")):
        load_dotenv(os.path.join(base_dir, ".env.example"))


_load_env()


def build_groq_model(temperature: float = 0.2) -> ChatGroq:
    api_key = os.getenv("GROQ_API_KEY", "").strip()
    if not api_key:
        raise ValueError("GROQ_API_KEY is not set. Add it to agents/.env or agents/.env.example")

    model_name = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile").strip() or "llama-3.3-70b-versatile"
    return ChatGroq(
        model=model_name,
        temperature=temperature,
        groq_api_key=api_key,
    )
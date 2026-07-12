"""
Local LLM provider using Ollama.
Replaces: SAP AI Core Anthropic/Bedrock gateway + sap_ai_caller.py
"""
import os
from functools import lru_cache
from langchain_ollama import ChatOllama, OllamaEmbeddings
from langchain_core.language_models import BaseChatModel
from langchain_core.embeddings import Embeddings

OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
ROUTER_MODEL    = os.getenv("ROUTER_MODEL",    "qwen2.5:14b")
AGENT_MODEL     = os.getenv("AGENT_MODEL",     "llama3.1:8b")
LIGHT_MODEL     = os.getenv("LIGHT_MODEL",     "llama3.2:3b")
EMBED_MODEL     = os.getenv("EMBED_MODEL",     "nomic-embed-text")


@lru_cache(maxsize=1)
def get_router_llm() -> BaseChatModel:
    return ChatOllama(
        base_url=OLLAMA_BASE_URL,
        model=ROUTER_MODEL,
        temperature=0.0,
        num_predict=256,
    )


@lru_cache(maxsize=1)
def get_agent_llm() -> BaseChatModel:
    return ChatOllama(
        base_url=OLLAMA_BASE_URL,
        model=AGENT_MODEL,
        temperature=0.1,
        num_predict=2048,
    )


@lru_cache(maxsize=1)
def get_light_agent_llm() -> BaseChatModel:
    return ChatOllama(
        base_url=OLLAMA_BASE_URL,
        model=LIGHT_MODEL,
        temperature=0.1,
        num_predict=1024,
    )


@lru_cache(maxsize=1)
def get_embedding_model() -> Embeddings:
    return OllamaEmbeddings(
        base_url=OLLAMA_BASE_URL,
        model=EMBED_MODEL,
    )

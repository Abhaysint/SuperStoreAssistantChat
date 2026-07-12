"""
Short-term (in-process dict) and long-term (PostgreSQL via srv REST API) memory.
"""
import os
import json
import asyncio
import requests
from typing import Dict, List
from langchain_core.messages import BaseMessage, HumanMessage, AIMessage, SystemMessage
from langchain_core.language_models import BaseChatModel
import structlog

logger = structlog.get_logger(__name__)
CAP_SRV_URL = os.getenv("CAP_SRV_URL", "http://srv:3000")
MAX_MEMORY_MESSAGES = int(os.getenv("MAX_MEMORY_MESSAGES", "20"))


class ConversationalMemoryManager:
    """In-process per-thread short-term memory."""
    def __init__(self):
        self._thread_memories: Dict[str, List[BaseMessage]] = {}

    def add_user_message(self, thread_id: str, content: str) -> None:
        self._thread_memories.setdefault(thread_id, []).append(HumanMessage(content=content))

    def add_assistant_message(self, thread_id: str, content: str) -> None:
        self._thread_memories.setdefault(thread_id, []).append(AIMessage(content=content))

    def get_history(self, thread_id: str) -> List[BaseMessage]:
        return self._thread_memories.get(thread_id, [])

    def delete_thread_memory(self, thread_id: str) -> None:
        self._thread_memories.pop(thread_id, None)
        logger.info("short_term_memory_cleared", thread_id=thread_id)

    def trim_if_needed(self, thread_id: str) -> None:
        msgs = self._thread_memories.get(thread_id, [])
        if len(msgs) > MAX_MEMORY_MESSAGES:
            self._thread_memories[thread_id] = msgs[-MAX_MEMORY_MESSAGES:]


class MemoryAwareSupervisor:
    """
    Wraps the LangGraph compiled graph with memory injection.
    """
    def __init__(self, supervisor, memory_manager: ConversationalMemoryManager,
                 llm: BaseChatModel, bg_llm: BaseChatModel):
        self._supervisor = supervisor
        self._memory     = memory_manager
        self._llm        = llm
        self._bg_llm     = bg_llm

    def invoke(self, query: str, thread_id: str, user_id: str,
               user_name: str = "", user_email: str = "") -> dict:
        import time
        start = time.time()

        # 1. Long-term memory retrieval
        long_term_ctx = self._fetch_long_term_memories(user_id, query)

        # 2. Build message list
        messages: List[BaseMessage] = []
        if long_term_ctx:
            messages.append(SystemMessage(
                content=f"RELEVANT USER MEMORIES (use for personalisation):\n{long_term_ctx}"
            ))
        messages.extend(self._memory.get_history(thread_id))
        messages.append(HumanMessage(content=query))

        # 3. Invoke LangGraph supervisor
        result = self._supervisor.invoke({
            "messages": messages,
            "thread_id": thread_id,
            "user_id": user_id,
            "user_name": user_name,
            "user_email": user_email,
        })

        # 4. Extract final answer
        answer, agent_name = self._extract_answer(result)

        # 5. Update short-term memory
        self._memory.add_user_message(thread_id, query)
        self._memory.add_assistant_message(thread_id, answer)
        self._memory.trim_if_needed(thread_id)

        # 6. Fire-and-forget background post-processing
        asyncio.ensure_future(
            self._background_post_process(thread_id, user_id, query, answer)
        )

        return {
            "answer": answer,
            "agent_name": agent_name,
            "thread_id": thread_id,
            "latency_ms": int((time.time() - start) * 1000),
        }

    def _fetch_long_term_memories(self, user_id: str, query: str) -> str:
        if not user_id: return ""
        try:
            resp = requests.post(
                f"{CAP_SRV_URL}/api/v1/memory/search",
                json={"userId": user_id, "query": query, "topK": 5},
                timeout=5,
            )
            memories = resp.json().get("data", [])
            return "\n".join(
                f"- [{m.get('category')}] {m.get('content')}" for m in memories
            ) if memories else ""
        except Exception as e:
            logger.warning("long_term_memory_fetch_failed", error=str(e))
            return ""

    @staticmethod
    def _extract_answer(result: dict) -> tuple[str, str]:
        for msg in reversed(result.get("messages", [])):
            if isinstance(msg, AIMessage) and msg.content:
                return msg.content, getattr(msg, "name", "unknown") or "unknown"
        return "I'm sorry, I couldn't generate a response.", "unknown"

    async def _background_post_process(self, thread_id: str, user_id: str,
                                        query: str, answer: str) -> None:
        """Extract facts and upsert to long-term memory."""
        if not user_id: return
        try:
            extraction_prompt = f"""Extract facts from this conversation turn.
Return ONLY valid compact JSON — no preamble, no markdown fences.

USER: {query}
ASSISTANT: {answer}

JSON schema:
{{
  "facts": [
    {{"content": "string", "category": "PREFERENCE|FACT|RELATIONSHIP|INSTRUCTION|SENTIMENT",
      "importance": 0.0-1.0}}
  ]
}}"""
            result = await self._bg_llm.ainvoke([HumanMessage(content=extraction_prompt)])
            raw = result.content.strip().strip("```json").strip("```").strip()
            data = json.loads(raw)

            for fact in data.get("facts", []):
                if fact.get("importance", 0) >= 0.3:
                    requests.post(
                        f"{CAP_SRV_URL}/api/v1/memory/upsert",
                        json={
                            "userId": user_id,
                            "content": fact["content"],
                            "category": fact["category"],
                            "importanceScore": fact["importance"],
                        },
                        timeout=10,
                    )
        except Exception as e:
            logger.warning("background_post_process_failed", error=str(e))

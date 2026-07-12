import uuid
from contextlib import asynccontextmanager
from fastapi import FastAPI
from pydantic import BaseModel
from typing import Optional, List

from llm_factory import get_router_llm, get_light_agent_llm
from graph import create_meta_supervisor_graph
from conversational_memory import ConversationalMemoryManager, MemoryAwareSupervisor
from input_guard import validate_input, REFUSAL_MESSAGE
from fast_paths import check_fast_path
from suggestion_agent import suggestion_agent

# ─── Pydantic models ─────────────────────────────────────────────────────────

class HistoryItem(BaseModel):
    role: str    # "human" | "ai"
    message: str

class ChatRequest(BaseModel):
    query: str
    history: List[HistoryItem] = []
    userName: str = ""
    userId: str = ""
    userEmail: str = ""
    thread_id: Optional[str] = None

class ChatResponse(BaseModel):
    response: str
    threadId: str
    agent_name: str
    latency_ms: int
    interactive_payload: Optional[str] = None

# ─── App globals (singletons) ─────────────────────────────────────────────────

memory_manager: ConversationalMemoryManager = None
memory_aware_supervisor: MemoryAwareSupervisor = None

# ─── Lifespan ─────────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    global memory_manager, memory_aware_supervisor
    graph          = create_meta_supervisor_graph()
    memory_manager = ConversationalMemoryManager()
    memory_aware_supervisor = MemoryAwareSupervisor(
        supervisor=graph,
        memory_manager=memory_manager,
        llm=get_router_llm(),
        bg_llm=get_light_agent_llm(),
    )
    yield
    # Shutdown: nothing to close for Ollama/pgvector

app = FastAPI(title="VSA Corp Store Assistant AI Layer", lifespan=lifespan)

# ─── Routes ───────────────────────────────────────────────────────────────────

@app.post("/process_query", response_model=ChatResponse)
async def process_query(req: ChatRequest):
    thread_id = req.thread_id or str(uuid.uuid4())

    # 1. Prompt-injection guard
    is_safe, reason = validate_input(req.query)
    if not is_safe:
        return ChatResponse(response=REFUSAL_MESSAGE, threadId=thread_id,
                            agent_name="input_guard", latency_ms=0)

    # 2. Fast-paths
    fast = check_fast_path(req.query, req.userId, thread_id, req.userName)
    if fast:
        response_text, agent_name = fast
        if agent_name == "fast_path_goodbye":
            memory_manager.delete_thread_memory(thread_id)
        return ChatResponse(response=response_text, threadId=thread_id,
                            agent_name=agent_name, latency_ms=0)

    # 3. Full supervisor
    result = memory_aware_supervisor.invoke(
        query=req.query, thread_id=thread_id,
        user_id=req.userId, user_name=req.userName, user_email=req.userEmail,
    )
    # 4. Generate suggestion chips
    interactive_payload = await suggestion_agent.generate_chips(req.query, result["answer"])

    return ChatResponse(
        response=result["answer"],
        threadId=thread_id,
        agent_name=result.get("agent_name", "unknown"),
        latency_ms=result.get("latency_ms", 0),
        interactive_payload=interactive_payload,
    )

@app.get("/health")
async def health():
    return {"status": "ok"}

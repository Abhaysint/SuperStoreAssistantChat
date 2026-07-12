from typing import TypedDict, Annotated, List, Optional
from langchain_core.messages import BaseMessage
import operator

class AgentState(TypedDict):
    """
    Shared state that flows through every node in the LangGraph supervisor graph.
    Mirrors the original graph.py state without SAP-specific fields.
    """
    # The conversation message history for this invocation
    messages: Annotated[List[BaseMessage], operator.add]

    # Metadata injected by MemoryAwareSupervisor before calling the graph
    thread_id: str
    user_id: str
    user_name: str
    user_email: Optional[str]

    # Set by the supervisor after routing; read by the final formatter
    selected_agent: Optional[str]

    # Set by each agent after completing its task
    agent_response: Optional[str]
    agent_name: Optional[str]

    # Performance metadata (filled by main.py before returning to CAP)
    latency_ms: Optional[int]

    # Optional structured payload for interactive action chips in the UI
    interactive_payload: Optional[str]

"""
Normalises return shapes of different agents.
"""
from langchain_core.runnables import Runnable
from langchain_core.messages import AIMessage

class NamedAgentRunnable(Runnable):
    def __init__(self, agent: Runnable, name: str):
        self.agent = agent
        self.name = name

    def invoke(self, input_data, config=None, **kwargs):
        result = self.agent.invoke(input_data, config=config, **kwargs)
        # Add the agent name to the result
        if isinstance(result, dict) and "messages" in result:
            if result["messages"] and isinstance(result["messages"][-1], AIMessage):
                result["messages"][-1].name = self.name
        return result

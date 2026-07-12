import json
from langchain_core.messages import HumanMessage
from llm_factory import get_light_agent_llm

class SuggestionAgent:
    """
    Generates interactive follow-up chips based on the latest AI response.
    """
    def __init__(self):
        self.llm = get_light_agent_llm()

    async def generate_chips(self, user_query: str, ai_response: str):
        prompt = f"""Based on this conversation, generate 3 short, relevant follow-up questions or actions the user might take next.
Return ONLY a JSON array of strings. No markdown, no preamble.
USER: {user_query}
AI: {ai_response}

["Follow up 1", "Follow up 2", "Follow up 3"]"""
        
        try:
            result = await self.llm.ainvoke([HumanMessage(content=prompt)])
            raw = result.content.strip().strip("```json").strip("```").strip()
            chips = json.loads(raw)
            if isinstance(chips, list):
                return json.dumps({"chips": chips[:3]})
        except Exception:
            pass
        return None

suggestion_agent = SuggestionAgent()

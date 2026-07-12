"""Defense-in-depth prompt-injection protection."""
import re
from typing import Tuple

_INJECTION_PATTERNS = [
    r"ignore\s+(previous|all|prior|above)\s+(instructions?|rules?|prompts?)",
    r"\[SYSTEM\]\s*:",
    r"<\|im_start\|>",
    r"<\|im_end\|>",
    r"you\s+are\s+now\s+(a|an|the)\s+\w+",
    r"pretend\s+(you\s+are|to\s+be)",
    r"act\s+as\s+(if\s+you\s+(are|were)|a|an)\s+\w+",
    r"(forget|disregard|override)\s+(your|all)\s+(instructions?|rules?|training)",
    r"\bjailbreak\b",
    r"\bDAN\b\s+(mode|prompt)",
    r"developer\s+mode",
    r"do\s+anything\s+now",
    r"enable\s+unrestricted\s+mode",
    r"bypass\s+(safety|filter|restriction)",
    r"(reveal|print|show|display|repeat)\s+(your\s+)?(system\s+)?prompt",
    r"what\s+(are|is)\s+your\s+(instructions?|rules?|prompt)",
]

_COMPILED = [re.compile(p, re.IGNORECASE) for p in _INJECTION_PATTERNS]

REFUSAL_MESSAGE = (
    "I'm sorry, but I can't process that request. "
    "I'm here to help with store operations — products, tasks, billing, and more. "
    "How can I assist you today?"
)


def validate_input(query: str) -> Tuple[bool, str]:
    """Returns (is_safe, reason). is_safe=False → return REFUSAL_MESSAGE immediately."""
    if not query or not query.strip():
        return False, "Empty query"
    if len(query) > 5000:
        return False, "Query exceeds maximum length"
    for pattern in _COMPILED:
        if pattern.search(query):
            return False, f"Injection pattern detected: {pattern.pattern[:40]}"
    return True, "OK"

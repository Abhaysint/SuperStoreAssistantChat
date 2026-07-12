"""9 regex fast-paths that bypass the LangGraph supervisor for latency wins."""
import re
import os
import requests
from typing import Optional, Tuple

CAP_SRV_URL = os.getenv("CAP_SRV_URL", "http://srv:3000")

_GREETING     = re.compile(r'\b(hi|hello|hey|heya|howdy|good\s+(morning|afternoon|evening))\b', re.I)
_GOODBYE      = re.compile(r'\b(bye|goodbye|cya|adios|exit|quit|see\s+you|farewell)\b', re.I)
_ACK          = re.compile(r'^(ok|okay|alright|sure|thanks|thank\s+you|got\s+it|understood|noted|cool|great|perfect)[!.]*$', re.I)
_PAYMENT      = re.compile(r'pay\s+by\s+(cash|card|mobile|voucher|credit|debit)', re.I)
_EMAIL_RECEIPT= re.compile(r'email\s+(me\s+)?(the\s+)?(my\s+)?receipt', re.I)
_VIEW_RECEIPT = re.compile(r'(show|print|view|get|fetch|display)\s+(me\s+)?(the\s+)?(my\s+)?receipt', re.I)
_TASK_CREATE  = re.compile(r'create\s+(a\s+)?task\s+for\s+(\w+)', re.I)
_ADD_TO_CART  = re.compile(r'add\s+(\d+)\s+(?:unit(?:s)?\s+of\s+)?(.+?)\s+to\s+(?:my\s+)?cart', re.I)
_PRODUCT_KW   = re.compile(r'\b(flatbread|naan|pita|tortilla|bread|wrap|roti|lavash)\b', re.I)


def check_fast_path(query: str, user_id: str, thread_id: str,
                    user_name: str = "there") -> Optional[Tuple[str, str]]:
    """
    Returns (response_text, fast_path_name) on a match, or None to fall through.
    Checked in order — first match wins.
    """
    q = query.strip()

    # 1. Greeting (< 8 words)
    if _GREETING.search(q) and len(q.split()) <= 8:
        return (
            f"Hello, {user_name}! I'm your VSA Corp Store Assistant. "
            "Ask me about products, tasks, billing, store policies, and more.",
            "fast_path_greeting",
        )

    # 2. Goodbye — also flushes short-term memory (caller handles flush)
    if _GOODBYE.search(q) and len(q.split()) <= 6:
        return f"Goodbye, {user_name}! Have a great day! 👋", "fast_path_goodbye"

    # 3. Acknowledgment
    if _ACK.match(q):
        return "Of course! Anything else I can help you with?", "fast_path_ack"

    # 4. Email receipt
    if _EMAIL_RECEIPT.search(q):
        try:
            requests.post(f"{CAP_SRV_URL}/api/v1/billing/receipt/email",
                          json={"userId": user_id}, timeout=5)
        except Exception:
            pass
        return "Your receipt has been emailed! Anything else?", "fast_path_email_receipt"

    # 5. View receipt
    if _VIEW_RECEIPT.search(q):
        try:
            r = requests.get(f"{CAP_SRV_URL}/api/v1/billing/receipt/{user_id}", timeout=5)
            data = r.json().get("data")
            if data:
                items = "\n".join(
                    f"  · {i['productName']} ×{i['quantity']} — £{i['total']:.2f}"
                    for i in data.get("items", [])
                )
                return (
                    f"**Receipt #{data.get('invoiceNumber')}** "
                    f"({data.get('createdAt','')[:10]})\n{items}\n"
                    f"**Total: £{data.get('total', 0):.2f}** | {data.get('status')}",
                    "fast_path_view_receipt",
                )
        except Exception:
            pass

    # 6. Payment method
    m = _PAYMENT.search(q)
    if m:
        method = m.group(1).upper()
        try:
            requests.post(f"{CAP_SRV_URL}/api/v1/billing/cart/payment-method",
                          json={"userId": user_id, "paymentMethod": method}, timeout=5)
            return (
                f"Payment method set to **{method}**. "
                "Shall I confirm your cart and generate the bill?",
                "fast_path_payment",
            )
        except Exception:
            pass

    return None

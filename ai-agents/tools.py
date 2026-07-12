"""
LangChain @tool wrappers that call the Node.js/Fastify REST API.
"""
import os
import requests
from langchain_core.tools import tool

CAP_SRV_URL = os.getenv("CAP_SRV_URL", "http://localhost:3000")
_REQUEST_TIMEOUT = 30  # seconds

def fetch_tools_response(path: str, payload: dict = None, method: str = "POST") -> dict:
    """Central HTTP helper — calls the Fastify service layer and returns parsed JSON."""
    url = f"{CAP_SRV_URL}{path}"
    try:
        if method.upper() == "POST":
            resp = requests.post(url, json=payload, timeout=_REQUEST_TIMEOUT)
        elif method.upper() == "PATCH":
            resp = requests.patch(url, json=payload, timeout=_REQUEST_TIMEOUT)
        elif method.upper() == "DELETE":
            resp = requests.delete(url, timeout=_REQUEST_TIMEOUT)
        else:
            resp = requests.get(url, params=payload, timeout=_REQUEST_TIMEOUT)
        resp.raise_for_status()
        return resp.json()
    except requests.exceptions.RequestException as e:
        return {"error": str(e), "data": [], "success": False}

# ─── Product & Planogram ──────────────────────────────────────────────────────

@tool
def product_details(query: str, in_stock: bool = True, top: int = 15) -> dict:
    """Fetch product information by name, code, or description (fuzzy/trigram search).
    Returns list of products with code, name, description, price, and stock level.
    Use for ANY query about specific products, availability, or pricing."""
    return fetch_tools_response("/api/v1/products/fuzzy-search",
                                {"query": query, "inStock": in_stock, "top": top})

@tool
def get_planogram(product_code: str, store_code: str = None) -> dict:
    """Retrieve shelf placement and planogram data for a product.
    Returns: segment, shelf number, position, facing count, adjacent products."""
    return fetch_tools_response(f"/api/v1/products/planogram?productCode={product_code}&storeCode={store_code or ''}", method="GET")

@tool
def get_active_promotions(product_code: str = None, store_code: str = None) -> dict:
    """Fetch current active promotions and discounts. Filter by product and/or store."""
    return fetch_tools_response(f"/api/v1/products/promotions?productCode={product_code or ''}&storeCode={store_code or ''}", method="GET")

@tool
def get_stock_levels(store_code: str = None, low_stock_threshold: int = 10) -> dict:
    """Get stock levels across the store. Returns items below the threshold as alerts."""
    return fetch_tools_response(f"/api/v1/analytics/inventory-alerts?storeCode={store_code or ''}&threshold={low_stock_threshold}", method="GET")

# ─── RAG / Knowledge ─────────────────────────────────────────────────────────

@tool
def retrieve_store_knowledge(query: str, top_k: int = 5) -> dict:
    """Semantic search over uploaded store documents (HACCP, policies, handbooks).
    Embeds the query and returns the top_k most relevant document chunks.
    Use for ANY policy, compliance, allergen, or procedure question."""
    return fetch_tools_response("/api/v1/rag/search", {"query": query, "topK": top_k})

# ─── Tasks ───────────────────────────────────────────────────────────────────

@tool
def create_task(title: str, description: str, assigned_to_id: str,
                priority: str = "MEDIUM", due_date: str = None) -> dict:
    """Create a store task. priority: LOW|MEDIUM|HIGH|CRITICAL. due_date: ISO 8601 or null."""
    return fetch_tools_response("/api/v1/tasks", {
        "title": title, "description": description,
        "assignedToId": assigned_to_id,
        "priority": priority, "dueDate": due_date, "isAIGenerated": True,
    })

@tool
def list_tasks(status: str = None, assigned_to_id: str = None) -> dict:
    """List tasks. status filter: PENDING|IN_PROGRESS|COMPLETED|CANCELLED."""
    url = f"/api/v1/tasks?status={status or ''}&assignedToId={assigned_to_id or ''}"
    return fetch_tools_response(url, method="GET")

@tool
def update_task(task_id: str, status: str = None, priority: str = None) -> dict:
    """Update a task's status or priority."""
    return fetch_tools_response(f"/api/v1/tasks/{task_id}/status",
                                {"status": status, "priority": priority},
                                method="PATCH")

# ─── Cart & Billing ──────────────────────────────────────────────────────────

@tool
def add_to_cart(product_code: str, quantity: int,
                unit_price: float, user_id: str) -> dict:
    """Add a product to the user's active cart. Creates cart if none exists."""
    return fetch_tools_response("/api/v1/billing/cart/items", {
        "productCode": product_code, "quantity": quantity,
        "unitPrice": unit_price, "userId": user_id,
    })

@tool
def view_cart(user_id: str) -> dict:
    """View the current contents and totals of a user's active shopping cart."""
    return fetch_tools_response(f"/api/v1/billing/cart?userId={user_id}", method="GET")

@tool
def remove_from_cart(cart_id: str, cart_item_id: str) -> dict:
    """Remove a specific item from the cart by cart item ID."""
    return fetch_tools_response(f"/api/v1/billing/cart/{cart_id}/items/{cart_item_id}", method="DELETE")

@tool
def set_payment_method(user_id: str, cart_id: str, payment_method: str) -> dict:
    """Set the payment method for the user's current cart.
    payment_method: CASH | CARD | MOBILE | VOUCHER"""
    return fetch_tools_response("/api/v1/billing/checkout", {
        "cartId": cart_id, "paymentMethod": payment_method,
    })

@tool
def confirm_cart(user_id: str, cart_id: str, payment_method: str) -> dict:
    """Confirm and check out the cart, generating a Bill. Returns the invoice number."""
    return fetch_tools_response("/api/v1/billing/checkout",
                                {"cartId": cart_id, "paymentMethod": payment_method})

@tool
def get_user_bills(user_id: str, limit: int = 5) -> dict:
    """Retrieve recent bills/invoices for a user with status and totals."""
    return fetch_tools_response("/api/v1/billing/bills", method="GET")

@tool
def get_bill_details(bill_id: str) -> dict:
    """Get full line-item detail for a specific bill."""
    return fetch_tools_response(f"/api/v1/billing/bills/{bill_id}", method="GET")

# ─── Returns ─────────────────────────────────────────────────────────────────

@tool
def create_return(bill_id: str, product_code: str, quantity: int,
                  reason: str, refund_method: str = "ORIGINAL") -> dict:
    """Initiate a product return against a bill.
    reason: DAMAGED|WRONG_ITEM|QUALITY_ISSUE|CHANGED_MIND|EXPIRED"""
    return fetch_tools_response("/api/v1/billing/returns", {
        "billId": bill_id, "productCode": product_code,
        "quantity": quantity, "reason": reason, "refundMethod": refund_method,
    })

@tool
def list_returns(user_id: str) -> dict:
    """List all return requests for a user."""
    return fetch_tools_response(f"/api/v1/billing/returns/{user_id}", method="GET")

# ─── Complaints ───────────────────────────────────────────────────────────────

@tool
def create_complaint(category: str, severity: str,
                     description: str, user_id: str = None) -> dict:
    """Log a complaint. severity: LOW|MEDIUM|HIGH|CRITICAL"""
    return fetch_tools_response("/api/v1/complaints", {
        "category": category, "severity": severity,
        "description": description, "userId": user_id,
    })

@tool
def escalate_complaint(complaint_id: str, reason: str) -> dict:
    """Escalate an existing complaint to management."""
    return fetch_tools_response(f"/api/v1/complaints/{complaint_id}/escalate",
                                {"reason": reason}, method="PATCH")

# ─── Memory ───────────────────────────────────────────────────────────────────

@tool
def get_user_interaction_history(user_id: str, query: str, top_k: int = 5) -> dict:
    """Retrieve semantically relevant long-term memories for personalised responses."""
    return fetch_tools_response("/api/v1/memory/search",
                                {"userId": user_id, "query": query, "topK": top_k})

# ─── Mood / Suggestions ───────────────────────────────────────────────────────

@tool
def get_mood_product_suggestions(mood: str, occasion: str = None,
                                  dietary: str = None) -> dict:
    """Get product suggestions based on mood, occasion, and dietary preferences."""
    return fetch_tools_response("/api/v1/products/mood-suggestions", {
        "mood": mood, "occasion": occasion, "dietary": dietary,
    })

# ─── Analytics ────────────────────────────────────────────────────────────────

@tool
def get_inventory_alerts(store_code: str = None, threshold: int = 10) -> dict:
    """Fetch products with stock below threshold. Returns critical restock alerts."""
    return fetch_tools_response(f"/api/v1/analytics/inventory-alerts?storeCode={store_code or ''}&threshold={threshold}", method="GET")

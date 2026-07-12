"""LRU + TTL cache for first-turn."""
from cachetools import TTLCache

# Cache up to 1000 items, TTL of 1 hour (3600 seconds)
_cache = TTLCache(maxsize=1000, ttl=3600)

def get_cached_response(query: str):
    return _cache.get(query)

def set_cached_response(query: str, response: str):
    _cache[query] = response

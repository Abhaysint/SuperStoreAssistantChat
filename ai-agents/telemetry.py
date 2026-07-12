"""In-memory telemetry store for agent performance metrics."""
from typing import Dict, List

_metrics: Dict[str, List[int]] = {}

def log_latency(agent_name: str, latency_ms: int):
    if agent_name not in _metrics:
        _metrics[agent_name] = []
    _metrics[agent_name].append(latency_ms)
    # Keep last 100 for memory safety
    if len(_metrics[agent_name]) > 100:
        _metrics[agent_name].pop(0)

def get_average_latency(agent_name: str) -> float:
    times = _metrics.get(agent_name, [])
    if not times:
        return 0.0
    return sum(times) / len(times)

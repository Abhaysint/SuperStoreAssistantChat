#!/usr/bin/env bash
# scripts/pull-ollama-models.sh
# Pulls all 4 required models into the Ollama container.
# Run once after `docker compose up -d ollama`.
# Total download: ~12 GB (varies by hardware).

set -euo pipefail

OLLAMA_HOST="${OLLAMA_HOST:-http://localhost:11434}"

echo "==> Waiting for Ollama to be ready..."
until curl -sf "$OLLAMA_HOST/api/tags" > /dev/null; do
    printf "."; sleep 3
done
echo -e "\n==> Ollama is ready!"

MODELS=(
    "qwen2.5:14b"        # Router LLM (~9 GB)     — replaces Claude Sonnet (routing)
    "llama3.1:8b"        # Agent LLM  (~5 GB)     — replaces Claude Sonnet (agents)
    "llama3.2:3b"        # Light LLM  (~2 GB)     — replaces Claude Haiku
    "nomic-embed-text"   # Embed      (~274 MB)   — replaces text-embedding-3-large
)

for MODEL in "${MODELS[@]}"; do
    echo ""
    echo "==> Pulling $MODEL ..."
    curl -sf -X POST "$OLLAMA_HOST/api/pull" \
        -H "Content-Type: application/json" \
        -d "{\"name\": \"$MODEL\", \"stream\": false}" | \
        python3 -c "import sys,json; d=json.load(sys.stdin); print('   Status:', d.get('status','unknown'))"
    echo "==> $MODEL — done!"
done

echo ""
echo "==> All models ready. Disk usage:"
curl -sf "$OLLAMA_HOST/api/tags" | \
    python3 -c "
import sys, json
for m in json.load(sys.stdin).get('models', []):
    print(f\"   {m['name']:<30} {m['size']/1e9:.1f} GB\")
"

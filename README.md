# VSA Corp Store Assistant

Enterprise conversational AI for retail and bakery store operations.

## Architecture

This project is a 4-tier monorepo:
1. **Reverse Proxy:** Nginx 1.27 Alpine
2. **Service Layer (Tier 1):** Node.js 22 + Fastify 5 + Prisma 6
3. **AI Layer (Tier 2):** Python 3.12 + FastAPI + LangGraph
4. **Database (Tier 3):** PostgreSQL 16 + pgvector
5. **LLM Inference:** Ollama (local)

## Local Build & Setup

1. **Environment Setup:**
   ```bash
   cp .env.example .env
   ```

2. **Start Infrastructure:**
   ```bash
   docker compose up -d postgres ollama
   ```

3. **Pull Models:**
   ```bash
   ./scripts/pull-ollama-models.sh
   ```

4. **Database Migration & Seed:**
   ```bash
   cd srv
   npm install
   npx prisma generate
   npx prisma migrate dev --name init
   docker compose exec postgres psql -U vsa_user -d vsa_db -f /docker-entrypoint-initdb.d/create-vector-indexes.sql
   npx prisma db seed
   cd ..
   ```

5. **Start Remaining Services:**
   ```bash
   docker compose up -d srv ai-agents nginx
   ```

-- scripts/init-pgvector.sql
-- Runs once on first container start before any Prisma migrations.

-- Enable the pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Enable pg_trgm for fuzzy product name search (trigram similarity)
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Enable uuid-ossp for UUID generation (Prisma uses gen_random_uuid() but this is defensive)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

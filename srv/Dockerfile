# srv/Dockerfile
# Multi-stage Dockerfile for VSA Corp Fastify service

# ─── Base Node Image ────────────────────────────────────────────────────────
FROM node:22-alpine AS base
WORKDIR /app
COPY package*.json ./

# ─── Development Stage ──────────────────────────────────────────────────────
FROM base AS development
RUN npm install
# Install tsx globally for watch mode if needed, though package.json script has it
RUN npm install -g tsx
COPY prisma ./prisma
RUN npx prisma generate
# In dev, src code is volume-mounted from the host
CMD ["npm", "run", "dev"]

# ─── Builder Stage ──────────────────────────────────────────────────────────
FROM base AS builder
RUN npm install
COPY . .
RUN npx prisma generate
RUN npm run build

# ─── Production Stage ───────────────────────────────────────────────────────
FROM base AS production
ENV NODE_ENV=production
RUN npm install --omit=dev
COPY --from=builder /app/prisma ./prisma
RUN npx prisma generate
COPY --from=builder /app/dist ./dist
# Run without tsx in production
CMD ["npm", "run", "start"]

# syntax=docker/dockerfile:1
# FragPK production image — multi-stage build for EasyPanel / any Docker host.

FROM node:20-slim AS base
# Prisma's query/migration engines need OpenSSL on Debian-based images.
RUN apt-get update -y && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# ---- Dependencies (full, incl. devDependencies needed to build) -----------
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

# ---- Build ------------------------------------------------------------------
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# Prisma only needs a schema-shaped URL to generate the client at build time;
# the real value is supplied as an environment variable at container runtime.
ENV DATABASE_URL="postgresql://user:password@localhost:5432/db"

# NEXT_PUBLIC_* vars are inlined into the client bundle by `next build` itself
# — they must be real values at BUILD time, not just set on the running
# container, or the browser bundle ships `undefined` for them. EasyPanel (or
# `docker build --build-arg ...`) needs to pass these two through.
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY

RUN npx prisma generate
RUN npm run build

# ---- Runtime ------------------------------------------------------------------
FROM base AS runner
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs nextjs

# Fresh production-only install (also brings in the `prisma` CLI + everything
# it needs for `prisma migrate deploy`, correctly resolved by npm itself).
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x ./docker-entrypoint.sh && chown -R nextjs:nodejs /app

USER nextjs

EXPOSE 3000
ENV PORT=3000

ENTRYPOINT ["./docker-entrypoint.sh"]

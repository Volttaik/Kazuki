# WEBCON MD — WhatsApp Bot Framework
# Production container image (Railway-ready)

FROM node:22-bookworm-slim

# Install pnpm
RUN npm install -g pnpm

# ── System packages ──────────────────────────────────────────────────────────
# build-essential/python3: node-gyp toolchain for native modules
#   (better-sqlite3, sharp fallback builds)
# libcairo2-dev/libpango1.0-dev/libjpeg-dev/libgif-dev/librsvg2-dev/
#   libpixman-1-dev/pkg-config: required to build `canvas` (node-canvas)
# ca-certificates/git: needed by npm for fetching/verifying some packages
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    python3 \
    pkg-config \
    libcairo2-dev \
    libpango1.0-dev \
    libjpeg-dev \
    libgif-dev \
    librsvg2-dev \
    libpixman-1-dev \
    ca-certificates \
    git \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install dependencies first so Docker can cache this layer between builds
COPY package.json pnpm-lock.yaml* .npmrc* ./
# We copy scripts/ because postinstall depends on it
COPY scripts/ ./scripts/
RUN pnpm install --prod --frozen-lockfile --config.minimumReleaseAge=0 --config.dangerouslyAllowAllBuilds=true

# Copy the rest of the bot source
COPY . .

# Session credentials (Baileys auth state) and the SQLite database live
# here. Railway does not support the VOLUME instruction in Dockerfiles.
# Mount one Railway Volume at /app/data and another at /app/session (or a
# single volume at /app/data and keep the session in the database).
RUN mkdir -p /app/session /app/data

ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

CMD ["pnpm", "start"]

# WEBCON MD — WhatsApp Bot Framework
# Production container image (Railway-ready)

FROM node:20-bookworm-slim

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
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Copy the rest of the bot source
COPY . .

# Session credentials (Baileys auth state) are persisted here.
# On Railway, attach a volume at this path so pairing survives redeploys.
RUN mkdir -p /app/session
VOLUME ["/app/session"]

ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

CMD ["node", "--no-warnings", "--expose-gc", "--max-old-space-size=1024", "--max-semi-space-size=64", "--experimental-global-webcrypto", "index.js"]

# Unified container for ScopeLens (Next.js frontend + FastAPI backend)
FROM python:3.12-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    SCOPELENS_CHROMIUM_SERVERLESS=1

WORKDIR /app

# Node.js 20 runtime & npm plus Chromium shared libraries for PDF export
COPY --from=node:20-bookworm-slim /usr/local/bin/node /usr/local/bin/node
COPY --from=node:20-bookworm-slim /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -sf /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
    && ln -sf /usr/local/lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx \
    && apt-get update \
    && apt-get install -y --no-install-recommends \
        ca-certificates \
        libasound2 \
        libatk-bridge2.0-0 \
        libatk1.0-0 \
        libcairo2 \
        libcups2 \
        libdrm2 \
        libgbm1 \
        libnss3 \
        libpango-1.0-0 \
        libxcomposite1 \
        libxdamage1 \
        libxfixes3 \
        libxkbcommon0 \
        libxrandr2 \
    && rm -rf /var/lib/apt/lists/*

# Python backend dependencies
COPY requirements.txt .
RUN pip install --upgrade pip && pip install -r requirements.txt

# Next.js frontend dependencies & production build (same-origin API_BASE="")
COPY frontend/package.json frontend/package-lock.json ./frontend/
RUN cd frontend && npm ci --no-audit --no-fund

COPY frontend ./frontend
RUN rm -f frontend/.env frontend/.env.local frontend/.env.development.local frontend/.env.production.local \
    && cd frontend \
    && NODE_ENV=production npm run build

# Backend code and unified container launcher
COPY alembic.ini main.py start_container.py ./
COPY alembic ./alembic
COPY api ./api

EXPOSE 3000

CMD ["python3", "start_container.py"]

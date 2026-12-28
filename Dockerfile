# ==============================================================================
# Stage 1: Build React 19 + Vite frontend
# ==============================================================================
FROM node:20-alpine AS frontend-builder

WORKDIR /frontend

COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ ./
# Leave VITE_API_BASE_URL unset so the SPA calls same-origin '/api/v1'
ARG VITE_API_BASE_URL=""
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN npm run build

# ==============================================================================
# Stage 2: Dynamic FastAPI + Analytics backend serving SPA & API on one port
# ==============================================================================
FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8000 \
    SAMPLE_DATA_DIR=/app/sample_data \
    FRONTEND_DIST_DIR=/app/frontend/dist

WORKDIR /app

# Install minimal system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY backend/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

# Copy backend code, sample datasets, and built frontend assets
COPY backend/app /app/app
COPY sample_data /app/sample_data
COPY --from=frontend-builder /frontend/dist /app/frontend/dist

RUN mkdir -p /app/uploads

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD curl -fsS "http://127.0.0.1:${PORT:-8000}/api/v1/health" || exit 1

# Shell form lets cloud platforms (Render, Railway, Fly.io) inject $PORT dynamically
CMD uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}"


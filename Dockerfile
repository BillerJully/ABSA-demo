# ── Stage 1: build React frontend ──────────────────────────────────────────
FROM node:22-alpine AS frontend
WORKDIR /build
COPY frontend/package.json ./
RUN npm install
COPY frontend/ ./
RUN npm run build

# ── Stage 2: Python backend with uv ─────────────────────────────────────────
FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/

WORKDIR /app
ENV UV_LINK_MODE=copy \
    UV_COMPILE_BYTECODE=1 \
    HF_HOME=/app/.hf

COPY backend/pyproject.toml ./
RUN uv sync --no-dev

COPY backend/main.py ./

# Bake the models into the image so the container starts instantly
RUN uv run python -c "from transformers import pipeline; \
    pipeline('token-classification', model='billerjully/BERT-absa-rest-reviews-ate'); \
    pipeline('text-classification', model='billerjully/BERT-absa-rest-reviews-asc')"

COPY --from=frontend /build/dist ./static

EXPOSE 8000
CMD ["uv", "run", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]

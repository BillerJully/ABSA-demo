# ABSA Demo — анализ отзывов о ресторанах

Демо двух моделей (fine-tune `rubert-tiny2`):

- [billerjully/BERT-absa-rest-reviews-ate](https://huggingface.co/billerjully/BERT-absa-rest-reviews-ate) —
  token classification: находит в русскоязычном отзыве аспектные термины и относит их
  к категориям **Food, Service, Price, Interior, Delivery**.
- [billerjully/BERT-absa-rest-reviews-asc](https://huggingface.co/billerjully/BERT-absa-rest-reviews-asc) —
  sequence classification: определяет общую тональность отзыва
  (**Positive / Negative / Neutral**). Судя по датасету автора
  (`billerjully/ru-absa-restaurant-reviews`, поле `doc_sentiment`), модель обучена на
  тональности всего отзыва, а не отдельных аспектов. Обратите внимание: модель заметно
  смещена в сторону Positive, поэтому в UI показываются вероятности всех трёх классов.

Стек: FastAPI + uv (бэкенд), React + Vite (фронтенд), один Docker-образ.

## Запуск в Docker

```bash
docker compose up --build
```

Открыть http://localhost:8000. Модель скачивается на этапе сборки образа,
поэтому контейнер стартует сразу.

## API

```bash
curl -X POST http://localhost:8000/api/analyze \
  -H 'Content-Type: application/json' \
  -d '{"text": "Паста была превосходной, но официант нас забыл."}'
```

Ответ:

```json
{
  "text": "...",
  "aspects": [
    {"term": "Паста", "category": "Food", "score": 0.99, "start": 0, "end": 5}
  ],
  "sentiment": {
    "label": "Positive",
    "scores": {"Positive": 0.86, "Negative": 0.08, "Neutral": 0.06}
  }
}
```

## Локальная разработка (без Docker)

Бэкенд:

```bash
cd backend
uv sync
uv run uvicorn main:app --reload --port 8000
```

Фронтенд (Vite dev-сервер проксирует `/api` на бэкенд):

```bash
cd frontend
npm install
npm run dev
```

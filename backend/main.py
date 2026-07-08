from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from transformers import pipeline

ATE_MODEL_ID = "billerjully/BERT-absa-rest-reviews-ate"
ASC_MODEL_ID = "billerjully/BERT-absa-rest-reviews-asc"
STATIC_DIR = Path(__file__).parent / "static"

ate_pipeline = None
asc_pipeline = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global ate_pipeline, asc_pipeline
    ate_pipeline = pipeline(
        "token-classification",
        model=ATE_MODEL_ID,
        aggregation_strategy="simple",
    )
    asc_pipeline = pipeline(
        "text-classification",
        model=ASC_MODEL_ID,
        top_k=None,
    )
    yield


app = FastAPI(title="ABSA Restaurant Reviews Demo", lifespan=lifespan)


class AnalyzeRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000)


class Aspect(BaseModel):
    term: str
    category: str
    score: float
    start: int
    end: int


class Sentiment(BaseModel):
    label: str
    scores: dict[str, float]


class AnalyzeResponse(BaseModel):
    text: str
    aspects: list[Aspect]
    sentiment: Sentiment


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "models": {"ate": ATE_MODEL_ID, "asc": ASC_MODEL_ID},
        "loaded": ate_pipeline is not None and asc_pipeline is not None,
    }


@app.post("/api/analyze", response_model=AnalyzeResponse)
def analyze(req: AnalyzeRequest):
    if ate_pipeline is None or asc_pipeline is None:
        raise HTTPException(status_code=503, detail="Models are not loaded yet")

    entities = ate_pipeline(req.text)
    aspects = [
        Aspect(
            term=req.text[e["start"]:e["end"]],
            category=e["entity_group"],
            score=round(float(e["score"]), 4),
            start=int(e["start"]),
            end=int(e["end"]),
        )
        for e in entities
    ]

    sentiment_scores = asc_pipeline(req.text)[0]
    scores = {s["label"]: round(float(s["score"]), 4) for s in sentiment_scores}
    sentiment = Sentiment(label=max(scores, key=scores.get), scores=scores)

    return AnalyzeResponse(text=req.text, aspects=aspects, sentiment=sentiment)


if STATIC_DIR.is_dir():
    app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="static")

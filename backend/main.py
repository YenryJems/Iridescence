"""FastAPI application entrypoint for DS2 EcoPulse."""

from __future__ import annotations

from typing import Any, Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

from backend.agent.orchestrator import (
    SUPPORTED_LANGUAGES,
    SUPPORTED_PERSONAS,
    EcoPulseOrchestrator,
)
from backend.config.settings import load_datasets, settings

app = FastAPI(
    title="DS2 EcoPulse API",
    description=(
        "Config-driven AI insights layer over DS2 Inter-Data Space Technology "
        "(IDT) connector telemetry."
    ),
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

orchestrator = EcoPulseOrchestrator()


class ChatHistoryItem(BaseModel):
    """A single prior turn in a chat conversation."""

    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=16000)


class ChatRequest(BaseModel):
    """Request payload for POST /api/chat."""

    message: str = Field(..., min_length=1, max_length=4000)
    language: Literal["en", "el", "sl", "ro"] = "en"
    persona: Literal["field_operator", "city_officer", "analyst"] = "field_operator"
    history: list[ChatHistoryItem] | None = None

    @field_validator("message")
    @classmethod
    def _strip_message(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("message must not be empty")
        return cleaned

    @field_validator("language", mode="before")
    @classmethod
    def _normalize_lang(cls, value: Any) -> Any:
        if isinstance(value, str):
            return value.strip().lower()
        return value

    @field_validator("persona", mode="before")
    @classmethod
    def _normalize_persona(cls, value: Any) -> Any:
        if isinstance(value, str):
            return value.strip().lower()
        return value


class ChatResponse(BaseModel):
    """Response payload for POST /api/chat."""

    reply: str
    language: str
    persona: str
    mode: Literal["gemini", "mock_agent"]
    tool_trace: list[dict[str, Any]]


@app.get("/api/health")
async def health() -> dict[str, Any]:
    """Return service health, execution mode, and live dataset registry count."""
    datasets = load_datasets()
    return {
        "status": "ok",
        "service": "DS2 EcoPulse",
        "use_mock_data": settings.USE_MOCK_DATA,
        "llm_configured": settings.is_llm_configured(),
        "dataset_count": len(datasets),
        "supported_languages": list(SUPPORTED_LANGUAGES),
        "supported_personas": list(SUPPORTED_PERSONAS),
    }


@app.get("/api/datasets")
async def list_datasets() -> dict[str, Any]:
    """Return all datasets currently registered in backend/config/datasets.json."""
    datasets = load_datasets()
    return {
        "datasets": datasets,
        "count": len(datasets),
        "use_mock_data": settings.USE_MOCK_DATA,
    }


@app.post("/api/chat", response_model=ChatResponse)
async def chat(request: ChatRequest) -> ChatResponse:
    """Process a natural-language telemetry query with dynamic DS2 tools."""
    history_dicts = (
        [item.model_dump() for item in request.history]
        if request.history
        else None
    )
    result = await orchestrator.run_chat(
        message=request.message,
        language=request.language,
        persona=request.persona,
        history=history_dicts,
    )
    return ChatResponse(**result)


if settings.FRONTEND_DIST_DIR.is_dir():
    _assets_dir = settings.FRONTEND_DIST_DIR / "assets"
    if _assets_dir.is_dir():
        app.mount(
            "/assets",
            StaticFiles(directory=str(_assets_dir)),
            name="frontend-assets",
        )

    @app.get("/{full_path:path}", include_in_schema=False)
    async def serve_spa(full_path: str) -> FileResponse:
        """Serve built frontend static assets and SPA index.html fallback."""
        if full_path == "api" or full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not Found")

        dist_root = settings.FRONTEND_DIST_DIR.resolve()
        if full_path:
            candidate = (dist_root / full_path).resolve()
            try:
                candidate.relative_to(dist_root)
            except ValueError as exc:
                raise HTTPException(status_code=404, detail="Not Found") from exc
            if candidate.is_file():
                return FileResponse(candidate)

        index_file = dist_root / "index.html"
        if index_file.is_file():
            return FileResponse(index_file)

        raise HTTPException(status_code=404, detail="Frontend build not found")

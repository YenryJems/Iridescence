"""FastAPI application entrypoint for DS2 EcoPulse."""

from __future__ import annotations

import json
import os
import re
from typing import Any, Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

from backend.agent.orchestrator import (
    SUPPORTED_LANGUAGES,
    SUPPORTED_PERSONAS,
    EcoPulseOrchestrator,
)
from backend.agent.tools import fetch_dataset
from backend.config.settings import load_datasets, settings
from backend.services.map_layers import get_map_layer_fields

app = FastAPI(
    title="Iridescence Precision Agriculture API",
    description=(
        "Config-driven Precision Agriculture AI Decision Copilot over DS2 "
        "Inter-Data Space Technology (IDT) Local Catalog offers."
    ),
    version="1.1.0",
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
    persona: Literal[
        "general",
        "farmer",
        "agronomist",
        "regional_officer",
        "field_operator",
        "city_officer",
        "analyst",
    ] = "general"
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
    visuals: dict[str, Any] | None = None
    action_checklist: list[dict[str, str]] = Field(default_factory=list)
    follow_up_prompts: list[str] = Field(default_factory=list)
    tool_trace: list[dict[str, Any]]


@app.get("/api/health")
async def health() -> dict[str, Any]:
    """Return service health, execution mode, and live dataset registry count."""
    datasets = load_datasets()
    return {
        "status": "ok",
        "service": "Iridescence",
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


class CreateDatasetRequest(BaseModel):
    """Request payload for dynamically registering a new DS2 dataset via POST /api/datasets."""

    name: str = Field(..., min_length=2, max_length=160)
    region: str = Field(default="Greece", max_length=160)
    domain: str = Field(default="agriculture", max_length=60)
    endpoint_url: str = Field(..., min_length=8, max_length=500)
    agreement_id: str = Field(default="", max_length=200)
    auth_token: str = Field(default="", max_length=4000)
    description: str = Field(default="", max_length=1000)
    dataset_type: Literal["live", "historical"] = "live"
    pagination_style: Literal["limit_offset", "page_size"] = "page_size"


@app.post("/api/datasets")
async def add_dataset(payload: CreateDatasetRequest) -> dict[str, Any]:
    """Dynamically register a new DS2 dataset in backend/config/datasets.json."""
    slug = re.sub(r"[^a-z0-9]+", "_", payload.name.strip().lower()).strip("_")
    if not slug:
        raise HTTPException(status_code=400, detail="Dataset name must include letters or digits.")

    path = settings.DATASETS_PATH
    try:
        raw = json.loads(path.read_text(encoding="utf-8")) if path.is_file() else {"datasets": []}
    except (OSError, json.JSONDecodeError) as exc:
        raise HTTPException(status_code=500, detail=f"Failed to read datasets.json: {exc}") from exc

    existing = raw.get("datasets", []) if isinstance(raw, dict) else []
    if not isinstance(existing, list):
        existing = []

    ds_id = slug
    suffix = 2
    existing_ids = {str(d.get("id", "")).lower() for d in existing if isinstance(d, dict)}
    while ds_id.lower() in existing_ids:
        ds_id = f"{slug}_{suffix}"
        suffix += 1

    env_var_name = f"DS2_TOKEN_{ds_id.upper()}"
    if payload.auth_token.strip():
        # Store runtime token in process env only — NEVER persist secrets into datasets.json
        os.environ[env_var_name] = payload.auth_token.strip()

    new_entry: dict[str, Any] = {
        "id": ds_id,
        "name": payload.name.strip(),
        "region": payload.region.strip() or "Greece",
        "region_centroid": [39.639, 22.419],
        "domain": payload.domain.strip().lower() or "agriculture",
        "dataset_type": payload.dataset_type,
        "endpoint_url": payload.endpoint_url.strip(),
        "endpoint_path": "/api/public",
        "agreement_id": payload.agreement_id.strip(),
        "auth_token_env": env_var_name if payload.auth_token.strip() else "",
        "pagination_style": payload.pagination_style,
        "default_query_params": (
            {"limit": 100, "offset": 0}
            if payload.pagination_style == "limit_offset"
            else {"page": 1, "pageSize": 100}
        ),
        "description": payload.description.strip(),
        "is_placeholder": False,
    }

    existing.append(new_entry)
    raw["datasets"] = existing
    try:
        path.write_text(json.dumps(raw, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    except OSError as exc:
        raise HTTPException(status_code=500, detail=f"Failed to write datasets.json: {exc}") from exc

    return {"status": "ok", "dataset": new_entry, "count": len(existing)}


@app.get("/api/datasets/{dataset_id}/inspect")
async def inspect_dataset(
    dataset_id: str,
    page: int | None = Query(default=None, ge=1),
    pageSize: int | None = Query(default=None, ge=1, le=500),
    fromTime: str | None = Query(default=None),
    toTime: str | None = Query(default=None),
) -> dict[str, Any]:
    """Inspect and normalize a single registered dataset with optional pagination/time filters."""
    tool_trace: list[dict[str, Any]] = []
    result = await fetch_dataset(
        dataset_id=dataset_id,
        tool_trace=tool_trace,
        page=page,
        page_size=pageSize,
        from_time=fromTime,
        to_time=toTime,
    )
    if result.get("status") != "ok":
        raise HTTPException(
            status_code=404 if "not found" in str(result.get("error", "")).lower() else 502,
            detail=result.get("error", "Unable to inspect dataset."),
        )
    return {
        **result,
        "tool_trace": tool_trace,
    }


@app.get("/api/map/fields")
async def map_fields(
    layer: str = Query(default="water_status"),
    prefecture: list[str] | None = Query(default=None),
    crop: list[str] | None = Query(default=None),
    status: list[str] | None = Query(default=None),
    time_window: str = Query(default="24h"),
    year: int | None = Query(default=None, ge=2020, le=2026),
    search: str = Query(default=""),
) -> dict[str, Any]:
    """Return lazily loaded, farmer-readable field markers for the interactive map filter panel."""
    return await get_map_layer_fields(
        layer=layer,
        prefectures=prefecture,
        crops=crop,
        statuses=status,
        time_window=time_window,
        year=year,
        search=search,
    )


class TranslateRequest(BaseModel):
    """Request payload for POST /api/translate."""

    texts: list[str] = Field(..., min_length=1, max_length=40)
    target_language: str = Field(default="en")


@app.post("/api/translate")
async def translate(request: TranslateRequest) -> dict[str, Any]:
    """Translate existing chat messages when the user switches UI language."""
    translated = await orchestrator.translate_texts(
        texts=request.texts,
        target_language=request.target_language,
    )
    return {
        "language": request.target_language,
        "translations": translated,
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

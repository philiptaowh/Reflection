from contextlib import asynccontextmanager
import re
import uuid

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.cognitions import router as cognitions_router
from app.api.logs import router as logs_router
from app.api.search import router as search_router
from app.api.client_errors import router as client_errors_router
from app.config import settings
from app.db import Base, engine
from app.exceptions import DomainError
from app.utils.logging_config import get_logger, setup_logging
from app.utils.request_context import request_id_var

setup_logging()
log = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    Base.metadata.create_all(bind=engine)
    log.info("Reflections API started, db=%s", settings.DB_PATH)
    yield
    # Shutdown (no-op for now)


app = FastAPI(title="Reflections API", docs_url="/docs", lifespan=lifespan)

# CORS — allow Vite dev server
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in settings.CORS_ORIGINS.split(",") if origin.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(cognitions_router)
app.include_router(logs_router)
app.include_router(search_router)
app.include_router(client_errors_router)

# Dev-only: reset DB endpoint
if settings.APP_ENV == "test":
    from app.api.dev import router as dev_router
    app.include_router(dev_router)


@app.get("/api/v1/healthz")
def healthz():
    return {"code": 0, "data": {"ok": True}}


@app.middleware("http")
async def request_context_middleware(request: Request, call_next):
    candidate = request.headers.get("X-Request-ID", "")[:128]
    request_id = candidate if re.fullmatch(r"[A-Za-z0-9._:-]+", candidate) else str(uuid.uuid4())
    token = request_id_var.set(request_id)
    request.state.request_id = request_id
    try:
        response = await call_next(request)
        response.headers["X-Request-ID"] = request_id
        if response.status_code >= 400:
            log.warning("HTTP error at %s %s status=%s", request.method, request.url.path, response.status_code)
        return response
    finally:
        request_id_var.reset(token)


# --- Exception Handlers ---

@app.exception_handler(DomainError)
async def domain_error_handler(request: Request, exc: DomainError):
    log.warning(
        "Domain error at %s %s: %s (code=%s)",
        request.method, request.url.path, exc, exc.code,
    )
    return JSONResponse(
        status_code=exc.http_status,
        content={"code": exc.code, "message": str(exc), "request_id": request.state.request_id},
    )


@app.exception_handler(RequestValidationError)
async def request_validation_error_handler(request: Request, exc: RequestValidationError):
    summary = [{"loc": list(item["loc"]), "type": item["type"]} for item in exc.errors()[:20]]
    log.warning("Request validation error at %s %s errors=%s", request.method, request.url.path, summary)
    return JSONResponse(
        status_code=422,
        content={"code": 42200, "message": "Request validation failed",
                 "request_id": request.state.request_id, "errors": summary},
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    log.exception(
        "Unhandled exception at %s %s",
        request.method, request.url.path,
    )
    return JSONResponse(
        status_code=500,
        content={"code": 50000, "message": "Internal server error", "request_id": request.state.request_id},
    )

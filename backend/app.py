"""FastAPI application factory for the Sentiment Analysis for Product Reviews API.

Run (dev):   python app.py             -> http://127.0.0.1:5000   (interactive docs at /docs)
Run (prod):  uvicorn app:create_app --factory --host 0.0.0.0 --port 5000
"""
import logging
import os
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

import model_service
from config import Settings
from db import init_db, open_connection
from routers import admin, analytics, analyze, auth, products, reviews
from security import ApiError, RateLimiter

log = logging.getLogger("sentiscope")


def _error(message, status, fields=None):
    body = {"error": message}
    if fields:
        body["fields"] = fields
    return JSONResponse(body, status_code=status)


def create_app(overrides=None) -> FastAPI:
    settings = Settings(overrides)
    logging.basicConfig(level=logging.INFO)
    if settings.ENV == "production" and settings.SECRET_KEY.startswith("dev-only"):
        raise RuntimeError("Set a strong SECRET_KEY when APP_ENV=production")

    init_db(settings)
    model_service.warm_up(settings)

    app = FastAPI(
        title="SentiScope API",
        version="2.0.0",
        description="Sentiment analysis for product reviews: JWT auth, MySQL storage, analytics and admin tools.",
    )
    app.state.settings = settings
    app.state.limiter = RateLimiter(settings.RATELIMIT_ENABLED)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )
    for module in (auth, analyze, products, reviews, analytics, admin):
        app.include_router(module.router)

    # ------------------------------------------------------------ health
    @app.get("/api/health", tags=["system"])
    def health():
        try:
            conn = open_connection(settings)
            conn.one("SELECT 1 AS ok")
            conn.close()
            db_ok = True
        except Exception:
            log.exception("health check failed")
            db_ok = False
        return JSONResponse({"status": "ok" if db_ok else "degraded", "database": settings.DB_BACKEND, "db_ok": db_ok},
                            status_code=200 if db_ok else 503)

    # ------------------------------------------------------------ errors (same JSON shape the React app expects)
    @app.exception_handler(ApiError)
    async def api_error(_: Request, e: ApiError):
        return _error(e.message, e.status, e.fields)

    @app.exception_handler(RequestValidationError)
    async def validation_error(_: Request, e: RequestValidationError):
        fields = {}
        for err in e.errors():
            loc = [str(p) for p in err.get("loc", ()) if p != "body"]
            if len(loc) > 1 or (loc and loc[0] not in ("query", "path", "header")):
                fields[loc[-1]] = err.get("msg", "Invalid value")
        if fields:
            return _error("Please fix the highlighted fields", 422, fields)
        return _error("Invalid request", 422)

    @app.exception_handler(StarletteHTTPException)
    async def http_error(_: Request, e: StarletteHTTPException):
        return _error(str(e.detail), e.status_code)

    @app.exception_handler(Exception)
    async def unhandled(_: Request, e: Exception):
        log.exception("Unhandled error")
        return _error("Internal server error", 500)

    # ------------------------------------------------------------ optionally serve the built React app (registered last)
    dist = Path(settings.FRONTEND_DIST)

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str):
        if path.startswith("api/"):
            return _error("Not found", 404)
        if not dist.is_dir():
            return JSONResponse({"message": "API is running. Interactive docs at /docs. Build the frontend "
                                            "(npm run build) to serve it here, or run the Vite dev server."})
        candidate = (dist / path).resolve()
        if path and candidate.is_file() and dist.resolve() in candidate.parents:
            return FileResponse(candidate)
        return FileResponse(dist / "index.html")

    return app


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app:create_app", factory=True, host="0.0.0.0", port=int(os.getenv("PORT", "5000")),
                reload=os.getenv("APP_ENV", "development") != "production")

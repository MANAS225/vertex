from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import get_settings
from app.db import init_db
from app.logging_utils import get_logger, setup_logging
from app.routers import ask, health, meetings, shared, ws

settings = get_settings()
setup_logging(settings.log_level)
logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    _ = app
    await init_db()
    logger.info("Backend started")
    try:
        yield
    finally:
        logger.info("Shutting down backend")
        await ws.shutdown_active_sessions()


app = FastAPI(title=settings.app_name, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(meetings.router)
app.include_router(shared.router)
app.include_router(ask.router)
app.include_router(ws.router)

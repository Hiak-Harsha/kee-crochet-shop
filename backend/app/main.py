import os
import uuid
import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.core.database import engine
from app.core.rate_limiter import RateLimitingMiddleware
from app.api.routes import auth, products, cart, orders, ai, admin

# Setup logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s (%(filename)s:%(lineno)d): %(message)s"
)
logger = logging.getLogger("keecrochet")

# Ensure static uploads directory is created before static files are mounted at import time
os.makedirs("static/uploads", exist_ok=True)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info(f"Starting {settings.PROJECT_NAME} in '{settings.ENVIRONMENT}' environment...")
    
    # Validate production configuration fail-fast
    settings.validate_production_configuration()

    # Ensure database schema is created/verified regardless of deployment platform
    try:
        from app.core.database import Base
        import app.models  # Ensures all models are registered
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        logger.info("Database schema tables verified/created successfully.")
    except Exception as e:
        logger.error(f"Failed to initialize database tables: {e}")

    # Seed initial categories, products, coupons, and policies if empty
    from app.core.seed import seed_data
    from app.core.database import async_session
    async with async_session() as session:
        try:
            await seed_data(session)
        except Exception as e:
            logger.error(f"Failed to seed database: {e}")

    # Periodic background cleanup for expired 15-minute inventory reservations
    async def _release_expired_loop():
        from app.services.inventory_service import InventoryService
        while True:
            try:
                await asyncio.sleep(300)  # every 5 minutes
                async with async_session() as cleanup_session:
                    released = await InventoryService.release_expired_reservations(cleanup_session)
                    if released:
                        logger.info(f"Released {released} expired inventory reservation(s).")
            except asyncio.CancelledError:
                break
            except Exception as exc:
                logger.warning(f"Expired reservation cleanup skipped: {exc}")

    cleanup_task = asyncio.create_task(_release_expired_loop())

    yield
    cleanup_task.cancel()
    try:
        await cleanup_task
    except asyncio.CancelledError:
        pass
    logger.info("Shutting down database connection...")
    await engine.dispose()


is_prod = settings.ENVIRONMENT == "production"
app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Production-Ready AI E-Commerce Platform for Kee Crochet",
    version="2.0.0",
    lifespan=lifespan,
    docs_url=None if is_prod else "/docs",
    redoc_url=None if is_prod else "/redoc",
    openapi_url=None if is_prod else "/openapi.json",
)

# Request ID and Security Headers Middleware
@app.middleware("http")
async def security_and_request_id_middleware(request: Request, call_next):
    request_id = request.headers.get("x-request-id", str(uuid.uuid4()))
    request.state.request_id = request_id
    
    response = await call_next(request)
    
    response.headers["X-Request-ID"] = request_id
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Content-Security-Policy"] = "frame-ancestors 'none'"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    if is_prod:
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains; preload"
        
    return response


# CORS configuration: explicit origins + scoped Kee Crochet Vercel preview regex
allowed_origins = settings.get_allowed_origins()
origin_regex = r"https://kee-crochet.*\.vercel\.app"

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=origin_regex,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=["X-Request-ID", "Content-Disposition"],
)

# Rate Limiting Middleware for sensitive auth, order, and AI endpoints
app.add_middleware(
    RateLimitingMiddleware,
    limit_sec=60,
    max_requests=25
)

# Mount Static Files for product image uploads (fallback in dev/local)
app.mount("/static", StaticFiles(directory="static"), name="static")


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """Ensure unhandled errors retain valid CORS headers so browsers receive meaningful errors."""
    logger.error(f"Unhandled server error on {request.method} {request.url.path}: {exc}", exc_info=True)
    origin = request.headers.get("origin")
    error_detail = str(exc) if settings.ENVIRONMENT != "production" else "Internal server error occurred."
    response = JSONResponse(
        status_code=500,
        content={"detail": error_detail, "error_type": type(exc).__name__},
    )
    if origin and (
        origin in allowed_origins
        or (origin.startswith("https://kee-crochet") and origin.endswith(".vercel.app"))
    ):
        response.headers["Access-Control-Allow-Origin"] = origin
        response.headers["Access-Control-Allow-Credentials"] = "true"
        response.headers["Access-Control-Allow-Headers"] = "*"
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, PATCH, DELETE, OPTIONS"
    return response


# Register API Routers
app.include_router(auth.router, prefix="/api")
app.include_router(products.router, prefix="/api")
app.include_router(cart.router, prefix="/api")
app.include_router(orders.router, prefix="/api")
app.include_router(ai.router, prefix="/api")
app.include_router(admin.router, prefix="/api")


@app.get("/api/diagnostic")
async def diagnostic(request: Request):
    """Quick diagnostic endpoint verifying database connectivity and catalog count."""
    from app.models.product import Product, Category
    from sqlalchemy import select, func
    from app.core.database import async_session

    db_info = {"status": "connected", "categories": 0, "products": 0, "error": None}
    try:
        async with async_session() as session:
            cat_count = await session.scalar(select(func.count(Category.id)))
            prod_count = await session.scalar(select(func.count(Product.id)))
            db_info["categories"] = cat_count or 0
            db_info["products"] = prod_count or 0
    except Exception as e:
        db_info["status"] = "error"
        db_info["error"] = str(e) if settings.ENVIRONMENT != "production" else "Database connection error"

    return {
        "status": "online",
        "version": "2.0.1",
        "environment": settings.ENVIRONMENT,
        "database": db_info,
        "cors_origin_received": request.headers.get("origin"),
    }


@app.get("/")
async def root():
    return {
        "status": "healthy",
        "app_name": settings.PROJECT_NAME,
        "environment": settings.ENVIRONMENT,
        "version": "2.0.1",
    }


@app.get("/health")
async def health_check():
    return {
        "status": "ok",
        "environment": settings.ENVIRONMENT,
    }


@app.get("/health/live")
async def health_live():
    """Liveness probe to check if the HTTP service process is running."""
    return {"status": "alive"}


@app.get("/health/ready")
async def health_ready():
    """Readiness probe verifying operational status of essential backing dependencies (DB)."""
    from sqlalchemy import text
    from app.core.database import async_session

    db_healthy = False
    try:
        async with async_session() as session:
            res = await session.execute(text("SELECT 1"))
            if res.scalar() == 1:
                db_healthy = True
    except Exception as e:
        logger.error(f"Health check DB probe failure: {e}")

    if not db_healthy:
        raise HTTPException(
            status_code=503,
            detail={"status": "unready", "database": "disconnected"}
        )

    return {
        "status": "ready",
        "database": "connected",
        "environment": settings.ENVIRONMENT,
    }

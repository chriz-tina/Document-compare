from fastapi import APIRouter
from config import settings
from models.schemas import HealthResponse
from services.ai_service import is_ai_configured

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    return HealthResponse(
        status="ok",
        ai_configured=is_ai_configured(),
        ai_model=settings.AI_MODEL,
        tesseract_available=bool(settings.detect_tesseract()),
        libreoffice_available=bool(settings.detect_libreoffice()),
        max_file_size_mb=settings.MAX_FILE_SIZE_MB,
        max_documents=settings.MAX_DOCUMENTS_PER_CONVERSATION,
    )

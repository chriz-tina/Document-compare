import os
import shutil
from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent
STORAGE_DIR = BASE_DIR / "storage"
UPLOADS_DIR = STORAGE_DIR / "uploads"
DB_PATH = STORAGE_DIR / "axis_compare.db"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    AI_PROVIDER: str = "openai_compatible"
    AI_API_KEY: str = ""
    AI_BASE_URL: str = "https://api.openai.com/v1"
    AI_MODEL: str = "gpt-4o-mini"

    TESSERACT_CMD: str = ""
    LIBREOFFICE_CMD: str = ""

    MAX_FILE_SIZE_MB: int = 25
    MAX_DOCUMENTS_PER_CONVERSATION: int = 3
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def max_file_size_bytes(self) -> int:
        return self.MAX_FILE_SIZE_MB * 1024 * 1024

    def detect_tesseract(self) -> str:
        if self.TESSERACT_CMD and Path(self.TESSERACT_CMD).exists():
            return self.TESSERACT_CMD
        found = shutil.which("tesseract")
        if found:
            return found
        win_default = Path(r"C:\Program Files\Tesseract-OCR\tesseract.exe")
        return str(win_default) if win_default.exists() else ""

    def detect_libreoffice(self) -> str:
        if self.LIBREOFFICE_CMD and Path(self.LIBREOFFICE_CMD).exists():
            return self.LIBREOFFICE_CMD
        found = shutil.which("soffice") or shutil.which("libreoffice")
        if found:
            return found
        win_default = Path(r"C:\Program Files\LibreOffice\program\soffice.exe")
        return str(win_default) if win_default.exists() else ""


settings = Settings()
STORAGE_DIR.mkdir(parents=True, exist_ok=True)
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)

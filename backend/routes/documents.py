import json
import re
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, File, Form, HTTPException, Query, Response, UploadFile

from config import UPLOADS_DIR, settings
from database import get_db
from models.schemas import DocumentDetail, DocumentMetadata, SlotType, TextBlock
from services.document_extractor import extract_document
from services.document_renderer import render_pdf_page_png

router = APIRouter(prefix="/api/conversations/{conversation_id}/documents", tags=["documents"])

SLOT_LABELS = {
    "A": "Original",
    "B": "Revised",
    "C": "Latest",
}
ALLOWED_EXTENSIONS = {".pdf", ".docx"}


def _safe_filename(original: str) -> str:
    base = Path(original).name
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", base)
    return cleaned or "document"


def _validate_conversation(conversation_id: str) -> None:
    with get_db() as conn:
        row = conn.execute("SELECT id FROM conversations WHERE id = ?", (conversation_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Conversation not found.")


@router.post("", response_model=DocumentDetail, status_code=201)
async def upload_document(
    conversation_id: str,
    file: UploadFile = File(...),
    slot: Optional[SlotType] = Form(default=None),
) -> DocumentDetail:
    _validate_conversation(conversation_id)

    if not file.filename:
        raise HTTPException(status_code=400, detail="Missing filename.")

    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Only PDF and DOCX files are supported.",
        )

    file_type = ext.lstrip(".")
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="The uploaded file is empty (0 bytes).")

    if len(content) > settings.max_file_size_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds the maximum allowed size of {settings.MAX_FILE_SIZE_MB} MB.",
        )

    with get_db() as conn:
        existing_rows = conn.execute(
            "SELECT id, slot, file_path FROM documents WHERE conversation_id = ?",
            (conversation_id,),
        ).fetchall()

    existing_by_slot = {r["slot"]: r for r in existing_rows}

    if slot is None:
        # Pick first free slot A, B, C
        for candidate in ("A", "B", "C"):
            if candidate not in existing_by_slot:
                slot = candidate
                break
        if slot is None:
            raise HTTPException(
                status_code=400,
                detail="Maximum of 3 documents per conversation reached. Remove or replace an existing document.",
            )

    conv_dir = (UPLOADS_DIR / conversation_id).resolve()
    conv_dir.mkdir(parents=True, exist_ok=True)

    doc_id = str(uuid.uuid4())
    safe_name = f"{slot}_{doc_id[:8]}_{_safe_filename(file.filename)}"
    target_path = (conv_dir / safe_name).resolve()

    if conv_dir not in target_path.parents:
        raise HTTPException(status_code=400, detail="Invalid file path.")

    target_path.write_bytes(content)

    try:
        extracted = extract_document(target_path, file_type)
    except ValueError as exc:
        target_path.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        target_path.unlink(missing_ok=True)
        raise HTTPException(status_code=500, detail=f"Failed to process document: {exc}") from exc

    now = datetime.now(timezone.utc).isoformat()
    version_label = SLOT_LABELS[slot]

    # Remove old file if replacing an existing slot
    old_row = existing_by_slot.get(slot)
    if old_row:
        old_path = Path(old_row["file_path"])
        old_path.unlink(missing_ok=True)

    with get_db() as conn:
        if old_row:
            conn.execute("DELETE FROM documents WHERE id = ?", (old_row["id"],))
        conn.execute(
            """
            INSERT INTO documents (
                id, conversation_id, slot, version_label, original_filename,
                stored_filename, file_path, file_type, file_size, page_count,
                page_count_reliable, extraction_method, warnings_json,
                extracted_json, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                doc_id,
                conversation_id,
                slot,
                version_label,
                Path(file.filename).name,
                safe_name,
                str(target_path),
                file_type,
                len(content),
                extracted["page_count"],
                int(extracted["page_count_reliable"]),
                extracted["extraction_method"],
                json.dumps(extracted["warnings"]),
                json.dumps(
                    {
                        "blocks": extracted["blocks"],
                        "full_text": extracted["full_text"],
                        "html_preview": extracted["html_preview"],
                    }
                ),
                now,
                now,
            ),
        )
        # Clear stale comparison results when documents change
        conn.execute("DELETE FROM comparison_results WHERE conversation_id = ?", (conversation_id,))
        conn.execute("UPDATE conversations SET updated_at = ? WHERE id = ?", (now, conversation_id))

    return DocumentDetail(
        id=doc_id,
        conversation_id=conversation_id,
        slot=slot,
        version_label=version_label,
        original_filename=Path(file.filename).name,
        file_type=file_type,
        file_size=len(content),
        page_count=extracted["page_count"],
        page_count_reliable=extracted["page_count_reliable"],
        extraction_method=extracted["extraction_method"],
        warnings=extracted["warnings"],
        created_at=now,
        updated_at=now,
        blocks=[TextBlock(**b) for b in extracted["blocks"]],
        full_text=extracted["full_text"],
        html_preview=extracted["html_preview"],
    )


@router.get("", response_model=List[DocumentMetadata])
def list_documents(conversation_id: str) -> List[DocumentMetadata]:
    _validate_conversation(conversation_id)
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM documents WHERE conversation_id = ? ORDER BY slot ASC",
            (conversation_id,),
        ).fetchall()
    return [
        DocumentMetadata(
            id=r["id"],
            conversation_id=r["conversation_id"],
            slot=r["slot"],
            version_label=r["version_label"],
            original_filename=r["original_filename"],
            file_type=r["file_type"],
            file_size=r["file_size"],
            page_count=r["page_count"],
            page_count_reliable=bool(r["page_count_reliable"]),
            extraction_method=r["extraction_method"],
            warnings=json.loads(r["warnings_json"]),
            created_at=r["created_at"],
            updated_at=r["updated_at"],
        )
        for r in rows
    ]


@router.get("/{document_id}", response_model=DocumentDetail)
def get_document(conversation_id: str, document_id: str) -> DocumentDetail:
    with get_db() as conn:
        r = conn.execute(
            "SELECT * FROM documents WHERE id = ? AND conversation_id = ?",
            (document_id, conversation_id),
        ).fetchone()
    if not r:
        raise HTTPException(status_code=404, detail="Document not found.")

    extracted = json.loads(r["extracted_json"])
    return DocumentDetail(
        id=r["id"],
        conversation_id=r["conversation_id"],
        slot=r["slot"],
        version_label=r["version_label"],
        original_filename=r["original_filename"],
        file_type=r["file_type"],
        file_size=r["file_size"],
        page_count=r["page_count"],
        page_count_reliable=bool(r["page_count_reliable"]),
        extraction_method=r["extraction_method"],
        warnings=json.loads(r["warnings_json"]),
        created_at=r["created_at"],
        updated_at=r["updated_at"],
        blocks=[TextBlock(**b) for b in extracted.get("blocks", [])],
        full_text=extracted.get("full_text", ""),
        html_preview=extracted.get("html_preview"),
    )


@router.get("/{document_id}/pages/{page_num}")
def get_document_page_image(
    conversation_id: str,
    document_id: str,
    page_num: int,
    zoom: float = Query(default=1.5, ge=0.5, le=3.0),
) -> Response:
    with get_db() as conn:
        r = conn.execute(
            "SELECT file_path, file_type FROM documents WHERE id = ? AND conversation_id = ?",
            (document_id, conversation_id),
        ).fetchone()
    if not r:
        raise HTTPException(status_code=404, detail="Document not found.")
    if r["file_type"] != "pdf":
        raise HTTPException(status_code=400, detail="Page image rendering is only available for PDF files.")

    file_path = Path(r["file_path"])
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Document file is missing from storage.")

    try:
        png_bytes = render_pdf_page_png(file_path, page_num, zoom=zoom)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return Response(content=png_bytes, media_type="image/png")


@router.delete("/{document_id}", status_code=204)
def delete_document(conversation_id: str, document_id: str) -> None:
    with get_db() as conn:
        r = conn.execute(
            "SELECT id, file_path FROM documents WHERE id = ? AND conversation_id = ?",
            (document_id, conversation_id),
        ).fetchone()
        if not r:
            raise HTTPException(status_code=404, detail="Document not found.")
        conn.execute("DELETE FROM documents WHERE id = ?", (document_id,))
        conn.execute("DELETE FROM comparison_results WHERE conversation_id = ?", (conversation_id,))
        conn.execute(
            "UPDATE conversations SET updated_at = ? WHERE id = ?",
            (datetime.now(timezone.utc).isoformat(), conversation_id),
        )

    Path(r["file_path"]).unlink(missing_ok=True)

import json
import shutil
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, HTTPException, Query

from config import UPLOADS_DIR
from database import get_db
from models.schemas import (
    ComparisonResponse,
    ConversationCreate,
    ConversationDetail,
    ConversationSummary,
    ConversationUpdate,
    DocumentDetail,
    MessageOut,
    TextBlock,
)

router = APIRouter(prefix="/api/conversations", tags=["conversations"])


def _row_to_summary(row) -> ConversationSummary:
    return ConversationSummary(
        id=row["id"],
        title=row["title"],
        ai_consent_granted=bool(row["ai_consent_granted"]),
        document_count=row["document_count"],
        message_count=row["message_count"],
        created_at=row["created_at"],
        updated_at=row["updated_at"],
    )


@router.get("", response_model=List[ConversationSummary])
def list_conversations(search: Optional[str] = Query(default=None)) -> List[ConversationSummary]:
    with get_db() as conn:
        query = """
            SELECT
                c.*,
                (SELECT COUNT(*) FROM documents d WHERE d.conversation_id = c.id) AS document_count,
                (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count
            FROM conversations c
        """
        params: tuple = ()
        if search and search.strip():
            query += " WHERE LOWER(c.title) LIKE ?"
            params = (f"%{search.strip().lower()}%",)
        query += " ORDER BY c.updated_at DESC"
        rows = conn.execute(query, params).fetchall()
    return [_row_to_summary(r) for r in rows]


@router.post("", response_model=ConversationSummary, status_code=201)
def create_conversation(payload: Optional[ConversationCreate] = None) -> ConversationSummary:
    conv_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    title = (payload.title.strip() if payload and payload.title else "") or "New Chat"

    with get_db() as conn:
        conn.execute(
            "INSERT INTO conversations (id, title, ai_consent_granted, created_at, updated_at) VALUES (?, ?, 0, ?, ?)",
            (conv_id, title, now, now),
        )

    return ConversationSummary(
        id=conv_id,
        title=title,
        ai_consent_granted=False,
        document_count=0,
        message_count=0,
        created_at=now,
        updated_at=now,
    )


@router.get("/{conversation_id}", response_model=ConversationDetail)
def get_conversation(conversation_id: str) -> ConversationDetail:
    with get_db() as conn:
        conv = conn.execute(
            """
            SELECT
                c.*,
                (SELECT COUNT(*) FROM documents d WHERE d.conversation_id = c.id) AS document_count,
                (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count
            FROM conversations c WHERE c.id = ?
            """,
            (conversation_id,),
        ).fetchone()
        if not conv:
            raise HTTPException(status_code=404, detail="Conversation not found.")

        doc_rows = conn.execute(
            "SELECT * FROM documents WHERE conversation_id = ? ORDER BY slot ASC",
            (conversation_id,),
        ).fetchall()

        msg_rows = conn.execute(
            "SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC",
            (conversation_id,),
        ).fetchall()

        comp_row = conn.execute(
            "SELECT * FROM comparison_results WHERE conversation_id = ?",
            (conversation_id,),
        ).fetchone()

    documents: List[DocumentDetail] = []
    for r in doc_rows:
        extracted = json.loads(r["extracted_json"])
        documents.append(
            DocumentDetail(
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
        )

    messages = [
        MessageOut(
            id=m["id"],
            conversation_id=m["conversation_id"],
            role=m["role"],
            content=m["content"],
            metadata=json.loads(m["metadata_json"]),
            created_at=m["created_at"],
        )
        for m in msg_rows
    ]

    comparison = ComparisonResponse.model_validate_json(comp_row["result_json"]) if comp_row else None

    return ConversationDetail(
        conversation=_row_to_summary(conv),
        documents=documents,
        messages=messages,
        comparison=comparison,
    )


@router.patch("/{conversation_id}", response_model=ConversationSummary)
def update_conversation(conversation_id: str, payload: ConversationUpdate) -> ConversationSummary:
    now = datetime.now(timezone.utc).isoformat()
    with get_db() as conn:
        existing = conn.execute("SELECT * FROM conversations WHERE id = ?", (conversation_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Conversation not found.")

        new_title = payload.title.strip() if payload.title is not None else existing["title"]
        new_consent = (
            int(payload.ai_consent_granted)
            if payload.ai_consent_granted is not None
            else existing["ai_consent_granted"]
        )

        conn.execute(
            "UPDATE conversations SET title = ?, ai_consent_granted = ?, updated_at = ? WHERE id = ?",
            (new_title, new_consent, now, conversation_id),
        )

        updated = conn.execute(
            """
            SELECT
                c.*,
                (SELECT COUNT(*) FROM documents d WHERE d.conversation_id = c.id) AS document_count,
                (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count
            FROM conversations c WHERE c.id = ?
            """,
            (conversation_id,),
        ).fetchone()

    return _row_to_summary(updated)


@router.delete("/{conversation_id}", status_code=204)
def delete_conversation(conversation_id: str) -> None:
    with get_db() as conn:
        existing = conn.execute("SELECT id FROM conversations WHERE id = ?", (conversation_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Conversation not found.")
        conn.execute("DELETE FROM conversations WHERE id = ?", (conversation_id,))

    conv_upload_dir = (UPLOADS_DIR / conversation_id).resolve()
    if conv_upload_dir.exists() and UPLOADS_DIR.resolve() in conv_upload_dir.parents:
        shutil.rmtree(conv_upload_dir, ignore_errors=True)

import json
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException

from database import get_db
from models.schemas import CompareRequest, ComparisonResponse
from services.document_comparator import run_comparison

router = APIRouter(prefix="/api/conversations/{conversation_id}/compare", tags=["compare"])


@router.post("", response_model=ComparisonResponse)
def compare_conversation_documents(
    conversation_id: str,
    payload: CompareRequest = CompareRequest(),
) -> ComparisonResponse:
    with get_db() as conn:
        conv = conn.execute("SELECT id FROM conversations WHERE id = ?", (conversation_id,)).fetchone()
        if not conv:
            raise HTTPException(status_code=404, detail="Conversation not found.")

        doc_rows = conn.execute(
            "SELECT * FROM documents WHERE conversation_id = ? ORDER BY slot ASC",
            (conversation_id,),
        ).fetchall()

    docs_by_slot = {}
    for r in doc_rows:
        extracted = json.loads(r["extracted_json"])
        docs_by_slot[r["slot"]] = {
            "id": r["id"],
            "slot": r["slot"],
            "version_label": r["version_label"],
            "original_filename": r["original_filename"],
            "file_type": r["file_type"],
            "page_count": r["page_count"],
            "page_count_reliable": bool(r["page_count_reliable"]),
            "warnings": json.loads(r["warnings_json"]),
            "blocks": extracted.get("blocks", []),
            "full_text": extracted.get("full_text", ""),
        }

    try:
        result = run_comparison(
            conversation_id=conversation_id,
            docs_by_slot=docs_by_slot,
            mode=payload.mode,
            active_pair=payload.active_pair,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    now = datetime.now(timezone.utc).isoformat()
    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO comparison_results (id, conversation_id, mode, active_pair, result_json, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(conversation_id) DO UPDATE SET
                mode = excluded.mode,
                active_pair = excluded.active_pair,
                result_json = excluded.result_json,
                updated_at = excluded.updated_at
            """,
            (
                str(uuid.uuid4()),
                conversation_id,
                result.mode,
                result.active_pair,
                result.model_dump_json(),
                now,
                now,
            ),
        )
        conn.execute("UPDATE conversations SET updated_at = ? WHERE id = ?", (now, conversation_id))

    return result

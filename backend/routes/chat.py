from fastapi import APIRouter, HTTPException

from models.schemas import ChatRequest, ChatResponse
from services.chat_service import process_chat_turn

router = APIRouter(prefix="/api/conversations/{conversation_id}/chat", tags=["chat"])


@router.post("", response_model=ChatResponse)
async def chat_with_documents(conversation_id: str, payload: ChatRequest) -> ChatResponse:
    try:
        result = await process_chat_turn(
            conversation_id=conversation_id,
            prompt=payload.prompt.strip(),
            use_external_ai=payload.use_external_ai,
            requested_mode=payload.compare_mode,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Chat processing failed: {exc}") from exc

    return ChatResponse(**result)

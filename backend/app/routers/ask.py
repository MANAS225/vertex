import re
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.config import get_settings
from app.db import get_db
from app.llm.notes import create_llm_client
from app.logging_utils import meeting_id_ctx
from app.models import Meeting
from app.schemas import AskCitation, AskRequest, AskResponse
from app.services.rate_limit import client_key, rate_limiter

router = APIRouter(tags=["ask"])


def _score_lines(question: str, meetings: list[Meeting], top_k: int = 8) -> list[AskCitation]:
    tokens = {
        w for w in re.findall(r"[a-z0-9]+", question.lower()) if len(w) > 2
    }
    scored: list[tuple[int, AskCitation]] = []

    for m in meetings:
        for tl in m.transcript_lines:
            words = set(re.findall(r"[a-z0-9]+", tl.text.lower()))
            overlap = len(tokens & words)
            if overlap > 0 or not tokens:
                scored.append(
                    (
                        overlap,
                        AskCitation(
                            meeting_id=m.id,
                            meeting_title=m.title,
                            speaker=tl.speaker,
                            ts=tl.ts,
                            text=tl.text,
                        ),
                    )
                )

    scored.sort(key=lambda x: x[0], reverse=True)
    return [c for _, c in scored[:top_k]]


async def _answer_with_citations(question: str, citations: list[AskCitation]) -> AskResponse:
    if not citations:
        return AskResponse(
            answer="No matching moments were found in the recorded transcripts.",
            sources=[],
        )

    settings = get_settings()
    if settings.llm_provider.lower() == "mock":
        summary_bits = [
            f"[{c.ts:.1f}s - {c.speaker}] {c.text}" for c in citations[:3]
        ]
        return AskResponse(
            answer="Based on the transcript: " + " | ".join(summary_bits),
            sources=citations,
        )

    llm = create_llm_client()
    context = "\n".join(
        f"[{c.meeting_title} @ {c.ts:.1f}s] {c.speaker}: {c.text}" for c in citations
    )
    prompt = (
        f"Question: {question}\n\n"
        f"Transcript excerpts:\n{context}\n\n"
        "Answer concisely using only these excerpts and cite timestamps."
    )
    try:
        raw = await llm.complete("You answer questions about meeting transcripts.", prompt)
        return AskResponse(answer=raw, sources=citations)
    except Exception:
        return AskResponse(
            answer=f"Relevant excerpt at {citations[0].ts:.1f}s: {citations[0].text}",
            sources=citations,
        )


@router.post("/meetings/{meeting_id}/ask", response_model=AskResponse)
async def ask_meeting(
    meeting_id: str,
    body: AskRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> AskResponse:
    rate_limiter.check(client_key(request, "ask"), get_settings().rate_limit_ask_per_min)
    meeting_id_ctx.set(meeting_id)

    stmt = (
        select(Meeting)
        .where(Meeting.id == meeting_id)
        .options(selectinload(Meeting.transcript_lines))
    )
    res = await db.execute(stmt)
    meeting = res.scalar_one_or_none()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")

    citations = _score_lines(body.question, [meeting])
    return await _answer_with_citations(body.question, citations)


@router.post("/ask", response_model=AskResponse)
async def ask_all_meetings(
    body: AskRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> AskResponse:
    rate_limiter.check(client_key(request, "ask"), get_settings().rate_limit_ask_per_min)
    stmt = select(Meeting).options(selectinload(Meeting.transcript_lines))
    res = await db.execute(stmt)
    meetings = list(res.scalars().all())
    citations = _score_lines(body.question, meetings)
    return await _answer_with_citations(body.question, citations)

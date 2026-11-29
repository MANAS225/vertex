import json
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.config import get_settings
from app.db import get_db
from app.models import Meeting, ShareToken
from app.schemas import ActionItemOut, SharedNotesOut, TranscriptLineOut
from app.services.rate_limit import client_key, rate_limiter

router = APIRouter(tags=["shared"])


@router.get("/shared/{token}", response_model=SharedNotesOut)
async def get_shared_notes(
    token: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> SharedNotesOut:
    rate_limiter.check(
        client_key(request, "shared_get"),
        get_settings().rate_limit_share_per_min * 3,
    )

    stmt = (
        select(ShareToken)
        .where(ShareToken.token == token, ShareToken.revoked_at.is_(None))
        .options(
            selectinload(ShareToken.meeting).selectinload(Meeting.transcript_lines),
            selectinload(ShareToken.meeting).selectinload(Meeting.action_items),
            selectinload(ShareToken.meeting).selectinload(Meeting.highlights),
        )
    )
    res = await db.execute(stmt)
    share = res.scalar_one_or_none()
    if not share or not share.meeting:
        raise HTTPException(status_code=404, detail="Shared notes not found or revoked")

    m = share.meeting
    try:
        decisions = json.loads(m.decisions_json or "[]")
    except json.JSONDecodeError:
        decisions = []

    # Never return private meeting ID or editable fields
    return SharedNotesOut(
        title=m.title,
        date=m.created_at,
        duration=m.duration,
        summary=m.summary,
        decisions=decisions,
        actionItems=[
            ActionItemOut(
                id=f"shared-ai-{idx}",
                text=ai.text,
                owner=ai.owner,
                due=ai.due,
                source_ts=ai.source_ts,
                done=ai.done,
            )
            for idx, ai in enumerate(m.action_items, start=1)
        ],
        transcript=[
            TranscriptLineOut(
                id=f"shared-tl-{idx}",
                speaker=tl.speaker,
                text=tl.text,
                ts=tl.ts,
                isFinal=True,
            )
            for idx, tl in enumerate(m.transcript_lines, start=1)
        ],
        highlights=[h.ts for h in m.highlights],
    )

import secrets
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.config import get_settings
from app.db import get_db
from app.logging_utils import meeting_id_ctx
from app.models import ActionItem, Highlight, Meeting, ShareToken
from app.schemas import (
    ActionItemOut,
    CreateMeetingRequest,
    HighlightRequest,
    MeetingDetailOut,
    MeetingListItem,
    PatchActionItemRequest,
    ShareResponse,
    WebhookExportResponse,
)
from app.services.meeting_service import (
    get_meeting_or_none,
    to_meeting_detail,
    to_meeting_list_item,
)
from app.services.rate_limit import client_key, rate_limiter
from app.services.webhook_service import export_meeting_action_items

router = APIRouter(prefix="/meetings", tags=["meetings"])


@router.post("", response_model=MeetingListItem, status_code=status.HTTP_201_CREATED)
async def create_meeting(
    body: CreateMeetingRequest,
    db: AsyncSession = Depends(get_db),
) -> MeetingListItem:
    meeting = Meeting(
        title=body.title,
        source_type=body.source_type,
        language=body.language,
        status="created",
    )
    db.add(meeting)
    await db.commit()
    await db.refresh(meeting)
    return to_meeting_list_item(meeting)


@router.get("", response_model=list[MeetingListItem])
async def list_meetings(db: AsyncSession = Depends(get_db)) -> list[MeetingListItem]:
    stmt = select(Meeting).order_by(Meeting.created_at.desc())
    res = await db.execute(stmt)
    return [to_meeting_list_item(m) for m in res.scalars().all()]


@router.get("/{meeting_id}", response_model=MeetingDetailOut)
async def get_meeting(
    meeting_id: str, db: AsyncSession = Depends(get_db)
) -> MeetingDetailOut:
    meeting_id_ctx.set(meeting_id)
    meeting = await get_meeting_or_none(db, meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    return to_meeting_detail(meeting)


@router.patch(
    "/{meeting_id}/action-items/{item_id}", response_model=ActionItemOut
)
async def patch_action_item(
    meeting_id: str,
    item_id: str,
    body: PatchActionItemRequest,
    db: AsyncSession = Depends(get_db),
) -> ActionItemOut:
    meeting_id_ctx.set(meeting_id)
    stmt = select(ActionItem).where(
        ActionItem.id == item_id, ActionItem.meeting_id == meeting_id
    )
    res = await db.execute(stmt)
    item = res.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Action item not found")

    if body.done is not None:
        item.done = body.done
    if body.text is not None:
        item.text = body.text
    if body.owner is not None:
        item.owner = body.owner
    if body.due is not None:
        item.due = body.due

    await db.commit()
    await db.refresh(item)
    return ActionItemOut(
        id=item.id,
        text=item.text,
        owner=item.owner,
        due=item.due,
        source_ts=item.source_ts,
        done=item.done,
    )


@router.post("/{meeting_id}/highlights", status_code=status.HTTP_201_CREATED)
async def add_highlight(
    meeting_id: str,
    body: HighlightRequest,
    db: AsyncSession = Depends(get_db),
) -> dict[str, float]:
    meeting_id_ctx.set(meeting_id)
    meeting = await db.get(Meeting, meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")

    h = Highlight(meeting_id=meeting_id, ts=body.ts)
    db.add(h)
    await db.commit()
    return {"ts": body.ts}


@router.post("/{meeting_id}/share", response_model=ShareResponse)
async def create_share_link(
    meeting_id: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> ShareResponse:
    settings = get_settings()
    rate_limiter.check(client_key(request, "share"), settings.rate_limit_share_per_min)
    meeting_id_ctx.set(meeting_id)

    meeting = await db.get(Meeting, meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")

    token = secrets.token_urlsafe(32)  # 43 URL-safe chars (>= 32)
    share = ShareToken(token=token, meeting_id=meeting_id)
    db.add(share)
    await db.commit()

    return ShareResponse(
        token=token,
        url=f"{settings.frontend_origin}/s/{token}",
    )


@router.delete("/{meeting_id}/share", status_code=status.HTTP_204_NO_CONTENT)
async def revoke_share_links(
    meeting_id: str,
    db: AsyncSession = Depends(get_db),
) -> None:
    meeting_id_ctx.set(meeting_id)
    stmt = select(ShareToken).where(
        ShareToken.meeting_id == meeting_id,
        ShareToken.revoked_at.is_(None),
    )
    res = await db.execute(stmt)
    now = datetime.now(timezone.utc)
    for token_row in res.scalars().all():
        token_row.revoked_at = now
    await db.commit()


@router.post("/{meeting_id}/export/webhook", response_model=WebhookExportResponse)
async def export_webhook(
    meeting_id: str,
    db: AsyncSession = Depends(get_db),
) -> WebhookExportResponse:
    meeting_id_ctx.set(meeting_id)
    meeting = await get_meeting_or_none(db, meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    return await export_meeting_action_items(db, meeting)

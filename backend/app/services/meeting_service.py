import json
from datetime import datetime, timezone
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.models import ActionItem, Highlight, Meeting, TranscriptLine
from app.schemas import ActionItemOut, MeetingDetailOut, MeetingListItem, TranscriptLineOut


async def get_meeting_or_none(db: AsyncSession, meeting_id: str) -> Meeting | None:
    stmt = (
        select(Meeting)
        .where(Meeting.id == meeting_id)
        .options(
            selectinload(Meeting.transcript_lines),
            selectinload(Meeting.action_items),
            selectinload(Meeting.highlights),
        )
    )
    res = await db.execute(stmt)
    return res.scalar_one_or_none()


def to_meeting_list_item(m: Meeting) -> MeetingListItem:
    return MeetingListItem(
        id=m.id,
        title=m.title,
        date=m.created_at,
        duration=m.duration,
        sourceType=m.source_type,
        status=m.status,
        language=m.language,
    )


def to_meeting_detail(m: Meeting) -> MeetingDetailOut:
    decisions: list[str] = []
    try:
        decisions = json.loads(m.decisions_json or "[]")
    except json.JSONDecodeError:
        decisions = []

    return MeetingDetailOut(
        meetingId=m.id,
        title=m.title,
        date=m.created_at,
        duration=m.duration,
        sourceType=m.source_type,
        status=m.status,
        language=m.language,
        summary=m.summary,
        decisions=decisions,
        actionItems=[
            ActionItemOut(
                id=ai.id,
                text=ai.text,
                owner=ai.owner,
                due=ai.due,
                source_ts=ai.source_ts,
                done=ai.done,
            )
            for ai in m.action_items
        ],
        transcript=[
            TranscriptLineOut(
                id=tl.id,
                speaker=tl.speaker,
                text=tl.text,
                ts=tl.ts,
                isFinal=True,
            )
            for tl in m.transcript_lines
        ],
        highlights=[h.ts for h in m.highlights],
    )


async def save_final_line(
    db: AsyncSession,
    meeting_id: str,
    line_id: str,
    speaker: str,
    text: str,
    ts: float,
) -> TranscriptLine:
    line = TranscriptLine(
        id=line_id,
        meeting_id=meeting_id,
        speaker=speaker,
        text=text,
        ts=ts,
    )
    db.add(line)
    await db.commit()
    return line


async def mark_live_meetings_interrupted(db: AsyncSession) -> int:
    stmt = select(Meeting).where(Meeting.status == "live")
    res = await db.execute(stmt)
    meetings = res.scalars().all()
    now = datetime.now(timezone.utc)
    for m in meetings:
        m.status = "interrupted"
        m.ended_at = now
    await db.commit()
    return len(meetings)

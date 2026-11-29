import asyncio
import json
import time
import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect
from sqlalchemy import select
from app.config import get_settings
from app.db import AsyncSessionLocal
from app.llm.notes import generate_meeting_notes
from app.logging_utils import get_logger, meeting_id_ctx
from app.models import ActionItem, Meeting, TranscriptLine
from app.services.meeting_service import mark_live_meetings_interrupted, save_final_line
from app.stt.base import SpeechProvider
from app.stt.factory import create_speech_provider

logger = get_logger(__name__)
router = APIRouter()

SOURCE_TO_SPEAKER = {"mic": "You", "tab": "Remote"}


class TranscribeSession:
    def __init__(self, websocket: WebSocket, meeting_id: str) -> None:
        self.ws = websocket
        self.meeting_id = meeting_id
        self.streams: dict[str, SpeechProvider] = {}
        self.reader_tasks: list[asyncio.Task[None]] = []
        self.started_at = time.monotonic()
        self.last_audio_at: dict[str, float] = {}
        self.language = get_settings().default_language
        self.source_type = "mic"
        self.send_lock = asyncio.Lock()
        self.stopped = False

    async def send_json(self, payload: dict) -> None:
        async with self.send_lock:
            try:
                await self.ws.send_text(json.dumps(payload))
            except Exception:
                pass

    async def ensure_stream(self, source: str) -> SpeechProvider:
        speaker = SOURCE_TO_SPEAKER.get(source, "You")
        if speaker in self.streams:
            return self.streams[speaker]

        speaker_filter = self.source_type == "both"
        provider = create_speech_provider(speaker_filter=speaker_filter)
        await provider.start(language=self.language, speaker=speaker)
        self.streams[speaker] = provider
        self.last_audio_at[speaker] = time.monotonic()
        task = asyncio.create_task(self._pump_events(speaker, provider))
        self.reader_tasks.append(task)
        logger.info("Started STT stream for speaker=%s language=%s", speaker, self.language)
        return provider

    async def _pump_events(self, speaker: str, provider: SpeechProvider) -> None:
        try:
            async for ev in provider.events():
                if ev.kind == "partial":
                    await self.send_json(
                        {
                            "type": "partial",
                            "speaker": ev.speaker,
                            "text": ev.text,
                            "ts": ev.ts,
                        }
                    )
                elif ev.kind == "final":
                    line_id = ev.id or f"line-{uuid.uuid4().hex[:10]}"
                    lag_ms = round(
                        (time.monotonic() - self.last_audio_at.get(speaker, self.started_at))
                        * 1000.0,
                        1,
                    )
                    logger.info(
                        "Final transcript line saved speaker=%s ts=%.2f lag_ms=%.1f",
                        ev.speaker,
                        ev.ts,
                        lag_ms,
                    )
                    async with AsyncSessionLocal() as db:
                        await save_final_line(
                            db,
                            meeting_id=self.meeting_id,
                            line_id=line_id,
                            speaker=ev.speaker,
                            text=ev.text,
                            ts=ev.ts,
                        )
                    await self.send_json(
                        {
                            "type": "final",
                            "id": line_id,
                            "speaker": ev.speaker,
                            "text": ev.text,
                            "ts": ev.ts,
                        }
                    )
                elif ev.kind == "error":
                    await self.send_json(
                        {
                            "type": "error",
                            "code": ev.code or "stt_error",
                            "message": "Speech recognition stream failed.",
                        }
                    )
        except asyncio.CancelledError:
            pass
        except Exception as exc:
            logger.error("STT event pump error: %s", exc)
            await self.send_json(
                {
                    "type": "error",
                    "code": "stt_pump_error",
                    "message": "Speech recognition interrupted.",
                }
            )

    async def close_streams(self) -> None:
        for provider in list(self.streams.values()):
            try:
                await provider.close()
            except Exception:
                pass
        self.streams.clear()
        for t in self.reader_tasks:
            if not t.done():
                t.cancel()
                try:
                    await t
                except asyncio.CancelledError:
                    pass
        self.reader_tasks.clear()


active_sessions: set[TranscribeSession] = set()


async def shutdown_active_sessions() -> None:
    for session in list(active_sessions):
        await session.close_streams()
    active_sessions.clear()
    async with AsyncSessionLocal() as db:
        count = await mark_live_meetings_interrupted(db)
        if count:
            logger.info("Marked %d live meetings as interrupted on shutdown", count)


def _parse_binary_frame(data: bytes) -> tuple[str, bytes]:
    """
    Supports:
    1) Frontend ws-client.ts format: JSON_HEADER\\n + PCM16 bytes
    2) 1-byte source tag (0=mic, 1=tab) + PCM16 bytes
    """
    if data.startswith(b"{"):
        nl = data.find(b"\n")
        if nl != -1:
            try:
                header = json.loads(data[:nl].decode("utf-8"))
                source = header.get("source", "mic")
                if source not in ("mic", "tab"):
                    source = "mic"
                return source, data[nl + 1 :]
            except Exception:
                pass

    if len(data) > 1:
        tag = data[0]
        source = "tab" if tag in (1, ord("t"), ord("1")) else "mic"
        return source, data[1:]
    return "mic", data


def _validate_ws_origin(websocket: WebSocket) -> bool:
    origin = websocket.headers.get("origin")
    if not origin:
        return True  # Non-browser clients (pytest, CLI)
    allowed = get_settings().frontend_origin.rstrip("/")
    return origin.rstrip("/") == allowed


@router.websocket("/ws/transcribe")
@router.websocket("/ws")
async def transcribe_ws(
    websocket: WebSocket,
    meetingId: str | None = Query(default=None),
) -> None:
    if not _validate_ws_origin(websocket):
        await websocket.close(code=1008, reason="Origin not allowed")
        return

    await websocket.accept()
    settings = get_settings()
    meeting_id = meetingId or f"meeting-{uuid.uuid4().hex[:12]}"
    meeting_id_ctx.set(meeting_id)

    session = TranscribeSession(websocket, meeting_id)
    active_sessions.add(session)

    # Ensure meeting row exists and mark live
    async with AsyncSessionLocal() as db:
        meeting = await db.get(Meeting, meeting_id)
        if not meeting:
            meeting = Meeting(id=meeting_id, status="live")
            db.add(meeting)
        else:
            meeting.status = "live"
            session.language = meeting.language
            session.source_type = meeting.source_type
        await db.commit()

    logger.info("WebSocket connected")

    try:
        while True:
            if time.monotonic() - session.started_at > settings.max_meeting_seconds:
                await session.send_json(
                    {
                        "type": "error",
                        "code": "max_duration_exceeded",
                        "message": "Maximum meeting duration reached.",
                    }
                )
                break

            msg = await websocket.receive()
            if msg["type"] == "websocket.disconnect":
                break

            if "text" in msg and msg["text"] is not None:
                raw_text = msg["text"]
                if len(raw_text.encode("utf-8")) > settings.max_ws_message_bytes:
                    await session.send_json(
                        {
                            "type": "error",
                            "code": "message_too_large",
                            "message": "Message exceeds size limit.",
                        }
                    )
                    continue

                try:
                    data = json.loads(raw_text)
                except json.JSONDecodeError:
                    continue

                msg_type = data.get("type")
                if msg_type == "start":
                    if data.get("language"):
                        session.language = str(data["language"])
                    if data.get("sourceType") in ("mic", "tab", "both"):
                        session.source_type = data["sourceType"]
                    async with AsyncSessionLocal() as db:
                        m = await db.get(Meeting, meeting_id)
                        if m:
                            m.language = session.language
                            m.source_type = session.source_type
                            await db.commit()
                    await session.ensure_stream("mic")
                    if session.source_type == "both":
                        await session.ensure_stream("tab")

                elif msg_type == "stop":
                    session.stopped = True
                    await session.close_streams()
                    await _finalize_meeting(session)
                    break

            elif "bytes" in msg and msg["bytes"] is not None:
                raw_bytes = msg["bytes"]
                if len(raw_bytes) > settings.max_ws_message_bytes:
                    await session.send_json(
                        {
                            "type": "error",
                            "code": "message_too_large",
                            "message": "Audio frame exceeds size limit.",
                        }
                    )
                    continue

                source, pcm = _parse_binary_frame(raw_bytes)
                speaker = SOURCE_TO_SPEAKER.get(source, "You")
                session.last_audio_at[speaker] = time.monotonic()
                provider = await session.ensure_stream(source)
                await provider.send(pcm)

    except WebSocketDisconnect:
        logger.info("WebSocket disconnected")
    except Exception as exc:
        logger.error("WebSocket session error: %s", exc)
        await session.send_json(
            {"type": "error", "code": "internal_error", "message": "Unexpected server error."}
        )
    finally:
        active_sessions.discard(session)
        await session.close_streams()
        if not session.stopped:
            async with AsyncSessionLocal() as db:
                m = await db.get(Meeting, meeting_id)
                if m and m.status == "live":
                    m.status = "interrupted"
                    m.ended_at = datetime.now(timezone.utc)
                    await db.commit()


async def _finalize_meeting(session: TranscribeSession) -> None:
    meeting_id = session.meeting_id
    duration = round(time.monotonic() - session.started_at, 2)

    async with AsyncSessionLocal() as db:
        meeting = await db.get(Meeting, meeting_id)
        if not meeting:
            return
        meeting.status = "processing"
        meeting.duration = duration
        meeting.ended_at = datetime.now(timezone.utc)
        await db.commit()

        stmt = (
            select(TranscriptLine)
            .where(TranscriptLine.meeting_id == meeting_id)
            .order_by(TranscriptLine.ts)
        )
        res = await db.execute(stmt)
        lines = [
            {"speaker": tl.speaker, "text": tl.text, "ts": tl.ts}
            for tl in res.scalars().all()
        ]

    notes, is_partial = await generate_meeting_notes(lines)

    async with AsyncSessionLocal() as db:
        meeting = await db.get(Meeting, meeting_id)
        if not meeting:
            return
        meeting.title = notes.title
        meeting.summary = notes.summary
        meeting.decisions_json = json.dumps(notes.decisions)
        meeting.status = "partial" if is_partial else "ready"

        for ai in notes.action_items:
            db.add(
                ActionItem(
                    meeting_id=meeting_id,
                    text=ai.text,
                    owner=ai.owner,
                    due=ai.due,
                    source_ts=ai.source_ts,
                    done=False,
                )
            )
        await db.commit()

    logger.info("Meeting finalized status=%s", "partial" if is_partial else "ready")
    await session.send_json({"type": "notes_ready", "meetingId": meeting_id})

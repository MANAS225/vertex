import asyncio
import httpx
from sqlalchemy.ext.asyncio import AsyncSession
from app.config import get_settings
from app.logging_utils import get_logger
from app.models import Meeting, WebhookExportLog
from app.schemas import WebhookExportResponse

logger = get_logger(__name__)


async def export_meeting_action_items(
    db: AsyncSession, meeting: Meeting
) -> WebhookExportResponse:
    settings = get_settings()
    url = settings.export_webhook_url
    if not url:
        return WebhookExportResponse(
            success=False,
            attempts=0,
            status_code=None,
            error="EXPORT_WEBHOOK_URL is not configured",
        )

    payload = {
        "meeting_id": meeting.id,
        "title": meeting.title,
        "date": meeting.created_at.isoformat(),
        "action_items": [
            {
                "id": ai.id,
                "text": ai.text,
                "owner": ai.owner,
                "due": ai.due,
                "done": ai.done,
                "source_ts": ai.source_ts,
            }
            for ai in meeting.action_items
        ],
    }

    headers = {"Content-Type": "application/json"}
    if settings.export_webhook_token:
        headers["Authorization"] = f"Bearer {settings.export_webhook_token}"

    last_status: int | None = None
    last_error: str | None = None
    attempts = 0

    for attempt in range(1, 4):
        attempts = attempt
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(url, json=payload, headers=headers)
                last_status = resp.status_code
                if 200 <= resp.status_code < 300:
                    log = WebhookExportLog(
                        meeting_id=meeting.id,
                        target_url=url,
                        status_code=resp.status_code,
                        attempts=attempts,
                        success=True,
                    )
                    db.add(log)
                    await db.commit()
                    return WebhookExportResponse(
                        success=True,
                        attempts=attempts,
                        status_code=resp.status_code,
                    )
                last_error = f"HTTP {resp.status_code}"
        except Exception as exc:
            last_error = str(exc)

        if attempt < 3:
            await asyncio.sleep(0.5 * attempt)

    log = WebhookExportLog(
        meeting_id=meeting.id,
        target_url=url,
        status_code=last_status,
        attempts=attempts,
        success=False,
        error_message=last_error,
    )
    db.add(log)
    await db.commit()
    logger.warning("Webhook export failed after %d attempts: %s", attempts, last_error)
    return WebhookExportResponse(
        success=False,
        attempts=attempts,
        status_code=last_status,
        error=last_error,
    )

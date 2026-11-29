from datetime import datetime
from pydantic import BaseModel, Field


# ─── LLM Strict JSON Schema ──────────────────────────────────────────

class GeneratedActionItem(BaseModel):
    text: str = Field(min_length=1)
    owner: str | None = None
    due: str | None = None
    source_ts: float = 0.0


class GeneratedNotes(BaseModel):
    title: str = Field(min_length=1)
    summary: str = Field(min_length=1)
    decisions: list[str] = Field(default_factory=list)
    action_items: list[GeneratedActionItem] = Field(default_factory=list)


# ─── REST API Schemas ────────────────────────────────────────────────

class CreateMeetingRequest(BaseModel):
    title: str = "Untitled Meeting"
    source_type: str = "mic"
    language: str = "en-US"


class MeetingListItem(BaseModel):
    id: str
    title: str
    date: datetime
    duration: float
    sourceType: str
    status: str
    language: str


class TranscriptLineOut(BaseModel):
    id: str
    speaker: str
    text: str
    ts: float
    isFinal: bool = True


class ActionItemOut(BaseModel):
    id: str
    text: str
    owner: str | None = None
    due: str | None = None
    source_ts: float | None = None
    done: bool


class MeetingDetailOut(BaseModel):
    meetingId: str
    title: str
    date: datetime
    duration: float
    sourceType: str
    status: str
    language: str
    summary: str
    decisions: list[str]
    actionItems: list[ActionItemOut]
    transcript: list[TranscriptLineOut]
    highlights: list[float]


class PatchActionItemRequest(BaseModel):
    done: bool | None = None
    text: str | None = None
    owner: str | None = None
    due: str | None = None


class HighlightRequest(BaseModel):
    ts: float = Field(ge=0.0)


class ShareResponse(BaseModel):
    token: str
    url: str


class SharedNotesOut(BaseModel):
    title: str
    date: datetime
    duration: float
    summary: str
    decisions: list[str]
    actionItems: list[ActionItemOut]
    transcript: list[TranscriptLineOut]
    highlights: list[float]


class AskRequest(BaseModel):
    question: str = Field(min_length=2, max_length=500)


class AskCitation(BaseModel):
    meeting_id: str | None = None
    meeting_title: str
    speaker: str
    ts: float
    text: str


class AskResponse(BaseModel):
    answer: str
    sources: list[AskCitation]


class WebhookExportResponse(BaseModel):
    success: bool
    attempts: int
    status_code: int | None = None
    error: str | None = None

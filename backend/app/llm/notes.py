import json
import re
from typing import Protocol
import httpx
from pydantic import ValidationError
from app.config import get_settings
from app.logging_utils import get_logger
from app.schemas import GeneratedActionItem, GeneratedNotes

logger = get_logger(__name__)

MAX_CHUNK_CHARS = 12000


class LLMClient(Protocol):
    async def complete(self, system_prompt: str, user_prompt: str) -> str: ...


class OpenAICompatClient:
    def __init__(self, api_key: str, model: str, base_url: str = "https://api.openai.com/v1") -> None:
        self._api_key = api_key
        self._model = model
        self._base_url = base_url.rstrip("/")

    async def complete(self, system_prompt: str, user_prompt: str) -> str:
        async with httpx.AsyncClient(timeout=45.0) as client:
            resp = await client.post(
                f"{self._base_url}/chat/completions",
                headers={"Authorization": f"Bearer {self._api_key}"},
                json={
                    "model": self._model,
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                    "temperature": 0.2,
                },
            )
            resp.raise_for_status()
            return resp.json()["choices"][0]["message"]["content"]


class AzureOpenAIClient:
    def __init__(self, endpoint: str, api_key: str, deployment: str) -> None:
        self._endpoint = endpoint.rstrip("/")
        self._api_key = api_key
        self._deployment = deployment

    async def complete(self, system_prompt: str, user_prompt: str) -> str:
        url = (
            f"{self._endpoint}/openai/deployments/{self._deployment}"
            "/chat/completions?api-version=2024-06-01"
        )
        async with httpx.AsyncClient(timeout=45.0) as client:
            resp = await client.post(
                url,
                headers={"api-key": self._api_key},
                json={
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                    "temperature": 0.2,
                },
            )
            resp.raise_for_status()
            return resp.json()["choices"][0]["message"]["content"]


class AnthropicClient:
    def __init__(self, api_key: str, model: str) -> None:
        self._api_key = api_key
        self._model = model

    async def complete(self, system_prompt: str, user_prompt: str) -> str:
        async with httpx.AsyncClient(timeout=45.0) as client:
            resp = await client.post(
                "https://api.anthropic.com/v1/messages",
                headers={
                    "x-api-key": self._api_key,
                    "anthropic-version": "2023-06-01",
                },
                json={
                    "model": self._model,
                    "max_tokens": 2048,
                    "system": system_prompt,
                    "messages": [{"role": "user", "content": user_prompt}],
                },
            )
            resp.raise_for_status()
            return resp.json()["content"][0]["text"]


class MockLLMClient:
    """Deterministic offline notes generator that never invents owners or dates."""

    async def complete(self, system_prompt: str, user_prompt: str) -> str:
        _ = system_prompt
        lines = [ln.strip() for ln in user_prompt.splitlines() if ln.strip()]
        action_items: list[dict] = []
        decisions: list[str] = []

        for ln in lines:
            m = re.match(r"^\[(\d+(?:\.\d+)?)s\]\s+([^:]+):\s+(.+)$", ln)
            if not m:
                continue
            ts = float(m.group(1))
            speaker = m.group(2).strip()
            text = m.group(3).strip()
            lower = text.lower()
            if any(k in lower for k in ("i will ", "can you ", "let me ", "need to ")):
                owner = speaker if "i will" in lower or "let me" in lower else None
                due = None
                for day in ("monday", "tuesday", "wednesday", "thursday", "friday"):
                    if day in lower:
                        due = day.capitalize()
                        break
                action_items.append(
                    {"text": text, "owner": owner, "due": due, "source_ts": ts}
                )
            if any(k in lower for k in ("agreed", "deprioritiz", "set to", "push ", "works")):
                decisions.append(text)

        title = "Q4 Roadmap Sync" if "roadmap" in user_prompt.lower() else "Meeting Notes"
        summary = (
            f"Captured {len(lines)} transcript lines. "
            + (f"Key focus: {lines[0][:140]}" if lines else "No transcript text recorded.")
        )
        return json.dumps(
            {
                "title": title,
                "summary": summary,
                "decisions": decisions[:6],
                "action_items": action_items[:10],
            }
        )


def create_llm_client() -> LLMClient:
    s = get_settings()
    provider = s.llm_provider.lower()
    if provider == "openai" and s.openai_api_key:
        return OpenAICompatClient(s.openai_api_key, s.openai_model)
    if provider == "azure_openai" and s.azure_openai_key and s.azure_openai_endpoint:
        return AzureOpenAIClient(
            s.azure_openai_endpoint, s.azure_openai_key, s.azure_openai_deployment
        )
    if provider == "anthropic" and s.anthropic_api_key:
        return AnthropicClient(s.anthropic_api_key, s.anthropic_model)
    return MockLLMClient()


SYSTEM_PROMPT = (
    "You extract structured meeting notes from a transcript. "
    "Return ONLY strict JSON matching this schema: "
    '{"title": string, "summary": string, "decisions": string[], '
    '"action_items": [{"text": string, "owner": string|null, "due": string|null, "source_ts": number}]}. '
    "NEVER invent owners or due dates. If an owner or due date was not explicitly stated in the call, use null."
)


def _format_transcript(lines: list[dict]) -> str:
    return "\n".join(f"[{ln['ts']:.1f}s] {ln['speaker']}: {ln['text']}" for ln in lines)


def _chunk_text(text: str, max_chars: int = MAX_CHUNK_CHARS) -> list[str]:
    if len(text) <= max_chars:
        return [text]
    chunks: list[str] = []
    current: list[str] = []
    size = 0
    for line in text.splitlines():
        if size + len(line) + 1 > max_chars and current:
            chunks.append("\n".join(current))
            current = []
            size = 0
        current.append(line)
        size += len(line) + 1
    if current:
        chunks.append("\n".join(current))
    return chunks


def _fallback_notes(lines: list[dict]) -> GeneratedNotes:
    if not lines:
        return GeneratedNotes(
            title="Empty Meeting",
            summary="No speech was transcribed during this session.",
            decisions=[],
            action_items=[],
        )
    snippet = " ".join(ln["text"] for ln in lines[:3])[:300]
    return GeneratedNotes(
        title="Meeting Notes (Partial)",
        summary=f"Automatic summary fallback ({len(lines)} lines): {snippet}",
        decisions=[],
        action_items=[
            GeneratedActionItem(
                text="Review transcript for action items",
                owner=None,
                due=None,
                source_ts=lines[0]["ts"],
            )
        ],
    )


async def _parse_with_retry(
    client: LLMClient, system_prompt: str, user_prompt: str
) -> tuple[GeneratedNotes, bool]:
    """Returns (GeneratedNotes, is_partial)."""
    raw = await client.complete(system_prompt, user_prompt)
    try:
        return GeneratedNotes.model_validate_json(raw), False
    except (ValidationError, ValueError) as first_err:
        logger.warning("LLM output validation failed; retrying once")
        retry_prompt = (
            f"{user_prompt}\n\n"
            f"Your previous JSON was invalid with error:\n{first_err}\n"
            "Return ONLY valid JSON matching the exact schema."
        )
        try:
            raw_retry = await client.complete(system_prompt, retry_prompt)
            return GeneratedNotes.model_validate_json(raw_retry), False
        except (ValidationError, ValueError, Exception):
            logger.error("LLM retry failed; falling back to partial summary")
            return GeneratedNotes(
                title="Meeting Notes (Partial)",
                summary="Could not parse structured LLM notes; please review the transcript.",
                decisions=[],
                action_items=[],
            ), True


async def generate_meeting_notes(
    lines: list[dict], client: LLMClient | None = None
) -> tuple[GeneratedNotes, bool]:
    """Generate notes with chunking for long transcripts, 1 retry, and safe fallback."""
    if not lines:
        return _fallback_notes(lines), False

    llm = client or create_llm_client()
    full_text = _format_transcript(lines)
    chunks = _chunk_text(full_text)

    if len(chunks) == 1:
        notes, is_partial = await _parse_with_retry(llm, SYSTEM_PROMPT, chunks[0])
        if is_partial:
            return _fallback_notes(lines), True
        return notes, False

    # Summarize each chunk, then merge
    partial_summaries: list[str] = []
    all_decisions: list[str] = []
    all_items: list[GeneratedActionItem] = []
    any_partial = False

    for idx, chunk in enumerate(chunks, start=1):
        chunk_notes, chunk_partial = await _parse_with_retry(
            llm,
            SYSTEM_PROMPT,
            f"Chunk {idx}/{len(chunks)}:\n{chunk}",
        )
        if chunk_partial:
            any_partial = True
        partial_summaries.append(chunk_notes.summary)
        all_decisions.extend(chunk_notes.decisions)
        all_items.extend(chunk_notes.action_items)

    if any_partial and not any(partial_summaries):
        return _fallback_notes(lines), True

    merge_prompt = (
        "Merge these chunk summaries into one cohesive final meeting note JSON:\n"
        + json.dumps(
            {
                "summaries": partial_summaries,
                "decisions": all_decisions,
                "action_items": [ai.model_dump() for ai in all_items],
            }
        )
    )
    merged, merge_partial = await _parse_with_retry(llm, SYSTEM_PROMPT, merge_prompt)
    if merge_partial:
        return (
            GeneratedNotes(
                title="Meeting Notes (Partial)",
                summary=" ".join(partial_summaries)[:1000],
                decisions=all_decisions[:10],
                action_items=all_items[:20],
            ),
            True,
        )
    return merged, False

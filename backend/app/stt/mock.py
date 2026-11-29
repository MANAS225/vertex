import asyncio
import time
import uuid
from collections.abc import AsyncIterator
from app.stt.base import SpeechEvent, SpeechProvider

# Matches frontend src/lib/mock/script.ts
MOCK_SCRIPT: list[tuple[str, str, float]] = [
    ("You", "Hey, thanks for jumping on. I wanted to go over the Q4 roadmap before we finalize it.", 0.8),
    ("Remote", "Sure, I had a few comments on the timeline. Want me to start there?", 1.2),
    ("You", "Go for it.", 0.6),
    ("Remote", "So for the new onboarding flow, two weeks feels tight. The design team just finished user research and the insights suggest we need to rethink the first-run experience.", 2.0),
    ("You", "What did the research show?", 0.9),
    ("Remote", "Main finding was that users get overwhelmed in the first three minutes. They see too many options before they understand the core value. We need a guided walkthrough instead.", 2.2),
    ("You", "That makes sense. What if we push onboarding to three weeks and cut the settings page redesign to compensate?", 1.5),
    ("Remote", "Settings page is low-impact anyway, we only saw a 2% support ticket reduction from the prototype. I am fine deprioritizing it.", 1.8),
    ("You", "Good. I will update the sprint plan. Second thing: the API rate limiting. Where are we on that?", 1.2),
    ("Remote", "Backend team has the token bucket implementation ready. They need a decision on the tier limits though. Free tier at 100 requests per minute, pro at 1000?", 2.0),
    ("You", "That seems reasonable. Let me check with the sales team on the pro limit. They might want headroom for enterprise clients.", 1.5),
    ("Remote", "Makes sense. Can you get back to me by Thursday? We need to freeze the config before the deploy window on Friday.", 1.4),
    ("You", "Thursday works. I will send a summary in Slack after this call with the action items.", 1.0),
]


class MockProvider(SpeechProvider):
    """Plays the same 2-person sample script as the frontend mock."""

    def __init__(self, speaker_filter: bool = False) -> None:
        self._speaker = "You"
        self._speaker_filter = speaker_filter
        self._queue: asyncio.Queue[SpeechEvent | None] = asyncio.Queue()
        self._task: asyncio.Task[None] | None = None
        self._closed = False
        self._started_at = 0.0

    async def start(self, language: str = "en-US", speaker: str = "You") -> None:
        self._speaker = speaker
        self._closed = False
        self._started_at = time.monotonic()
        self._task = asyncio.create_task(self._run_script())

    async def _run_script(self) -> None:
        try:
            elapsed = 0.0
            for line_speaker, text, delay_s in MOCK_SCRIPT:
                if self._closed:
                    break
                elapsed += delay_s
                await asyncio.sleep(delay_s)
                if self._closed:
                    break
                if self._speaker_filter and line_speaker != self._speaker:
                    elapsed += delay_s
                    await asyncio.sleep(delay_s)
                    continue

                words = text.split(" ")
                line_ts = round(time.monotonic() - self._started_at, 2)
                step_sleep = max(0.05, (delay_s * 0.7) / max(1, len(words)))
                for i in range(0, len(words), 2):
                    if self._closed:
                        break
                    await self._queue.put(
                        SpeechEvent(
                            kind="partial",
                            speaker=line_speaker,
                            text=" ".join(words[: i + 2]),
                            ts=line_ts,
                        )
                    )
                    await asyncio.sleep(step_sleep)

                if self._closed:
                    break
                await self._queue.put(
                    SpeechEvent(
                        kind="final",
                        id=f"line-{uuid.uuid4().hex[:10]}",
                        speaker=line_speaker,
                        text=text,
                        ts=line_ts,
                    )
                )
        finally:
            await self._queue.put(None)

    async def send(self, audio: bytes) -> None:
        # MockProvider is script-driven; audio frames are accepted and discarded.
        _ = audio

    async def events(self) -> AsyncIterator[SpeechEvent]:
        while True:
            ev = await self._queue.get()
            if ev is None:
                break
            yield ev

    async def close(self) -> None:
        self._closed = True
        if self._task and not self._task.done():
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
        await self._queue.put(None)

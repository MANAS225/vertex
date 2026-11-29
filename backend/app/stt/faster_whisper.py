import asyncio
import time
import uuid
from collections.abc import AsyncIterator
from app.stt.base import SpeechEvent, SpeechProvider


class FasterWhisperProvider(SpeechProvider):
    """
    Chunked local fallback provider (higher lag: buffers ~2s of audio before decoding).
    Stubbed for optional local faster-whisper integration without blocking core dependencies.
    """

    def __init__(self) -> None:
        self._buffer = bytearray()
        self._queue: asyncio.Queue[SpeechEvent | None] = asyncio.Queue()
        self._speaker = "You"
        self._started_at = 0.0
        self._closed = False
        # 16 kHz * 2 bytes * 2s = 64000 bytes
        self._chunk_bytes = 64000

    async def start(self, language: str = "en-US", speaker: str = "You") -> None:
        _ = language
        self._speaker = speaker
        self._started_at = time.monotonic()
        self._closed = False

    async def send(self, audio: bytes) -> None:
        if self._closed:
            return
        self._buffer.extend(audio)
        if len(self._buffer) >= self._chunk_bytes:
            self._buffer.clear()
            ts = round(time.monotonic() - self._started_at, 2)
            await self._queue.put(
                SpeechEvent(
                    kind="final",
                    id=f"line-{uuid.uuid4().hex[:10]}",
                    speaker=self._speaker,
                    text="[faster-whisper higher-lag chunk processed]",
                    ts=ts,
                )
            )

    async def events(self) -> AsyncIterator[SpeechEvent]:
        while True:
            ev = await self._queue.get()
            if ev is None:
                break
            yield ev

    async def close(self) -> None:
        self._closed = True
        await self._queue.put(None)

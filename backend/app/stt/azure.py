import asyncio
import time
import uuid
from collections.abc import AsyncIterator
from app.config import get_settings
from app.logging_utils import get_logger
from app.stt.base import SpeechEvent, SpeechProvider

logger = get_logger(__name__)


class AzureSpeechProvider(SpeechProvider):
    """Streaming Speech-to-Text using Azure Cognitive Services Speech SDK."""

    def __init__(self) -> None:
        self._queue: asyncio.Queue[SpeechEvent | None] = asyncio.Queue()
        self._loop: asyncio.AbstractEventLoop | None = None
        self._speaker = "You"
        self._language = "en-US"
        self._started_at = 0.0
        self._push_stream = None
        self._recognizer = None
        self._closed = False
        self._reconnected = False

    async def start(self, language: str = "en-US", speaker: str = "You") -> None:
        self._language = language
        self._speaker = speaker
        self._loop = asyncio.get_running_loop()
        self._started_at = time.monotonic()
        self._closed = False
        await self._connect_sdk()

    async def _connect_sdk(self) -> None:
        settings = get_settings()
        if not settings.azure_speech_key or not settings.azure_speech_region:
            raise RuntimeError("AZURE_SPEECH_KEY and AZURE_SPEECH_REGION must be set")

        import azure.cognitiveservices.speech as speechsdk

        speech_config = speechsdk.SpeechConfig(
            subscription=settings.azure_speech_key,
            region=settings.azure_speech_region,
        )
        speech_config.speech_recognition_language = self._language

        audio_format = speechsdk.audio.AudioStreamFormat(
            samples_per_second=16000,
            bits_per_sample=16,
            channels=1,
        )
        self._push_stream = speechsdk.audio.PushAudioInputStream(stream_format=audio_format)
        audio_config = speechsdk.audio.AudioConfig(stream=self._push_stream)
        self._recognizer = speechsdk.SpeechRecognizer(
            speech_config=speech_config,
            audio_config=audio_config,
        )

        def on_recognizing(evt) -> None:
            if not self._loop or self._closed:
                return
            text = evt.result.text
            if not text:
                return
            ts = round(time.monotonic() - self._started_at, 2)
            self._loop.call_soon_threadsafe(
                self._queue.put_nowait,
                SpeechEvent(kind="partial", speaker=self._speaker, text=text, ts=ts),
            )

        def on_recognized(evt) -> None:
            if not self._loop or self._closed:
                return
            if evt.result.reason == speechsdk.ResultReason.RecognizedSpeech and evt.result.text:
                ts = round(time.monotonic() - self._started_at, 2)
                self._loop.call_soon_threadsafe(
                    self._queue.put_nowait,
                    SpeechEvent(
                        kind="final",
                        id=f"line-{uuid.uuid4().hex[:10]}",
                        speaker=self._speaker,
                        text=evt.result.text,
                        ts=ts,
                    ),
                )

        def on_canceled(evt) -> None:
            if not self._loop or self._closed:
                return
            if evt.reason == speechsdk.CancellationReason.Error:
                logger.warning("Azure STT canceled with error; attempting reconnect=%s", not self._reconnected)
                self._loop.call_soon_threadsafe(
                    asyncio.create_task, self._handle_failure(evt.error_details or "Azure STT error")
                )

        self._recognizer.recognizing.connect(on_recognizing)
        self._recognizer.recognized.connect(on_recognized)
        self._recognizer.canceled.connect(on_canceled)
        self._recognizer.start_continuous_recognition_async().get()

    async def _handle_failure(self, reason: str) -> None:
        if self._closed:
            return
        if not self._reconnected:
            self._reconnected = True
            try:
                await self._teardown_sdk()
                await self._connect_sdk()
                return
            except Exception as exc:
                reason = str(exc)

        await self._queue.put(
            SpeechEvent(
                kind="error",
                speaker=self._speaker,
                text="",
                ts=round(time.monotonic() - self._started_at, 2),
                code="stt_failed",
            )
        )
        logger.error("Azure STT failed after reconnect: %s", reason)

    async def send(self, audio: bytes) -> None:
        if self._push_stream and not self._closed:
            self._push_stream.write(audio)

    async def events(self) -> AsyncIterator[SpeechEvent]:
        while True:
            ev = await self._queue.get()
            if ev is None:
                break
            yield ev

    async def _teardown_sdk(self) -> None:
        if self._push_stream:
            try:
                self._push_stream.close()
            except Exception:
                pass
            self._push_stream = None
        if self._recognizer:
            try:
                self._recognizer.stop_continuous_recognition_async().get()
            except Exception:
                pass
            self._recognizer = None

    async def close(self) -> None:
        self._closed = True
        await self._teardown_sdk()
        await self._queue.put(None)

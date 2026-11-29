from abc import ABC, abstractmethod
from collections.abc import AsyncIterator
from dataclasses import dataclass


@dataclass
class SpeechEvent:
    kind: str  # "partial" | "final" | "error"
    speaker: str
    text: str
    ts: float
    id: str | None = None
    code: str | None = None


class SpeechProvider(ABC):
    @abstractmethod
    async def start(self, language: str = "en-US", speaker: str = "You") -> None:
        """Initialize the speech recognition stream."""

    @abstractmethod
    async def send(self, audio: bytes) -> None:
        """Push 16 kHz mono PCM16 bytes to the stream."""

    @abstractmethod
    def events(self) -> AsyncIterator[SpeechEvent]:
        """Yield partial, final, or error SpeechEvent objects."""

    @abstractmethod
    async def close(self) -> None:
        """Close the stream and release resources."""

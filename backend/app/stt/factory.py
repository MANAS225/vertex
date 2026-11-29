from app.config import get_settings
from app.stt.azure import AzureSpeechProvider
from app.stt.base import SpeechProvider
from app.stt.faster_whisper import FasterWhisperProvider
from app.stt.mock import MockProvider


def create_speech_provider(speaker_filter: bool = False) -> SpeechProvider:
    provider = get_settings().stt_provider.lower()
    if provider == "azure":
        return AzureSpeechProvider()
    if provider == "faster_whisper":
        return FasterWhisperProvider()
    return MockProvider(speaker_filter=speaker_filter)

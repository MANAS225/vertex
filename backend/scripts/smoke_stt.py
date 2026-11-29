"""
Smoke test for AzureSpeechProvider:
Generates or reads a 16 kHz mono PCM16 WAV file, streams it in ~200ms chunks,
and prints each partial/final event with delay from audio-sent time to event-received time.
"""
import asyncio
import math
import os
import struct
import sys
import time
import wave
from pathlib import Path

from dotenv import load_dotenv

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
load_dotenv(Path(__file__).resolve().parent.parent / ".env")

from app.stt.azure import AzureSpeechProvider  # noqa: E402


def ensure_sample_wav(path: Path) -> Path:
    if path.exists():
        return path
    path.parent.mkdir(parents=True, exist_ok=True)
    # Generate 3 seconds of 16 kHz mono 440 Hz sine wave (or use a real speech WAV if provided)
    sample_rate = 16000
    duration_s = 3.0
    n_samples = int(sample_rate * duration_s)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        frames = bytearray()
        for i in range(n_samples):
            val = int(8000 * math.sin(2 * math.pi * 440.0 * i / sample_rate))
            frames.extend(struct.pack("<h", val))
        wf.writeframes(bytes(frames))
    return path


async def main() -> int:
    key = os.getenv("AZURE_SPEECH_KEY", "").strip()
    region = os.getenv("AZURE_SPEECH_REGION", "").strip()
    missing = [k for k, v in [("AZURE_SPEECH_KEY", key), ("AZURE_SPEECH_REGION", region)] if not v]
    if missing:
        print(f"MISSING_ENV: {', '.join(missing)}")
        return 2

    wav_path = ensure_sample_wav(
        Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent / "sample_16k_mono.wav"
    )
    provider = AzureSpeechProvider()
    await provider.start(language=os.getenv("DEFAULT_LANGUAGE", "en-US"), speaker="You")

    last_audio_sent = time.monotonic()

    async def pump_events() -> None:
        async for ev in provider.events():
            delay_ms = round((time.monotonic() - last_audio_sent) * 1000.0, 1)
            print(f"[{ev.kind.upper()}] delay_ms={delay_ms} speaker={ev.speaker} ts={ev.ts} text={ev.text!r}")

    reader = asyncio.create_task(pump_events())
    try:
        with wave.open(str(wav_path), "rb") as wf:
            assert wf.getnchannels() == 1 and wf.getsampwidth() == 2 and wf.getframerate() == 16000, (
                "WAV must be 16 kHz mono 16-bit PCM"
            )
            chunk_frames = 3200  # 200ms at 16 kHz
            while True:
                data = wf.readframes(chunk_frames)
                if not data:
                    break
                last_audio_sent = time.monotonic()
                await provider.send(data)
                await asyncio.sleep(0.2)
        await asyncio.sleep(2.0)
    finally:
        await provider.close()
        await reader
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))

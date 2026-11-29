"""
Smoke test for the configured LLM provider:
Sends a real transcript 10 times, validates strict Pydantic JSON, and reports failure rate.
"""
import asyncio
import os
import sys
import time
from pathlib import Path

from dotenv import load_dotenv

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
load_dotenv(Path(__file__).resolve().parent.parent / ".env")

from app.llm.notes import SYSTEM_PROMPT, create_llm_client  # noqa: E402
from app.schemas import GeneratedNotes  # noqa: E402

SAMPLE_TRANSCRIPT = """[0.8s] You: Hey, thanks for jumping on. I wanted to go over the Q4 roadmap before we finalize it.
[2.0s] Remote: Sure, for the new onboarding flow, two weeks feels tight based on user research.
[3.5s] You: What if we push onboarding to three weeks and cut the settings page redesign?
[5.3s] Remote: Settings page is low-impact anyway. I am fine deprioritizing it.
[6.5s] You: Good. I will update the sprint plan tomorrow. Also, API rate limits: free 100 rpm, pro 1000 rpm?
[8.5s] Remote: Let us check with sales on pro headroom by Thursday before Friday deploy."""


async def main() -> int:
    provider = os.getenv("LLM_PROVIDER", "mock").strip().lower()
    if provider == "mock":
        print(
            "MISSING_ENV: LLM_PROVIDER is set to 'mock'. "
            "Set LLM_PROVIDER=openai (with OPENAI_API_KEY), "
            "azure_openai (with AZURE_OPENAI_ENDPOINT, AZURE_OPENAI_KEY, AZURE_OPENAI_DEPLOYMENT), "
            "or anthropic (with ANTHROPIC_API_KEY)."
        )
        return 2

    if provider == "openai" and not os.getenv("OPENAI_API_KEY"):
        print("MISSING_ENV: OPENAI_API_KEY")
        return 2
    if provider == "azure_openai" and not (
        os.getenv("AZURE_OPENAI_ENDPOINT")
        and os.getenv("AZURE_OPENAI_KEY")
        and os.getenv("AZURE_OPENAI_DEPLOYMENT")
    ):
        print("MISSING_ENV: AZURE_OPENAI_ENDPOINT, AZURE_OPENAI_KEY, AZURE_OPENAI_DEPLOYMENT")
        return 2
    if provider == "anthropic" and not os.getenv("ANTHROPIC_API_KEY"):
        print("MISSING_ENV: ANTHROPIC_API_KEY")
        return 2

    client = create_llm_client()
    runs = 10
    failures = 0

    for i in range(1, runs + 1):
        t0 = time.monotonic()
        try:
            raw = await client.complete(SYSTEM_PROMPT, SAMPLE_TRANSCRIPT)
            notes = GeneratedNotes.model_validate_json(raw)
            ms = round((time.monotonic() - t0) * 1000, 1)
            print(f"Run {i:02d}/{runs}: PASS ({ms} ms) title={notes.title!r} items={len(notes.action_items)}")
        except Exception as exc:
            failures += 1
            ms = round((time.monotonic() - t0) * 1000, 1)
            print(f"Run {i:02d}/{runs}: FAIL ({ms} ms) error={exc}")

    print(f"Summary: {runs - failures}/{runs} passed, failure_rate={failures / runs * 100:.1f}%")
    return 0 if failures == 0 else 1


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))

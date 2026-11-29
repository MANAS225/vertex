import json
import pytest
from app.llm.notes import generate_meeting_notes


class BrokenThenValidLLM:
    def __init__(self) -> None:
        self.calls = 0

    async def complete(self, system_prompt: str, user_prompt: str) -> str:
        _ = (system_prompt, user_prompt)
        self.calls += 1
        if self.calls == 1:
            return "{not valid json"
        return json.dumps(
            {
                "title": "Recovered Sync",
                "summary": "Discussed release timeline.",
                "decisions": ["Ship Friday"],
                "action_items": [
                    {
                        "text": "Send release checklist",
                        "owner": None,
                        "due": None,
                        "source_ts": 12.5,
                    }
                ],
            }
        )


class AlwaysBrokenLLM:
    def __init__(self) -> None:
        self.calls = 0

    async def complete(self, system_prompt: str, user_prompt: str) -> str:
        _ = (system_prompt, user_prompt)
        self.calls += 1
        return "totally broken output"


@pytest.mark.asyncio
async def test_notes_retry_succeeds():
    llm = BrokenThenValidLLM()
    lines = [{"speaker": "You", "text": "Let's ship Friday.", "ts": 12.5}]
    notes, is_partial = await generate_meeting_notes(lines, client=llm)
    assert llm.calls == 2
    assert is_partial is False
    assert notes.title == "Recovered Sync"
    assert notes.action_items[0].owner is None
    assert notes.action_items[0].due is None


@pytest.mark.asyncio
async def test_notes_fallback_on_double_invalid():
    llm = AlwaysBrokenLLM()
    lines = [{"speaker": "You", "text": "Testing fallback notes.", "ts": 2.0}]
    notes, is_partial = await generate_meeting_notes(lines, client=llm)
    assert llm.calls == 2
    assert is_partial is True
    assert "fallback" in notes.summary.lower()

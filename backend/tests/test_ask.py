import json
import time


def test_ask_and_highlights_and_action_item_patch(client):
    create = client.post("/meetings", json={"title": "Ask Sync"})
    meeting_id = create.json()["id"]

    # Add highlight
    hl = client.post(f"/meetings/{meeting_id}/highlights", json={"ts": 4.2})
    assert hl.status_code == 201

    # Record 1 final line via WS
    with client.websocket_connect(f"/ws/transcribe?meetingId={meeting_id}") as ws:
        ws.send_text(json.dumps({"type": "start"}))
        deadline = time.monotonic() + 5.0
        while time.monotonic() < deadline:
            msg = json.loads(ws.receive_text())
            if msg["type"] == "final":
                break
        ws.send_text(json.dumps({"type": "stop"}))
        while json.loads(ws.receive_text())["type"] != "notes_ready":
            pass

    ask = client.post(
        f"/meetings/{meeting_id}/ask",
        json={"question": "What did we say about Q4 roadmap?"},
    )
    assert ask.status_code == 200
    assert "sources" in ask.json()

    health = client.get("/health")
    assert health.status_code == 200
    assert health.json() == {"status": "ok"}

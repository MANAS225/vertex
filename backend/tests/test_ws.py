import json
import time


def test_ws_transcribe_mock_flow(client):
    create_resp = client.post(
        "/meetings",
        json={"title": "WS Test", "source_type": "mic", "language": "en-US"},
    )
    assert create_resp.status_code == 201
    meeting_id = create_resp.json()["id"]

    partials = []
    finals = []
    notes_ready = None

    with client.websocket_connect(f"/ws/transcribe?meetingId={meeting_id}") as ws:
        ws.send_text(json.dumps({"type": "start", "sourceType": "mic", "language": "en-US"}))

        # Send 200ms of 16 kHz mono PCM16 silence with 1-byte source tag (0 = mic)
        pcm = bytes(3200 * 2)
        ws.send_bytes(b"\x00" + pcm)

        # Wait until we receive at least one partial and one final from MockProvider
        deadline = time.monotonic() + 5.0
        while time.monotonic() < deadline and (not partials or not finals):
            msg = json.loads(ws.receive_text())
            if msg["type"] == "partial":
                partials.append(msg)
            elif msg["type"] == "final":
                finals.append(msg)

        assert len(partials) >= 1
        assert len(finals) >= 1
        assert finals[0]["speaker"] in ("You", "Remote")

        ws.send_text(json.dumps({"type": "stop"}))

        while True:
            msg = json.loads(ws.receive_text())
            if msg["type"] == "notes_ready":
                notes_ready = msg
                break

    assert notes_ready == {"type": "notes_ready", "meetingId": meeting_id}

    detail = client.get(f"/meetings/{meeting_id}")
    assert detail.status_code == 200
    body = detail.json()
    assert body["status"] in ("ready", "partial")
    assert len(body["transcript"]) >= 1
    assert body["summary"] != ""

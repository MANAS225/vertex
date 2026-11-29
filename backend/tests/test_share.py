def test_share_token_and_revoke(client):
    create = client.post("/meetings", json={"title": "Private Sync"})
    assert create.status_code == 201
    meeting_id = create.json()["id"]

    share = client.post(f"/meetings/{meeting_id}/share")
    assert share.status_code == 200
    token = share.json()["token"]
    assert len(token) >= 32

    shared = client.get(f"/shared/{token}")
    assert shared.status_code == 200
    data = shared.json()
    assert data["title"] == "Private Sync"
    # Must never leak private meeting ID
    assert "meetingId" not in data
    assert "meeting_id" not in data
    assert meeting_id not in str(data)

    revoke = client.delete(f"/meetings/{meeting_id}/share")
    assert revoke.status_code == 204

    after_revoke = client.get(f"/shared/{token}")
    assert after_revoke.status_code == 404

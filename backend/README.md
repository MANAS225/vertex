# Vertex API

FastAPI + async WebSocket backend for **Vertex** ("Open a tab. Start talking.").

- **Real-time transcription**: WebSocket `/ws/transcribe?meetingId=...` with per-source STT streams (`mic` -> `"You"`, `tab` -> `"Remote"`).
- **Audio privacy**: Raw audio is streamed in memory to the STT provider and **never stored** on disk or in the database.
- **Persistent transcripts**: Every `final` transcript line is saved immediately to SQLite (or Postgres via `DATABASE_URL`) so crashes or refreshes never lose a meeting.
- **LLM notes**: Strict Pydantic-validated JSON notes (`title`, `summary`, `decisions`, `action_items`) with chunking for long meetings, 1 automatic retry on invalid JSON, and a safe `"partial"` fallback.
- **Share links**: Cryptographically random 43-char tokens (`secrets.token_urlsafe(32)`), revocable via `DELETE`, serving a read-only view with zero private meeting IDs.

## Setup & Run (Local)

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

## Run with Docker

```bash
cd backend
cp .env.example .env
docker compose up --build
```

> **Production Deploy Note**: Always run behind a TLS/reverse proxy (Caddy, Nginx, Cloudflare, or Fly/Render) so the frontend connects over `https://` and `wss://` (`NEXT_PUBLIC_WS_URL=wss://api.yourdomain.com/ws/transcribe`).

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `FRONTEND_ORIGIN` | `http://localhost:3000` | Allowed CORS & WebSocket `Origin` |
| `DATABASE_URL` | Existing local SQLite file | SQLAlchemy async URL (`postgresql+asyncpg://...` for Postgres) |
| `STT_PROVIDER` | `mock` | `azure`, `mock`, or `faster_whisper` |
| `AZURE_SPEECH_KEY` | `""` | Azure Cognitive Services Speech key |
| `AZURE_SPEECH_REGION` | `""` | Azure Speech region (e.g. `eastus`) |
| `DEFAULT_LANGUAGE` | `en-US` | Default BCP-47 recognition language |
| `LLM_PROVIDER` | `mock` | `openai`, `azure_openai`, `anthropic`, or `mock` |
| `OPENAI_API_KEY` | `""` | OpenAI API key |
| `OPENAI_MODEL` | `gpt-4o-mini` | OpenAI model |
| `AZURE_OPENAI_ENDPOINT` | `""` | Azure OpenAI endpoint |
| `AZURE_OPENAI_KEY` | `""` | Azure OpenAI API key |
| `AZURE_OPENAI_DEPLOYMENT` | `""` | Azure OpenAI deployment name |
| `ANTHROPIC_API_KEY` | `""` | Anthropic API key |
| `ANTHROPIC_MODEL` | `claude-3-5-haiku-latest` | Anthropic model |
| `MAX_MEETING_SECONDS` | `7200` | Max recording duration per session |
| `MAX_WS_MESSAGE_BYTES` | `65536` | Max incoming WebSocket frame size |
| `RATE_LIMIT_SHARE_PER_MIN` | `20` | Share endpoint rate limit per IP |
| `RATE_LIMIT_ASK_PER_MIN` | `15` | Ask endpoint rate limit per IP |
| `EXPORT_WEBHOOK_URL` | `""` | Optional Jira / Azure DevOps webhook URL |
| `EXPORT_WEBHOOK_TOKEN` | `""` | Optional Bearer token for webhook |

## API Reference

- `GET /health` — Health check (`{"status": "ok"}`)
- `WS /ws/transcribe?meetingId=...` — Live audio + transcript stream
  - Client sends: `{"type": "start", "language"?: "en-US", "sourceType"?: "mic"|"tab"|"both"}`, binary PCM16 16 kHz mono frames (either JSON header + `\n` + PCM16, or 1-byte source tag `0x00`/`0x01` + PCM16), then `{"type": "stop"}`
  - Server sends: `partial {type, speaker, text, ts}`, `final {type, id, speaker, text, ts}`, `notes_ready {type, meetingId}`, `error {type, code, message}`
- `POST /meetings` — Create a meeting (`title`, `source_type`, `language`)
- `GET /meetings` — List all meetings
- `GET /meetings/{id}` — Full meeting transcript, notes, highlights, and status
- `PATCH /meetings/{id}/action-items/{item_id}` — Toggle `done` or edit `text`/`owner`/`due`
- `POST /meetings/{id}/highlights` — Save highlight timestamp `{ "ts": number }`
- `POST /meetings/{id}/share` — Generate random share token
- `DELETE /meetings/{id}/share` — Revoke active share tokens
- `GET /shared/{token}` — Read-only shared notes & transcript (no private meeting ID)
- `POST /meetings/{id}/ask` — Ask a question against a meeting's transcript
- `POST /ask` — Ask a question across all meeting transcripts
- `POST /meetings/{id}/export/webhook` — Export action items to configured webhook (3 retries)

## Tests

```bash
cd backend
pytest
```

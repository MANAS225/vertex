# Vertex — Open a tab. Start talking.

A calm, warm, browser-native meeting recorder and live transcription app built with Next.js (App Router), TypeScript, Tailwind CSS, Framer Motion, React Three Fiber, and Zustand.

## Running Locally

### 1. Frontend

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### 2. Backend (for live mode)

See `../backend/README.md` to start the FastAPI server on `http://localhost:8000`, then set in `.env.local`:

```env
NEXT_PUBLIC_USE_MOCK=false
NEXT_PUBLIC_WS_URL=ws://localhost:8000/ws/transcribe
```

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_USE_MOCK` | `true` | `true` uses in-browser `MockClient`; `false` uses `WebSocketClient` |
| `NEXT_PUBLIC_WS_URL` | `ws://localhost:8000/ws/transcribe` | Backend WebSocket URL |

## WebSocket Message Format

- **Connect**: `ws://.../ws/transcribe?meetingId=<id>`
- **Client -> Server**:
  - Text JSON: `{"type": "start", "meetingId": "..."}`
  - Binary frames: `{"type":"audio","source":"mic"|"tab","sampleRate":16000}\n` + 16 kHz mono Int16 PCM bytes (~200 ms chunks via `AudioWorklet`)
  - Text JSON: `{"type": "stop"}`
- **Server -> Client**:
  - `{"type": "partial", "speaker": "You"|"Remote", "text": "...", "ts": 12.4}`
  - `{"type": "final", "id": "...", "speaker": "You"|"Remote", "text": "...", "ts": 12.4}`
  - `{"type": "notes_ready", "meetingId": "..."}`
  - `{"type": "error", "code": "...", "message": "..."}`

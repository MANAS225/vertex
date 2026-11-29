# Vertex

**Open a tab. Start talking.** Vertex records a call from your microphone or a shared browser tab, shows a live transcript, and gives you shareable notes the moment the call ends. No install. No meeting bot.

> Add screenshots here: `docs/landing.png`, `docs/recording.png`, `docs/notes.png`
> Add a 30-second demo GIF or video link here.

---

## The Problem

Team leads sit in back-to-back calls. Today they face three things:

- Notes are written by hand, so they miss things or stop listening.
- Most note tools send a bot into the call, or need an app install.
- Summaries arrive late, often after the next meeting has started.

## Our Solution

- Open a link in Chrome or Edge and press record.
- Capture your mic, a shared meeting tab, or both.
- See the transcript live, with speaker labels and timestamps.
- When you stop, get a summary, decisions and action items.
- Share the notes with a read-only link.

## Features

| Feature | Status | Notes |
|---|---|---|
| Record from microphone | `<Done / Partial>` | |
| Record from shared browser tab | `<Done / Partial>` | User must tick "Share tab audio" |
| Live transcript, under 2 s lag | `<Done / Not tested>` | See Performance section |
| Speaker labels and timestamps | `<Done / Partial>` | "You" = mic, "Remote" = tab audio |
| Summary, decisions, action items | `<Done / Not tested>` | Needs a real LLM key |
| Read-only share link | `<Done>` | Random token, can be revoked |
| Works on desktop Chrome and Edge | `<Done / Not tested>` | |
| Highlight a moment | `<Done / Not built>` | Stretch |
| Ask questions of past meetings | `<Done / Partial>` | Stretch |
| Multi-language transcription | `<Not built / Partial>` | Stretch |
| Send action items by webhook | `<Not tested>` | Stretch, needs a webhook URL |

## How It Works

```mermaid
flowchart LR
  A[Mic / Shared tab] --> B[AudioWorklet]
  B -->|PCM audio chunks| C[WebSocket]
  C --> D[FastAPI backend]
  D --> E[Speech-to-text]
  E -->|partial + final lines| C
  D --> F[(SQLite)]
  D -->|on stop| G[LLM]
  G --> F
  F --> H[Notes page + share link]
```

1. The browser captures audio from the mic and/or a shared tab.
2. An AudioWorklet turns it into small 16 kHz mono chunks (about 200 ms each).
3. Chunks stream to the backend over a WebSocket.
4. The backend sends them to a speech-to-text service.
5. Partial and final text lines stream back and appear on screen.
6. When you stop, the full transcript goes to an LLM, which returns a summary, decisions and action items as strict JSON.
7. Notes are saved. You can create a read-only link to share them.

## Tech Stack

| Layer | Tech | Why |
|---|---|---|
| Frontend | Next.js, TypeScript, Tailwind | Fast to build, easy to deploy |
| Motion and 3D | Framer Motion, React Three Fiber | Smooth animation and the voice-flow visuals |
| Audio | Web Audio API, AudioWorklet, `getUserMedia`, `getDisplayMedia` | Low delay capture of mic and tab audio |
| Backend | Python, FastAPI, WebSocket | Async streaming, simple API |
| Speech-to-text | `<Azure Speech>` | Real-time streaming results |
| Notes | `<Azure OpenAI / other LLM>` | Summary, decisions, action items |
| Database | SQLite | Zero setup. Can move to Postgres |
| Tests | pytest | WebSocket, notes and share-link tests |

## Performance

Only measured numbers belong here.

| Test | Result |
|---|---|
| Mock mode, first final line lag | `<fill in, e.g. 1385 ms>` (mock provider, not a real speech service) |
| Real speech service, lag p50 / p95 | `<Not measured / fill in>` |
| Test conditions | `<laptop, network, date>` |

## How to Run

### Requirements

- Node.js `<version>` or newer
- Python 3.12 or newer
- Chrome or Edge on desktop
- Docker (optional)

### Quick start (Mock mode, no keys needed)

Backend:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # leave STT_PROVIDER=mock and LLM_PROVIDER=mock
uvicorn app.main:app --reload --port 8000
```

Frontend (new terminal):

```bash
cd frontend
npm install
cp .env.example .env.local       # set NEXT_PUBLIC_USE_MOCK=false to use the backend
npm run dev
```

Open http://localhost:3000.

### Real mode (needs API keys)

Set these in `backend/.env`. Never commit this file.

| Variable | What it is |
|---|---|
| `STT_PROVIDER` | `azure` for real speech-to-text, `mock` for the demo script |
| `AZURE_SPEECH_KEY` | Key from your Azure Speech resource |
| `AZURE_SPEECH_REGION` | Region of that resource, for example `eastus` |
| `LLM_PROVIDER` | `azure_openai`, `openai`, `anthropic` or `mock` |
| `AZURE_OPENAI_ENDPOINT` | Azure OpenAI endpoint (if used) |
| `AZURE_OPENAI_KEY` | Azure OpenAI key (if used) |
| `AZURE_OPENAI_DEPLOYMENT` | Deployment name (if used) |
| `DEMO_FALLBACK` | `true` switches to the mock provider if the speech service fails |
| `EXPORT_WEBHOOK_URL` | Optional. Jira or Azure DevOps webhook for action items |

Set these in `frontend/.env.local`:

| Variable | What it is |
|---|---|
| `NEXT_PUBLIC_WS_URL` | Backend WebSocket URL, for example `ws://localhost:8000/ws/transcribe` |
| `NEXT_PUBLIC_USE_MOCK` | `true` runs the frontend with no backend |

### Docker

```bash
docker compose up --build
```

### Run tests

```bash
cd backend
pytest -v
```

### Test tab audio

1. Open a meeting (Google Meet, Teams web, or any tab with sound).
2. In Vertex, choose **Browser tab** or **Both**, then press Start.
3. Pick the meeting tab in the Chrome dialog.
4. Tick **Share tab audio**. If you skip this, there is no sound to transcribe.
5. Speak, or play audio in the tab, and watch the transcript.

## Project Structure

```
vertex/
├── frontend/          Next.js app (landing, recorder, notes, shared view)
├── backend/           FastAPI server (WebSocket, REST API, notes, database)
├── docs/              Architecture, message format, API list, screenshots
├── docker-compose.yml Runs frontend and backend together
└── README.md
```

## Privacy and Security

- Raw audio is not stored. Only text is saved.
- Share links use long random tokens and can be revoked.
- The shared page shows read-only notes and never exposes the private meeting ID.
- Transcript text and API keys are not written to logs.
- Cross-origin requests are limited to the frontend origin.

## Known Limits

- Desktop Chrome and Edge only. Other browsers are not supported.
- Tab audio needs the user to allow it each time.
- `<List anything untested: real speech service, LLM, webhook>`
- Speaker labels are "You" and "Remote". Detecting more than two speakers is not built.

## Roadmap

- Real speaker detection for more than two people
- Multi-language transcription
- Better search across past meetings
- User accounts and private storage

## Credits

- Speech-to-text: `<provider>`
- LLM: `<provider>`
- Sample meeting audio: `<source and license>`
- 3D assets: procedural shapes, or `<source and license>`

## License

MIT. See `LICENSE`.

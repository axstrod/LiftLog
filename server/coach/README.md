# LiftLog coach server (optional)

The app works fully without this. It powers "Ask the coach" chat, where Claude explains
numbers the app has already computed. The server exists so your Anthropic API key never
ships inside the phone app.

What it does:

- Accepts `POST /coach` with `{ payload, question }` and an `Authorization: Bearer <COACH_TOKEN>` header.
- Sends a fixed system prompt (`src/domain/coach-chat.ts`) plus the facts JSON to `claude-opus-5-5`.
- Rejects replies that contain numbers not present in the facts (`ok: false` with `unknownNumbers`).
- Server-side refusal fallback is on (`fallbacks: "default"`), so a safety decline is retried on a fallback model in the same call.

## Run it locally

```bash
cd server/coach
npm install
ant auth login        # or: export ANTHROPIC_API_KEY=...
export COACH_TOKEN=$(openssl rand -hex 16)
npm start             # listens on :8787
```

Costs are per request (a short question is a few thousand input tokens). To host it,
any Node 22 host works (Render, Fly.io, a small VPS); set the same environment variables there.

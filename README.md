# YouTube Automation System

End-to-end content pipeline:

1. **Script generation** — Claude (`claude-opus-4-7`) turns a topic into a structured script (title, description, tags, scenes with per-scene narration + visual query).
2. **Text-to-speech** — ElevenLabs synthesizes narration audio per scene.
3. **Stock footage** — Pexels supplies B-roll matching each scene's visual query.
4. **Video assembly** — `ffmpeg` trims/loops footage to narration length, normalizes to 1080p, and concatenates scenes.
5. **Upload** — Google API client publishes to YouTube via OAuth 2.0 (loopback flow).

## Prerequisites

- Node.js ≥ 20
- `ffmpeg` and `ffprobe` available on `$PATH` (`brew install ffmpeg` / `apt install ffmpeg`)
- API keys for Anthropic, ElevenLabs, Pexels
- A Google Cloud OAuth 2.0 Client ID of type **Desktop app** with the YouTube Data API v3 enabled

## Setup

```bash
npm install
cp .env.example .env
# Fill in keys in .env
```

### One-time YouTube authorization

```bash
npm run auth
```

This prints an authorization URL. Open it, grant access, and the access/refresh tokens are cached to `youtube-token.json` (gitignored). Subsequent runs reuse the cached token.

## Run

Generate and assemble a video without uploading:

```bash
npm run dev -- --topic "Why octopuses are so smart"
```

Generate, assemble, and upload (default: private):

```bash
npm run dev -- --topic "Why octopuses are so smart" --upload
```

Public upload:

```bash
npm run dev -- --topic "Why octopuses are so smart" --upload --privacy public
```

## Output layout

Each run creates a timestamped directory under `outputs/`:

```
outputs/2026-05-09T12-34-56-789Z/
  script.json
  scene-000.mp3 … scene-NNN.mp3
  footage-000.mp4 … footage-NNN.mp4
  segment-000.mp4 … segment-NNN.mp4
  final.mp4
```

## Notes

- The Pexels footage filter prefers 1920×1080 mp4. Footage is looped if shorter than the narration it accompanies and cropped to fill 1920×1080 otherwise.
- The OAuth flow uses `http://localhost:4321/oauth2callback`. Add this exact URI to your OAuth client's authorized redirect URIs in the Google Cloud Console.
- YouTube uploads default to **private** — flip with `--privacy unlisted` or `--privacy public`.
- Costs you'll incur per run: Claude tokens (small — system prompt is cached), ElevenLabs characters, Pexels (free with attribution per their TOS), YouTube API (free within quota).

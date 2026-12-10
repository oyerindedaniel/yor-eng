# Ohùn — Yoruba to English

A small Next.js app for translating Yoruba audio recordings into English text with the OpenAI API.

## Requirements

- Node.js 20.9 or newer
- An OpenAI API key with API billing enabled

## Start locally

```powershell
npm install
Copy-Item .env.example .env.local
```

Open `.env.local`, replace `your_openai_api_key_here` with your API key, then run:

```powershell
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000).

The API key is read only by the server and must never be prefixed with `NEXT_PUBLIC_`. Audio is sent to OpenAI when you press **Translate audio**. The API accepts MP3, WAV, M4A, MP4, WebM, OGG, and FLAC files up to 25 MB. English translation currently uses OpenAI's `whisper-1` audio translations endpoint; OpenAI has announced its shutdown for February 26, 2027, so the endpoint should be migrated before then.

## Scripts

- `npm run dev` — local development server
- `npm run build` — production build
- `npm run start` — serve the production build
- `npm run lint` — lint the project

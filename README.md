# Ohùn — Yoruba to English

A focused Next.js app for turning Yoruba audio recordings into English text with OpenAI.

## Requirements

- Node.js 20.9 or newer
- An OpenAI API key with API billing enabled

## Start locally

```powershell
npm install
Copy-Item .env.example .env.local
```

Put your API key in `.env.local`, then start the app:

```powershell
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000).

The API key is only used on the server. Never prefix it with `NEXT_PUBLIC_`. Audio is sent to OpenAI when you choose **Translate to English**. For reliable uploads on Vercel, this app accepts MP3, WAV, M4A, MP4, WebM, OGG, and FLAC recordings up to 4 MB.

English translation currently uses OpenAI's `whisper-1` audio translations endpoint. OpenAI has announced its shutdown for February 26, 2027, so the endpoint needs migration before then.

## Scripts

- `npm run dev` — local development server
- `npm run build` — production build
- `npm run start` — serve the production build
- `npm run lint` — lint the project
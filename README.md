# yor-eng — Yoruba to English

A focused Next.js app for turning Yoruba audio recordings into English text with OpenAI or Naija Speech API. The production branch is `main`.

## Requirements

- Node.js 20.9 or newer
- An OpenAI API key, or a Naija Speech API key for non-commercial use

## Start locally

```powershell
npm install
Copy-Item .env.example .env.local
```

Choose a provider in `.env.local` with `TRANSLATION_PROVIDER=openai` or `TRANSLATION_PROVIDER=naija`. Add its server-side key as `OPENAI_API_KEY` or `NAIJA_ASR_KEY`, then start the app:

```powershell
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000).

The API key is only used on the server. Never prefix it with `NEXT_PUBLIC_`. The app accepts MP3, WAV, M4A, MP4, WebM, OGG, and FLAC recordings up to 20 MB. Audio is decoded and split in the browser into sequential mono 16 kHz WAV parts of at most 55 seconds and 3 MiB. This keeps each request under Vercel's default function body limit and Naija Speech API's 60-second speech translation limit; sentence context can be reduced at part boundaries.

OpenAI mode uses the `whisper-1` audio translations endpoint. Naija mode uses Naija Speech API's speech translation endpoint. Naija Speech API is free for non-commercial use, has a 10 requests per minute limit and a 120-minute daily audio limit, and requires showing the returned NCAIR / N-ATLaS attribution. Audio is temporarily processed on Hugging Face and deleted within an hour. Review its [licence](https://asr.naijallm.com/) before enabling it for public or commercial use.

## Scripts

- `npm run dev` — local development server
- `npm run build` — production build
- `npm run start` — serve the production build
- `npm run lint` — lint the project

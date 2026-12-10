import OpenAI from "openai";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
const MAX_FILE_SIZE = 25 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["audio/mpeg", "audio/mp3", "audio/mp4", "audio/x-m4a", "audio/m4a", "audio/wav", "audio/x-wav", "audio/webm", "audio/ogg", "audio/flac", "video/mp4"]);

export async function POST(request: Request) {
  if (!process.env.OPENAI_API_KEY) return NextResponse.json({ error: "Add your OpenAI API key to .env.local, then restart the app." }, { status: 503 });
  let form: FormData;
  try { form = await request.formData(); } catch { return NextResponse.json({ error: "Could not read the uploaded audio." }, { status: 400 }); }
  const audio = form.get("audio");
  if (!(audio instanceof File)) return NextResponse.json({ error: "Choose an audio file to continue." }, { status: 400 });
  if (audio.size === 0) return NextResponse.json({ error: "This file is empty." }, { status: 400 });
  if (audio.size > MAX_FILE_SIZE) return NextResponse.json({ error: "This file is over 25 MB. Please choose a smaller recording." }, { status: 413 });
  if (audio.type && !ALLOWED_TYPES.has(audio.type)) return NextResponse.json({ error: "Use an MP3, WAV, M4A, MP4, WebM, OGG, or FLAC file." }, { status: 415 });
  try {
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const result = await openai.audio.translations.create({ file: audio, model: "whisper-1", response_format: "text" });
    return NextResponse.json({ translation: result.text });
  } catch (error) {
    console.error("Audio translation failed:", error);
    const message = error instanceof OpenAI.APIError && error.status === 401 ? "OpenAI did not accept the API key. Check OPENAI_API_KEY in .env.local." : error instanceof OpenAI.APIError && error.status === 429 ? "OpenAI usage limit reached. Check your API billing and try again." : "We couldn’t translate this recording. Check your connection and try again.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
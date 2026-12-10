import OpenAI from "openai";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
const MAX_FILE_SIZE = 4 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set([".mp3", ".wav", ".m4a", ".mp4", ".webm", ".ogg", ".flac", ".mpeg", ".mpga"]);

function errorResponse(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export async function POST(request: Request) {
  if (!process.env.OPENAI_API_KEY) {
    return errorResponse("Translation isn’t configured yet. Add OPENAI_API_KEY to the deployment’s environment variables.", 503);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return errorResponse("We couldn’t read this upload. Choose an audio file under 4 MB and try again.", 400);
  }

  const audio = form.get("audio");
  if (!(audio instanceof File)) return errorResponse("Choose an audio file before translating.", 400);
  if (audio.size === 0) return errorResponse("This file is empty. Choose a recording that contains audio.", 400);
  if (audio.size > MAX_FILE_SIZE) return errorResponse("This file is over 4 MB. Choose a smaller audio file and try again.", 413);

  const extension = audio.name.slice(audio.name.lastIndexOf(".")).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(extension)) {
    return errorResponse("This file type isn’t supported. Use MP3, WAV, M4A, MP4, WEBM, OGG, or FLAC.", 415);
  }

  try {
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const result = await openai.audio.translations.create({
      file: audio,
      model: "whisper-1",
      response_format: "json",
    });

    if (!result.text.trim()) {
      return errorResponse("No speech came through clearly. Try a louder or clearer Yoruba recording.", 422);
    }
    return NextResponse.json({ translation: result.text });
  } catch (error) {
    console.error("Audio translation failed:", error);
    if (error instanceof OpenAI.APIError) {
      if (error.status === 401 || error.status === 403) {
        return errorResponse("OpenAI rejected the API key. Check the key configured for this deployment.", 503);
      }
      if (error.status === 429) {
        const message = error.code === "insufficient_quota"
          ? "OpenAI API credits are unavailable. Check billing for the account linked to this key."
          : "OpenAI is receiving too many requests. Wait a moment and try again.";
        return errorResponse(message, 429);
      }
      if (error.status === 413 || error.code === "file_too_large") {
        return errorResponse("This recording is too large for OpenAI to process. Choose a shorter or smaller file.", 413);
      }
      if (error.status === 415 || error.code === "invalid_file_format") {
        return errorResponse("OpenAI couldn’t read this audio format. Try an MP3 or WAV recording.", 415);
      }
      if (error.status === 400) {
        return errorResponse("OpenAI couldn’t process this recording. Check that it contains clear Yoruba speech and try again.", 422);
      }
      if (error.status >= 500) {
        return errorResponse("OpenAI’s translation service is temporarily unavailable. Try again shortly.", 502);
      }
    }
    return errorResponse("We couldn’t reach OpenAI. Check your connection and try again.", 502);
  }
}

import OpenAI from "openai";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
const MAX_FILE_SIZE = 3 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set([".mp3", ".wav", ".m4a", ".mp4", ".webm", ".ogg", ".flac", ".mpeg", ".mpga"]);
const NAIJA_BASE_URL = "https://asr.naijallm.com/v1";

type TranslationProvider = "openai" | "naija";

function errorResponse(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return errorResponse("We couldn’t read this audio part. Please try the upload again.", 400);
  }

  const requestedProvider = form.get("provider");
  const fallbackProvider = process.env.TRANSLATION_PROVIDER?.toLowerCase() === "naija" ? "naija" : "openai";
  const provider = (typeof requestedProvider === "string" ? requestedProvider : fallbackProvider) as TranslationProvider;
  if (provider !== "openai" && provider !== "naija") {
    return errorResponse("Choose OpenAI or Naija Speech API as the translation provider.", 400);
  }
  const apiKey = provider === "naija" ? process.env.NAIJA_ASR_KEY : process.env.OPENAI_API_KEY;
  if (!apiKey) {
    const variable = provider === "naija" ? "NAIJA_ASR_KEY" : "OPENAI_API_KEY";
    return errorResponse(`${provider === "naija" ? "Naija Speech API" : "OpenAI"} is not configured. Add ${variable} to the deployment’s environment variables.`, 503);
  }

  const audio = form.get("audio");
  if (!(audio instanceof File)) return errorResponse("Choose an audio file before translating.", 400);
  if (audio.size === 0) return errorResponse("This file is empty. Choose a recording that contains audio.", 400);
  if (audio.size > MAX_FILE_SIZE) return errorResponse("This audio part is too large. Please try the upload again.", 413);

  const extension = audio.name.slice(audio.name.lastIndexOf(".")).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(extension)) {
    return errorResponse("This file type isn’t supported. Use MP3, WAV, M4A, MP4, WEBM, OGG, or FLAC.", 415);
  }

  try {
    if (provider === "naija") {
      const body = new FormData();
      body.append("file", audio, audio.name);
      body.append("language", "yo");
      body.append("target", "en");
      body.append("response_format", "json");

      const response = await fetch(`${NAIJA_BASE_URL}/audio/translations`, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}` },
        body,
        signal: AbortSignal.timeout(120_000),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = typeof data?.error?.message === "string" ? data.error.message : "Naija Speech API couldn’t translate this audio part.";
        if (response.status === 401 || response.status === 403) return errorResponse("Naija Speech API rejected the key. Check NAIJA_ASR_KEY in the deployment settings.", 503);
        if (response.status === 429) return errorResponse("Naija Speech API is rate limited. Wait a moment and try again.", 429);
        if (response.status === 413) return errorResponse("This audio part is too long for Naija Speech API. Try a shorter recording.", 413);
        console.error("Naija Speech API error:", response.status, message);
        return errorResponse(message, response.status >= 500 ? 502 : response.status);
      }
      if (typeof data?.text !== "string") return errorResponse("Naija Speech API returned an unexpected response. Please try again.", 502);
      return NextResponse.json({ translation: data.text, transcript: data.transcript, attribution: data.attribution });
    }

    const openai = new OpenAI({ apiKey });
    const result = await openai.audio.translations.create({ file: audio, model: "whisper-1", response_format: "json" });
    return NextResponse.json({ translation: result.text });
  } catch (error) {
    console.error("Audio translation failed:", error);
    if (error instanceof Error && error.name === "TimeoutError") {
      return errorResponse("Translation took too long. Try again or use a shorter recording.", 504);
    }
    if (error instanceof OpenAI.APIError) {
      if (error.status === 401 || error.status === 403) {
        return errorResponse("OpenAI rejected the API key. Check OPENAI_API_KEY in the deployment settings.", 503);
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

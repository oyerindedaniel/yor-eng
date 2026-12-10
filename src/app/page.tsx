"use client";

import { ChangeEvent, DragEvent, useRef, useState } from "react";
import { ArrowRight, Check, Clipboard, FileAudio2, LoaderCircle, Upload, X } from "lucide-react";

type Result = { translation: string; originalName: string; attribution?: string };
type Provider = "openai" | "naija";
const MAX_UPLOAD_BYTES = 20_000_000;
const MAX_PART_BYTES = 3 * 1024 * 1024;
const MAX_PART_SECONDS = 55;
const WAV_SAMPLE_RATE = 16_000;
const ACCEPTED = ".mp3,.wav,.m4a,.mp4,.webm,.ogg,.flac,.mpeg,.mpga";
const ALLOWED_EXTENSIONS = new Set([".mp3", ".wav", ".m4a", ".mp4", ".webm", ".ogg", ".flac", ".mpeg", ".mpga"]);
const formatBytes = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

async function* splitIntoWavParts(file: File, maxPartBytes = MAX_PART_BYTES): AsyncGenerator<{ part: File; index: number; total: number }> {
  const context = new AudioContext({ sampleRate: WAV_SAMPLE_RATE });
  try {
    const audio = await context.decodeAudioData(await file.arrayBuffer());
    const samplesPerPart = Math.min(Math.floor((maxPartBytes - 44) / 2), WAV_SAMPLE_RATE * MAX_PART_SECONDS);
    const partCount = Math.ceil(audio.length / samplesPerPart);

    for (let partIndex = 0; partIndex < partCount; partIndex += 1) {
      const start = partIndex * samplesPerPart;
      const sampleCount = Math.min(samplesPerPart, audio.length - start);
      const pcmBytes = sampleCount * 2;
      const buffer = new ArrayBuffer(44 + pcmBytes);
      const view = new DataView(buffer);
      const writeText = (offset: number, value: string) => {
        for (let index = 0; index < value.length; index += 1) view.setUint8(offset + index, value.charCodeAt(index));
      };

      writeText(0, "RIFF");
      view.setUint32(4, 36 + pcmBytes, true);
      writeText(8, "WAVE");
      writeText(12, "fmt ");
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true);
      view.setUint16(22, 1, true);
      view.setUint32(24, WAV_SAMPLE_RATE, true);
      view.setUint32(28, WAV_SAMPLE_RATE * 2, true);
      view.setUint16(32, 2, true);
      view.setUint16(34, 16, true);
      writeText(36, "data");
      view.setUint32(40, pcmBytes, true);

      const channels = Array.from({ length: audio.numberOfChannels }, (_, channel) => audio.getChannelData(channel));
      for (let sampleIndex = 0; sampleIndex < sampleCount; sampleIndex += 1) {
        let sample = 0;
        for (const channel of channels) sample += channel[start + sampleIndex] / channels.length;
        const clipped = Math.max(-1, Math.min(1, sample));
        view.setInt16(44 + sampleIndex * 2, clipped < 0 ? clipped * 0x8000 : clipped * 0x7fff, true);
      }

      yield { part: new File([buffer], `part-${partIndex + 1}.wav`, { type: "audio/wav" }), index: partIndex, total: partCount };
    }
  } catch {
    throw new Error("This browser couldn’t split this audio format. Try converting it to MP3 or WAV and upload it again.");
  } finally {
    await context.close();
  }
}

export default function Home() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [partialTranslation, setPartialTranslation] = useState("");
  const [partialAttribution, setPartialAttribution] = useState("");
  const [completedParts, setCompletedParts] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [copied, setCopied] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [provider, setProvider] = useState<Provider>("openai");

  function pick(next?: File) {
    if (!next) return;
    setResult(null);
    setError("");
    setPartialTranslation("");
    setPartialAttribution("");
    setCompletedParts(0);
    setCopied(false);
    const extension = next.name.slice(next.name.lastIndexOf(".")).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(extension)) {
      setFile(null);
      setError("This file type isn’t supported. Choose MP3, WAV, M4A, MP4, WEBM, OGG, or FLAC.");
    } else if (next.size === 0) {
      setFile(null);
      setError("This file is empty. Choose an audio recording and try again.");
    } else if (next.size > MAX_UPLOAD_BYTES) {
      setFile(null);
      setError("This file is over 20 MB. Choose a smaller audio file and try again.");
    } else {
      setFile(next);
    }
  }

  function onInput(event: ChangeEvent<HTMLInputElement>) {
    pick(event.target.files?.[0]);
    event.target.value = "";
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    pick(event.dataTransfer.files?.[0]);
  }

  async function translate() {
    if (!file || busy) return;
    setBusy(true);
    setError("");
    setPartialTranslation("");
    setPartialAttribution("");
    setCompletedParts(0);
    try {
      setProgress("PREPARING AUDIO…");
      const translations: string[] = [];
      const attributions = new Set<string>();

      for await (const { part, index, total } of splitIntoWavParts(file, MAX_PART_BYTES)) {
        setProgress(total > 1 ? `TRANSLATING PART ${index + 1} OF ${total}…` : "TRANSLATING AUDIO…");
        const body = new FormData();
        body.append("audio", part);
        body.append("provider", provider);
        const response = await fetch("/api/translate", { method: "POST", body });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || "Translation failed. Please try again.");
        translations.push(data.translation ?? "");
        if (typeof data.attribution === "string" && data.attribution.trim()) attributions.add(data.attribution.trim());
        setPartialTranslation(translations.filter((text) => text.trim()).join("\n\n"));
        setPartialAttribution([...attributions].join(" "));
        setCompletedParts(index + 1);
      }

      const translation = translations.filter((text) => text.trim()).join("\n\n");
      if (!translation) throw new Error("No speech came through clearly. Try a louder or clearer Yoruba recording.");
      setResult({ translation, originalName: file.name, attribution: [...attributions].join(" ") || undefined });
    } catch (cause) {
      setError(cause instanceof TypeError ? "Could not reach the server. Check your connection and try again." : cause instanceof Error ? cause.message : "Translation failed. Please try again.");
    } finally {
      setBusy(false);
      setProgress("");
    }
  }

  async function copy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.translation);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Couldn’t copy automatically. Select the translation and copy it instead.");
    }
  }

  function reset() {
    setFile(null);
    setResult(null);
    setError("");
    setCopied(false);
    setPartialTranslation("");
    setPartialAttribution("");
    setCompletedParts(0);
  }

  return (
    <main className="app-shell">
      <header className="topbar"><a className="brand" href="#top">yor-eng</a><span className="topbar-language">YORUBA <b>→</b> ENGLISH</span></header>

      <section className="translator" id="top">
        <div className="intro"><p className="eyebrow">YORUBA AUDIO TRANSLATOR</p><h1>Yoruba, in English.</h1><p className="intro-copy">Upload a recording. Get the English translation.</p></div>

        {!result ? <>
          <div className="provider-picker" role="group" aria-label="Translation provider">
            <span className="eyebrow">TRANSLATE WITH</span>
            <div className="provider-options">
              <button type="button" className={provider === "openai" ? "provider-option is-selected" : "provider-option"} aria-pressed={provider === "openai"} disabled={busy} onClick={() => setProvider("openai")}>OpenAI</button>
              <button type="button" className={provider === "naija" ? "provider-option is-selected" : "provider-option"} aria-pressed={provider === "naija"} disabled={busy} onClick={() => setProvider("naija")}>Naija Speech</button>
            </div>
          </div>
          <div className={`upload-box ${dragging ? "is-dragging" : ""} ${file ? "has-file" : ""}`} onDragEnter={(event) => { event.preventDefault(); setDragging(true); }} onDragOver={(event) => event.preventDefault()} onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false); }} onDrop={onDrop}>
            <input ref={inputRef} className="file-input" type="file" accept={ACCEPTED} onChange={onInput} aria-label="Choose Yoruba audio file" />
            {file ? <div className="selected-file"><span className="file-symbol"><FileAudio2 size={23}/></span><div className="file-copy"><strong>{file.name}</strong><span>{formatBytes(file.size)} · Ready to translate</span></div><button className="remove-file" onClick={reset} aria-label="Remove selected file"><X size={18}/></button></div> : <button type="button" className="upload-action" onClick={() => inputRef.current?.click()}>
              <span className="upload-icon"><Upload size={28} strokeWidth={2.2}/></span><span className="upload-title">CHOOSE AUDIO FILE</span><span className="upload-or">or drop it here</span><span className="upload-formats">MP3 · WAV · M4A · MP4 · WEBM · OGG · FLAC</span>
            </button>}
          </div>
          <div className="upload-meta"><span>Up to 20 MB</span><span>Audio is split into short parts before translation</span></div>
          {error && <div className="error-message" role="alert">{error}</div>}
          <button className="primary-button" disabled={!file || busy} onClick={translate}>{busy ? <><LoaderCircle className="spin" size={18}/> {progress}</> : <>TRANSLATE TO ENGLISH <ArrowRight size={18}/></>}</button>
          {partialTranslation && <section className="partial-result" aria-label="Translation so far">
            <div className="partial-result-heading"><p className="eyebrow">TRANSLATION SO FAR</p><span className="result-source" role="status" aria-live="polite">{completedParts} PART{completedParts === 1 ? "" : "S"} COMPLETE</span></div>
            <p className="translation-text">{partialTranslation}</p>
            {partialAttribution && <p className="result-source">{partialAttribution}</p>}
          </section>}
        </> : <>
          {error && <div className="error-message" role="alert">{error}</div>}
          <section className="result-box" aria-live="polite"><div className="result-heading"><div><p className="eyebrow">ENGLISH TRANSLATION</p><span className="result-source">{result.originalName}</span></div><button className="copy-button" onClick={copy}>{copied ? <Check size={17}/> : <Clipboard size={17}/>} {copied ? "COPIED" : "COPY"}</button></div><p className="translation-text">{result.translation}</p>{result.attribution && <p className="result-source">{result.attribution}</p>}</section>
          <button className="secondary-button" onClick={reset}>TRANSLATE ANOTHER RECORDING <ArrowRight size={17}/></button>
          <p className="key-note">Check names and phrases with a Yoruba speaker, especially in noisy recordings.</p>
        </>}
      </section>
    </main>
  );
}

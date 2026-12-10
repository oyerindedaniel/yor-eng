"use client";

import { ChangeEvent, DragEvent, useRef, useState } from "react";
import { ArrowRight, Check, Clipboard, FileAudio2, LoaderCircle, Upload, X } from "lucide-react";

type Result = { translation: string; originalName: string };
const MAX_BYTES = 4 * 1024 * 1024;
const ACCEPTED = ".mp3,.wav,.m4a,.mp4,.webm,.ogg,.flac,.mpeg,.mpga";
const ALLOWED_EXTENSIONS = new Set([".mp3", ".wav", ".m4a", ".mp4", ".webm", ".ogg", ".flac", ".mpeg", ".mpga"]);
const formatBytes = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

export default function Home() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [copied, setCopied] = useState(false);
  const [dragging, setDragging] = useState(false);

  function pick(next?: File) {
    if (!next) return;
    setResult(null);
    setError("");
    setCopied(false);
    const extension = next.name.slice(next.name.lastIndexOf(".")).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(extension)) {
      setFile(null);
      setError("This file type isn’t supported. Choose MP3, WAV, M4A, MP4, WEBM, OGG, or FLAC.");
    } else if (next.size === 0) {
      setFile(null);
      setError("This file is empty. Choose an audio recording and try again.");
    } else if (next.size > MAX_BYTES) {
      setFile(null);
      setError("This file is over 4 MB. Choose a smaller audio file and try again.");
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
    const body = new FormData();
    body.append("audio", file);
    try {
      const response = await fetch("/api/translate", { method: "POST", body });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Translation failed. Please try again.");
      setResult({ translation: data.translation, originalName: file.name });
    } catch (cause) {
      setError(cause instanceof TypeError ? "Could not reach the server. Check your connection and try again." : cause instanceof Error ? cause.message : "Translation failed. Please try again.");
    } finally {
      setBusy(false);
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
  }

  return (
    <main className="app-shell">
      <header className="topbar"><a className="brand" href="#top">ohùn<span>.</span></a><span className="topbar-language">YORUBA <b>→</b> ENGLISH</span></header>

      <section className="translator" id="top">
        <div className="intro"><p className="eyebrow">YORUBA AUDIO TRANSLATOR</p><h1>Yoruba, in English.</h1><p className="intro-copy">Upload a recording. Get the English translation.</p></div>

        {!result ? <>
          <div className={`upload-box ${dragging ? "is-dragging" : ""} ${file ? "has-file" : ""}`} onDragEnter={(event) => { event.preventDefault(); setDragging(true); }} onDragOver={(event) => event.preventDefault()} onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false); }} onDrop={onDrop}>
            <input ref={inputRef} className="file-input" type="file" accept={ACCEPTED} onChange={onInput} aria-label="Choose Yoruba audio file" />
            {file ? <div className="selected-file"><span className="file-symbol"><FileAudio2 size={23}/></span><div className="file-copy"><strong>{file.name}</strong><span>{formatBytes(file.size)} · Ready to translate</span></div><button className="remove-file" onClick={reset} aria-label="Remove selected file"><X size={18}/></button></div> : <button type="button" className="upload-action" onClick={() => inputRef.current?.click()}>
              <span className="upload-icon"><Upload size={28} strokeWidth={2.2}/></span><span className="upload-title">CHOOSE AUDIO FILE</span><span className="upload-or">or drop it here</span><span className="upload-formats">MP3 · WAV · M4A · MP4 · WEBM · OGG · FLAC</span>
            </button>}
          </div>
          <div className="upload-meta"><span>Up to 4 MB</span><span>Yoruba audio → English text</span></div>
          {error && <div className="error-message" role="alert">{error}</div>}
          <button className="primary-button" disabled={!file || busy} onClick={translate}>{busy ? <><LoaderCircle className="spin" size={18}/> TRANSLATING AUDIO</> : <>TRANSLATE TO ENGLISH <ArrowRight size={18}/></>}</button>
          <p className="key-note">Audio is sent securely to OpenAI. Your API key stays on the server.</p>
        </> : <>
          {error && <div className="error-message" role="alert">{error}</div>}
          <section className="result-box" aria-live="polite"><div className="result-heading"><div><p className="eyebrow">ENGLISH TRANSLATION</p><span className="result-source">{result.originalName}</span></div><button className="copy-button" onClick={copy}>{copied ? <Check size={17}/> : <Clipboard size={17}/>} {copied ? "COPIED" : "COPY"}</button></div><p className="translation-text">{result.translation}</p></section>
          <button className="secondary-button" onClick={reset}>TRANSLATE ANOTHER RECORDING <ArrowRight size={17}/></button>
          <p className="key-note">Check names and phrases with a Yoruba speaker, especially in noisy recordings.</p>
        </>}
      </section>
    </main>
  );
}

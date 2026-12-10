"use client";

import { ChangeEvent, DragEvent, useRef, useState } from "react";
import { ArrowDown, ArrowLeftRight, ArrowUpRight, Check, CheckCircle2, ChevronDown, Clipboard, FileAudio2, FileText, Headphones, Languages, LoaderCircle, Mic2, Music2, RotateCcw, ShieldCheck, Sparkles, Upload, X } from "lucide-react";

type Result = { translation: string; originalName: string };
const MAX_BYTES = 25 * 1024 * 1024;
const ACCEPTED = ".mp3,.wav,.m4a,.mp4,.webm,.ogg,.flac,.mpeg,.mpga";
const formatBytes = (bytes: number) => bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

export default function Home() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [copied, setCopied] = useState(false);
  const [dragging, setDragging] = useState(false);

  function pick(next: File | undefined) {
    setError(""); setResult(null); setCopied(false);
    if (!next) return;
    if (next.size > MAX_BYTES) { setFile(null); setError("That file is too large. Please choose an audio file under 25 MB."); return; }
    setFile(next);
  }

  function onInput(event: ChangeEvent<HTMLInputElement>) { pick(event.target.files?.[0]); event.target.value = ""; }
  function onDrop(event: DragEvent<HTMLDivElement>) { event.preventDefault(); setDragging(false); pick(event.dataTransfer.files?.[0]); }

  async function translate() {
    if (!file || busy) return;
    setBusy(true); setError(""); setResult(null);
    const body = new FormData(); body.append("audio", file);
    try {
      const response = await fetch("/api/translate", { method: "POST", body });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Something went wrong. Please try again.");
      setResult({ translation: data.translation, originalName: file.name });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong. Please try again.");
    } finally { setBusy(false); }
  }

  async function copy() {
    if (!result) return;
    try { await navigator.clipboard.writeText(result.translation); setCopied(true); window.setTimeout(() => setCopied(false), 1800); }
    catch { setError("Couldn’t copy automatically. Select the translation and copy it instead."); }
  }

  function reset() { setFile(null); setResult(null); setError(""); setCopied(false); }

  return (
    <main className="page-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Ohùn home"><span className="brand-mark"><Headphones size={18} strokeWidth={2.1} /></span><span>ohùn<span className="brand-dot">.</span></span></a>
        <div className="topbar-right"><span className="topbar-label">A little more understanding.</span><span className="topbar-divider" /><span className="topbar-status"><span className="status-dot" /> Ready when you are</span></div>
      </header>

      <section className="hero" id="top">
        <div className="hero-copy"><div className="eyebrow"><span className="eyebrow-line" />YORUBA <span className="eyebrow-arrow">↗</span> ENGLISH</div>
          <h1>Some things<br />are better <span className="serif-word">heard.</span></h1>
          <p className="hero-sub">Your voice, your stories, your words. Hear them in another language.</p>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="art-circle art-circle-back"/><div className="art-circle art-circle-front"/>
          <div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/>
          <div className="art-sun"/><div className="art-wave wave-one"/><div className="art-wave wave-two"/><div className="art-wave wave-three"/>
          <div className="art-caption"><span className="caption-line"/>EVERY WORD HAS A HOME</div>
          <span className="art-sparkle sparkle-one">✳</span><span className="art-sparkle sparkle-two">✳</span>
          <span className="art-label label-one">gbọ́<br/><small>listen</small></span><span className="art-label label-two">ọ̀rọ̀<br/><small>word</small></span>
          <span className="art-note">♪</span>
        </div>
      </section>

      <section className="workspace" aria-label="Audio translator">
        <div className="workspace-heading"><div><span className="section-kicker">THE TRANSLATOR</span><h2>Let’s get the words.</h2></div><span className="step-count"><span>01</span> <span className="step-slash">/</span> 02</span></div>
        <div className="language-bar"><div className="language-side"><span className="language-icon"><Languages size={17}/></span><div><span className="language-label">FROM</span><strong>Yoruba <span className="language-note">Yorùbá</span></strong></div></div><span className="language-connector"><ArrowLeftRight size={15}/></span><div className="language-side"><span className="language-icon icon-english"><FileText size={17}/></span><div><span className="language-label">TO</span><strong>English <span className="language-note">English</span></strong></div></div><span className="language-powered">POWERED BY OPENAI <Sparkles size={12}/></span></div>

        {!result ? <>
          <div className={`dropzone ${dragging ? "is-dragging" : ""} ${file ? "has-file" : ""}`} onDragEnter={(e) => { e.preventDefault(); setDragging(true); }} onDragOver={(e) => e.preventDefault()} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false); }} onDrop={onDrop}>
            <input ref={inputRef} className="file-input" type="file" accept={ACCEPTED} onChange={onInput} aria-label="Choose an audio file" />
            {file ? <div className="picked-file"><span className="file-icon"><FileAudio2 size={21}/></span><span className="file-details"><strong>{file.name}</strong><small>{formatBytes(file.size)} <span>·</span> Ready to translate</small></span><button className="remove-file" aria-label="Remove audio" onClick={reset}><X size={18}/></button></div> : <>
              <div className="upload-glyph"><Upload size={21} strokeWidth={1.7}/><span className="upload-glyph-spark">✳</span></div>
              <h3>Bring us a voice.</h3><p className="drop-description">Drop an audio recording here, or <button className="browse-button" onClick={() => inputRef.current?.click()}>browse files <ArrowUpRight size={13}/></button></p>
              <div className="file-types"><span>MP3</span><i/><span>WAV</span><i/><span>M4A</span><i/><span>MP4</span><i/><span>WEBM</span><span className="file-limit">MAX 25 MB</span></div>
            </>}
          </div>
          <div className="form-footer"><span className="privacy-note"><ShieldCheck size={15}/> Your audio is sent securely to OpenAI for translation.</span><button className="translate-button" disabled={!file || busy} onClick={translate}>{busy ? <><LoaderCircle className="spin" size={16}/> Finding the words…</> : <>Translate audio <ArrowUpRight size={16}/></>}</button></div>
          {error && <div className="error-message" role="alert">{error}</div>}
          {busy && <div className="working-note"><span className="working-dot"/> Listening closely. This can take a moment.</div>}
        </> : <>
          <div className="result-card"><div className="result-top"><div className="result-label"><span className="result-check"><Check size={13}/></span><div><strong>Your English translation</strong><small>FROM {result.originalName}</small></div></div><button className="copy-button" onClick={copy}>{copied ? <CheckCircle2 size={15}/> : <Clipboard size={15}/>} {copied ? "Copied" : "Copy text"}</button></div><p className="translation-text">{result.translation || "No speech was recognized in this recording."}</p><div className="result-foot"><span><Sparkles size={13}/> Translated from Yoruba</span><button className="again-button" onClick={reset}><RotateCcw size={13}/> Try another recording</button></div></div>
          <div className="form-footer result-actions"><span className="privacy-note"><ShieldCheck size={15}/> Your audio is sent securely to OpenAI for translation.</span><button className="translate-button" onClick={reset}>New translation <ArrowUpRight size={16}/></button></div>
        </>}
      </section>

      <footer className="page-footer"><div className="footer-left"><span className="footer-flower">✳</span><span>Words travel. Meaning stays.</span></div><span className="footer-right"><Mic2 size={13}/> MADE FOR THE LOVE OF LANGUAGE</span></footer>
      <div className="bottom-note"><span>NO LANGUAGE LEFT BEHIND</span><span>OHÙN <span className="brand-dot">·</span> 2026</span></div>
      <div className="grain" aria-hidden="true"/>
      <ChevronDown className="scroll-hint" size={15} aria-hidden="true"/>
      <Music2 className="hidden-icon" size={0}/><ArrowDown className="hidden-icon" size={0}/>
    </main>
  );
}

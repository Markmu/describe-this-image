'use client';

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import Image from "next/image";
import Link from "next/link";
import { Upload, Copy, Check, LoaderCircle, ArrowRight } from "lucide-react";
import { SAMPLE_IMAGES, type SampleImage } from "@/data/samples";
import { OUTPUT_MODES, validateImageFile, type OutputMode, type ImageOutputs } from "@/lib/image-input";
import { LanguageSelect } from "@/components/LanguageSelect";
import { ACCOUNT_WELCOME_CREDITS, CREDITS_PER_IMAGE } from "@/lib/plans";
import { generateDescription, ImageRequestError, remoteImage } from "@/lib/image-client";

const labels: Record<OutputMode, string> = { detailed: "Detailed", short: "Caption", alt: "Alt text", social: "Social" };
export type DescriberToolHandle = { selectSample: (sample: SampleImage) => void };

export function DescriberTool({
  initialMode = "detailed",
  fixedMode = false,
  initialSampleId,
  ref,
}: {
  initialMode?: OutputMode;
  fixedMode?: boolean;
  initialSampleId?: string;
  ref?: Ref<DescriberToolHandle>;
}) {
  const initialSample = SAMPLE_IMAGES.find(sample => sample.id === initialSampleId) ?? SAMPLE_IMAGES[0];
  const [mode, setMode] = useState(initialMode);
  const [language, setLanguage] = useState("English");
  const [source, setSource] = useState<{ image: string; name: string; file: File | null }>({
    image: initialSample.fullUrl, name: initialSample.title, file: null,
  });
  const [outputs, setOutputs] = useState<ImageOutputs | null>(initialSample.outputs);
  const [outputLanguage, setOutputLanguage] = useState("English");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [blocked, setBlocked] = useState(false);
  const [copied, setCopied] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [usage, setUsage] = useState<{ remaining?: number; generationAvailable: boolean } | null>(null);
  const busyRef = useRef(false);
  const controller = useRef<AbortController | null>(null);
  const previewUrl = useRef<string | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resultVersion = useRef(0);
  const pendingSample = useRef<SampleImage | null>(null);

  useImperativeHandle(ref, () => ({ selectSample }));

  useEffect(() => {
    const cancel = new AbortController();
    fetch("/api/usage", { signal: cancel.signal, cache: "no-store" })
      .then(res => res.json()).then(data => setUsage(data)).catch(() => { if (!cancel.signal.aborted) setUsage({generationAvailable:false}); });
    return () => {
      cancel.abort();
      controller.current?.abort();
      if (copyTimer.current) clearTimeout(copyTimer.current);
      if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    };
  }, []);

  function selectSample(sample: SampleImage) {
    if (busyRef.current) {
      pendingSample.current = sample;
      return;
    }
    resultVersion.current += 1;
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = null;
    setSource({ image: sample.fullUrl, name: sample.title, file: null });
    setBlocked(false);
    setOutputs(sample.outputs); setOutputLanguage("English"); setError(""); setCopied(false);
  }
  function finishRequest() {
    busyRef.current = false;
    setBusy(false);
    const sample = pendingSample.current;
    pendingSample.current = null;
    if (sample) selectSample(sample);
  }
  function selectFile(file: File, name: string) {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = URL.createObjectURL(file);
    resultVersion.current += 1;
    setSource({ image: previewUrl.current, name, file });
    setOutputs(null); setCopied(false); setBlocked(false);
  }
  function loadFile(file: File) {
    if (busyRef.current) return;
    const problem = validateImageFile(file);
    setError(problem ?? "");
    if (!problem) selectFile(file, file.name);
  }
  async function loadUrl(event: React.FormEvent) {
    event.preventDefault();
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError("");
    const cancel = new AbortController();
    controller.current = cancel;
    try {
      const file = await remoteImage(url, cancel.signal);
      cancel.signal.throwIfAborted();
      selectFile(file, "Linked image");
      setUrl("");
    } catch (err) { setError(err instanceof Error ? err.message : "The image could not be loaded."); }
    finally { finishRequest(); }
  }
  async function generate() {
    if (busyRef.current || blocked) return;
    busyRef.current = true; setBusy(true); setError(""); setCopied(false);
    controller.current = new AbortController();
    try {
      const signal = controller.current.signal;
      let file = source.file;
      if (!file) {
        const response = await fetch(source.image, { signal });
        if (!response.ok) throw new Error("The sample image could not be loaded.");
        file = new File([await response.blob()], source.name, { type: "image/jpeg" });
      }
      const result = await generateDescription(file, language, false, signal);
      resultVersion.current += 1;
      setOutputs(result.outputs); setOutputLanguage(result.language);
      setSource(current => ({ ...current, file }));
      setUsage({ remaining: result.remaining, generationAvailable: true });
    } catch (err) {
      if (err instanceof ImageRequestError && err.code === "CONTENT_BLOCKED") {
        resultVersion.current += 1;
        setOutputs(null);
        setBlocked(true);
      }
      setError(err instanceof Error ? err.message : "Generation failed. Please try again.");
    }
    finally { finishRequest(); }
  }
  async function copy() {
    if (!outputs) return;
    const version = resultVersion.current;
    try {
      await navigator.clipboard.writeText(outputs[mode]);
      if (version !== resultVersion.current) return;
      setCopied(true);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch { setError("Clipboard access failed. Select and copy the description text."); }
  }

  const previewSample = SAMPLE_IMAGES.find(sample => sample.fullUrl === source.image);
  const showPreviewError = () => setError("The image preview could not be loaded. Choose another image.");

  return <section id="describer" aria-label="Image description workspace" className="reading-desk">
    <div className="desk-status"><p>{typeof usage?.remaining==="number" ? usage.remaining+" credits · "+Math.floor(usage.remaining/CREDITS_PER_IMAGE)+" image descriptions available" : "Three images to begin. No login needed."}</p><span>{ACCOUNT_WELCOME_CREDITS} welcome credits with Google · 1 free image daily, subject to capacity · resets at 00:00 UTC</span></div>
    <div className="desk-grid">
      <div className="desk-source">
        <label className={"desk-upload"+(dragging?" is-dragging":"")} onDragOver={event=>{event.preventDefault();if(!busy)setDragging(true);}} onDragLeave={()=>setDragging(false)} onDrop={event=>{event.preventDefault();setDragging(false);const file=event.dataTransfer.files[0];if(file)void loadFile(file);}}>
          <Upload size={26} aria-hidden="true"/><span><strong>Bring your image</strong><span>Drop a file or browse · up to 10 MB</span></span>
          <input aria-label="Upload image" type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={busy} onChange={event=>{const file=event.target.files?.[0];event.target.value="";if(file)void loadFile(file);}}/>
        </label>
        <form onSubmit={loadUrl} className="desk-url"><label htmlFor="image-url" className="sr-only">Public HTTPS image URL</label><input id="image-url" type="url" placeholder="Or paste an image link" value={url} onChange={event=>setUrl(event.target.value)} disabled={busy}/><button disabled={busy||!url.trim()}>Load <ArrowRight size={16} aria-hidden="true"/></button></form>
        <figure id="describer-preview" className="desk-preview" tabIndex={-1}>
          {previewSample ? (
            <Image key={source.image} src={source.image} alt={previewSample.outputs.alt}
              width={previewSample.width} height={previewSample.height}
              sizes="(max-width: 760px) calc(100vw - 80px), (max-width: 1920px) 38vw, 730px"
              onError={showPreviewError} />
          ) : (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img key={source.image} src={source.image} alt="Selected image preview" onError={showPreviewError} />
          )}
          <figcaption>{source.file?"Selected · ":"Sample · "}{source.name}</figcaption>
        </figure>
        <div className="desk-samples"><p>Or start with a sample</p><div>{SAMPLE_IMAGES.map(sample=><button key={sample.id} onClick={()=>selectSample(sample)} disabled={busy} aria-label={"Preview "+sample.category} aria-pressed={!source.file&&source.image===sample.fullUrl}>
          <Image src={sample.fullUrl} width={sample.width} height={sample.height} alt=""
            sizes="(max-width: 760px) calc(25vw - 27px), (max-width: 1920px) 9vw, 175px" />
          <span>{sample.id==="product"?"Product":sample.id==="infographic"?"Charts":sample.category}</span>
        </button>)}</div></div>
      </div>
      <div className="desk-output">
        <div className="desk-language"><label htmlFor="output-language">Write in</label><LanguageSelect id="output-language" value={language} disabled={busy} onChange={value=>{setLanguage(value);setCopied(false);}} /></div>
        {!fixedMode&&<div className="desk-formats" aria-label="Description format">{OUTPUT_MODES.map(key=><button key={key} aria-pressed={mode===key} disabled={busy} onClick={()=>{resultVersion.current+=1;setMode(key);setCopied(false);}}>{labels[key]}</button>)}</div>}
        <div data-ui className="desk-sheet" aria-busy={busy}>
          <p className="desk-sheet-label">{source.file?"Your description":"Sample reading"} · {outputs?outputLanguage:language}</p>
          {outputs&&outputLanguage!==language&&<p className="desk-notice">This result is in {outputLanguage}. Generate again to write in {language}.</p>}
          <p key={source.name+mode} className="desk-result" aria-live="polite">{outputs?.[mode]||"An image is the beginning. Your words will appear here."}</p>
          <button onClick={copy} disabled={!outputs||busy} className="desk-copy" aria-label={copied?"Copied to clipboard":"Copy text"}>{copied?<Check size={17}/>:<Copy size={17}/>}<span role="status">{copied?"Copied to clipboard":"Copy text"}</span></button>
        </div>
        <button type="button" onClick={generate} disabled={busy||blocked||!usage?.generationAvailable} className="design-button desk-generate">{busy?<LoaderCircle className="animate-spin" size={19}/>:<ArrowRight size={19}/>} {busy?"Finding the words…":"Generate description"}<span>{CREDITS_PER_IMAGE} credits</span></button>
        {!usage&&<p role="status" className="desk-note">Checking generation availability…</p>}
        {usage?.generationAvailable===false&&<p role="status" className="desk-note">Generation is unavailable. Explore the samples while the service is offline.</p>}
        {error&&<p role="alert" className="desk-error">{error} {/credit|quota|Pro/.test(error)&&<Link href="/pricing">View plans</Link>}</p>}
        <p className="desk-note">JPG, PNG, WebP & GIF. Review every draft before use.<br/>Generation includes an image safety check. <Link href="/privacy">Image privacy</Link></p>
      </div>
    </div>
  </section>;
}

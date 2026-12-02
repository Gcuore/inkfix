"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { convertPdf, formatBytes, friendlyError } from "@/lib/convert";
import { hexToRgb } from "@/lib/recolor";

const INKS = [
  { name: "Blu", hex: "#1d4ed8" },
  { name: "Blu notte", hex: "#1e3a8a" },
  { name: "Marrone", hex: "#7c4a21" },
  { name: "Verde acqua", hex: "#0f766e" },
  { name: "Viola", hex: "#6d28d9" },
];

const MAX_BYTES = 50 * 1024 * 1024;
const DPI = 300;

type Result = {
  url: string;
  blob: Blob;
  name: string;
  size: number;
  pages: number;
  inkHex: string;
  preview: string;
};

function readableOn(hex: string): string {
  const [r, g, b] = hexToRgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#17181a" : "#ffffff";
}

function TickIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M3.5 8.5l3 3 6-7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PdfIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3v12" />
      <path d="M8 7l4-4 4 4" />
      <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </svg>
  );
}

export default function Converter() {
  const [file, setFile] = useState<File | null>(null);
  const [ink, setInk] = useState(INKS[0].hex);
  const [dragging, setDragging] = useState(false);
  const [working, setWorking] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [canShare, setCanShare] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const downloadRef = useRef<HTMLAnchorElement>(null);
  const resultUrl = useRef<string | null>(null);

  useEffect(() => {
    const probe = new File([new Uint8Array(1)], "prova.pdf", {
      type: "application/pdf",
    });
    setCanShare(
      typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [probe] }),
    );
    return () => {
      if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
    };
  }, []);

  useEffect(() => {
    if (result) downloadRef.current?.focus({ preventScroll: true });
  }, [result]);

  const chooseFile = useCallback((next: File | undefined) => {
    if (!next) return;
    if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
    resultUrl.current = null;
    setResult(null);
    setError("");
    setProgress({ done: 0, total: 0 });

    const isPdf =
      next.type === "application/pdf" ||
      next.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      setFile(null);
      setError("Scegli un file PDF.");
      return;
    }
    if (next.size > MAX_BYTES) {
      setFile(null);
      setError(`Il file pesa ${formatBytes(next.size)}. Il limite è 50 MB.`);
      return;
    }
    setFile(next);
  }, []);

  const run = useCallback(async () => {
    if (!file || working) return;
    setWorking(true);
    setError("");
    setProgress({ done: 0, total: 0 });

    try {
      if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
      resultUrl.current = null;
      setResult(null);

      const output = await convertPdf({
        file,
        inkHex: ink,
        mode: "ink",
        coverage: 1,
        dpi: DPI,
        onProgress: (done, total) => setProgress({ done, total }),
      });

      const url = URL.createObjectURL(output.blob);
      resultUrl.current = url;
      setResult({
        url,
        blob: output.blob,
        name: file.name.replace(/\.pdf$/i, "") + "-colore.pdf",
        size: output.blob.size,
        pages: output.pages,
        inkHex: ink,
        preview: output.preview,
      });
    } catch (caught) {
      setError(friendlyError(caught));
    } finally {
      setWorking(false);
    }
  }, [file, ink, working]);

  const reset = useCallback(() => {
    if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
    resultUrl.current = null;
    setFile(null);
    setResult(null);
    setError("");
    setProgress({ done: 0, total: 0 });
    if (inputRef.current) inputRef.current.value = "";
  }, []);

  const share = useCallback(async () => {
    if (!result) return;
    const shared = new File([result.blob], result.name, {
      type: "application/pdf",
    });
    try {
      await navigator.share({ files: [shared] });
    } catch {
      // The share sheet was dismissed; nothing to recover.
    }
  }, [result]);

  const isCustom = !INKS.some((option) => option.hex === ink);
  const percent =
    progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;
  const stageKey = result ? "result" : file ? "file" : "empty";
  const busy = working;
  const status = working
    ? progress.total > 0
      ? `Conversione, pagina ${progress.done} di ${progress.total}`
      : "Conversione in corso"
    : result
      ? `PDF pronto, ${result.pages} ${result.pages === 1 ? "pagina" : "pagine"}`
      : "";

  return (
    <div
      className="app"
      style={{ "--chosen-ink": ink } as React.CSSProperties}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => event.preventDefault()}
    >
      <header className="nav">
        <h1 className="nav-title">
          InkFix
          <span className="nav-dot" aria-hidden="true" />
        </h1>
        {result ? (
          <button
            type="button"
            className="nav-action"
            onClick={reset}
            disabled={busy}
          >
            Rifai
          </button>
        ) : file ? (
          <button
            type="button"
            className="nav-action"
            onClick={reset}
            disabled={busy}
          >
            Cambia
          </button>
        ) : null}
      </header>

      <main className="main">
        <div className="stage">
          <div className="stage-inner" key={stageKey}>
            <div className="preview-wrap">
              {!file && !result ? (
                <label
                  className={`sheet sheet-empty${dragging ? " is-dragging" : ""}`}
                  htmlFor="pdf-input"
                  onDragEnter={() => setDragging(true)}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={(event) => {
                    if (
                      !event.currentTarget.contains(
                        event.relatedTarget as Node | null,
                      )
                    )
                      setDragging(false);
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    setDragging(false);
                    chooseFile(event.dataTransfer.files?.[0]);
                  }}
                >
                  <span className="sheet-copy">
                    <span className="sheet-title">Stampa senza nero.</span>
                    <span className="sheet-text">
                      Il nero diventa il colore che hai ancora in cartuccia.
                    </span>
                  </span>
                  <span className="sheet-hint">
                    <PdfIcon />
                    Tocca o trascina un PDF
                  </span>
                </label>
              ) : result ? (
                <div className="sheet sheet-result">
                  <img
                    src={result.preview}
                    alt="Anteprima della prima pagina convertita"
                  />
                </div>
              ) : (
                <div className="sheet sheet-preview" aria-hidden="true">
                  <p className="preview-title">Ciao, questa è una prova.</p>
                  <p className="preview-body">
                    Il testo nero verrà stampato con il colore che scegli.
                  </p>
                  <p className="preview-caption">Aa Bb Cc 123</p>
                </div>
              )}

              {file && !result ? (
                <p className="meta">
                  <span className="meta-name" title={file.name}>
                    {file.name}
                  </span>
                  <span>{formatBytes(file.size)}</span>
                </p>
              ) : result ? (
                <p className="meta">
                  <span
                    className="meta-dot"
                    style={{ background: result.inkHex }}
                    aria-hidden="true"
                  />
                  <span>
                    {result.pages} {result.pages === 1 ? "pagina" : "pagine"},{" "}
                    {formatBytes(result.size)}
                  </span>
                </p>
              ) : null}

              {error ? (
                <p className="error" role="alert">
                  {error}
                </p>
              ) : null}
            </div>
          </div>
        </div>

        <div className="dock">
          {working ? (
            <div className="dock-progress" aria-hidden="true">
              <span style={{ width: `${percent}%` }} />
            </div>
          ) : null}

          {!file && !result ? (
            <button
              type="button"
              className="btn"
              onClick={() => inputRef.current?.click()}
            >
              Scegli un PDF
            </button>
          ) : null}

          {file && !result ? (
            <>
              <div className="ink-picker">
                <span className="dock-label" id="ink-label">
                  Inchiostro
                </span>
                <div
                  className="swatches"
                  role="group"
                  aria-labelledby="ink-label"
                >
                  {INKS.map((option) => {
                    const active = ink === option.hex;
                    return (
                      <button
                        key={option.hex}
                        type="button"
                        className={`swatch${active ? " is-selected" : ""}`}
                        style={{ background: option.hex }}
                        onClick={() => setInk(option.hex)}
                        aria-label={option.name}
                        aria-pressed={active}
                        disabled={busy}
                      >
                        {active ? (
                          <span style={{ color: readableOn(option.hex) }}>
                            <TickIcon />
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                  <label
                    className={`swatch swatch-custom${isCustom ? " is-selected" : ""}`}
                    style={
                      isCustom
                        ? { background: ink, borderColor: "transparent" }
                        : undefined
                    }
                    title="Altro colore"
                  >
                    <input
                      type="color"
                      value={ink}
                      onChange={(event) => setInk(event.target.value)}
                      disabled={busy}
                      aria-label="Scegli un altro colore"
                    />
                    {isCustom ? (
                      <span style={{ color: readableOn(ink) }}>
                        <TickIcon />
                      </span>
                    ) : (
                      <span aria-hidden="true">+</span>
                    )}
                  </label>
                </div>
              </div>

              <button
                type="button"
                className="btn"
                onClick={run}
                disabled={busy}
              >
                {working
                  ? progress.total > 0
                    ? `Conversione ${progress.done} di ${progress.total}`
                    : "Conversione…"
                  : "Converti"}
              </button>
            </>
          ) : null}

          {result ? (
            <div className="result-actions">
              <a
                ref={downloadRef}
                className="btn"
                href={result.url}
                download={result.name}
              >
                Scarica PDF
              </a>
              {canShare ? (
                <button
                  type="button"
                  className="btn btn-icon"
                  onClick={share}
                  aria-label="Condividi PDF"
                >
                  <ShareIcon />
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        <input
          ref={inputRef}
          id="pdf-input"
          className="file-input"
          type="file"
          accept="application/pdf,.pdf"
          aria-label="Scegli un PDF"
          onChange={(event) => chooseFile(event.target.files?.[0])}
        />
        <p className="sr-only" role="status">
          {status}
        </p>
      </main>
    </div>
  );
}

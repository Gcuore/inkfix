"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { convertPdf, formatBytes, friendlyError } from "@/lib/convert";

const INKS = [
  { name: "Blue", hex: "#1d4ed8" },
  { name: "Navy", hex: "#1e3a8a" },
  { name: "Brown", hex: "#7c4a21" },
  { name: "Teal", hex: "#0f766e" },
  { name: "Violet", hex: "#6d28d9" },
];

const MAX_BYTES = 50 * 1024 * 1024;
const MAX_PAGES = 400;

type Result = {
  url: string;
  name: string;
  size: number;
  pages: number;
};

export default function Converter() {
  const [file, setFile] = useState<File | null>(null);
  const [ink, setInk] = useState(INKS[0].hex);
  const [mode, setMode] = useState<"ink" | "mono">("ink");
  const [coverage, setCoverage] = useState(100);
  const [dpi, setDpi] = useState(300);
  const [dragging, setDragging] = useState(false);
  const [working, setWorking] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const resultUrl = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
    };
  }, []);

  const chooseFile = useCallback((next: File | undefined) => {
    if (!next) return;
    setResult((old) => {
      if (old) URL.revokeObjectURL(old.url);
      return null;
    });
    resultUrl.current = null;
    setError("");
    setProgress({ done: 0, total: 0 });

    const isPdf = next.type === "application/pdf" || next.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      setFile(null);
      setError("That is not a PDF. Pick a file that ends in .pdf.");
      return;
    }
    if (next.size > MAX_BYTES) {
      setFile(null);
      setError(`That PDF is ${formatBytes(next.size)}. The limit is ${formatBytes(MAX_BYTES)}.`);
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
        mode,
        coverage: coverage / 100,
        dpi,
        onProgress: (done, total) => setProgress({ done, total }),
      });

      if (output.pages > MAX_PAGES) {
        throw new Error(`That PDF has ${output.pages} pages. The limit is ${MAX_PAGES}.`);
      }

      if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
      const url = URL.createObjectURL(output.blob);
      resultUrl.current = url;
      setResult({
        url,
        name: file.name.replace(/\.pdf$/i, "") + "-ink.pdf",
        size: output.blob.size,
        pages: output.pages,
      });
    } catch (caught) {
      setError(friendlyError(caught));
    } finally {
      setWorking(false);
    }
  }, [coverage, dpi, file, ink, mode, working]);

  const reset = useCallback(() => {
    if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
    resultUrl.current = null;
    setFile(null);
    setResult(null);
    setError("");
    setProgress({ done: 0, total: 0 });
    if (inputRef.current) inputRef.current.value = "";
  }, []);

  const percent = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <section className="card" style={{ "--ink": ink } as React.CSSProperties}>
      {!file && !result ? (
        <label
          className={`dropzone${dragging ? " is-dragging" : ""}`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            chooseFile(event.dataTransfer.files?.[0]);
          }}
        >
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            onChange={(event) => chooseFile(event.target.files?.[0])}
          />
          <span className="drop-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15" strokeLinecap="round" />
            </svg>
          </span>
          <strong>Drop a PDF here</strong>
          <span className="muted">or click to choose a file · up to 50 MB</span>
          <span className="drop-note">It never leaves your device</span>
        </label>
      ) : null}

      {file ? (
        <>
          <div className="file-row">
            <span className="file-icon" aria-hidden="true">
              PDF
            </span>
            <div className="file-meta">
              <strong title={file.name}>{file.name}</strong>
              <span>{formatBytes(file.size)}</span>
            </div>
            <button type="button" className="ghost" onClick={reset} disabled={working}>
              Change
            </button>
          </div>

          <div className="options">
            <div className="field">
              <span className="label">Ink color</span>
              <div className="swatches">
                {INKS.map((option) => (
                  <button
                    key={option.hex}
                    type="button"
                    className={`swatch${ink.toLowerCase() === option.hex ? " is-active" : ""}`}
                    style={{ background: option.hex }}
                    onClick={() => setInk(option.hex)}
                    aria-label={option.name}
                    aria-pressed={ink.toLowerCase() === option.hex}
                    title={option.name}
                    disabled={working}
                  />
                ))}
                <label className="swatch custom" title="Custom color">
                  <input
                    type="color"
                    value={ink}
                    onChange={(event) => setInk(event.target.value)}
                    disabled={working}
                    aria-label="Custom ink color"
                  />
                  <span aria-hidden="true">+</span>
                </label>
              </div>
              <div className="ink-sample" aria-hidden="true">
                Aa — this is how your text will print.
              </div>
            </div>

            <div className="field">
              <span className="label">What to recolor</span>
              <div className="segmented" role="group" aria-label="Recolor mode">
                <button
                  type="button"
                  className={mode === "ink" ? "is-active" : ""}
                  onClick={() => setMode("ink")}
                  disabled={working}
                >
                  Black only
                </button>
                <button
                  type="button"
                  className={mode === "mono" ? "is-active" : ""}
                  onClick={() => setMode("mono")}
                  disabled={working}
                >
                  Everything
                </button>
              </div>
              <p className="hint">
                {mode === "ink"
                  ? "Keeps photos and colors, swaps black text and lines for your ink."
                  : "Turns the whole page into shades of your ink. Best for photos or a single-color run."}
              </p>
            </div>

            <div className="field">
              <label className="label" htmlFor="coverage">
                Ink strength <span className="value">{coverage}%</span>
              </label>
              <input
                id="coverage"
                type="range"
                min={60}
                max={150}
                step={5}
                value={coverage}
                onChange={(event) => setCoverage(Number(event.target.value))}
                disabled={working}
              />
              <p className="hint">Raise it if light text disappears, lower it to save ink.</p>
            </div>

            <div className="field">
              <label className="label" htmlFor="dpi">
                Print quality
              </label>
              <select
                id="dpi"
                value={dpi}
                onChange={(event) => setDpi(Number(event.target.value))}
                disabled={working}
              >
                <option value={150}>Draft · 150 DPI · smallest file</option>
                <option value={200}>Balanced · 200 DPI</option>
                <option value={300}>Sharp · 300 DPI · best for text</option>
              </select>
            </div>
          </div>

          <button type="button" className="primary" onClick={run} disabled={working}>
            {working
              ? progress.total > 0
                ? `Converting page ${progress.done} of ${progress.total}…`
                : "Converting…"
              : "Convert PDF"}
          </button>

          {working ? (
            <div className="progress" role="status" aria-live="polite">
              <div className="bar">
                <span style={{ width: `${percent}%` }} />
              </div>
              <span className="muted">{percent}%</span>
            </div>
          ) : null}
        </>
      ) : null}

      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}

      {result ? (
        <div className="result">
          <div className="result-head">
            <span className="check" aria-hidden="true">
              ✓
            </span>
            <div>
              <strong>Ready to print</strong>
              <span className="muted">
                {result.pages} {result.pages === 1 ? "page" : "pages"} · {formatBytes(result.size)}
              </span>
            </div>
          </div>
          <div className="result-actions">
            <a className="primary" href={result.url} download={result.name}>
              Download PDF
            </a>
            <button type="button" className="ghost" onClick={reset}>
              Convert another
            </button>
          </div>
          <p className="hint">
            Print at 100% scale with “Actual size”, not “Fit to page”.
          </p>
        </div>
      ) : null}
    </section>
  );
}

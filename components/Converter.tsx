"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { convertPdf, formatBytes, friendlyError } from "@/lib/convert";
import { hexToRgb } from "@/lib/recolor";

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
  inkHex: string;
  inkLabel: string;
};

function readableOn(hex: string): string {
  const [r, g, b] = hexToRgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#17181a" : "#ffffff";
}

function CheckIcon() {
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
    if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
    resultUrl.current = null;
    setResult(null);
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

      const url = URL.createObjectURL(output.blob);
      resultUrl.current = url;
      setResult({
        url,
        name: file.name.replace(/\.pdf$/i, "") + "-ink.pdf",
        size: output.blob.size,
        pages: output.pages,
        inkHex: ink,
        inkLabel: INKS.find((option) => option.hex === ink)?.name ?? "Custom",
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

  const adjust = useCallback(() => {
    if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
    resultUrl.current = null;
    setResult(null);
    setError("");
  }, []);

  const isCustom = !INKS.some((option) => option.hex === ink);
  const percent = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <div className="tool" style={{ "--chosen-ink": ink } as React.CSSProperties}>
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
          <svg className="drop-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5" />
            <path d="M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15" />
          </svg>
          <span className="drop-title">Drop a PDF here</span>
          <span className="drop-sub">or click to choose · up to 50 MB</span>
        </label>
      ) : null}

      {file && !result ? (
        <form
          className="workflow"
          onSubmit={(event) => {
            event.preventDefault();
            void run();
          }}
        >
          <div className="file-row">
            <span className="file-name" title={file.name}>
              {file.name}
            </span>
            <span className="file-size">{formatBytes(file.size)}</span>
            <button type="button" className="text-button" onClick={reset} disabled={working}>
              Change
            </button>
          </div>

          <div className="field">
            <span className="field-label" id="ink-label">
              Ink color
            </span>
            <div className="swatches" role="group" aria-labelledby="ink-label">
              {INKS.map((option) => {
                const active = ink === option.hex;
                return (
                  <button
                    key={option.hex}
                    type="button"
                    className={`swatch${active ? " is-active" : ""}`}
                    style={{ background: option.hex }}
                    onClick={() => setInk(option.hex)}
                    aria-label={option.name}
                    aria-pressed={active}
                    title={option.name}
                    disabled={working}
                  >
                    {active ? (
                      <span style={{ color: readableOn(option.hex) }}>
                        <CheckIcon />
                      </span>
                    ) : null}
                  </button>
                );
              })}
              <label
                className={`swatch swatch-custom${isCustom ? " is-active" : ""}`}
                style={isCustom ? { background: ink, borderColor: "transparent" } : undefined}
                title="Custom color"
              >
                <input
                  type="color"
                  value={ink}
                  onChange={(event) => setInk(event.target.value)}
                  disabled={working}
                  aria-label="Custom ink color"
                />
                {isCustom ? (
                  <span style={{ color: readableOn(ink) }}>
                    <CheckIcon />
                  </span>
                ) : (
                  <span aria-hidden="true">+</span>
                )}
              </label>
            </div>
            <p className="sample" aria-hidden="true">
              Aa — The quick brown fox.
            </p>
          </div>

          <div className="field">
            <span className="field-label" id="mode-label">
              Recolor
            </span>
            <div className="segmented" role="group" aria-labelledby="mode-label">
              <button
                type="button"
                className={mode === "ink" ? "is-active" : ""}
                onClick={() => setMode("ink")}
                aria-pressed={mode === "ink"}
                disabled={working}
              >
                Black only
              </button>
              <button
                type="button"
                className={mode === "mono" ? "is-active" : ""}
                onClick={() => setMode("mono")}
                aria-pressed={mode === "mono"}
                disabled={working}
              >
                Single color
              </button>
            </div>
            <p className="hint">
              {mode === "ink"
                ? "Keeps photos and colors. Swaps black text and lines for your ink."
                : "Prints the whole page in shades of one ink."}
            </p>
          </div>

          <details className="advanced">
            <summary>
              <span>Advanced</span>
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path
                  d="M4 6.5l4 4 4-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </summary>
            <div className="advanced-body">
              <div className="field">
                <label className="field-label" htmlFor="coverage">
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
                <p className="hint">Raise it if light text fades, lower it to save ink.</p>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="dpi">
                  Resolution
                </label>
                <select
                  id="dpi"
                  value={dpi}
                  onChange={(event) => setDpi(Number(event.target.value))}
                  disabled={working}
                >
                  <option value={150}>150 DPI · draft</option>
                  <option value={200}>200 DPI · balanced</option>
                  <option value={300}>300 DPI · sharpest</option>
                </select>
                <p className="hint">300 DPI is best for small text.</p>
              </div>
            </div>
          </details>

          <div className="action">
            <button type="submit" className="primary" disabled={working}>
              {working
                ? progress.total > 0
                  ? `Converting ${progress.done} of ${progress.total}…`
                  : "Converting…"
                : "Convert PDF"}
            </button>
            {working ? (
              <div className="progress" role="status" aria-live="polite">
                <div className="bar">
                  <span style={{ width: `${percent}%` }} />
                </div>
                <span className="percent">{percent}%</span>
              </div>
            ) : null}
          </div>
        </form>
      ) : null}

      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}

      {result ? (
        <div className="done">
          <div className="done-head">
            <span className="done-badge" aria-hidden="true">
              <CheckIcon />
            </span>
            <div>
              <h2>Ready to print</h2>
              <p className="done-meta">
                <span className="done-swatch" style={{ background: result.inkHex }} aria-hidden="true" />
                {result.pages} {result.pages === 1 ? "page" : "pages"} · {formatBytes(result.size)} ·{" "}
                {result.inkLabel}
              </p>
            </div>
          </div>

          <a className="primary" href={result.url} download={result.name}>
            Download PDF
          </a>

          <div className="done-links">
            <button type="button" className="text-button" onClick={adjust}>
              Change color
            </button>
            <button type="button" className="text-button" onClick={reset}>
              Start over
            </button>
          </div>

          <p className="hint">
            Print at 100% scale (“Actual size”), not “Fit to page”.
          </p>
        </div>
      ) : null}
    </div>
  );
}

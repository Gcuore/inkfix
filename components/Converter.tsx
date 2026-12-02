"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { convertPdf, formatBytes, friendlyError } from "@/lib/convert";
import { copy, type Lang } from "@/lib/i18n";
import {
  loadFirstPage,
  renderFirstPage,
  type PagePreview,
} from "@/lib/preview";
import { hexToRgb } from "@/lib/recolor";

type Mode = "ink" | "mono";

type Result = {
  url: string;
  blob: Blob;
  name: string;
  size: number;
  pages: number;
  inkHex: string;
  pageImages: string[];
};

const MAX_BYTES = 50 * 1024 * 1024;
const DPI = 300;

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

function PrinterIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 9V4h10v5" />
      <path d="M7 18H4v-6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6h-3" />
      <path d="M7 14h10v7H7z" />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z" />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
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

function CloseIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

function LangSwitch({
  value,
  onChange,
  label,
}: {
  value: Lang;
  onChange: (lang: Lang) => void;
  label: string;
}) {
  return (
    <div className="lang" role="group" aria-label={label}>
      <span
        className={"lang-thumb" + (value === "en" ? " is-en" : "")}
        aria-hidden="true"
      />
      <button
        type="button"
        className={value === "it" ? "is-active" : ""}
        onClick={() => onChange("it")}
        aria-pressed={value === "it"}
      >
        IT
      </button>
      <button
        type="button"
        className={value === "en" ? "is-active" : ""}
        onClick={() => onChange("en")}
        aria-pressed={value === "en"}
      >
        EN
      </button>
    </div>
  );
}

export default function Converter() {
  const [lang, setLang] = useState<Lang>("it");
  const t = copy[lang];

  const [file, setFile] = useState<File | null>(null);
  const [ink, setInk] = useState("#1d4ed8");
  const [mode, setMode] = useState<Mode>("ink");
  const [dragging, setDragging] = useState(false);
  const [working, setWorking] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewSource, setPreviewSource] = useState<PagePreview | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");

  const inputRef = useRef<HTMLInputElement>(null);
  const downloadRef = useRef<HTMLAnchorElement>(null);
  const helpRef = useRef<HTMLButtonElement>(null);
  const previewActionRef = useRef<HTMLButtonElement>(null);
  const tutorialPrimaryRef = useRef<HTMLButtonElement>(null);
  const previewCloseRef = useRef<HTMLButtonElement>(null);
  const resultUrl = useRef<string | null>(null);
  const pageUrls = useRef<string[]>([]);
  const previewRequest = useRef(0);

  const inks = t.inks;
  const isCustom = !inks.some((option) => option.hex === ink);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem("inkfix-lang");
      if (stored === "it" || stored === "en") setLang(stored);
      if (window.localStorage.getItem("inkfix-tutorial") !== "1")
        setTutorialOpen(true);
    } catch {
      // Storage can be unavailable in private browsing; defaults are fine.
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t.documentTitle;
  }, [lang, t.documentTitle]);

  const clearResultUrls = useCallback(() => {
    if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
    resultUrl.current = null;
    pageUrls.current.forEach((url) => URL.revokeObjectURL(url));
    pageUrls.current = [];
  }, []);

  useEffect(() => clearResultUrls, [clearResultUrls]);

  useEffect(() => {
    if (result) downloadRef.current?.focus({ preventScroll: true });
  }, [result]);

  useEffect(() => {
    if (tutorialOpen) tutorialPrimaryRef.current?.focus();
  }, [tutorialOpen, tutorialStep]);

  useEffect(() => {
    if (previewOpen) previewCloseRef.current?.focus();
  }, [previewOpen]);

  useEffect(() => {
    if (!previewSource) {
      setPreviewUrl("");
      return;
    }
    setPreviewUrl(renderFirstPage(previewSource, ink, mode));
  }, [previewSource, ink, mode]);

  const chooseFile = useCallback(
    async (next: File | undefined) => {
      if (!next) return;

      clearResultUrls();
      setResult(null);
      setError("");
      setProgress({ done: 0, total: 0 });
      setPreviewSource(null);
      setPreviewUrl("");
      setFile(null);

      const isPdf =
        next.type === "application/pdf" ||
        next.name.toLowerCase().endsWith(".pdf");
      if (!isPdf) {
        setError(t.errors.notPdf);
        return;
      }
      if (next.size > MAX_BYTES) {
        setError(t.errors.tooBig(formatBytes(next.size, lang)));
        return;
      }

      const request = ++previewRequest.current;
      setFile(next);
      setPreviewLoading(true);

      try {
        const preview = await loadFirstPage(next, lang);
        if (request !== previewRequest.current) return;
        setPreviewSource(preview);
      } catch (caught) {
        if (request !== previewRequest.current) return;
        setFile(null);
        setError(friendlyError(caught, lang));
      } finally {
        if (request === previewRequest.current) setPreviewLoading(false);
      }
    },
    [clearResultUrls, lang, t.errors.notPdf, t.errors.tooBig],
  );

  const run = useCallback(async () => {
    if (!file || working) return;
    setWorking(true);
    setError("");
    setProgress({ done: 0, total: 0 });

    try {
      clearResultUrls();
      setResult(null);

      const output = await convertPdf({
        file,
        inkHex: ink,
        mode,
        dpi: DPI,
        lang,
        onProgress: (done, total) => setProgress({ done, total }),
      });

      const url = URL.createObjectURL(output.blob);
      resultUrl.current = url;
      pageUrls.current = output.pageImages;
      setResult({
        url,
        blob: output.blob,
        name: file.name.replace(/\.pdf$/i, "") + t.fileSuffix,
        size: output.blob.size,
        pages: output.pages,
        inkHex: ink,
        pageImages: output.pageImages,
      });
    } catch (caught) {
      setError(friendlyError(caught, lang));
    } finally {
      setWorking(false);
    }
  }, [clearResultUrls, file, ink, lang, mode, t.fileSuffix, working]);

  const reset = useCallback(() => {
    previewRequest.current += 1;
    clearResultUrls();
    setFile(null);
    setResult(null);
    setError("");
    setProgress({ done: 0, total: 0 });
    setPreviewSource(null);
    setPreviewUrl("");
    setPreviewLoading(false);
    setPreviewOpen(false);
    if (inputRef.current) inputRef.current.value = "";
  }, [clearResultUrls]);

  const saveFile = useCallback(() => {
    if (!result) return;
    const anchor = document.createElement("a");
    anchor.href = result.url;
    anchor.download = result.name;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }, [result]);

  const share = useCallback(async () => {
    if (!result) return;
    const shared = new File([result.blob], result.name, {
      type: "application/pdf",
    });
    if (
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [shared] })
    ) {
      try {
        await navigator.share({ files: [shared] });
      } catch {
        // Dismissed; nothing to recover.
      }
      return;
    }
    saveFile();
  }, [result, saveFile]);

  const startPrint = useCallback(() => {
    if (!result || printing) return;
    setPrinting(true);
  }, [printing, result]);

  useEffect(() => {
    if (!printing || !result) return;
    let cancelled = false;
    const finish = () => setPrinting(false);
    const timer = window.setTimeout(finish, 60000);

    window.addEventListener("afterprint", finish);
    Promise.all(
      result.pageImages.map((src) => {
        const image = new Image();
        image.src = src;
        return image.decode
          ? image.decode().catch(() => undefined)
          : Promise.resolve();
      }),
    ).then(() => {
      if (cancelled) return;
      try {
        window.print();
      } catch {
        finish();
      }
    });

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener("afterprint", finish);
    };
  }, [printing, result]);

  const closeTutorial = useCallback(() => {
    setTutorialOpen(false);
    try {
      window.localStorage.setItem("inkfix-tutorial", "1");
    } catch {
      // Ignore storage failures.
    }
    helpRef.current?.focus();
  }, []);

  const closePreview = useCallback(() => {
    setPreviewOpen(false);
    previewActionRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!tutorialOpen && !previewOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (tutorialOpen) closeTutorial();
        if (previewOpen) closePreview();
        return;
      }
      if (event.key !== "Tab") return;
      const dialog = document.querySelector<HTMLElement>(
        ".tutorial-sheet, .lightbox",
      );
      if (!dialog) return;
      const items = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          "button:not([disabled]), [href], [tabindex]:not([tabindex='-1'])",
        ),
      );
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closePreview, closeTutorial, tutorialOpen, previewOpen]);

  const openTutorial = useCallback(() => {
    setTutorialStep(0);
    setTutorialOpen(true);
  }, []);

  const changeLang = useCallback((next: Lang) => {
    setLang(next);
    try {
      window.localStorage.setItem("inkfix-lang", next);
    } catch {
      // Ignore storage failures.
    }
  }, []);

  const busy = working;
  const percent =
    progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;
  const stageKey = result ? "result" : file ? "file" : "empty";
  const status = working
    ? progress.total > 0
      ? t.convertingPage(progress.done, progress.total)
      : t.converting
    : result
      ? t.pdfReady(result.pages)
      : "";
  const step = t.tutorialSteps[tutorialStep] ?? t.tutorialSteps[0];

  return (
    <>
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
          <div className="nav-tools">
            <button
              ref={helpRef}
              type="button"
              className="icon-btn"
              onClick={openTutorial}
              aria-label={t.tutorialButton}
              title={t.tutorialButton}
            >
              ?
            </button>

            <LangSwitch value={lang} onChange={changeLang} label={t.language} />

            {result ? (
              <button
                type="button"
                className="nav-action"
                onClick={reset}
                disabled={busy}
              >
                {t.redo}
              </button>
            ) : file ? (
              <button
                type="button"
                className="nav-action"
                onClick={reset}
                disabled={busy}
              >
                {t.change}
              </button>
            ) : null}
          </div>
        </header>

        <main className="main">
          <div className="stage">
            <div className="stage-inner" key={stageKey}>
              <div className="preview-wrap">
                {!file && !result ? (
                  <label
                    className={
                      "sheet sheet-empty" + (dragging ? " is-dragging" : "")
                    }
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
                      void chooseFile(event.dataTransfer.files?.[0]);
                    }}
                  >
                    <span className="sheet-copy">
                      <span className="sheet-title">{t.sheetTitle}</span>
                      <span className="sheet-text">{t.sheetText}</span>
                    </span>
                    <span className="sheet-hint">
                      <PdfIcon />
                      {t.dropHint}
                    </span>
                  </label>
                ) : null}

                {file && !result ? (
                  <div
                    className={
                      "sheet sheet-page" + (previewUrl ? "" : " is-loading")
                    }
                    style={{
                      aspectRatio: previewSource
                        ? previewSource.width / previewSource.height
                        : 210 / 297,
                      width: "auto",
                    }}
                    aria-busy={previewLoading}
                  >
                    {previewUrl ? (
                      <img src={previewUrl} alt={t.previewAlt} />
                    ) : (
                      <span className="spinner" aria-hidden="true" />
                    )}
                  </div>
                ) : null}

                {result ? (
                  <div
                    className="sheet sheet-page"
                    style={
                      previewSource
                        ? {
                            aspectRatio:
                              previewSource.width / previewSource.height,
                            width: "auto",
                          }
                        : undefined
                    }
                  >
                    <img src={result.pageImages[0]} alt={t.previewAlt} />
                  </div>
                ) : null}

                {file && !result ? (
                  <p className="meta">
                    <span className="meta-name" title={file.name}>
                      {file.name}
                    </span>
                    <span>
                      {previewSource ? t.pages(previewSource.pages) + ", " : ""}
                      {formatBytes(file.size, lang)}
                    </span>
                  </p>
                ) : result ? (
                  <p className="meta">
                    <span
                      className="meta-dot"
                      style={{ background: result.inkHex }}
                      aria-hidden="true"
                    />
                    <span>
                      {t.pages(result.pages)}, {formatBytes(result.size, lang)}
                    </span>
                  </p>
                ) : null}

                {error ? (
                  <p className="error" role="alert">
                    {error}
                  </p>
                ) : null}

                {result ? (
                  <div
                    className="actions"
                    role="group"
                    aria-label={t.actionsLabel}
                  >
                    <button
                      type="button"
                      className="action"
                      onClick={startPrint}
                    >
                      <PrinterIcon />
                      <span>{t.print}</span>
                    </button>
                    <button
                      ref={previewActionRef}
                      type="button"
                      className="action"
                      onClick={() => setPreviewOpen(true)}
                    >
                      <EyeIcon />
                      <span>{t.preview}</span>
                    </button>
                    <button
                      type="button"
                      className="action"
                      onClick={() => void share()}
                    >
                      <ShareIcon />
                      <span>{t.share}</span>
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          <div className="dock">
            {working ? (
              <div className="dock-progress" aria-hidden="true">
                <span style={{ width: percent + "%" }} />
              </div>
            ) : null}

            {!file && !result ? (
              <button
                type="button"
                className="btn"
                onClick={() => inputRef.current?.click()}
              >
                {t.choose}
              </button>
            ) : null}

            {file && !result ? (
              <>
                <div className="ink-picker">
                  <span className="dock-label" id="ink-label">
                    {t.ink}
                  </span>
                  <div
                    className="swatches"
                    role="group"
                    aria-labelledby="ink-label"
                  >
                    {inks.map((option) => {
                      const active = ink === option.hex;
                      return (
                        <button
                          key={option.hex}
                          type="button"
                          className={"swatch" + (active ? " is-selected" : "")}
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
                      className={
                        "swatch swatch-custom" +
                        (isCustom ? " is-selected" : "")
                      }
                      style={
                        isCustom
                          ? { background: ink, borderColor: "transparent" }
                          : undefined
                      }
                      title={t.otherColor}
                    >
                      <input
                        type="color"
                        value={ink}
                        onChange={(event) => setInk(event.target.value)}
                        disabled={busy}
                        aria-label={t.chooseColor}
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

                <div className="mode-picker">
                  <span className="dock-label" id="mode-label">
                    {t.recolor}
                  </span>
                  <div
                    className="segmented"
                    role="group"
                    aria-labelledby="mode-label"
                  >
                    <button
                      type="button"
                      className={mode === "ink" ? "is-active" : ""}
                      onClick={() => setMode("ink")}
                      aria-pressed={mode === "ink"}
                      disabled={busy}
                    >
                      {t.keepBlack}
                    </button>
                    <button
                      type="button"
                      className={mode === "mono" ? "is-active" : ""}
                      onClick={() => setMode("mono")}
                      aria-pressed={mode === "mono"}
                      disabled={busy}
                    >
                      {t.all}
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  className="btn"
                  onClick={() => void run()}
                  disabled={busy}
                >
                  {working
                    ? progress.total > 0
                      ? t.convertingPage(progress.done, progress.total)
                      : t.converting
                    : t.convert}
                </button>
              </>
            ) : null}

            {result ? (
              <a
                ref={downloadRef}
                className="btn"
                href={result.url}
                download={result.name}
              >
                {t.download}
              </a>
            ) : null}
          </div>

          <input
            ref={inputRef}
            id="pdf-input"
            className="file-input"
            type="file"
            accept="application/pdf,.pdf"
            aria-label={t.choose}
            onChange={(event) => void chooseFile(event.target.files?.[0])}
          />
          <p className="sr-only" role="status">
            {status}
          </p>
        </main>
      </div>

      {printing && result ? (
        <div className="print-root" aria-hidden="true">
          {result.pageImages.map((src, index) => (
            <div className="print-page" key={index}>
              <img src={src} alt="" />
            </div>
          ))}
        </div>
      ) : null}

      {tutorialOpen ? (
        <div className="tutorial" onClick={closeTutorial}>
          <div
            className="tutorial-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tutorial-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="tutorial-top">
              <div className="dots" aria-hidden="true">
                {t.tutorialSteps.map((_, index) => (
                  <span
                    key={index}
                    className={index === tutorialStep ? "is-active" : ""}
                  />
                ))}
              </div>
              <div className="tutorial-tools">
                <LangSwitch
                  value={lang}
                  onChange={changeLang}
                  label={t.language}
                />
                <button
                  type="button"
                  className="tutorial-close"
                  onClick={closeTutorial}
                  aria-label={t.skip}
                >
                  <CloseIcon />
                </button>
              </div>
            </div>
            <h2 id="tutorial-title">{step.title}</h2>
            <p>{step.body}</p>
            <button
              ref={tutorialPrimaryRef}
              type="button"
              className="btn"
              onClick={() => {
                if (tutorialStep < t.tutorialSteps.length - 1)
                  setTutorialStep(tutorialStep + 1);
                else closeTutorial();
              }}
            >
              {tutorialStep < t.tutorialSteps.length - 1 ? t.next : t.start}
            </button>
          </div>
        </div>
      ) : null}

      {previewOpen && result ? (
        <div
          className="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={t.preview}
          onClick={closePreview}
        >
          <button
            ref={previewCloseRef}
            type="button"
            className="lightbox-close"
            onClick={closePreview}
            aria-label={t.close}
          >
            <CloseIcon />
          </button>
          <img
            src={result.pageImages[0]}
            alt={t.previewAlt}
            onClick={(event) => event.stopPropagation()}
          />
          <p className="lightbox-caption">{t.pageOf(result.pages)}</p>
        </div>
      ) : null}
    </>
  );
}

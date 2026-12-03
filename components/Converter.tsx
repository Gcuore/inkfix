"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Button,
  Glass,
  Modal,
  ModalBody,
  Progress,
  SegmentedControl,
  Sheet,
  Slider,
  Spinner,
  Switch,
} from "glisse";
import { convertPdf, formatBytes, friendlyError } from "@/lib/convert";
import { copy, type Lang } from "@/lib/i18n";
import {
  loadFirstPage,
  renderFirstPage,
  type PagePreview,
} from "@/lib/preview";

type Mode = "ink" | "mono";
type Effects = "auto" | "glass" | "light";

type Result = {
  blob: Blob;
  name: string;
  size: number;
  pages: number;
  inkHex: string;
  pageImages: string[];
};

const MAX_BYTES = 50 * 1024 * 1024;
const DPI = 300;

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
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [effects, setEffects] = useState<Effects>("auto");
  const [motion, setMotion] = useState(true);
  const [glassLevel, setGlassLevel] = useState(60);
  const [capable, setCapable] = useState(true);

  const inputRef = useRef<HTMLInputElement>(null);
  const colorInputRef = useRef<HTMLInputElement>(null);
  const resultUrl = useRef<string | null>(null);
  const pageUrls = useRef<string[]>([]);
  const previewRequest = useRef(0);
  const holdTimer = useRef<number | null>(null);

  const inks = t.inks;
  const isCustom = !inks.some((option) => option.hex === ink);
  const lightUI = effects === "light" || (effects === "auto" && !capable);
  const refractionOn = capable && effects !== "light";
  const motionOn = motion;

  useEffect(() => {
    try {
      const storedLang = window.localStorage.getItem("inkfix-lang");
      if (storedLang === "it" || storedLang === "en") setLang(storedLang);
      if (window.localStorage.getItem("inkfix-tutorial") !== "1")
        setTutorialOpen(true);
      const stored = window.localStorage.getItem("inkfix-prefs");
      if (stored) {
        const prefs = JSON.parse(stored) as {
          effects?: Effects;
          motion?: boolean;
          glassLevel?: number;
        };
        if (
          prefs.effects === "auto" ||
          prefs.effects === "glass" ||
          prefs.effects === "light"
        )
          setEffects(prefs.effects);
        if (typeof prefs.motion === "boolean") setMotion(prefs.motion);
        if (typeof prefs.glassLevel === "number")
          setGlassLevel(prefs.glassLevel);
      }
    } catch {
      // Private browsing can block storage; defaults are fine.
    }
  }, []);

  useEffect(() => {
    const nav = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    };
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const memory = nav.deviceMemory ?? 8;
    const cores = navigator.hardwareConcurrency ?? 8;
    const supports =
      typeof CSS !== "undefined" &&
      CSS.supports("backdrop-filter", "blur(2px)");
    setCapable(
      !reduced &&
        memory >= 4 &&
        cores >= 4 &&
        nav.connection?.saveData !== true &&
        supports,
    );
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        "inkfix-prefs",
        JSON.stringify({ effects, motion, glassLevel }),
      );
    } catch {
      // Ignore storage failures.
    }
  }, [effects, motion, glassLevel]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t.documentTitle;
  }, [lang, t.documentTitle]);

  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" ||
      !("serviceWorker" in navigator)
    )
      return;
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === ",") {
        event.preventDefault();
        setSettingsOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const clearResultUrls = useCallback(() => {
    if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
    resultUrl.current = null;
    pageUrls.current.forEach((url) => URL.revokeObjectURL(url));
    pageUrls.current = [];
  }, []);

  useEffect(() => clearResultUrls, [clearResultUrls]);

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

      pageUrls.current = output.pageImages;
      setResult({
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
    anchor.href = URL.createObjectURL(result.blob);
    anchor.download = result.name;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(anchor.href), 30000);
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

  const startPrint = useCallback(async () => {
    if (!result || printing) return;
    setPrinting(true);

    const toDataUrl = async (url: string) => {
      try {
        const blob = await fetch(url).then((response) => response.blob());
        return await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => resolve(url);
          reader.readAsDataURL(blob);
        });
      } catch {
        return url;
      }
    };

    const container = document.createElement("div");
    container.className = "print-root";
    container.setAttribute("aria-hidden", "true");

    try {
      const sources = await Promise.all(result.pageImages.map(toDataUrl));
      const loaded: Promise<void>[] = [];

      for (const source of sources) {
        const page = document.createElement("div");
        page.className = "print-page";
        const image = document.createElement("img");
        image.alt = "";
        loaded.push(
          new Promise<void>((resolve) => {
            image.onload = () => resolve();
            image.onerror = () => resolve();
          }),
        );
        image.src = source;
        page.appendChild(image);
        container.appendChild(page);
      }

      await Promise.all(loaded);
      document.body.appendChild(container);
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );

      let cleared = false;
      const cleanup = () => {
        if (cleared) return;
        cleared = true;
        container.remove();
        setPrinting(false);
        window.removeEventListener("afterprint", cleanup);
      };
      window.addEventListener("afterprint", cleanup);
      window.print();
      window.setTimeout(cleanup, 60000);
    } catch {
      container.remove();
      setPrinting(false);
    }
  }, [printing, result]);

  const closeTutorial = useCallback(() => {
    setTutorialOpen(false);
    try {
      window.localStorage.setItem("inkfix-tutorial", "1");
    } catch {
      // Ignore storage failures.
    }
  }, []);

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

  const startHold = useCallback(() => {
    if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    holdTimer.current = window.setTimeout(() => setSettingsOpen(true), 700);
  }, []);

  const cancelHold = useCallback(() => {
    if (holdTimer.current !== null) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = null;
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
      <div className="wallpaper" aria-hidden="true">
        <img data-glisse-backdrop="" src="/wallpaper.jpg" alt="" />
      </div>
      <div
        className="app"
        data-effects={lightUI ? "light" : "glass"}
        data-motion={motionOn ? "on" : "off"}
        data-glisse-refraction={refractionOn ? "on" : "off"}
        style={
          {
            "--chosen-ink": ink,
            "--lg-press-stretch": motionOn ? "normal" : "none",
            "--lg-blur": lightUI ? "0px" : glassLevel * 0.3 + "px",
          } as React.CSSProperties
        }
      >
        <Glass role="banner" className="nav">
          <h1
            className="nav-title"
            onPointerDown={startHold}
            onPointerUp={cancelHold}
            onPointerLeave={cancelHold}
            onPointerCancel={cancelHold}
            onContextMenu={(event) => event.preventDefault()}
          >
            <img
              className="brand-mark"
              src="/icon.svg"
              alt=""
              width={24}
              height={24}
            />
            InkFix
          </h1>
          <div className="nav-tools">
            <SegmentedControl
              aria-label={t.language}
              size="sm"
              items={[
                { value: "it", label: "IT" },
                { value: "en", label: "EN" },
              ]}
              value={lang}
              onValueChange={(value) => changeLang(value as Lang)}
            />
            {result ? (
              <Button size="sm" onClick={reset} disabled={busy}>
                {t.redo}
              </Button>
            ) : file ? (
              <Button size="sm" onClick={reset} disabled={busy}>
                {t.change}
              </Button>
            ) : null}
          </div>
        </Glass>

        <main className="main">
          <div className="stage">
            <div className="stage-inner" key={stageKey} data-state={stageKey}>
              <div className="desktop-hero">
                <h2>{t.sheetTitle}</h2>
                <p>{t.sheetText}</p>
              </div>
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
                      <Spinner aria-label={t.preview} />
                    )}
                  </div>
                ) : null}

                {result ? (
                  <div
                    className="sheet sheet-page"
                    style={{
                      aspectRatio: previewSource
                        ? previewSource.width / previewSource.height
                        : 210 / 297,
                      width: "auto",
                    }}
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
                    <div className="action">
                      <Button
                        size="lg"
                        icon={<PrinterIcon />}
                        aria-label={t.print}
                        onClick={startPrint}
                      />
                      <span aria-hidden="true">{t.print}</span>
                    </div>
                    <div className="action">
                      <Button
                        size="lg"
                        icon={<EyeIcon />}
                        aria-label={t.preview}
                        onClick={() => setPreviewOpen(true)}
                      />
                      <span aria-hidden="true">{t.preview}</span>
                    </div>
                    <div className="action">
                      <Button
                        size="lg"
                        icon={<ShareIcon />}
                        aria-label={t.share}
                        onClick={() => void share()}
                      />
                      <span aria-hidden="true">{t.share}</span>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          <Glass className="dock">
            {working ? (
              <Progress aria-label={t.converting} value={percent} max={100} />
            ) : null}

            {!file && !result ? (
              <div className="dock-empty">
                <p className="dock-hint">{t.sheetText}</p>
                <Button
                  variant="filled"
                  size="lg"
                  style={{ width: "100%" }}
                  onClick={() => inputRef.current?.click()}
                >
                  {t.choose}
                </Button>
              </div>
            ) : null}

            {file && !result ? (
              <>
                <div className="ink-picker">
                  <span className="dock-label" id="ink-label">
                    {t.ink}
                  </span>
                  <div
                    className="ink-buttons"
                    role="group"
                    aria-labelledby="ink-label"
                  >
                    {inks.map((option) => {
                      const active = ink === option.hex;
                      return (
                        <Button
                          key={option.hex}
                          size="md"
                          variant="glass"
                          className={
                            "ink-button" + (active ? " is-selected" : "")
                          }
                          onClick={() => setInk(option.hex)}
                          aria-pressed={active}
                          style={{
                            width: "100%",
                            justifyContent: "flex-start",
                          }}
                          icon={
                            <svg viewBox="0 0 16 16" aria-hidden="true">
                              <circle
                                cx="8"
                                cy="8"
                                r="5.6"
                                fill={option.hex}
                                stroke="rgba(255,255,255,.45)"
                                strokeWidth="1"
                              />
                            </svg>
                          }
                        >
                          {option.name}
                        </Button>
                      );
                    })}
                    <Button
                      size="md"
                      variant="glass"
                      className={
                        "ink-button" + (isCustom ? " is-selected" : "")
                      }
                      onClick={() => colorInputRef.current?.click()}
                      style={{ width: "100%", justifyContent: "flex-start" }}
                      icon={
                        <svg viewBox="0 0 16 16" aria-hidden="true">
                          <circle
                            cx="8"
                            cy="8"
                            r="5.6"
                            fill={isCustom ? ink : "#9ca3af"}
                            stroke="rgba(255,255,255,.45)"
                            strokeWidth="1"
                          />
                        </svg>
                      }
                    >
                      {t.otherColor}
                    </Button>
                  </div>
                  <input
                    ref={colorInputRef}
                    type="color"
                    className="file-input"
                    value={ink}
                    onChange={(event) => setInk(event.target.value)}
                    aria-label={t.chooseColor}
                  />
                </div>

                <div className="mode-picker">
                  <span className="dock-label" id="mode-label">
                    {t.recolor}
                  </span>
                  <SegmentedControl
                    aria-label={t.recolor}
                    items={[
                      { value: "ink", label: t.keepBlack },
                      { value: "mono", label: t.all },
                    ]}
                    value={mode}
                    onValueChange={(value) => setMode(value as Mode)}
                  />
                </div>

                <Button
                  variant="filled"
                  size="lg"
                  style={{ width: "100%" }}
                  loading={busy}
                  onClick={() => void run()}
                >
                  {t.convert}
                </Button>
                {working ? (
                  <p className="dock-status">
                    {progress.total > 0
                      ? t.convertingPage(progress.done, progress.total)
                      : t.converting}
                  </p>
                ) : null}
              </>
            ) : null}

            {result ? (
              <Button
                variant="filled"
                size="lg"
                style={{ width: "100%" }}
                onClick={saveFile}
              >
                {t.download}
              </Button>
            ) : null}
          </Glass>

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

      <Sheet
        open={tutorialOpen}
        onOpenChange={(open) => {
          if (!open) closeTutorial();
        }}
        title={t.tutorialTitle}
        closeButton
      >
        <div className="tutorial-content">
          <div className="dots" aria-hidden="true">
            {t.tutorialSteps.map((_, index) => (
              <span
                key={index}
                className={index === tutorialStep ? "is-active" : ""}
              />
            ))}
          </div>
          <p className="tutorial-title">{step.title}</p>
          <p className="tutorial-text">{step.body}</p>
          <div className="tutorial-actions">
            <Button
              variant="filled"
              onClick={() => {
                if (tutorialStep < t.tutorialSteps.length - 1)
                  setTutorialStep(tutorialStep + 1);
                else closeTutorial();
              }}
            >
              {tutorialStep < t.tutorialSteps.length - 1 ? t.next : t.start}
            </Button>
          </div>
        </div>
      </Sheet>

      <Modal
        open={previewOpen && !!result}
        onOpenChange={setPreviewOpen}
        title={result ? t.pageOf(result.pages) : t.preview}
        size="md"
        footer={
          result ? (
            <Button
              variant="filled"
              style={{ width: "100%" }}
              onClick={saveFile}
            >
              {t.download}
            </Button>
          ) : null
        }
      >
        <ModalBody className="preview-modal-body">
          {result ? (
            <img src={result.pageImages[0]} alt={t.previewAlt} />
          ) : null}
        </ModalBody>
      </Modal>

      <Modal
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        title={t.settings}
        size="sm"
      >
        <ModalBody>
          <div className="settings">
            <div className="setting">
              <span className="setting-label">{t.effects}</span>
              <SegmentedControl
                aria-label={t.effects}
                size="sm"
                items={[
                  { value: "auto", label: t.effectAuto },
                  { value: "glass", label: t.effectGlass },
                  { value: "light", label: t.effectLight },
                ]}
                value={effects}
                onValueChange={(value) => setEffects(value as Effects)}
              />
            </div>
            <div className="setting">
              <span className="setting-label">{t.animations}</span>
              <Switch
                aria-label={t.animations}
                checked={motion}
                onCheckedChange={setMotion}
              />
            </div>
            <Button
              variant="glass"
              style={{ width: "100%" }}
              onClick={() => {
                setSettingsOpen(false);
                openTutorial();
              }}
            >
              {t.tutorialButton}
            </Button>
            <div className="setting is-column">
              <span className="setting-label">{t.glassLevel}</span>
              <Slider
                aria-label={t.glassLevel}
                min={0}
                max={100}
                step={5}
                value={glassLevel}
                onValueChange={setGlassLevel}
              />
            </div>
          </div>
        </ModalBody>
      </Modal>
    </>
  );
}

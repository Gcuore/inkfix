import { copy, type Lang } from "./i18n";
import { hexToRgb, recolorPixels, type InkMode } from "./recolor";

export type ConvertOptions = {
  file: File;
  inkHex: string;
  mode: InkMode;
  dpi: number;
  lang: Lang;
  onProgress?: (done: number, total: number) => void;
};

export type ConvertResult = {
  blob: Blob;
  pages: number;
  pageImages: string[];
};

const MAX_PAGES = 400;
// iOS Safari caps a canvas at 4096 x 4096 pixels; scale big sheets down instead
// of returning a blank page.
const MAX_CANVAS_PIXELS = 16_000_000;

function canvasToJpeg(
  canvas: HTMLCanvasElement,
  quality: number,
  message: string,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error(message))),
      "image/jpeg",
      quality,
    );
  });
}

export async function convertPdf({
  file,
  inkHex,
  mode,
  dpi,
  lang,
  onProgress,
}: ConvertOptions): Promise<ConvertResult> {
  const text = copy[lang];
  const pdfjs = await import("pdfjs-dist");
  const { PDFDocument } = await import("pdf-lib");

  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const source = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjs.getDocument({ data: source });
  const pdf = await loadingTask.promise;
  const pageImages: string[] = [];

  try {
    if (pdf.numPages > MAX_PAGES) {
      throw new Error(text.errors.tooManyPages(pdf.numPages, MAX_PAGES));
    }

    const ink = hexToRgb(inkHex);
    const out = await PDFDocument.create();
    out.setProducer("InkFix");
    out.setCreator("InkFix");

    const total = pdf.numPages;

    for (let pageNumber = 1; pageNumber <= total; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const base = page.getViewport({ scale: 1 });
      const maxScale = Math.sqrt(
        MAX_CANVAS_PIXELS / Math.max(1, base.width * base.height),
      );
      const viewport = page.getViewport({
        scale: Math.min(dpi / 72, maxScale),
      });

      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.ceil(viewport.width));
      canvas.height = Math.max(1, Math.ceil(viewport.height));

      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error(text.errors.canvas);

      await page.render({ canvas, viewport }).promise;

      const image = context.getImageData(0, 0, canvas.width, canvas.height);
      recolorPixels(image.data, ink, mode, 1);
      context.putImageData(image, 0, 0);

      const jpeg = await canvasToJpeg(canvas, 0.92, text.errors.encode);
      pageImages.push(URL.createObjectURL(jpeg));

      const embedded = await out.embedJpg(
        new Uint8Array(await jpeg.arrayBuffer()),
      );
      const sheet = out.addPage([base.width, base.height]);
      sheet.drawImage(embedded, {
        x: 0,
        y: 0,
        width: base.width,
        height: base.height,
      });

      page.cleanup();
      canvas.width = 0;
      canvas.height = 0;
      onProgress?.(pageNumber, total);
    }

    const bytes = await out.save();
    return {
      blob: new Blob([bytes as unknown as BlobPart], {
        type: "application/pdf",
      }),
      pages: total,
      pageImages,
    };
  } catch (error) {
    pageImages.forEach((url) => URL.revokeObjectURL(url));
    throw error;
  } finally {
    await loadingTask.destroy();
  }
}

export function formatBytes(bytes: number, lang: Lang): string {
  const locale = lang === "it" ? "it-IT" : "en-US";
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${number.format(bytes / 1024)} KB`;
  return `${number.format(bytes / 1024 / 1024)} MB`;
}

export function friendlyError(error: unknown, lang: Lang): string {
  const errors = copy[lang].errors;
  const name = error instanceof Error ? error.name : "";
  const message = error instanceof Error ? error.message : String(error);
  if (name === "PasswordException") return errors.password;
  if (/InvalidPDF|Invalid PDF|structure/i.test(message)) return errors.invalid;
  if (/memory|allocation/i.test(message)) return errors.memory;
  return message || errors.generic;
}

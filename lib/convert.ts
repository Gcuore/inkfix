import { hexToRgb, recolorPixels, type InkMode } from "./recolor";

export type ConvertOptions = {
  file: File;
  inkHex: string;
  mode: InkMode;
  coverage: number;
  dpi: number;
  onProgress?: (done: number, total: number) => void;
};

export type ConvertResult = {
  blob: Blob;
  pages: number;
  preview: string;
};

const MAX_PAGES = 400;
// iOS Safari caps a canvas at 4096 x 4096 pixels; scale big sheets down instead
// of returning a blank page.
const MAX_CANVAS_PIXELS = 16_000_000;
const numberFormat = new Intl.NumberFormat("it-IT", {
  maximumFractionDigits: 1,
});

function canvasToJpeg(
  canvas: HTMLCanvasElement,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(new Error("Impossibile codificare la pagina.")),
      "image/jpeg",
      quality,
    );
  });
}

export async function convertPdf({
  file,
  inkHex,
  mode,
  coverage,
  dpi,
  onProgress,
}: ConvertOptions): Promise<ConvertResult> {
  const pdfjs = await import("pdfjs-dist");
  const { PDFDocument } = await import("pdf-lib");

  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const source = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjs.getDocument({ data: source });
  const pdf = await loadingTask.promise;

  try {
    if (pdf.numPages > MAX_PAGES) {
      throw new Error(
        `Questo PDF ha ${pdf.numPages} pagine. Il limite è ${MAX_PAGES}.`,
      );
    }

    const ink = hexToRgb(inkHex);
    const out = await PDFDocument.create();
    out.setProducer("InkFix");
    out.setCreator("InkFix");

    const total = pdf.numPages;
    const quality = 0.92;
    let preview = "";

    for (let pageNumber = 1; pageNumber <= total; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const base = page.getViewport({ scale: 1 });
      const maxScale = Math.sqrt(MAX_CANVAS_PIXELS / Math.max(1, base.width * base.height));
      const viewport = page.getViewport({ scale: Math.min(dpi / 72, maxScale) });

      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.ceil(viewport.width));
      canvas.height = Math.max(1, Math.ceil(viewport.height));

      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("Impossibile creare il canvas.");

      await page.render({ canvas, viewport }).promise;

      const image = context.getImageData(0, 0, canvas.width, canvas.height);
      recolorPixels(image.data, ink, mode, coverage);
      context.putImageData(image, 0, 0);

      if (!preview) {
        const thumb = document.createElement("canvas");
        const ratio = Math.min(1, 720 / canvas.width);
        thumb.width = Math.max(1, Math.round(canvas.width * ratio));
        thumb.height = Math.max(1, Math.round(canvas.height * ratio));
        const thumbContext = thumb.getContext("2d");
        if (thumbContext) {
          thumbContext.drawImage(canvas, 0, 0, thumb.width, thumb.height);
          preview = thumb.toDataURL("image/jpeg", 0.8);
        }
      }

      const jpeg = await canvasToJpeg(canvas, quality);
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
      preview,
    };
  } finally {
    await loadingTask.destroy();
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${numberFormat.format(bytes / 1024)} KB`;
  return `${numberFormat.format(bytes / 1024 / 1024)} MB`;
}

export function friendlyError(error: unknown): string {
  const name = error instanceof Error ? error.name : "";
  const message = error instanceof Error ? error.message : String(error);
  if (name === "PasswordException") {
    return "Questo PDF è protetto da password. Rimuovila e riprova.";
  }
  if (/InvalidPDF|Invalid PDF|structure/i.test(message)) {
    return "Il file non sembra un PDF leggibile.";
  }
  if (/memory|allocation/i.test(message)) {
    return "Memoria insufficiente. Prova con un PDF più leggero.";
  }
  return message || "Conversione non riuscita. Riprova.";
}

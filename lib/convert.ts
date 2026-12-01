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
};

function canvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not encode a page image."))),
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
    const ink = hexToRgb(inkHex);
    const out = await PDFDocument.create();
    out.setProducer("InkFix");
    out.setCreator("InkFix");

    const total = pdf.numPages;
    const quality = 0.92;

    for (let pageNumber = 1; pageNumber <= total; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: dpi / 72 });

      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.ceil(viewport.width));
      canvas.height = Math.max(1, Math.ceil(viewport.height));

      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("This browser could not create a 2D canvas.");

      await page.render({ canvas, viewport }).promise;

      const image = context.getImageData(0, 0, canvas.width, canvas.height);
      recolorPixels(image.data, ink, mode, coverage);
      context.putImageData(image, 0, 0);

      const jpeg = await canvasToJpeg(canvas, quality);
      const embedded = await out.embedJpg(new Uint8Array(await jpeg.arrayBuffer()));

      const sheet = out.addPage([base.width, base.height]);
      sheet.drawImage(embedded, { x: 0, y: 0, width: base.width, height: base.height });

      page.cleanup();
      canvas.width = 0;
      canvas.height = 0;
      onProgress?.(pageNumber, total);
    }

    const bytes = await out.save();
    return {
      blob: new Blob([bytes as unknown as BlobPart], { type: "application/pdf" }),
      pages: total,
    };
  } finally {
    await loadingTask.destroy();
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function friendlyError(error: unknown): string {
  const name = error instanceof Error ? error.name : "";
  const message = error instanceof Error ? error.message : String(error);
  if (name === "PasswordException") {
    return "This PDF is password protected. Remove the password, then try again.";
  }
  if (/InvalidPDF|Invalid PDF|structure/i.test(message)) {
    return "That file does not look like a readable PDF.";
  }
  if (/memory|allocation/i.test(message)) {
    return "The browser ran out of memory. Try a lower resolution or fewer pages.";
  }
  return message || "Something went wrong while converting this PDF.";
}

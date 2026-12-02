import { copy, type Lang } from "./i18n";
import { hexToRgb, recolorPixels, type InkMode } from "./recolor";

const PREVIEW_WIDTH = 700;

export type PagePreview = {
  data: ImageData;
  pages: number;
  width: number;
  height: number;
};

export async function loadFirstPage(
  file: File,
  lang: Lang,
): Promise<PagePreview> {
  const pdfjs = await import("pdfjs-dist");

  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
  });
  const pdf = await loadingTask.promise;

  try {
    const page = await pdf.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(2, PREVIEW_WIDTH / base.width);
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));

    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error(copy[lang].errors.canvas);

    await page.render({ canvas, viewport }).promise;
    const data = context.getImageData(0, 0, canvas.width, canvas.height);
    page.cleanup();

    return {
      data,
      pages: pdf.numPages,
      width: canvas.width,
      height: canvas.height,
    };
  } finally {
    await loadingTask.destroy();
  }
}

export function renderFirstPage(
  preview: PagePreview,
  inkHex: string,
  mode: InkMode,
): string {
  const canvas = document.createElement("canvas");
  canvas.width = preview.width;
  canvas.height = preview.height;

  const context = canvas.getContext("2d");
  if (!context) return "";

  const image = context.createImageData(preview.width, preview.height);
  image.data.set(preview.data.data);
  recolorPixels(image.data, hexToRgb(inkHex), mode, 1);
  context.putImageData(image, 0, 0);

  return canvas.toDataURL("image/jpeg", 0.85);
}

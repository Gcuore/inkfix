// pdf.js runs its parser in a worker. The worker file must be served from the
// same origin as the app so it keeps working on Vercel without a CDN.
import { copyFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const from = join(root, "node_modules", "pdfjs-dist", "build", "pdf.worker.min.mjs");
const to = join(root, "public", "pdf.worker.min.mjs");

await mkdir(dirname(to), { recursive: true });
await copyFile(from, to);
console.log("copied pdf.worker.min.mjs to public/");

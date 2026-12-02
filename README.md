# InkFix

**[inkfix-eta.vercel.app](https://inkfix-eta.vercel.app)** — free, no sign-up.

Print PDFs when the black ink cartridge is empty. InkFix rewrites black text and
lines in blue, brown, teal, violet or any color you pick, then hands you back a
PDF that is ready for the printer. The interface is in Italian and English, with
a first-run tutorial.

Everything happens in the browser. The PDF is never uploaded anywhere, there is
no account and no server work.

## Why

A printer with an empty black cartridge still prints colors. Most documents are
black text on white, so recoloring the dark pixels is enough to make them
readable again.

## How it works

1. **pdf.js** renders the first page as soon as you pick a file, so the sheet on
   screen is the real page in the ink you selected, not a placeholder.
2. Pick an ink and a mode: *Black only* keeps photos and colors and swaps neutral
   dark pixels (text, lines, scans) for the ink; *Everything* maps the whole page
   onto one ink ramp. Paper tones lighter than the white point are left alone, so
   scanned grey backgrounds do not soak up ink.
3. **pdf-lib** renders every page at 300 DPI and packs the recolored pages back
   into a PDF at the original page size and orientation.
4. The result offers print, first-page preview, share (the iOS share sheet, or a
   download where file sharing is not supported) and download.

Because pages are rasterized, the output PDF is a scan-like copy: it prints the
same, but text is no longer selectable or searchable, and file size grows with
resolution.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

`npm install` also copies the pdf.js worker into `public/` so it is served
from the same origin.

## Build

```bash
npm run build
npm start
```

## Deploy

The app is a static Next.js page, so it deploys to Vercel as-is. The
[GitHub repository](https://github.com/Gcuore/inkfix) is connected to the Vercel
project, so every push to `main` ships. To recreate it: import the repository in
Vercel, or run `vercel` in a checkout.

## Limits

- PDFs up to 50 MB and 400 pages.
- Password-protected PDFs must be unlocked first.
- Print at **100% / Actual size**, not "Fit to page", to keep the margins.
- Tested in Chromium and WebKit (Safari engine). On iOS the share sheet saves the
  PDF to Files or sends it straight to a printer.
- Very large sheets render at a slightly lower resolution to stay inside the
  browser canvas limit (4096 x 4096 on iOS).
- Printing uses the generated page images, so very long documents hold those
  images in memory while the result is open.

## Stack

Next.js 16, React 19, pdf.js, pdf-lib. No backend, no database, no tracking.

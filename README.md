# LocalPDF 2.0

A browser-based successor to [LocalPdf](https://github.com/kshitijkdev/LocalPdf). Keep the original charcoal and orange workspace, process documents locally and leave AI optional.

## Delivery plan

1. Replace unsupported password options and remote scripts with a local PDF engine. Verify password round trips and reject invalid page ranges.
2. Build a responsive, searchable tool sidebar, file queue and page preview.
3. Connect organization, conversion, editing, compression and privacy tools. Include ZIP export and undo.
4. Add local Ollama summaries, document questions and filename suggestions without a vector database.
5. Cache application assets for offline use, test generated documents and document limitations.

## Run locally

Use Node 22+, npm and any local static server.

```sh
npm install
npm test
npm run build
python -m http.server 8765 --bind 127.0.0.1 --directory dist
```

Open http://127.0.0.1:8765/ and allow the first load to finish before disconnecting. Serve only dist. No application backend or account is needed. To run the browser smoke test with Chrome installed, run `npm install --no-save playwright-core` and `node verify.mjs` with the server running.

## What to expect

- Merge, split, order, extract, remove, rotate and crop pages. The preview shows the source. Organize pages accepts a page sequence or moves the displayed source page earlier or later.
- Convert images and text to PDF, or export images, text or page-labelled Markdown. Plain text input renders as page images. No OCR or layout reconstruction.
- Place text or images, highlight, draw a visual signature, watermark or number pages. Watermarks use standard Helvetica. Drawing, highlight, overlay, compression and redaction produce image-only PDFs. Review redaction coverage carefully. Crop only changes the visible area.
- Protect with AES-256 or unlock with a known password. Remove document properties and top-level XMP separately. Editing may invalidate signatures and lose interactive elements. Work on copies.
- Optional AI calls the loopback Ollama chat endpoint. Use a downloaded model, disable cloud features in Ollama and allow only the exact app origin. The app cannot enforce how a separately configured model runtime handles data. Chat uses three keyword-ranked excerpts per question. Summaries are per section. Smart rename samples the opening text.
- Files and previews remain in memory. Large jobs may strain the tab. Cancellation is cooperative between processing steps. This is an early build. Verify output before sharing.

## Dependencies

The frontend uses browser modules, pdf-lib, MuPDF.js (AGPL or commercial licensing), fflate and Outfit. Review dependency terms before redistribution. The original repository is unchanged.

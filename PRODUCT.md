# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Static single-page site: HTML, CSS, and vanilla JavaScript ES modules with no build step. Third-party libraries (SheetJS CE, JSZip, pdf.js legacy build), fonts, and icons are vendored locally so the page makes no external requests and can be hosted on GitHub Pages. Pure functions are tested with `node --test`.

## Users

Students preparing for school or university exams who receive material from teachers as exam blueprints (`.xlsx`/`.xls`), handouts (`.docx`), slides (`.pptx`), and PDFs. They study on a laptop at a desk, often in the evening or in a busy study session, and want to turn a long spreadsheet or pile of handouts into a clear checklist without creating an account or uploading files.

Teachers and tutors who assemble blueprints and handouts are secondary users: they use Recall to check coverage and share a clean checklist with students.

## Product Purpose

Recall turns exam-prep files into one interactive study checklist in the browser. It extracts rows, paragraphs, bullets, and slide text on the user's device, normalizes them into study items, and presents them grouped by topic with progress tracking, filters, a quiz mode, and print/Markdown/JSON export. Success means a student can drop a 50-row blueprint and reach a usable, saved checklist in under a minute, with every file still on their device.

## Positioning

Local-first exam prep: one drop zone for mixed teacher formats, automatic blueprint column detection, and one unified checklist — with zero uploads, accounts, servers, OCR, or AI generation.

## Operating Context

- Files arrive in mixed formats and sometimes several at once. Blueprints may have title rows above the real header row and use Indonesian or English column names.
- The four-step flow is Drop → Map → Study → Quiz, followed by export/print.
- Work must survive a page reload through `localStorage` keyed by a hash of the file names and sizes; reopening the page restores the last material set.
- The interface language is Indonesian, matching the data vocabulary (`materi`, `deskripsi`, `level`, `bentuk`, `nomor`, `sumber`, `status`) and the primary audience. Supported files may still contain English or Indonesian content.
- Scanned/image-only PDFs are not parsed in v0.1; the user sees a clear explanation. Encrypted or corrupt files fail individually while other files continue.

## Capabilities and Constraints

- Accepts `.xlsx`, `.xls`, `.docx`, `.pptx`, and `.pdf`, up to 25 MB per file, several files at once, mixed formats allowed.
- Spreadsheets: read every sheet, select the first sheet with data, detect the header row and columns automatically, let the user remap columns or pick another sheet/header row, ignore empty rows.
- DOCX: headings, bullets, and paragraphs become selectable blocks; one paragraph is one item, never split by sentence, capped at 240 characters. The user chooses which blocks become items.
- PPTX: each bullet/text line per slide becomes an item; a detected slide title becomes the topic. PDF: lines starting with a bullet/number become items; text-free PDFs are reported as scanned and unsupported.
- Item fields: `id`, `materi`, `deskripsi`, `level`, `bentuk`, `nomor`, `sumber`, `status` (`todo` | `done` | `repeat`). Missing fields stay `null`.
- Study view: groups by `materi`, checkboxes, level/type/number badges, overall progress, level/type/source filters, search, reset progress.
- Quiz: one item per card, hides `deskripsi`; reveal answer, then "Sudah paham" (`done`) or "Ulangi" (`repeat`). Repeats re-enter the queue; a remaining counter shows session progress.
- Export: Markdown checklist, JSON material set, and print stylesheet. Downloads are generated locally.
- No OCR, question generation, chatbot, summarization, accounts, cloud sync, collaboration, backend, file editing, or native app in v0.1.
- Robustness: escaped file names and text, per-file errors, 25 MB rejection message, storage-full/blocked fallback with a visible warning, no telemetry, no external requests.
- No real user files, testimonials, or school datasets were supplied; all demo and test fixtures are synthetic and labeled as such.

## Brand Commitments

- Name: Recall. Calm, warm, focused study companion; Indonesian voice; no hype, no AI claims.
- Visual direction is pinned by `DESIGN.md`: adapted from the Todoist analysis in the brief, keeping its warm off-white canvas, peach closing/footer band, graphitic ink, one tactile red action with a peach lip, pastel selection fills, hairline white cards, and human handwritten/quoted accents.
- Do not use Todoist's name, logo, or trademarks in the product. Keep the `analyzedBy`, `source`, and `license` lines in `DESIGN.md`.

## Evidence on Hand

- `prd.md` (ignored by git): product brief, flow, data model, robustness requirements, and definition of done.
- `DESIGN.md`: pinned visual reference and adapted Recall design system.
- Synthetic test fixtures and an in-app synthetic demo set will be authored for verification; they are not real exam material.

## Product Principles

1. Files stay on the device. Nothing about a user's material leaves the browser.
2. One calm checklist is the destination: every format and every step feeds the same item model.
3. Show the reading before trusting it: previews, counts, and mapping controls update immediately.
4. Recovery is per file and per action: one bad file never blocks the rest, and destructive resets ask first.
5. Quiet surface, clear next action: warm paper tones carry the page; red marks the one action that moves studying forward.

## Accessibility & Inclusion

All controls must be keyboard-operable with visible focus, semantic HTML and landmarks, accessible names, status announcements via live regions, WCAG AA contrast in both light and dark themes, and `prefers-reduced-motion` respected. Touch targets aim for at least 40×40px, with primary controls 48–64px tall.

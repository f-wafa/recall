---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: ["how-it-works/index.html", "css/how-it-works.css"]
---

# Surface brief — Recall study workspace

- **Scope:** index.html, css/app.css, js/*, assets/*, vendor/* — the v0.1 app, plus the static how-it-works reference page (`how-it-works/index.html`, `css/how-it-works.css`) sharing the same tokens, header, theme preference and closing band.
- **Mode:** Operate
- **Audience:** Students (primary) and teachers/tutors (secondary) turning teacher-issued exam files into a study checklist.
- **Job:** Drop mixed files → verify how they were read → study by topic → quiz → export/print, with progress saved locally.
- **Constraints:** Static HTML/CSS/ES modules, no build step, no external requests, Indonesian UI, WCAG AA light and dark, 25 MB per file, v0.1 scope from PRODUCT.md.

## Direction contract

**THESIS:** Recall makes exam preparation feel like a clear paper checklist on a quiet desk, refusing both the dense spreadsheet it replaces and the lifeless uploader dashboard.

**OWN-WORLD:** Warm off-white canvas `#fefdfc`, peach `#fff6f0` mechanism board, graphitic ink `#25221e`, hairline white cards at 10/15px, pastel mint/butter/peach selection fills, one deepened red action `#d33a2a` with peach lip `#ffb399`, Inter Tight 600 display, Inter body, and one handwritten Shantell Sans privacy note.

**STORY:** In the first viewport a student sees a pile of teacher files become a real checklist, then drops mixed files, checks how columns and blocks were read, studies, quizzes, and exports — trusting that nothing left the device.

**FIRST VIEWPORT:** Sticky 76px header; 56px step rail; two-column hero filling the rest of the viewport (bottom edge at the 1440×900 fold, closing band cleanly below); 56px headline, 20px muted lead, white dashed dropzone with peach-lip red "Pilih berkas" CTA, format chips, and a handwritten privacy note on the left; a peach dotted board with four source cards flowing into a white checklist sheet on the right, with a clickable handwritten "cara kerja" arrow link (→ `how-it-works/`) over the flow. Closing band carries Cara kerja, open-source GitHub (new tab), and Kembali ke atas.

**FORM:** Pinned by the user's `DESIGN.md` and brief; **seed: none (pinned)** — "a calm, warm productivity brand on an off-white page, with Graphik semibold headlines, Inter copy, a single tactile red action with a peach lip, pastel tinted tiles and tabs" adapted into an Operate-mode study workspace.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

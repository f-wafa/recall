---
version: "2.0 — Recall app adaptation"
name: Recall
analyzedBy: getdesign.md
source: "https://getdesign.md/design-md/todoist"
license: "getdesign.md License — https://getdesign.md/license"
description: "Recall's study workspace: the Todoist analysis adapted into a calm, warm, local-first exam-prep tool. Warm off-white canvas, graphitic ink, hairline white cards, pastel selection fills, one tactile red action with a peach lip, and a peach closing band — now with a warm dark theme and product-specific controls."
---

<!--
Adapted from the Todoist analysis supplied with the Recall brief. The analyzedBy, source and
license lines above are kept as required by the getdesign.md license. Recall does not use
Todoist's name, logo or trademarks in the product.
-->

# Recall Design System

## Overview

Recall is a quiet study desk, not a dashboard. The page sits on warm off-white canvas, cards are white with a hairline border and 10px corners, and most copy is muted ink. The interface should feel like a neatly kept paper planner: calm enough to read a 50-row blueprint, warm enough to return to at night.

One thing is allowed to be loud: the single red primary action in each view, drawn as a tactile button with a peach lip (`#ffb399`). Selection is always a pastel fill — peach for the current step, mint for ready or chosen items, butter for things that need attention — never an outline. Depth comes from color, hairlines, and at most one soft float shadow on a floating element.

The app is in **Operate** mode. Brand warmth lives in the canvas, illustration, and small human notes; the working surfaces stay scannable, consistent, and predictable. Copy is in Indonesian.

### What changed from the source analysis

| Area | Change for Recall | Why |
| --- | --- | --- |
| Name & context | Marketing pages became a four-step study workspace | Recall is an app, not a landing page |
| Action red | Filled action uses `#d33a2a`; `#e34432` stays as the decorative brand accent | White labels at 15.5–18.5px pass WCAG AA (4.76:1) |
| Type | Inter Tight 600 displays, Inter body, Zilla Slab Italic for quotes, Shantell Sans for one handwritten note, all self-hosted | Offline, no third-party requests, faithful substitutes for Graphik/Caecilia |
| Theme | Added a complete warm dark theme under the same token names | Evening study without pure black or cold gray |
| Density | App header is 76px (88px on ≥1200px still allowed), content column 1180px, controls 40–64px tall | Fits real working screens without losing the spacious feel |
| Components | Added stepper rail, dropzone, source tiles, file rows, mapping table, checklist rows, progress panel, quiz card, answer panel, inline confirmation, toast | These are the product's actual jobs |
| Removed | Pricing cards, comparison table, plan CTAs, team wall, press strip, photo carousel, marketing nav | No equivalent surface exists in v0.1 |
| Language | UI copy is Indonesian; data vocabulary stays `materi`, `deskripsi`, `level`, `bentuk`, `nomor`, `sumber` | Matches the audience and PRD data model |

## Colors

### Light theme (default)

| Token | Value | Role |
| --- | --- | --- |
| `primary` | `#d33a2a` | The one filled action; hover `#be3022`, pressed `#a92a1e` |
| `primary-brand` | `#e34432` | Decorative brand red only: logo, illustration, small accents |
| `on-primary` | `#ffffff` | Labels on red and dark-filled buttons |
| `primary-lip` | `#ffb399` | 4px ledge under large primary buttons |
| `link-blue` | `#0f66ae` | Text links only |
| `accent-coral` | `#c43d2d` | Coral accent text / active small label |
| `accent-sage` | `#4c7a45` | Sage text accent |
| `accent-teal` | `#3c6f72` | Teal text accent |
| `accent-orange` | `#9a4c00` | Text on beta/warning wash |
| `tag-orange` | `#fdf0e4` | Warning / needs-review wash |
| `tag-sage` | `#f0f6df` | Positive badge and lime tile wash |
| `tag-sage-ink` | `#3f663a` | Text on sage |
| `success` | `#3f663a` | Checked checkbox fill, success icon |
| `danger` | `#9b2c20` | Error text and destructive confirmation button |
| `danger-wash` | `#fff0ed` | Error row wash |
| `canvas` | `#fefdfc` | Page background and header |
| `canvas-peach` | `#fff6f0` | Closing band, mechanism board, privacy note |
| `surface` | `#ffffff` | Cards, panels, inputs on cards |
| `tint-mint` | `#ebf5f0` | Selected/chosen state |
| `tint-peach` | `#ffefe5` | Current step, open quiz answer, soft warm highlight |
| `tint-butter` | `#fff5db` | Needs attention, hidden answer, warning |
| `surface-idle` | `#f9f7f6` | Upcoming steps, quiet rails, tiles |
| `fill-subtle` | `#f0efef` | Secondary buttons, selects, arrows |
| `fill-subtle-hover` | `#e8e6e5` | Hover of subtle fill |
| `hairline` | `#d8d7d6` | Strong rules and dropzone border |
| `hairline-soft` | `#e4e4e4` | Card borders and row dividers |
| `ink` | `#25221e` | Headlines, labels, primary reading text |
| `ink-muted` | `#6f6c69` | Body copy, captions, metadata |
| `focus` | `#0f66ae` | 3px focus ring with 2px offset |

### Dark theme

Applied by `data-theme="dark"` on `<html>`. It is still warm paper under a lamp, never pure black or neutral gray.

| Token | Value | Role |
| --- | --- | --- |
| `primary` | `#d33a2a` | Same action red; hover `#bf3224` |
| `primary-lip` | `#8f4634` | Ledge in low light |
| `link-blue` | `#8fc7f4` | Links and focus ring `#9fd0ff` |
| `accent-coral` | `#f4a596` | Accent text on dark |
| `accent-sage` | `#a7cf9f` | Sage text |
| `accent-teal` | `#9fd8c5` | Teal text |
| `accent-orange` | `#f0c08a` | Warning text |
| `tag-orange` | `#3a2b20` | Warning wash |
| `tag-sage` | `#1f322b` | Positive wash |
| `tag-sage-ink` | `#a7cf9f` | Text on sage |
| `success` | `#86b27f` | Checked fill, with `#142014` check mark |
| `danger` | `#ffc8b8` | Error text |
| `danger-wash` | `#3b1e1a` | Error row wash |
| `canvas` | `#1b1714` | Page and header |
| `canvas-peach` | `#241c18` | Closing band and illustration board |
| `surface` | `#24201c` | Cards and panels |
| `surface-raised` | `#2b2622` | Active/raised rows |
| `tint-mint` | `#1f322b` | Chosen |
| `tint-peach` | `#3b261f` | Current/answer |
| `tint-butter` | `#3a3020` | Needs attention |
| `surface-idle` | `#2a2521` | Upcoming, quiet rails |
| `fill-subtle` | `#332d28` | Secondary controls |
| `fill-subtle-hover` | `#3d3630` | Hover |
| `hairline` | `#453d36` | Strong rules |
| `hairline-soft` | `#37312c` | Card borders and row dividers |
| `ink` | `#f6f0e8` | Headlines and reading text |
| `ink-muted` | `#b8afa5` | Body copy and metadata |

Rules: body copy never uses full-strength `ink`; muted ink stays at ≥4.5:1 on canvas, surface, and tint fills. Blue is never used for a filled button. Red is never used for error text (use `danger`). The brand accent `#e34432` is not used for small text.

## Typography

All faces are self-hosted under `assets/fonts/` (OFL). No Google Fonts request is made at runtime.

| Token | Family | Size | Weight | Line height | Tracking | Use |
| --- | --- | --- | --- | --- | --- | --- |
| `display` | Inter Tight | 56px (clamp 38–56) | 600 | 1.06 | -0.03em | Empty-drop hero headline |
| `heading-lg` | Inter Tight | 38px | 600 | 1.15 | -0.022em | Step titles, closing band |
| `heading-md` | Inter Tight | 30px | 600 | 1.18 | -0.018em | Group titles, quiz prompt |
| `heading-sm` | Inter Tight | 24px | 600 | 1.25 | -0.012em | Panel titles, completion title |
| `stat` | Inter Tight | 22px | 600 | 1.15 | 0 | Counts, plan stats, row fractions |
| `lead` | Inter | 20px | 450 | 1.6 | -0.005em | Hero and step lead paragraphs |
| `quote` | Zilla Slab | 20px | 400 italic | 1.6 | 0 | Reserved for quoted human words |
| `note` | Shantell Sans | 18px | 500 | 1.5 | 0.01em | Single handwritten margin note |
| `button` | Inter | 17px | 600 | 1.2 | 0.005em | Large primary/secondary labels |
| `button-sm` | Inter | 14.5px | 600 | 1.2 | 0.005em | Compact buttons, tabs, filters |
| `body-lg` | Inter | 17px | 400 | 1.65 | 0 | Answer copy, long descriptions |
| `body` | Inter | 15.5px | 500 | 1.55 | 0 | Row titles, form values, buttons on cards |
| `body-muted` | Inter | 15px | 400 | 1.6 | 0 | Paragraphs and helper copy |
| `caption` | Inter | 13.5px | 500 | 1.45 | 0.005em | Metadata, file info, captions |
| `badge` | Inter | 12px | 600 | 1.4 | 0.01em | Field badges (level, bentuk, nomor) |
| `tag` | Inter | 11px | 700 | 1.3 | 0.12em | Uppercase micro labels (sparingly) |

Principles: tight tracking and weight carry hierarchy on display text; body copy opens up. Measures stay 60–72ch. Numbers use `font-variant-numeric: tabular-nums` in counters, fractions, and progress labels. Never use Inter Tight for 15px UI labels or Inter as the display face.

## Layout

- Base spacing unit 4px: `4, 8, 12, 16, 24, 32, 48, 64, 96`.
- App shell max-width **1180px**, side gutters 32px desktop / 20px tablet / 16px phone.
- Header: 72px mobile, 76px desktop; sticky with a solid canvas background and a soft hairline bottom edge when scrolled.
- Stepper rail: full container width, 8px padding on `surface-idle`, 15px radius; four equal step buttons 52–56px tall with 10px radius. Current step = `tint-peach`; available/ready = `surface`; done = `tint-mint`; upcoming = transparent with muted ink. Connector lines are 1px hairlines between step numbers, hidden on ≤640px (horizontal scroll allowed).
- Empty drop: two-column hero (roughly 1.02fr / 0.98fr) with 56px gap; step rail above. The hero fills the rest of the first viewport via `min-height: calc(100svh - var(--hero-offset))`, with offsets tuned to the sticky header + stepper (211px desktop, 195px at 640–767px, 253px at 560–639px with the stacked stepper, 237px ≤559px). On a 1440×900 screen its bottom edge lands exactly at 900px and the closing band begins 56px below the fold; on shorter viewports the content may exceed the fold rather than clip. At ≤1023px it stacks, copy first.
- Populated drop, map, study: single main column; map uses a 264px file rail + flexible editor panel above 900px, stacked below.
- Quiz: centered 820px column. Study groups and panels span up to 980–1080px.
- Closing band: every view ends with a 5px-radius-free peach band (0 radius) containing the Recall mark, a one-line promise, privacy statement, and utility links in `.closing-links`: "Cara kerja" (→ `how-it-works/`), "Kami open-source di GitHub" (external → `https://github.com/f-wafa/recall`, new tab with `rel="noopener noreferrer"` and an sr-only new-tab note), and "Kembali ke atas". Links wrap left-aligned below the copy on narrow widths. Body padding-bottom matches.
- How-it-works reference page (`how-it-works/index.html`, `css/how-it-works.css`): static companion page reusing the same tokens, header, theme toggle (`recall:theme`), buttons, panels, and closing band. Layout: back link, two-column hero (title, lead, primary CTA, format tiles; right peach dotted `.how-flow` card summarizing Berkas → Petakan → Belajar → Kuis), four stage panels in a 2×2 grid, two "after study" cards (export/print, local persistence), a limits/privacy list, and a closing CTA panel. Collapses to one column at ≤900px/≤720px; primary and closing CTAs go full-width at ≤559px.

### Breakpoints

| Name | Width | Behavior |
| --- | --- | --- |
| Wide | ≥1280px | Full 1180px container, 56px hero gap |
| Desktop | 1024–1279px | 32px gutters, hero gap 40px, filter bar wraps |
| Tablet | 768–1023px | Hero stacks, map rail becomes horizontal chips, file rows wrap metadata |
| Small | 560–767px | Stepper labels shorten, quiz buttons full-width, tables scroll horizontally |
| Phone | ≤559px | 16px gutters, single column, primary CTAs full-width, header tagline hidden, closing band stacks |

Touch targets: 40px minimum for icon buttons and selects; 48px for row actions; 56–64px for primary CTAs.

## Elevation & Depth

| Level | Treatment | Use |
| --- | --- | --- |
| Flat | No shadow; tint or hairline | Steps, tiles, rows, fields, inline confirmations |
| Hairline | `1px solid var(--hairline-soft)` | Cards, panels, table |
| Lifted | Hairline + `0 1px 2px rgba(37,34,30,.04)` | White cards on canvas |
| Ledge | 4px `primary-lip` below large primary button | Tactile primary action |
| Float | `0 18px 36px -18px rgba(37,34,30,.26), 0 6px 14px -8px rgba(37,34,30,.10)` | Mechanism checklist mock, toast, sticky map footer, quiz card only in dark mode optional |
| Focus | 3px solid `focus` with 2px offset | All focusable elements; never removed |

Do not add heavy drop shadows to ordinary cards, gradient text, glassmorphism, or a colored bar down one side of a card.

## Shapes

| Token | Value | Use |
| --- | --- | --- |
| `xs` | 6px | Field badges, tiny tags |
| `sm` | 8px | Compact buttons, selects, inputs, search |
| `md` | 10px | Cards, table wrapper, step inside rail, answer panel, toast |
| `lg` | 15px | Panels, dropzone, stepper rail, quiz card, mechanism board, large CTA |
| `full` | 9999px | Checkbox circles, pill buttons/chips, avatars, theme toggle |

## Components

### Actions

- **Primary large**: `primary` fill, white 17px/600 label, 15px radius, 56–64px tall, 4px peach lip, padding 0 26px. One per view. Hover darkens fill and lifts 1px; active moves down 2px and removes lip travel.
- **Primary compact**: same color, 8–10px radius, 40–44px tall, no lip. Used in header-adjacent contexts only when the large CTA would crowd, never as a second red in the same view.
- **Secondary**: `fill-subtle` fill, `ink` label, 8–10px radius, 40–56px tall. Hover `fill-subtle-hover`.
- **Ghost**: transparent, ink-muted label, 8px radius; hover `surface-idle`. Used for "Hapus", "Aktifkan tema", "Kembali".
- **Text link**: `link-blue`, 500 weight, underline offset 3px; optional trailing arrow icon. Inside the peach closing band, utility text links use `ink` at 13.5px for stronger presence; on the how-it-works back link, `ink-muted` with hover underline.
- **Inline destructive confirm**: appears in a butter-wash row under the toolbar, text explains what will be lost, with a `danger`-filled "Ya, reset" and a ghost "Batal". Never use `window.confirm`.

### Navigation

- **Header**: mark + "Recall" wordmark (Inter Tight 600, 24px), hairline divider, muted tagline "Materi ujian, satu checklist." Right: privacy chip with lock icon ("Di perangkatmu", mint wash) and a 40px round/square subtle theme toggle. No marketing nav links.
- **Stepper rail**: `nav[aria-label="Tahap belajar"]` containing ordered list of 4 buttons: Berkas, Petakan, Belajar, Kuis. Each has a 26px number/check circle and label; `aria-current="step"` on current. Locked steps are disabled until material is ready.
- **Closing band**: `canvas-peach` band at page end, hairline top, mark + "Belajar lebih tenang. Berkasmu tetap di perangkatmu." plus tiny "Dibuat untuk persiapan ujian yang lebih jernih." On the right/below: utility text links "Cara kerja", "Kami open-source di GitHub" (the only external outbound link, clearly labelled, opens in a new tab), and "Kembali ke atas". No fake social links, badges, or analytics.

### Inputs

- **Dropzone**: `surface`, 15px radius, 1.5px dashed `hairline`, centered column; icon in a 56px butter-wash rounded-full tile, `surface-idle` text hierarchy, primary red button (empty) or secondary "Tambah berkas" (populated). Drag-over state = `tint-peach` fill + solid coral dashed border. Keyboard path is the visible button. In the populated summary column, the compact dropzone uses `flex-wrap`: icon + two-line copy on row one, full-width secondary "Tambah berkas" button on row two, so "Tarik berkas ke sini" never collapses into one word per line at 1024px or phone widths; at ≥768px in the single-column summary it stays on one row. `.summary-hint` sits 18px (4px scale) below "Petakan berkas", giving 14px clear space past the 4px lip.
- **Search & selects**: 40px tall, 8px radius, `fill-subtle` (on canvas) or `surface` with hairline (on white); 14.5px/500 ink text; leading icon; custom chevron; focus ring; hover `fill-subtle-hover`.
- **Text input**: 40px tall, 8px radius, `surface`, hairline border, 12px horizontal padding; placeholder in `ink-muted`.
- **Checkbox**: native input styled as a 22px circle, 1.5px `hairline` border on `surface`; hover border `primary-brand` with `tint-peach` fill; checked = `success` fill with a white 14px check path; focus ring. In the mapping list, the same circle marks selected blocks.

### Surfaces

- **Panel**: `surface`, 1px `hairline-soft`, 15px radius, 24–28px padding. One panel per job; do not nest panels inside panels.
- **Step footer**: white 15px panel with hairline, left summary ("52 butir siap · 3 berkas"), right primary large CTA. Sticky at bottom 16px on desktop when content is long; static on phone.
- **Dropzone mechanism board**: `canvas-peach` 15px panel with a faint 22px dot grid (radial-gradient), containing a stack of source-file cards and a white checklist sheet. Cards are white with hairline and small rotations (-5° to 4°); the checklist shows real sample items, a 6px progress bar, and one repeat badge. This is authored illustration, not a real UI screenshot — content is clearly sample data; the `.board` itself keeps `role="img"` with a descriptive label. Overlaid between the source cards and the checklist is the **how-it-works arrow link** (`.how-link` in `.board-wrap`, sibling of `.board` so it stays interactive): handwritten Shantell Sans "cara kerja" label + 74×54 dotted connector SVG pointing down into the sheet. It is a real anchor to `how-it-works/` with a 58px-tall hit area, `aria-label="Cara kerja Recall: dari berkas ke checklist"`, hover surface + label underline + arrow nudge, and the shared focus ring. At ≤559px the absolute arrow is hidden and a text link "Cara kerja: dari berkas ke checklist →" appears under the hero meta row.
- **Privacy chip**: mint-wash pill, 32px tall, lock icon + 13.5px ink text; hidden label on ≤480px, icon keeps accessible name.
- **Source tiles**: 4 small rounded-10 tiles (butter, mint, peach, idle) each with a file icon and label: "Kisi-kisi", "Handout", "Slide", "PDF"; used once in the empty drop below the dropzone and in the mechanism stack.
- **File row**: in a white 10px panel; 12px separated rows; each row has a 40px type tile, filename (truncate with title attribute), meta line, status chip (Siap = sage, Membaca = idle with spinner, Gagal = danger wash) and a ghost "Hapus" button with trash icon. On ≤559px the row becomes a 3-column grid (tile / copy / status) with "Hapus" as a 44×44 icon-only button on row two under the status chip; its accessible name stays "Hapus <filename>".
- **Mapping panel**: white 15px panel. Top toolbar holds sheet tabs (40px pill-tabs, selected = mint fill) and "Baris judul" select. Table has a sticky row-number column, header cells containing the original header in 12px muted text plus a full-width field select, and 6 sample body rows. Ignored columns drop to 55% opacity. Table wrapper scrolls horizontally; never shrink columns below 150px (deskripsi 280px).
- **Block list (text docs)**: rows with a checkbox, kind badge, block text, and page/slide/section metadata. Selected rows = `tint-mint`; unselected = `surface` with muted text. Default topic input sits above the list.
- **Study progress panel**: white 15px panel. Top row: big `stat` "18 / 52" (tabular), "butir dikuasai" label, 8px rounded progress bar (`surface-idle` track, `success` fill), and three counts: Selesai (sage dot), Perlu diulang (orange dot), Belum (idle dot). Bottom strip separated by a soft hairline: "Ekspor & cetak" label plus three 36–40px secondary buttons (Markdown, JSON, Cetak) with icons.
- **Checklist group**: white 10px panel, hairline-soft. Header: `heading-md` 21px materi title, right "7/12" stat; padding 18px 24px. Rows separated by `hairline-soft`, min-height 64px, padding 14px 24px. Each row: 22px checkbox, 15.5px ink description (done = muted + subtle line-through), then a meta line of 12px badges: level (butter), bentuk (mint), nomor (idle), sumber (plain muted with file icon). A repeat item adds a butter-wash "Perlu diulang" chip with rotate icon. Row hover = `canvas-peach` at 60%; never use colored left borders.
- **Empty state**: centered in a white 15px panel, 48px pastel icon tile, `heading-sm`, one-line muted explanation, optional secondary action. No decorative blobs.
- **Quiz card**: white 15px panel, hairline, padding 36–40px (24/20px tablet, 20/16px phone), max-width 820px. Content order: badge row with nomor / level / bentuk when present (`.quiz-tags`), a small `.quiz-label` reading "Materi", the topic as `h2.quiz-prompt` in `heading-md` (~30px, 26px phone), then the helper sentence. `deskripsi` is never shown as the prompt — it is the hidden answer and appears only inside the revealed answer panel. Hidden state has a plain washed strip with lock icon and "Kunci jawaban tersembunyi" + helper, not dashed. Revealed state shows a `tint-peach` 10px answer panel with "Kunci jawaban" label and 20px body-lg answer text. Action row: large primary + large secondary (both 56px; full-width stacked on phone). The print sheet never includes quiz cards; repeat status there uses `.print-repeat` beside the item.
- **Quiz meter**: above card, "Sisa 12 dari 20" 13.5px muted with 8px progress bar (butter fill for remaining? use `success` mastered fraction); current session label. No confetti.
- **Completion state**: white 15px panel, 56px sage-wash circle with check, `heading-lg` "Sesi kuis selesai", summary sentence with real counts, two tiles ("Langsung paham", "Ditandai ulang") in mint/butter, actions: primary "Kembali ke belajar", secondary "Ulangi kuis".
- **Toast**: `ink` fill in light theme / `surface-raised` with hairline in dark, `on-primary`/ink text, 10px radius, icon + message, fixed bottom center, `role="status"`, auto-dismiss 3.5s; no close button required because it never blocks.
- **Storage warning banner**: butter wash, 10px radius, warning icon, sentence naming the limitation and that the app still works; no dismiss (persists while relevant).

### Microcopy rules

- Buttons name the action: "Pilih berkas", "Petakan berkas", "Mulai belajar", "Mulai kuis", "Tampilkan jawaban", "Sudah paham", "Ulangi nanti", "Kembalikan progres".
- Errors name the file, problem, and recovery: "Berkas lebih dari 25 MB. Kompres atau pecah berkasnya, lalu coba lagi." / "PDF ini tampaknya hasil pindai dan belum didukung di v0.1." / "Berkas terkunci atau rusak. Coba simpan ulang dari aplikasi asalnya."
- Avoid exclamation marks, "ajaib", "AI", "revolusioner", and vague "Submit". Shantell Sans stays confined to the empty-drop margin note, the mechanism-board notes, and the "cara kerja" arrow label; it never appears in working views (map, study, quiz).

## Motion

- One authored entrance on empty drop: hero copy rises 12px/fades over 500ms; mechanism board cards settle from a slight rotation/offset with 60ms stagger (620ms, `cubic-bezier(.16,1,.3,1)`). Content is visible by default; animation only enhances.
- Step change: new view fades/rises 8px over 240ms ease-out.
- Checkbox check: 160ms scale; answer reveal: opacity + translateY 8px over 220ms; quiz card advance: 200ms cross-fade.
- No parallax, confetti, looping decorative animation, or motion on scroll. `prefers-reduced-motion: reduce` removes transforms/durations to ≤1ms while keeping state changes instant and clear.

## Print

`@media print` hides the app shell, header, stepper, controls, export strip, and closing band. A dedicated `#print-sheet` renders on white via safe DOM methods: brand line, "Checklist Belajar", set summary and date, then groups with drawn checkbox squares (`todo` empty, `done` ticked, `repeat` empty), checklist label (materi + deskripsi), compact metadata without repeat duplication, and for `repeat` rows a single `.print-repeat` span reading "Perlu diulang" (not the interactive badge). Colors are forced with `print-color-adjust: exact`; rows avoid breaking inside; URLs are not printed.

## Implementation notes (v0.1 build)

- **No eyebrow labels:** page and section headings stand alone. Recall intentionally ships no uppercase kicker above `h1`/`h2`; the coral accent token is reserved for small active labels, inline accents (`.how-where strong`, list markers) and icons.
- **Files:** `index.html` (app shell), `how-it-works/index.html` (reference page), `css/app.css` (shared tokens/components/responsive/print), `css/how-it-works.css` (page-specific layout), ES modules in `js/` (`app.js`, `extract.js`, `normalize.js`, `store.js`, `export.js`, `demo.js`, `utils.js`), vendored libraries under `vendor/`, self-hosted fonts under `assets/fonts/`, authored SVG marks under `assets/`. No build step.
- **Theme boot:** both HTML files set `data-theme` in a tiny inline script before CSS paints, reading `localStorage['recall:theme']` and falling back to `prefers-color-scheme`. The toggle swaps `data-theme`, persists the value, updates `aria-label`/`aria-pressed`, and syncs `meta[name="theme-color"]` (`#fefdfc` light / `#1b1714` dark). The preference is shared between the app and the how-it-works page.
- **Navigation:** in-app step switching is state-driven (no URL routing). The how-it-works page is a real static path (`how-it-works/`), reachable from the board arrow at ≥560px, the inline link under the sheet at ≤559px, and the closing-band "Cara kerja" link on every view. Links back use `../` so the site works from a GitHub Pages project subpath.
- **Raster assets & provenance:** `assets/logo.svg`, `assets/favicon.svg`, and `assets/og.svg` are authored vectors. `assets/og.png` (1200×630) is those vectors rendered through headless Edge with the self-hosted Inter Tight/Inter fonts; its PNG metadata records the origin (`assets/og.svg`, rendered 2026-12-27, not AI image generation) via `impeccable embed-prompt`.
- **Offline contract:** first-party CSS/JS, fonts, vendor scripts, and SVG/PNG assets load same-origin. The only external URLs are ordinary anchor destinations (GitHub repository link); no fetch/XHR/telemetry/font CDN requests are made while using the app.

## Do's and Don'ts

### Do

- Keep the page on `canvas`, close it with the `canvas-peach` band, and let the off-white breathe.
- Use exactly one filled red primary action per view; give large versions the peach lip.
- Show selected, active, and warning states with pastel fills and ink text, never outlines.
- Keep cards white with hairline borders and 10px corners; use 15px radii for large panels, dropzone, and tabs.
- Pair every icon-only control with an accessible name and a visible focus ring.
- Keep metadata terse and secondary; let `materi` and `deskripsi` carry the reading hierarchy.
- Escape or avoid injecting untrusted file names, sheet names, and document text.

### Don't

- Don't add a second saturated button color; blue is for links and the focus ring only.
- Don't use pure white as the page background or pure black as the dark canvas.
- Don't put heavy shadows, glass effects, gradient text, or one-sided colored bars on cards.
- Don't square off tabs, tiles, or buttons; radius scale stays 6/8/10/15/full.
- Don't set paragraphs in full-strength ink, or small badges in low-contrast pastel text.
- Don't use marketing CTAs, fake testimonials, stats, or Todoist branding anywhere in the product.

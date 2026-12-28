import {
  FIELD_KEYS,
  IGNORE_FIELD,
  TEXT_LIMIT,
  capText,
  compileTextItems,
  computeCounts,
  defaultSelectForBlock,
  detectColumns,
  detectHeaderRow,
  fieldMeta,
  groupItemsByMateri,
  itemLabel,
  mapSpreadsheetRows,
  normalizeText,
} from './normalize.js';
import { extractFile, validateFileDescriptor } from './extract.js';
import {
  clearLastSet,
  hashSetKey,
  loadLastSet,
  loadSnapshot,
  removeSnapshot,
  saveLastSet,
  saveSnapshot,
  saveTheme,
  storageAvailable,
} from './store.js';
import { buildJSON, buildMarkdown, downloadText, exportFilename, renderPrintSheet } from './export.js';
import { DEMO_TITLE, createDemoSet, isDemoFiles } from './demo.js';
import { escapeHtml, extOf, formatBytes, formatNumber, icon } from './utils.js';

const VIEWS = ['drop', 'map', 'study', 'quiz'];
const VIEW_INDEX = { drop: 0, map: 1, study: 2, quiz: 3 };
const VIEW_META = {
  drop: { label: 'Berkas' },
  map: { label: 'Petakan' },
  study: { label: 'Belajar' },
  quiz: { label: 'Kuis' },
};
const EXT_META = {
  xlsx: { type: 'xlsx', icon: 'sheet' },
  xls: { type: 'xlsx', icon: 'sheet' },
  docx: { type: 'docx', icon: 'doc' },
  pptx: { type: 'pptx', icon: 'slide' },
  pdf: { type: 'pdf', icon: 'pdf' },
};
const EXT_LABEL = { xlsx: 'Excel', xls: 'Excel', docx: 'Word', pptx: 'Slide', pdf: 'PDF' };

const viewRoot = document.getElementById('view');
const stepper = document.getElementById('stepper');
const printSheet = document.getElementById('print-sheet');
const fileInput = document.getElementById('fileInput');
const toastEl = document.getElementById('toast');
const themeBtn = document.getElementById('themeBtn');

const esc = escapeHtml;

const state = {
  view: 'drop',
  files: [],
  fileSeq: 0,
  hash: '',
  title: 'Materi Ujian',
  mapFileId: null,
  filters: { query: '', level: '', bentuk: '', sumber: '' },
  resetConfirm: false,
  quiz: null,
  storageWarning: storageAvailable() ? null : 'blocked',
};

let pendingFocus = null;
let animateNext = false;
let animateQuizCard = false;
let toastTimer = null;

/* ---------- Small helpers ---------- */
function blankFilters() {
  return { query: '', level: '', bentuk: '', sumber: '' };
}
function extType(ext) {
  return EXT_META[String(ext || '').toLowerCase()]?.type || 'other';
}
function extIcon(ext) {
  return EXT_META[String(ext || '').toLowerCase()]?.icon || 'doc';
}
function readyFiles() {
  return state.files.filter((file) => file.status === 'ready' && file.extraction);
}
function allItems() {
  return readyFiles().flatMap((file) => file.items || []);
}
function totalItemCount() {
  return allItems().length;
}
function canMapNow() {
  return readyFiles().length > 0;
}
function deriveTitle() {
  if (!state.files.length) return 'Materi Ujian';
  return isDemoFiles(state.files) ? DEMO_TITLE : 'Materi Ujian';
}
function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 3500);
}
function normaliseTopic(value) {
  return normalizeText(value).slice(0, 120);
}
function notifyIfStorageIssue(changed) {
  if (changed && state.storageWarning) {
    showToast('Progres tidak bisa disimpan di perangkat ini. Aplikasi tetap berjalan di tab ini.');
  }
}

/* ---------- Theme ---------- */
function syncThemeButton() {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  themeBtn.setAttribute('aria-label', theme === 'dark' ? 'Aktifkan tema terang' : 'Aktifkan tema gelap');
  themeBtn.setAttribute('aria-pressed', String(theme === 'dark'));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#1b1714' : '#fefdfc');
}
function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  saveTheme(next);
  syncThemeButton();
}

/* ---------- Persistence ---------- */
function computeSetHash() {
  return hashSetKey(state.files.map((file) => ({ name: file.name, size: file.size })));
}
function buildSnapshot() {
  return {
    version: 1,
    savedAt: new Date().toISOString(),
    hash: state.hash,
    title: deriveTitle(),
    view: state.view,
    mapFileId: state.mapFileId,
    fileSeq: state.fileSeq,
    files: state.files
      .filter((file) => file.status !== 'reading')
      .map((file) => ({
        id: file.id,
        name: file.name,
        size: file.size,
        ext: file.ext,
        status: file.status,
        error: file.error || null,
        demo: Boolean(file.demo),
        extraction: file.extraction || null,
        mapConfig: file.mapConfig || null,
        items: file.items || [],
      })),
  };
}
function persistSet() {
  if (!state.files.length) {
    state.hash = '';
    state.title = deriveTitle();
    clearLastSet();
    return { ok: true, empty: true };
  }
  if (state.files.some((file) => file.status === 'reading')) return { ok: false, reason: 'pending' };
  const hash = computeSetHash();
  state.hash = hash;
  state.title = deriveTitle();
  let result = saveSnapshot(hash, buildSnapshot());
  if (!result.ok && result.reason === 'quota') {
    // Never leave an older snapshot behind after a reset or edit when the newer, larger one fails.
    removeSnapshot(hash);
    result = saveSnapshot(hash, buildSnapshot());
    if (!result.ok) removeSnapshot(hash);
  }
  const previousWarning = state.storageWarning;
  if (result.ok) {
    state.storageWarning = null;
    saveLastSet(hash);
  } else {
    state.storageWarning = result.reason === 'quota' ? 'quota' : 'blocked';
  }
  notifyIfStorageIssue(!previousWarning && Boolean(state.storageWarning));
  return result;
}
function descriptorsMatch(snapshot) {
  const current = state.files.map((file) => `${file.name}:${Number(file.size) || 0}`).sort().join('|');
  const saved = (snapshot.files || []).map((file) => `${file.name}:${Number(file.size) || 0}`).sort().join('|');
  return current === saved;
}
function extractionLooksValid(file, extraction, config) {
  if (!extraction || typeof extraction !== 'object' || !config || typeof config !== 'object') return false;
  if (extraction.kind === 'spreadsheet') {
    if (!Array.isArray(extraction.sheets) || !extraction.sheets.length) return false;
    if (!extraction.sheets.every((sheet) => sheet && typeof sheet.name === 'string' && Array.isArray(sheet.rows))) return false;
    if (!Array.isArray(config.sheets) || config.sheets.length !== extraction.sheets.length) return false;
    return config.sheets.every((sheetConfig, index) => (
      sheetConfig
      && Number.isInteger(sheetConfig.headerRow)
      && sheetConfig.headerRow >= 0
      && sheetConfig.headerRow < extraction.sheets[index].rows.length
      && Array.isArray(sheetConfig.mapping)
    ));
  }
  if (extraction.kind === 'text') {
    return Array.isArray(extraction.blocks)
      && Array.isArray(config.selected)
      && typeof config.defaultTopic === 'string';
  }
  return false;
}
function restoreFiles(rawFiles) {
  const files = [];
  for (const raw of Array.isArray(rawFiles) ? rawFiles : []) {
    if (!raw || typeof raw.id !== 'string' || typeof raw.name !== 'string') continue;
    const ext = extOf(raw.name) || String(raw.ext || '').toLowerCase();
    const items = (Array.isArray(raw.items) ? raw.items : [])
      .filter((item) => item && typeof item.id === 'string')
      .map((item) => ({
        id: item.id,
        materi: item.materi ?? null,
        deskripsi: item.deskripsi ?? null,
        level: item.level ?? null,
        bentuk: item.bentuk ?? null,
        nomor: item.nomor ?? null,
        sumber: item.sumber ?? null,
        status: item.status === 'done' || item.status === 'repeat' ? item.status : 'todo',
      }));
    const extraction = raw.extraction || null;
    const config = raw.mapConfig || null;
    const valid = raw.status === 'ready' && extractionLooksValid(raw, extraction, config) && Array.isArray(raw.items);
    let mapConfig = valid ? config : null;
    if (valid && extraction.kind === 'spreadsheet') {
      if (!Number.isInteger(mapConfig.activeSheet) || mapConfig.activeSheet < 0 || mapConfig.activeSheet >= extraction.sheets.length) {
        mapConfig = { ...mapConfig, activeSheet: 0 };
      }
    }
    files.push({
      id: raw.id,
      name: raw.name,
      size: Number(raw.size) || 0,
      ext,
      status: valid ? 'ready' : 'error',
      error: valid ? null : (typeof raw.error === 'string' && raw.error ? raw.error : 'Data berkas tersimpan tidak lengkap. Hapus lalu masukkan ulang berkasnya.'),
      demo: Boolean(raw.demo),
      extraction: valid ? extraction : null,
      mapConfig: valid ? mapConfig : null,
      items: valid ? items : [],
    });
  }
  return files;
}
function applySnapshot(snapshot, options = {}) {
  const files = restoreFiles(snapshot.files);
  state.files = files;
  const maxId = files.reduce((max, file) => {
    const match = /^f(\d+)$/.exec(file.id);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  state.fileSeq = Math.max(Number.isFinite(Number(snapshot.fileSeq)) ? Number(snapshot.fileSeq) : 0, maxId);
  state.hash = typeof snapshot.hash === 'string' ? snapshot.hash : '';
  state.title = deriveTitle();
  state.mapFileId = typeof snapshot.mapFileId === 'string' ? snapshot.mapFileId : null;
  state.filters = blankFilters();
  state.resetConfirm = false;
  state.quiz = null;

  let nextView = options.view || (VIEWS.includes(snapshot.view) ? snapshot.view : 'drop');
  if (!VIEWS.includes(nextView)) nextView = 'drop';
  if (nextView === 'map' && !canMapNow()) nextView = totalItemCount() > 0 ? 'study' : 'drop';
  if ((nextView === 'study' || nextView === 'quiz') && totalItemCount() === 0) {
    nextView = canMapNow() ? 'map' : 'drop';
  }
  state.view = nextView;
  if (state.view === 'map' && !readyFiles().some((file) => file.id === state.mapFileId)) {
    state.mapFileId = readyFiles()[0]?.id || null;
  }
  if (state.view === 'quiz') startQuizSession();
}

/* ---------- File configuration + compiling ---------- */
function configureFile(file) {
  const extraction = file.extraction;
  if (extraction.kind === 'spreadsheet') {
    file.mapConfig = {
      activeSheet: 0,
      sheets: extraction.sheets.map((sheet) => {
        const detected = detectHeaderRow(sheet.rows);
        return {
          headerRow: Math.max(0, detected.headerRow),
          mapping: detected.columns.map((column) => column.field || IGNORE_FIELD),
        };
      }),
    };
  } else {
    file.mapConfig = {
      defaultTopic: extraction.defaultTopic || 'Materi Ujian',
      selected: extraction.blocks.filter((block) => defaultSelectForBlock(block)).map((block) => block.id),
    };
  }
}
function rawItemsForFile(file) {
  const extraction = file.extraction;
  const config = file.mapConfig;
  if (extraction.kind === 'spreadsheet') {
    const sheetIndex = Math.min(Math.max(0, config.activeSheet || 0), extraction.sheets.length - 1);
    const sheet = extraction.sheets[sheetIndex];
    const sheetConfig = config.sheets[sheetIndex];
    return mapSpreadsheetRows(sheet.rows, {
      headerRow: sheetConfig.headerRow,
      mapping: sheetConfig.mapping,
      source: file.name,
      idPrefix: file.id,
    });
  }
  const selected = new Set(config.selected || []);
  return compileTextItems(extraction.blocks, {
    selectedIds: selected,
    idPrefix: file.id,
    source: file.name,
    defaultTopic: config.defaultTopic || '',
  });
}
function rebuildFileItems(file) {
  const previous = new Map((file.items || []).map((item) => [item.id, item.status]));
  file.items = rawItemsForFile(file).map((item) => ({
    ...item,
    status: previous.get(item.id) || 'todo',
  }));
}
function findItemById(id) {
  for (const file of readyFiles()) {
    const item = (file.items || []).find((candidate) => candidate.id === id);
    if (item) return item;
  }
  return null;
}
function setItemStatus(id, status) {
  const item = findItemById(id);
  if (!item) return false;
  item.status = status;
  return true;
}
function seedDemoFiles() {
  return createDemoSet().map((file) => ({
    ...file,
    mapConfig: {
      ...file.mapConfig,
      ...(file.extraction.kind === 'spreadsheet'
        ? { sheets: file.mapConfig.sheets.map((sheet) => ({ ...sheet, mapping: [...sheet.mapping] })) }
        : { selected: [...file.mapConfig.selected] }),
    },
    items: file.items.map((item) => ({ ...item })),
  }));
}

/* ---------- Files: add, remove, demo ---------- */
function openFilePicker() {
  if (typeof fileInput.showPicker === 'function') {
    try { fileInput.showPicker(); return; } catch { /* fall back to click */ }
  }
  fileInput.click();
}
async function handleFiles(fileList) {
  const incoming = Array.from(fileList || []);
  if (!incoming.length) return;
  const hadFiles = state.files.length > 0;
  const seen = new Set(state.files.map((file) => `${file.name}:${file.size}`));
  const added = [];
  let duplicates = 0;

  for (const file of incoming) {
    const name = typeof file.name === 'string' && file.name ? file.name : 'berkas';
    const size = Number(file.size) || 0;
    const descriptor = `${name}:${size}`;
    if (seen.has(descriptor)) {
      duplicates += 1;
      continue;
    }
    seen.add(descriptor);
    const validation = validateFileDescriptor({ name, size });
    const record = {
      id: `f${state.fileSeq + 1}`,
      name,
      size,
      ext: extOf(name),
      status: validation.ok ? 'reading' : 'error',
      error: validation.ok ? null : validation.message,
      demo: false,
      extraction: null,
      mapConfig: null,
      items: [],
    };
    state.fileSeq += 1;
    state.files.push(record);
    added.push({ record, file, validation });
  }

  if (!added.length) {
    if (duplicates) showToast('Berkas yang sama sudah ada di daftar.');
    return;
  }
  if (state.view !== 'drop') {
    state.view = 'drop';
    state.quiz = null;
    state.resetConfirm = false;
  }
  state.mapFileId = null;
  state.filters = blankFilters();
  pendingFocus = null;
  render();

  await Promise.all(added.map(async ({ record, file, validation }) => {
    if (!validation.ok) return;
    try {
      const extraction = await extractFile(file);
      record.extraction = extraction;
      configureFile(record);
      record.status = 'ready';
      record.items = rawItemsForFile(record).map((item) => ({ ...item, status: 'todo' }));
    } catch (error) {
      record.status = 'error';
      record.error = error && typeof error.message === 'string' && error.message
        ? error.message
        : 'Berkas tidak bisa dibaca. Coba simpan ulang dari aplikasi asalnya.';
      record.extraction = null;
      record.mapConfig = null;
      record.items = [];
    }
    if (state.view === 'drop') render();
  }));

  finalizeAddedFiles(hadFiles);
  if (duplicates) showToast(`${duplicates} berkas duplikat dilewati.`);
}

function finalizeAddedFiles(hadFiles) {
  if (!state.files.length) {
    state.hash = '';
    state.title = deriveTitle();
    clearLastSet();
    render();
    return;
  }
  const hash = computeSetHash();
  const snapshot = loadSnapshot(hash);
  if (!hadFiles && snapshot && snapshot.version === 1 && snapshot.hash === hash && descriptorsMatch(snapshot)) {
    applySnapshot(snapshot, { view: 'drop' });
    saveLastSet(hash);
    pendingFocus = '#view-title';
    render();
    showToast('Progres sebelumnya untuk set ini dipulihkan.');
    return;
  }
  persistSet();
  render();
}

function removeFile(id) {
  const index = state.files.findIndex((file) => file.id === id);
  if (index === -1) return;
  const [removed] = state.files.splice(index, 1);
  if (removed.status === 'reading') return;
  if (state.mapFileId === id) state.mapFileId = null;
  if (state.view === 'quiz') state.quiz = null;
  state.resetConfirm = false;
  if (!state.files.length) {
    state.hash = '';
    state.title = deriveTitle();
    state.mapFileId = null;
    state.quiz = null;
    state.filters = blankFilters();
    clearLastSet();
    pendingFocus = '#view-title';
    render();
    showToast('Semua berkas dihapus dari sesi ini.');
    return;
  }
  persistSet();
  pendingFocus = '#view-title';
  render();
}

function loadDemo() {
  state.files = seedDemoFiles();
  state.fileSeq = state.files.length;
  state.view = 'drop';
  state.mapFileId = null;
  state.quiz = null;
  state.resetConfirm = false;
  state.filters = blankFilters();
  state.title = deriveTitle();
  const hash = computeSetHash();
  state.hash = hash;
  const snapshot = loadSnapshot(hash);
  let restored = false;
  if (snapshot && snapshot.version === 1 && snapshot.hash === hash && descriptorsMatch(snapshot)) {
    applySnapshot(snapshot, { view: 'drop' });
    saveLastSet(hash);
    restored = true;
  } else {
    persistSet();
  }
  animateNext = true;
  pendingFocus = '#view-title';
  window.scrollTo(0, 0);
  render();
  showToast(restored ? 'Contoh materi dimuat dan progres tersimpan dipulihkan.' : 'Contoh materi dimuat: 20 butir dalam 3 berkas.');
}

/* ---------- Navigation + quiz session ---------- */
function goToView(view, options = {}) {
  if (!VIEWS.includes(view)) return;
  if (view === state.view) {
    window.scrollTo(0, 0);
    return;
  }
  if (view === 'map' && !canMapNow()) {
    showToast('Belum ada berkas siap dipetakan.');
    return;
  }
  if ((view === 'study' || view === 'quiz') && totalItemCount() === 0) {
    showToast('Belum ada butir untuk dipelajari. Petakan berkas terlebih dahulu.');
    return;
  }
  if (state.view === 'quiz') state.quiz = null;
  state.view = view;
  state.resetConfirm = false;
  if (view === 'quiz') startQuizSession();
  animateNext = true;
  pendingFocus = options.focus || null;
  window.scrollTo(0, 0);
  persistSet();
  render();
}

function startQuizSession() {
  const ids = allItems().map((item) => item.id);
  state.quiz = {
    queue: ids,
    revealed: false,
    sessionTotal: ids.length,
    repeatedIds: new Set(),
    repeatAttempts: 0,
    completed: ids.length === 0,
  };
}

function boot() {
  syncThemeButton();
  const lastHash = loadLastSet();
  if (lastHash) {
    const snapshot = loadSnapshot(lastHash);
    if (snapshot && snapshot.version === 1 && snapshot.hash === lastHash) {
      applySnapshot(snapshot);
      animateNext = false;
      pendingFocus = null;
      render();
      showToast('Progres terakhir dipulihkan di perangkat ini.');
      return;
    }
  }
  render();
}

/* ---------- Render: shell, stepper, Drop ---------- */
function renderStorageBanner() {
  if (!state.storageWarning) return '';
  const text = state.storageWarning === 'quota'
    ? 'Penyimpanan lokal penuh, jadi progres dan set ini tidak bisa disimpan. Recall tetap bisa kamu pakai di tab ini, tetapi data akan hilang saat halaman ditutup.'
    : 'Penyimpanan lokal diblokir di peramban ini. Recall tetap bisa kamu pakai di tab ini, tetapi progres tidak akan tersimpan setelah halaman ditutup.';
  return `<div class="notice notice-warning" role="status">${icon('warning')}<span>${esc(text)}</span></div>`;
}

function renderStepper() {
  const canMap = canMapNow();
  const canStudy = totalItemCount() > 0;
  const enabled = { drop: true, map: canMap, study: canStudy, quiz: canStudy };
  return VIEWS.map((view, index) => {
    const current = state.view === view;
    const done = index < VIEW_INDEX[state.view];
    const enabledStep = enabled[view];
    const classes = ['step'];
    if (current) classes.push('is-current');
    else if (done && enabledStep) classes.push('is-done');
    else if (enabledStep) classes.push('is-ready');
    const disabled = !enabledStep;
    return `<li><button class="${classes.join(' ')}" type="button" data-action="go" data-view="${view}" data-focus="step-${view}"${current ? ' aria-current="step"' : ''}${disabled ? ' disabled aria-disabled="true"' : ''}>`
      + `<span class="step-num"><span class="n">${index + 1}</span><svg class="icon step-check" aria-hidden="true"><use href="#i-check"/></svg></span>`
      + `<span class="step-label">${VIEW_META[view].label}</span>`
      + `${done && enabledStep ? '<span class="sr-only"> (selesai)</span>' : ''}</button></li>`;
  }).join('');
}

function render() {
  const active = document.activeElement;
  const focusKey = active && active !== document.body ? active.getAttribute?.('data-focus') : null;
  let selection = null;
  if (active && focusKey && active.matches?.('input[type="search"], input[type="text"]')) {
    try { selection = [active.selectionStart, active.selectionEnd]; } catch { selection = null; }
  }
  stepper.innerHTML = renderStepper();
  viewRoot.innerHTML = renderStorageBanner() + renderView();
  renderPrintSheet(printSheet, allItems(), { title: deriveTitle(), exportedAt: new Date() });

  let target = null;
  if (pendingFocus) {
    target = viewRoot.querySelector(pendingFocus) || stepper.querySelector(pendingFocus) || document.querySelector(pendingFocus);
    pendingFocus = null;
  }
  if (!target && focusKey) {
    target = Array.from(document.querySelectorAll('[data-focus]')).find((element) => (
      element.getAttribute('data-focus') === focusKey && !element.disabled
    ));
  }
  if (target) {
    try { target.focus({ preventScroll: true }); } catch { target.focus(); }
    if (selection && target.matches?.('input[type="search"], input[type="text"]')) {
      try { target.setSelectionRange(selection[0], selection[1]); } catch { /* unsupported input type */ }
    }
  }
}

function renderView() {
  let inner = '';
  if (state.view === 'drop') inner = renderDrop();
  else if (state.view === 'map') inner = renderMap();
  else if (state.view === 'study') inner = renderStudy();
  else inner = renderQuiz();
  const enter = animateNext ? ' view-enter' : '';
  animateNext = false;
  return `<div class="view-frame${enter}">${inner}</div>`;
}

function pageHead(title, lead, actions = '') {
  return `<div class="view-head"><div>`
    + `<h1 class="view-title" id="view-title" tabindex="-1">${esc(title)}</h1>`
    + (lead ? `<p class="view-lead">${esc(lead)}</p>` : '') + `</div>`
    + `${actions ? `<div class="head-actions">${actions}</div>` : ''}</div>`;
}

function renderUnavailable({ title, text, iconName = 'info', actionView = 'drop', actionLabel = 'Kembali ke berkas' }) {
  return `${pageHead(title, '')}<div class="panel empty-state">`
    + `<span class="empty-icon" aria-hidden="true">${icon(iconName)}</span>`
    + `<h2>Belum ada yang bisa ditampilkan</h2><p>${esc(text)}</p>`
    + `<button class="btn btn-secondary" type="button" data-action="go" data-view="${actionView}">${icon('arrow')}${esc(actionLabel)}</button></div>`;
}

function renderDrop() {
  if (!state.files.length) return renderEmptyDrop();
  return renderPopulatedDrop();
}

function renderEmptyDrop() {
  return `<div class="hero">
    <div class="hero-copy">
      <h1 class="hero-title" id="view-title" tabindex="-1">Dari tumpukan berkas ke <em>satu checklist</em> belajar.</h1>
      <p class="hero-lead">Masukkan kisi-kisi, handout, slide, atau PDF dari guru. Recall merapikannya menjadi butir yang bisa kamu centang, kuis, dan ekspor — tanpa perlu mengunggah apa pun.</p>
      <div class="dropzone dropzone--empty" data-dropzone data-action="pick-files">
        <span class="dropzone-icon" aria-hidden="true">${icon('upload')}</span>
        <div class="dropzone-copy">
          <p class="dropzone-title">Tarik berkas ke sini</p>
          <p class="dropzone-sub">atau pilih dari perangkatmu · maks. 25 MB per berkas</p>
        </div>
        <button class="btn btn-primary" type="button" data-action="pick-files" data-focus="pick-files">${icon('upload')}Pilih berkas</button>
      </div>
      <div class="format-row" role="list" aria-label="Format yang didukung">
        <span class="format-tile f1" role="listitem">${icon('sheet')}Kisi-kisi · XLSX</span>
        <span class="format-tile f2" role="listitem">${icon('doc')}Handout · DOCX</span>
        <span class="format-tile f3" role="listitem">${icon('slide')}Slide · PPTX</span>
        <span class="format-tile f4" role="listitem">${icon('pdf')}PDF</span>
      </div>
      <div class="hero-meta">
        <p class="hand-note"><svg viewBox="0 0 44 26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M42 11C29 3 15 4 5 17M5 17l2-9M5 17l9-2"/></svg>tenang, berkasmu tidak ke mana-mana</p>
        <button class="text-link demo-link" type="button" data-action="load-demo">${icon('spark')}Belum punya berkas? Coba contoh materi</button>
      </div>
    </div>
    <div class="board-wrap">
    <div class="board" role="img" aria-label="Ilustrasi: kisi-kisi, handout, slide, dan PDF berubah menjadi satu checklist belajar bertajuk Biologi Persiapan UTS dengan 12 dari 38 butir selesai. Ini contoh data sintetis.">
      <div class="board-top">
        <span class="board-pill">${icon('lock')}Diproses di perangkat</span>
        <span class="board-note">rapi, tanpa unggah</span>
      </div>
      <div class="source-stack">
        <div class="src-card src-1"><span class="src-icon">${icon('sheet')}</span><span>Kisi-kisi Biologi.xlsx<small>50 baris · 5 kolom</small></span></div>
        <div class="src-card src-2"><span class="src-icon">${icon('doc')}</span><span>Handout Jaringan.docx</span></div>
        <div class="src-card src-3"><span class="src-icon">${icon('slide')}</span><span>Slide Ekologi.pptx</span></div>
        <div class="src-card src-4"><span class="src-icon">${icon('pdf')}</span><span>Modul Respirasi.pdf</span></div>
      </div>
      <div class="preview-sheet">
        <div class="sheet-head">
          <div><span class="sheet-kicker">${icon('check')}Checklist</span><p class="sheet-title">Biologi · Persiapan UTS</p></div>
          <span class="sheet-count">12 / 38</span>
        </div>
        <div class="sheet-bar"><span></span></div>
        <div class="sheet-row done">
          <span class="tick on">${icon('check')}</span>
          <p>Sistem pernapasan: struktur dan fungsi alveolus</p>
          <div class="sheet-meta"><span class="badge butter">C4</span></div>
        </div>
        <div class="sheet-row done">
          <span class="tick on">${icon('check')}</span>
          <p>Mekanisme inspirasi dan ekspirasi</p>
          <div class="sheet-meta"><span class="badge butter">C2</span></div>
        </div>
        <div class="sheet-row">
          <span class="tick"></span>
          <p>Gangguan pada sistem pernapasan dan penyebabnya</p>
          <div class="sheet-meta"><span class="badge repeat">${icon('rotate')}Ulangi</span></div>
        </div>
        <div class="sheet-row">
          <span class="tick"></span>
          <p>Kapasitas vital paru-paru dan pengukurannya</p>
          <div class="sheet-meta"><span class="badge butter">C3</span></div>
        </div>
      </div>
      <div class="floating-tag"><span>${icon('spark')}</span>38 butir siap dipelajari</div>
    </div>
    <a class="how-link" href="how-it-works/" aria-label="Cara kerja Recall: dari berkas ke checklist">
      <span class="how-link-label" aria-hidden="true">cara kerja</span>
      <svg class="connector" viewBox="0 0 80 60" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M8 4c30 3 46 18 50 46" stroke-dasharray="2 7"/><path d="m48 40 10 12 8-13"/></svg>
    </a>
    <a class="text-link how-link-mobile" href="how-it-works/">Cara kerja: dari berkas ke checklist${icon('arrow')}</a>
    </div>
  </div>`;
}

function renderFileRow(file) {
  const type = extType(file.ext);
  const ready = file.status === 'ready';
  const reading = file.status === 'reading';
  let chip;
  if (ready) chip = `<span class="status-chip is-ready">${icon('check')}Siap</span>`;
  else if (reading) chip = `<span class="status-chip is-reading">${icon('spinner')}Membaca…</span>`;
  else chip = `<span class="status-chip is-error">${icon('warning')}Gagal</span>`;
  const metaParts = [file.ext ? file.ext.toUpperCase() : 'Berkas', formatBytes(file.size)];
  if (ready) metaParts.push(`${formatNumber(file.items.length)} butir`);
  if (file.demo) metaParts.push('Contoh');
  return `<li class="file-row${file.status === 'error' ? ' is-error' : ''}">
    <span class="file-type f-${type}" aria-hidden="true">${icon(extIcon(file.ext))}</span>
    <div class="file-main">
      <p class="file-name" title="${esc(file.name)}">${esc(file.name)}</p>
      <p class="file-meta">${esc(metaParts.join(' · '))}</p>
      ${file.status === 'error' ? `<p class="file-error">${esc(file.error || 'Berkas tidak bisa dibaca.')}</p>` : ''}
    </div>
    ${chip}
    <button class="btn btn-ghost btn-sm file-remove" type="button" data-action="remove-file" data-file="${esc(file.id)}" data-focus="remove-${esc(file.id)}" aria-label="Hapus ${esc(file.name)}" title="Hapus berkas"${reading ? ' disabled' : ''}>
      ${icon('trash')}<span class="btn-label-long">Hapus</span>
    </button>
  </li>`;
}

function renderPopulatedDrop() {
  const ready = readyFiles();
  const items = totalItemCount();
  const reading = state.files.some((file) => file.status === 'reading');
  const errors = state.files.filter((file) => file.status === 'error').length;
  const totalSize = state.files.reduce((sum, file) => sum + (Number(file.size) || 0), 0);
  let title;
  let lead;
  if (reading) {
    title = 'Sedang membaca berkas.';
    lead = 'Recall membaca berkasmu di perangkat ini. Daftar akan diperbarui begitu selesai.';
  } else if (items > 0 && errors > 0) {
    title = 'Berkas siap dipetakan.';
    lead = `${formatNumber(items)} butir siap dari ${ready.length} berkas. ${errors} berkas lain gagal dibaca dan bisa kamu hapus.`;
  } else if (items > 0) {
    title = 'Berkas siap dipetakan.';
    lead = `${ready.length} berkas terbaca menjadi ${formatNumber(items)} butir. Periksa sekilas, lalu petakan sebelum belajar.`;
  } else if (canMapNow()) {
    title = 'Berkas terbaca, butir belum ada.';
    lead = 'Buka Petakan untuk memilih kolom atau blok yang ingin dijadikan butir belajar.';
  } else {
    title = 'Belum ada butir yang terbaca.';
    lead = 'Periksa pesan galat di bawah, lalu ganti atau hapus berkasnya sebelum mencoba lagi.';
  }
  const ctaDisabled = !canMapNow() || reading;
  let hint = 'Kamu bisa memeriksa dan mengubah pemetaan sebelum mulai belajar.';
  if (reading) hint = 'Tunggu sebentar, berkas sedang dibaca di perangkatmu.';
  else if (!canMapNow()) hint = 'Hapus berkas yang gagal, lalu masukkan berkas lain.';

  return `${pageHead(title, lead)}
    <div class="drop-grid">
      <section class="panel files-panel" aria-labelledby="files-title">
        <div class="files-head">
          <h2 id="files-title">Berkas kamu</h2>
          <span class="files-count">${state.files.length} berkas · ${formatBytes(totalSize)}</span>
        </div>
        <ul class="file-list">${state.files.map(renderFileRow).join('')}</ul>
      </section>
      <aside class="panel drop-summary" aria-label="Ringkasan set">
        <h2>Tambah atau lanjut</h2>
        <p>Campur format juga boleh. Setiap berkas diproses terpisah, lalu digabung menjadi satu checklist.</p>
        <div class="dropzone dropzone--compact" data-dropzone data-action="pick-files">
          <span class="dropzone-icon" aria-hidden="true">${icon('upload')}</span>
          <div class="compact-copy"><strong>Tarik berkas ke sini</strong><span>atau pilih dari perangkat</span></div>
          <button class="btn btn-secondary btn-sm" type="button" data-action="pick-files" data-focus="add-files">${icon('upload')}Tambah berkas</button>
        </div>
        <ul class="summary-stats">
          <li><span>Berkas siap</span><strong>${ready.length} / ${state.files.length}</strong></li>
          <li><span>Butir siap</span><strong>${formatNumber(items)}</strong></li>
          ${errors ? `<li><span>Berkas gagal</span><strong>${errors}</strong></li>` : ''}
        </ul>
        <button class="btn btn-primary btn-block" type="button" data-action="go" data-view="map" data-focus="go-map"${ctaDisabled ? ' disabled' : ''}>Petakan berkas${icon('arrow')}</button>
        <p class="summary-hint">${esc(hint)}</p>
      </aside>
    </div>`;
}

/* ---------- Render: Map ---------- */
function columnLetter(index) {
  let value = index + 1;
  let label = '';
  while (value > 0) {
    const remainder = (value - 1) % 26;
    label = String.fromCharCode(65 + remainder) + label;
    value = Math.floor((value - 1) / 26);
  }
  return label;
}
function truncatePlain(value, limit = 80) {
  const text = normalizeText(value);
  return text.length > limit ? `${text.slice(0, limit - 1).trimEnd()}…` : text;
}
function renderMap() {
  const ready = readyFiles();
  if (!ready.length) {
    return renderUnavailable({
      title: 'Belum ada berkas untuk dipetakan.',
      text: 'Masukkan berkas yang didukung terlebih dahulu. Setelah terbaca, kamu bisa memeriksa pemetaannya di sini.',
      iconName: 'sheet',
    });
  }
  let file = ready.find((candidate) => candidate.id === state.mapFileId) || ready[0];
  state.mapFileId = file.id;

  const rail = state.files.map((candidate) => {
    const active = candidate.id === file.id && candidate.status === 'ready';
    const disabled = candidate.status !== 'ready';
    const type = extType(candidate.ext);
    let meta = `${formatNumber((candidate.items || []).length)} butir · ${candidate.ext.toUpperCase()}`;
    if (candidate.status === 'error') meta = 'Gagal dibaca';
    else if (candidate.status === 'reading') meta = 'Membaca…';
    return `<button class="rail-item${active ? ' is-active' : ''}${candidate.status === 'error' ? ' has-error' : ''}" type="button" data-action="map-file" data-file="${esc(candidate.id)}" data-focus="rail-${esc(candidate.id)}"${active ? ' aria-current="true"' : ''}${disabled ? ' disabled aria-disabled="true"' : ''} title="${esc(candidate.name)}">`
      + `<span class="rail-icon f-${type}" aria-hidden="true">${icon(extIcon(candidate.ext))}</span>`
      + `<span class="rail-copy"><span class="rail-name">${esc(candidate.name)}</span><span class="rail-meta">${esc(meta)}</span></span></button>`;
  }).join('');

  const editor = file.extraction.kind === 'spreadsheet'
    ? renderSpreadsheetEditor(file)
    : renderTextEditor(file);

  const total = totalItemCount();
  const zeroCount = ready.filter((candidate) => candidate.items.length === 0).length;
  let footerNote = 'Pilihan tersimpan otomatis di perangkat ini.';
  if (total === 0) footerNote = 'Belum ada butir. Petakan minimal satu kolom atau pilih satu blok terlebih dahulu.';
  else if (zeroCount > 0) footerNote = `${zeroCount} berkas belum menghasilkan butir. Periksa pilihannya bila perlu.`;

  return `${pageHead('Periksa cara Recall membaca.', 'Cocokkan kolom atau pilih blok yang ingin dijadikan butir. Setiap perubahan langsung memperbarui ringkasan di bawah.')}
    <div class="map-layout">
      <aside class="file-rail" aria-label="Daftar berkas">
        <p class="rail-title">Berkas dalam set</p>
        ${rail}
        <p class="rail-help">Pilih berkas untuk melihat cara isinya dipetakan.</p>
      </aside>
      ${editor}
    </div>
    <div class="map-footer">
      <div class="map-footer-summary">
        <strong>${formatNumber(total)} butir siap · ${ready.length} berkas</strong>
        <span>${esc(footerNote)}</span>
      </div>
      <button class="btn btn-primary" type="button" data-action="go" data-view="study" data-focus="map-start"${total === 0 ? ' disabled' : ''}>Mulai belajar${icon('arrow')}</button>
    </div>`;
}

function renderSpreadsheetEditor(file) {
  const extraction = file.extraction;
  const config = file.mapConfig;
  let sheetIndex = Number.isInteger(config.activeSheet) ? config.activeSheet : 0;
  sheetIndex = Math.min(Math.max(0, sheetIndex), extraction.sheets.length - 1);
  config.activeSheet = sheetIndex;
  const sheet = extraction.sheets[sheetIndex];
  const sheetConfig = config.sheets[sheetIndex];

  let columns = sheet.rows[sheetConfig.headerRow] || [];
  if (!Array.isArray(sheetConfig.mapping)) sheetConfig.mapping = [];
  if (sheetConfig.mapping.length < columns.length) {
    sheetConfig.mapping = sheetConfig.mapping.concat(Array(columns.length - sheetConfig.mapping.length).fill(IGNORE_FIELD));
  } else if (sheetConfig.mapping.length > columns.length) {
    sheetConfig.mapping = sheetConfig.mapping.slice(0, columns.length);
  }
  const mapping = sheetConfig.mapping;

  const tabs = extraction.sheets.map((candidate, index) => (
    `<button class="sheet-tab" type="button" role="tab" aria-selected="${index === sheetIndex}" data-action="map-sheet" data-sheet="${index}" data-focus="map-sheet-${index}" title="${esc(candidate.name)}">${esc(candidate.name)}</button>`
  )).join('');

  const headerCandidates = [];
  sheet.rows.forEach((row, index) => {
    if (headerCandidates.length >= 40 && index !== sheetConfig.headerRow) return;
    const first = (row || []).map((cell) => normalizeText(cell)).find(Boolean);
    if (!first && index !== sheetConfig.headerRow) return;
    headerCandidates.push({ index, first: first || 'tanpa judul' });
  });
  if (!headerCandidates.some((candidate) => candidate.index === sheetConfig.headerRow)) {
    headerCandidates.push({ index: sheetConfig.headerRow, first: 'baris terpilih' });
    headerCandidates.sort((a, b) => a.index - b.index);
  }
  const headerOptions = headerCandidates.map((candidate) => (
    `<option value="${candidate.index}"${candidate.index === sheetConfig.headerRow ? ' selected' : ''}>Baris ${candidate.index + 1} · ${esc(truncatePlain(candidate.first, 24))}</option>`
  )).join('');

  const headCells = columns.map((cell, index) => {
    const original = normalizeText(cell);
    const mapped = mapping[index];
    const isIgnored = !mapped || mapped === IGNORE_FIELD;
    const field = isIgnored ? null : mapped;
    const classes = [];
    if (isIgnored) classes.push('is-ignored-cell');
    if (field === 'deskripsi') classes.push('col-deskripsi');
    const options = `<option value="${IGNORE_FIELD}"${isIgnored ? ' selected' : ''}>Abaikan kolom</option>`
      + FIELD_KEYS.map((key) => `<option value="${key}"${mapped === key ? ' selected' : ''}>${esc(fieldMeta(key).label)}</option>`).join('');
    const label = `Pemetaan kolom ${columnLetter(index)}: ${truncatePlain(original || 'tanpa judul', 60)}`;
    return `<th scope="col" class="${classes.join(' ')}">`
      + `<span class="col-original" title="${esc(original || `Kolom ${columnLetter(index)}`)}">${esc(original || `Kolom ${columnLetter(index)}`)}</span>`
      + `<select class="field-select ${isIgnored ? 'is-ignored' : 'is-mapped'}" data-action="map-column" data-col="${index}" data-focus="map-col-${index}" aria-label="${esc(label)}">${options}</select></th>`;
  }).join('');

  const dataEntries = [];
  for (let index = sheetConfig.headerRow + 1; index < sheet.rows.length; index += 1) {
    const row = sheet.rows[index] || [];
    if (row.some((cell) => normalizeText(cell) !== '')) dataEntries.push({ index, row });
  }
  const sampleRows = dataEntries.slice(0, 6);
  const bodyRows = sampleRows.map(({ index, row }) => {
    const cells = columns.map((_, col) => {
      const text = normalizeText(row[col]);
      const mapped = mapping[col];
      const isIgnored = !mapped || mapped === IGNORE_FIELD;
      const classes = [];
      if (isIgnored) classes.push('is-ignored-cell');
      if (mapped === 'deskripsi') classes.push('col-deskripsi');
      const shown = text.length > 180 ? `${text.slice(0, 177).trimEnd()}…` : text;
      return `<td class="${classes.join(' ')}">${shown ? esc(shown) : '<span class="cell-empty">—</span>'}</td>`;
    }).join('');
    return `<tr><td class="row-num">${index + 1}</td>${cells}</tr>`;
  }).join('');

  let caption = '';
  if (!dataEntries.length) caption = 'Tidak ada baris berisi setelah baris judul ini. Coba pilih baris judul lain.';
  else caption = `Menampilkan ${sampleRows.length} dari ${formatNumber(dataEntries.length)} baris berisi pada lembar “${sheet.name}”. Baris kosong diabaikan.`;

  const table = sampleRows.length
    ? `<div class="table-scroll" tabindex="0" role="region" aria-label="Pratinjau tabel ${esc(file.name)}"><table class="map-table"><thead><tr><th class="row-num" scope="col"><span class="sr-only">Baris</span><span aria-hidden="true">#</span></th>${headCells}</tr></thead><tbody>${bodyRows}</tbody></table></div>`
    : '';
  const note = file.items.length === 0
    ? `<p class="editor-note">${icon('warning')}<span>Belum ada butir dari berkas ini. Petakan minimal satu kolom ke field agar baris di bawah baris judul menjadi butir.</span></p>`
    : '';

  return `<section class="panel map-editor" role="region" aria-label="Pemetaan ${esc(file.name)}">
    <h2 class="sr-only">Pemetaan ${esc(file.name)}</h2>
    <div class="map-toolbar">
      <div class="sheet-tabs" role="tablist" aria-label="Lembar kerja">${tabs}</div>
      <label class="toolbar-field"><span>Baris judul</span><select class="select" data-action="map-header" data-focus="map-header" aria-label="Baris judul">${headerOptions}</select></label>
    </div>
    ${table}
    ${note}
    <p class="editor-caption">${esc(caption)}</p>
    <div style="height:14px"></div>
  </section>`;
}

function renderTextEditor(file) {
  const extraction = file.extraction;
  const config = file.mapConfig;
  const blocks = extraction.blocks || [];
  const selected = new Set(Array.isArray(config.selected) ? config.selected : []);
  const validSelectedCount = blocks.filter((block) => selected.has(block.id)).length;
  const allSelected = blocks.length > 0 && validSelectedCount === blocks.length;

  const rows = blocks.map((block) => {
    const isSelected = selected.has(block.id);
    const rawText = normalizeText(block.text);
    const shown = capText(rawText, TEXT_LIMIT);
    const capped = rawText.length > TEXT_LIMIT;
    const kind = block.kind === 'heading'
      ? { label: 'Judul', cls: 'butter' }
      : block.kind === 'bullet'
        ? { label: 'Poin', cls: 'mint' }
        : { label: extraction.format === 'pptx' ? 'Teks' : 'Paragraf', cls: 'idle' };
    const meta = [];
    if (typeof block.slide === 'number') meta.push(`Slide ${block.slide}`);
    if (typeof block.page === 'number') meta.push(`Halaman ${block.page}`);
    if (block.section && block.section !== rawText && block.kind !== 'heading') meta.push(`Bagian: ${block.section}`);
    const metaHtml = meta.map((part) => `<span>${esc(part)}</span>`).join('<span class="sep" aria-hidden="true">·</span>');
    const capHtml = capped ? `${meta.length ? '<span class="sep" aria-hidden="true">·</span>' : ''}<span class="block-capped">Dipotong ke ${TEXT_LIMIT} karakter</span>` : '';
    const metaLine = metaHtml || capHtml ? `<span class="block-meta">${metaHtml}${capHtml}</span>` : '';
    return `<li><label class="block-row${isSelected ? ' is-selected' : ''}">
      <input class="checkbox" type="checkbox" data-action="toggle-block" data-block="${esc(block.id)}" data-focus="block-${esc(block.id)}"${isSelected ? ' checked' : ''}>
      <span class="block-body">
        <span class="block-line"><span class="badge ${kind.cls}">${esc(kind.label)}</span><span class="block-text">${esc(shown)}</span></span>
        ${metaLine}
      </span>
    </label></li>`;
  }).join('');

  const topicHelp = extraction.format === 'pptx'
    ? 'Dipakai untuk slide yang tidak punya judul.'
    : 'Dipakai untuk blok yang belum punya bagian atau topik.';

  return `<section class="panel map-editor" role="region" aria-label="Pemetaan ${esc(file.name)}">
    <h2 class="sr-only">Pemetaan ${esc(file.name)}</h2>
    <div class="text-tools">
      <label class="topic-field">
        <span class="field-label">Topik bawaan</span>
        <input class="text-input" type="text" value="${esc(config.defaultTopic || '')}" data-action="topic-input" data-focus="topic-input" placeholder="Contoh: Biologi Kelas XI" autocomplete="off" maxlength="120">
      </label>
      <div class="text-actions">
        <span class="selection-count">${validSelectedCount} dari ${blocks.length} blok dipilih</span>
        <button class="btn btn-secondary btn-sm" type="button" data-action="select-all-blocks" data-focus="select-all-blocks"${allSelected ? ' disabled' : ''}>Pilih semua</button>
        <button class="btn btn-ghost btn-sm" type="button" data-action="select-none-blocks" data-focus="select-none-blocks"${validSelectedCount === 0 ? ' disabled' : ''}>Kosongkan</button>
      </div>
    </div>
    <p class="editor-caption">Centang blok yang ingin dijadikan butir. ${esc(topicHelp)} Satu paragraf tetap satu butir dan dipotong maksimal ${TEXT_LIMIT} karakter.</p>
    <ul class="block-list">${rows}</ul>
    ${file.items.length === 0 ? `<p class="editor-note" style="margin-top:14px">${icon('warning')}<span>Belum ada butir dari berkas ini. Pilih minimal satu blok untuk dijadikan butir belajar.</span></p>` : ''}
    <div style="height:8px"></div>
  </section>`;
}

/* ---------- Render: Study ---------- */
function uniqueValues(items, key) {
  const values = [];
  const seen = new Set();
  for (const item of items) {
    const value = normalizeText(item[key]);
    if (value && !seen.has(value)) {
      seen.add(value);
      values.push(value);
    }
  }
  return values;
}
function filterSelect(action, label, current, values, allLabel) {
  const options = values.map((value) => (
    `<option value="${esc(value)}"${value === current ? ' selected' : ''}>${esc(value)}</option>`
  )).join('');
  return `<select class="select" data-action="${action}" data-focus="${action}" aria-label="${esc(label)}"><option value="">${esc(allLabel)}</option>${options}</select>`;
}
function itemBadgesHtml(item) {
  let html = '';
  if (item.level) html += `<span class="badge butter">${esc(item.level)}</span>`;
  if (item.bentuk) html += `<span class="badge mint">${esc(item.bentuk)}</span>`;
  if (item.nomor) html += `<span class="badge idle">No. ${esc(item.nomor)}</span>`;
  if (item.status === 'repeat') html += `<span class="badge repeat">${icon('rotate')}Perlu diulang</span>`;
  if (item.sumber) html += `<span class="source">${icon(extIcon(extOf(item.sumber)))}<span class="source-name" title="${esc(item.sumber)}">${esc(item.sumber)}</span></span>`;
  return html;
}

function renderStudy() {
  const items = allItems();
  if (!items.length) {
    return renderUnavailable({
      title: 'Belum ada butir untuk dipelajari.',
      text: 'Masukkan berkas dan petakan minimal satu kolom atau blok. Setelah itu checklist belajar akan muncul di sini.',
      iconName: 'doc',
      actionView: canMapNow() ? 'map' : 'drop',
      actionLabel: canMapNow() ? 'Kembali ke Petakan' : 'Kembali ke berkas',
    });
  }
  const counts = computeCounts(items);
  const filters = state.filters;
  const available = {
    level: uniqueValues(items, 'level'),
    bentuk: uniqueValues(items, 'bentuk'),
    sumber: uniqueValues(items, 'sumber'),
  };
  for (const key of ['level', 'bentuk', 'sumber']) {
    if (filters[key] && !available[key].includes(filters[key])) filters[key] = '';
  }
  const terms = normalizeText(filters.query).toLowerCase().split(' ').filter(Boolean);
  const matches = (item) => {
    if (filters.level && item.level !== filters.level) return false;
    if (filters.bentuk && item.bentuk !== filters.bentuk) return false;
    if (filters.sumber && item.sumber !== filters.sumber) return false;
    if (!terms.length) return true;
    const haystack = [item.materi, item.deskripsi, item.level, item.bentuk, item.nomor, item.sumber]
      .map((value) => normalizeText(value).toLowerCase()).join(' ');
    return terms.every((term) => haystack.includes(term));
  };
  const filtered = items.filter(matches);
  const groups = groupItemsByMateri(filtered);
  const hasFilter = Boolean(filters.query.trim() || filters.level || filters.bentuk || filters.sumber);
  const percent = counts.total ? Math.round((counts.done / counts.total) * 100) : 0;
  const hasProgress = counts.done > 0 || counts.repeat > 0;

  const progressPanel = `<section class="panel progress-panel" aria-label="Progres belajar">
    <div class="progress-top">
      <div class="progress-big"><strong>${formatNumber(counts.done)} / ${formatNumber(counts.total)}</strong><span>butir dikuasai</span></div>
      <div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="${counts.total}" aria-valuenow="${counts.done}" aria-valuetext="${counts.done} dari ${counts.total} butir dikuasai" aria-label="Progres belajar"><span style="width:${percent}%"></span></div>
      <div class="progress-counts">
        <span class="count-pill"><span class="dot sage"></span>${formatNumber(counts.done)} selesai</span>
        <span class="count-pill"><span class="dot orange"></span>${formatNumber(counts.repeat)} perlu diulang</span>
        <span class="count-pill"><span class="dot idle"></span>${formatNumber(counts.todo)} belum</span>
      </div>
    </div>
    <div class="export-row">
      <span class="export-label">${icon('download')}Ekspor &amp; cetak</span>
      <button class="btn btn-secondary btn-sm" type="button" data-action="export-md" data-focus="export-md">${icon('md')}Markdown</button>
      <button class="btn btn-secondary btn-sm" type="button" data-action="export-json" data-focus="export-json">${icon('code')}JSON</button>
      <button class="btn btn-secondary btn-sm" type="button" data-action="export-print" data-focus="export-print">${icon('print')}Cetak</button>
    </div>
  </section>`;

  const allDone = counts.total > 0 && counts.done === counts.total
    ? `<div class="all-done">${icon('check')}<span>Semua butir sudah dikuasai. Uji ingatanmu di kuis sebelum lupa.</span></div>`
    : '';

  const toolbar = `<div class="toolbar" role="search" aria-label="Cari dan filter butir">
    <label class="search"><span class="sr-only">Cari butir materi</span>${icon('search')}<input type="search" value="${esc(filters.query)}" placeholder="Cari deskripsi, materi, atau nomor…" data-action="search" data-focus="search" autocomplete="off" spellcheck="false"></label>
    ${filterSelect('filter-level', 'Filter level', filters.level, available.level, 'Semua level')}
    ${filterSelect('filter-bentuk', 'Filter bentuk soal', filters.bentuk, available.bentuk, 'Semua bentuk')}
    ${filterSelect('filter-sumber', 'Filter sumber', filters.sumber, available.sumber, 'Semua sumber')}
    ${hasFilter ? `<button class="btn btn-ghost toolbar-clear" type="button" data-action="clear-filters" data-focus="clear-filters-toolbar">Hapus filter</button>` : ''}
    <button class="btn btn-ghost toolbar-reset" type="button" data-action="ask-reset" data-focus="reset-btn"${hasProgress ? '' : ' disabled'}>${icon('rotate')}Reset progres</button>
  </div>`;

  let confirmRow = '';
  if (state.resetConfirm) {
    const parts = [];
    if (counts.done) parts.push(`${counts.done} butir yang sudah dikuasai`);
    if (counts.repeat) parts.push(`${counts.repeat} tanda perlu diulang`);
    confirmRow = `<div class="confirm-row">
      <p>Reset akan mengembalikan ${parts.join(' dan ')} menjadi belum dipelajari. Tindakan ini tidak bisa dibatalkan.</p>
      <div class="confirm-actions">
        <button class="btn btn-danger" type="button" data-action="confirm-reset" data-focus="confirm-reset">Ya, reset</button>
        <button class="btn btn-ghost" type="button" data-action="cancel-reset" data-focus="cancel-reset">Batal</button>
      </div>
    </div>`;
  }

  let listHtml = '';
  if (!groups.length) {
    listHtml = `<div class="panel empty-state">
      <span class="empty-icon" aria-hidden="true">${icon('search')}</span>
      <h2>Tidak ada butir yang cocok</h2>
      <p>Coba kata kunci lain atau longgarkan filter level, bentuk, dan sumber.</p>
      <button class="btn btn-secondary" type="button" data-action="clear-filters" data-focus="clear-filters">Hapus filter</button>
    </div>`;
  } else {
    listHtml = groups.map((group, groupIndex) => {
      const groupDone = group.items.filter((item) => item.status === 'done').length;
      const headingId = `group-title-${groupIndex + 1}`;
      const rows = group.items.map((item) => {
        const title = itemLabel(item);
        const checked = item.status === 'done';
        const rowClass = `check-row${checked ? ' is-done' : ''}`;
        return `<label class="${rowClass}">
          <input class="checkbox" type="checkbox" data-action="toggle-study" data-id="${esc(item.id)}" data-focus="study-${esc(item.id)}" aria-label="Tandai sudah paham: ${esc(truncatePlain(title, 90))}"${checked ? ' checked' : ''}>
          <span class="row-body">
            <span class="row-title">${esc(title)}</span>
            <span class="row-meta">${itemBadgesHtml(item)}</span>
          </span>
        </label>`;
      }).join('');
      return `<article class="panel group" aria-labelledby="${headingId}">
        <div class="group-head"><h2 class="group-title" id="${headingId}">${esc(group.materi || 'Tanpa materi')}</h2><span class="group-count">${groupDone}/${group.items.length}</span></div>
        ${rows}
      </article>`;
    }).join('');
  }

  return `<div class="study-shell">
    ${pageHead('Checklist belajar', 'Centang butir yang sudah kamu pahami. Progres tersimpan otomatis di perangkat ini.', `<button class="btn btn-primary" type="button" data-action="start-quiz" data-focus="start-quiz">${icon('spark')}Mulai kuis</button>`)}
    ${progressPanel}
    ${allDone}
    ${toolbar}
    ${confirmRow}
    ${listHtml}
  </div>`;
}

/* ---------- Render: Quiz ---------- */
function quizBadgesHtml(item) {
  let html = '';
  if (item.level) html += `<span class="badge butter">${esc(item.level)}</span>`;
  if (item.bentuk) html += `<span class="badge mint">${esc(item.bentuk)}</span>`;
  if (item.nomor) html += `<span class="badge idle">No. ${esc(item.nomor)}</span>`;
  if (item.sumber) html += `<span class="source">${icon(extIcon(extOf(item.sumber)))}<span class="source-name" title="${esc(item.sumber)}">${esc(item.sumber)}</span></span>`;
  return html;
}

function renderQuiz() {
  const items = allItems();
  if (!items.length) {
    return renderUnavailable({
      title: 'Belum ada butir untuk dikuis.',
      text: 'Masukkan berkas dan petakan minimal satu kolom atau blok. Setelah itu kuis kilat bisa dimulai dari sini.',
      iconName: 'spark',
      actionView: canMapNow() ? 'map' : 'drop',
      actionLabel: canMapNow() ? 'Kembali ke Petakan' : 'Kembali ke berkas',
    });
  }
  if (!state.quiz) startQuizSession();
  const quiz = state.quiz;
  if (quiz.completed || !quiz.queue.length) return renderQuizCompletion(quiz);

  const item = findItemById(quiz.queue[0]);
  if (!item) {
    startQuizSession();
    return renderQuiz();
  }
  const remaining = quiz.queue.length;
  const mastered = quiz.sessionTotal - remaining;
  const percent = quiz.sessionTotal ? Math.round((mastered / quiz.sessionTotal) * 100) : 0;
  const topic = normalizeText(item.materi) || 'Butir tanpa topik';
  const answer = normalizeText(item.deskripsi) || 'Belum ada deskripsi untuk butir ini.';
  const cardExtra = animateQuizCard ? ' card-enter' : '';
  animateQuizCard = false;

  const meter = `<div class="quiz-meter">
    <div class="quiz-meter-text"><span>Sisa <strong>${remaining}</strong> dari ${quiz.sessionTotal} butir</span><span>${mastered} sudah dikuasai${quiz.repeatAttempts ? ` · ${quiz.repeatAttempts} kali diulang` : ''}</span></div>
    <div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="${quiz.sessionTotal}" aria-valuenow="${mastered}" aria-valuetext="${mastered} dari ${quiz.sessionTotal} butir dikuasai di sesi ini" aria-label="Butir yang sudah dikuasai di sesi ini"><span style="width:${percent}%"></span></div>
  </div>`;

  const badges = quizBadgesHtml(item);
  const tagRow = badges ? `<div class="quiz-tags">${badges}</div>` : '';

  const body = quiz.revealed
    ? `<div class="answer-panel" id="answer-panel" tabindex="-1" data-focus="answer-panel"><span class="answer-label">Kunci jawaban</span><p class="answer-text">${esc(answer)}</p></div>
       <div class="quiz-actions">
         <button class="btn btn-primary" type="button" data-action="quiz-done" data-focus="quiz-done">${icon('check')}Sudah paham</button>
         <button class="btn btn-secondary" type="button" data-action="quiz-repeat" data-focus="quiz-repeat">${icon('rotate')}Ulangi nanti</button>
       </div>`
    : `<div class="answer-locked">
         <span class="answer-locked-icon" aria-hidden="true">${icon('lock')}</span>
         <div><strong>Kunci jawaban tersembunyi</strong><span>Buka setelah kamu selesai menjawab dengan kata-katamu sendiri.</span></div>
       </div>
       <div class="quiz-actions">
         <button class="btn btn-primary" type="button" data-action="quiz-reveal" data-focus="quiz-reveal">${icon('eye')}Tampilkan jawaban</button>
       </div>`;

  return `<div class="quiz-shell">
    ${pageHead('Kuis kilat', 'Tutup kuncinya dulu, jelaskan dengan kata-katamu, lalu jujur pada diri sendiri.')}
    ${meter}
    <article class="panel quiz-card${cardExtra}" aria-label="Butir kuis">
      ${tagRow}
      <p class="quiz-label">Materi</p>
      <h2 class="quiz-prompt">${esc(topic)}</h2>
      <p class="quiz-hint">Sebutkan indikator atau isi butir untuk topik ini dengan kata-katamu sendiri, lalu buka kunci jawabannya.</p>
      ${body}
    </article>
  </div>`;
}

function renderQuizCompletion(quiz) {
  quiz.completed = true;
  animateQuizCard = false;
  const repeated = quiz.repeatedIds.size;
  const straight = Math.max(0, quiz.sessionTotal - repeated);
  const copy = repeated
    ? `${quiz.sessionTotal} butir sudah dikuasai. ${repeated} di antaranya sempat ditandai ulang sebelum akhirnya dipahami.`
    : `${quiz.sessionTotal} butir sudah dikuasai dalam sekali jalan.`;
  return `<div class="quiz-shell">
    ${pageHead('Kuis kilat', 'Sesi selesai. Progres butir sudah tersimpan di checklist belajar.')}
    <section class="panel completion-panel" aria-labelledby="quiz-complete-title">
      <span class="completion-icon" aria-hidden="true">${icon('check')}</span>
      <h2 class="completion-title" id="quiz-complete-title" tabindex="-1">Sesi kuis selesai</h2>
      <p class="completion-copy">${esc(copy)}</p>
      <div class="completion-tiles">
        <div class="completion-tile"><strong>${straight}</strong><span>Langsung paham</span></div>
        <div class="completion-tile butter"><strong>${repeated}</strong><span>Ditandai ulang</span></div>
      </div>
      <div class="completion-actions">
        <button class="btn btn-primary" type="button" data-action="go" data-view="study" data-focus="completion-study">Kembali ke belajar</button>
        <button class="btn btn-secondary" type="button" data-action="quiz-restart" data-focus="quiz-restart">${icon('rotate')}Ulangi kuis</button>
      </div>
    </section>
  </div>`;
}

/* ---------- Actions ---------- */
function currentMapFile() {
  const ready = readyFiles();
  return ready.find((file) => file.id === state.mapFileId) || ready[0] || null;
}

function answerQuiz(understood) {
  const quiz = state.quiz;
  if (!quiz || quiz.completed || !quiz.queue.length) return;
  const currentId = quiz.queue.shift();
  const item = currentId ? findItemById(currentId) : null;
  quiz.revealed = false;
  if (understood) {
    if (item) item.status = 'done';
    if (!quiz.queue.length) {
      quiz.completed = true;
      animateQuizCard = false;
      pendingFocus = '#quiz-complete-title';
    } else {
      animateQuizCard = true;
      pendingFocus = '[data-action="quiz-reveal"]';
    }
    persistSet();
    render();
  } else {
    if (item) item.status = 'repeat';
    quiz.queue.push(currentId);
    if (!quiz.repeatedIds.has(currentId)) quiz.repeatedIds.add(currentId);
    quiz.repeatAttempts += 1;
    animateQuizCard = true;
    pendingFocus = '[data-action="quiz-reveal"]';
    persistSet();
    render();
    showToast('Ditandai ulang. Butir ini akan muncul lagi di akhir antrean.');
  }
}

function restartQuiz() {
  startQuizSession();
  state.resetConfirm = false;
  animateNext = true;
  pendingFocus = '[data-action="quiz-reveal"]';
  window.scrollTo(0, 0);
  persistSet();
  render();
}

function resetProgress() {
  let touched = false;
  for (const file of readyFiles()) {
    for (const item of file.items || []) {
      if (item.status !== 'todo') {
        item.status = 'todo';
        touched = true;
      }
    }
  }
  state.resetConfirm = false;
  state.quiz = null;
  if (touched) persistSet();
  pendingFocus = '#view-title';
  render();
  showToast('Progres dikembalikan ke belum dipelajari.');
}

function exportMarkdown() {
  const items = allItems();
  if (!items.length) {
    showToast('Belum ada butir untuk diekspor.');
    return;
  }
  const now = new Date();
  const title = deriveTitle();
  downloadText(
    exportFilename('md', title, now),
    buildMarkdown(items, { title, exportedAt: now }),
    'text/markdown;charset=utf-8',
  );
  showToast('Checklist Markdown diunduh.');
}

function exportJson() {
  const items = allItems();
  if (!items.length) {
    showToast('Belum ada butir untuk diekspor.');
    return;
  }
  const now = new Date();
  const title = deriveTitle();
  downloadText(
    exportFilename('json', title, now),
    `${JSON.stringify(buildJSON(items, { title, hash: state.hash, exportedAt: now }), null, 2)}\n`,
    'application/json;charset=utf-8',
  );
  showToast('Set materi JSON diunduh.');
}

function printChecklist() {
  renderPrintSheet(printSheet, allItems(), { title: deriveTitle(), exportedAt: new Date() });
  window.print();
}

function handleClick(event) {
  const target = event.target.closest?.('[data-action]');
  if (!target) return;
  if (target.matches('input, select, textarea')) return;
  if (target.disabled) return;
  const action = target.dataset.action;
  switch (action) {
    case 'go': {
      event.preventDefault();
      const view = target.dataset.view;
      if (!VIEWS.includes(view)) return;
      const isStep = target.classList.contains('step');
      goToView(view, { focus: isStep ? `[data-focus="step-${view}"]` : '#view-title' });
      break;
    }
    case 'back-to-top': {
      event.preventDefault();
      const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
      const brand = document.querySelector('.brand');
      if (brand) brand.focus({ preventScroll: true });
      break;
    }
    case 'pick-files':
      event.preventDefault();
      openFilePicker();
      break;
    case 'load-demo':
      loadDemo();
      break;
    case 'remove-file':
      removeFile(target.dataset.file);
      break;
    case 'map-file': {
      const id = target.dataset.file;
      if (id && readyFiles().some((file) => file.id === id)) {
        state.mapFileId = id;
        render();
      }
      break;
    }
    case 'map-sheet': {
      const file = currentMapFile();
      if (!file || file.extraction.kind !== 'spreadsheet') break;
      const index = Number(target.dataset.sheet);
      if (Number.isInteger(index) && index >= 0 && index < file.extraction.sheets.length) {
        file.mapConfig.activeSheet = index;
        rebuildFileItems(file);
        persistSet();
        render();
      }
      break;
    }
    case 'select-all-blocks': {
      const file = currentMapFile();
      if (!file || file.extraction.kind !== 'text') break;
      file.mapConfig.selected = file.extraction.blocks.map((block) => block.id);
      rebuildFileItems(file);
      persistSet();
      pendingFocus = '[data-action="select-none-blocks"]';
      render();
      break;
    }
    case 'select-none-blocks': {
      const file = currentMapFile();
      if (!file || file.extraction.kind !== 'text') break;
      file.mapConfig.selected = [];
      rebuildFileItems(file);
      persistSet();
      pendingFocus = '[data-action="select-all-blocks"]';
      render();
      break;
    }
    case 'ask-reset':
      state.resetConfirm = true;
      pendingFocus = '[data-action="confirm-reset"]';
      render();
      break;
    case 'cancel-reset':
      state.resetConfirm = false;
      pendingFocus = '[data-action="ask-reset"]';
      render();
      break;
    case 'confirm-reset':
      resetProgress();
      break;
    case 'clear-filters':
      state.filters = blankFilters();
      pendingFocus = '[data-action="search"]';
      render();
      break;
    case 'start-quiz':
      goToView('quiz', { focus: '#view-title' });
      break;
    case 'export-md':
      exportMarkdown();
      break;
    case 'export-json':
      exportJson();
      break;
    case 'export-print':
      printChecklist();
      break;
    case 'quiz-reveal': {
      if (!state.quiz || state.quiz.completed) break;
      state.quiz.revealed = true;
      pendingFocus = '#answer-panel';
      render();
      break;
    }
    case 'quiz-done':
      answerQuiz(true);
      break;
    case 'quiz-repeat':
      answerQuiz(false);
      break;
    case 'quiz-restart':
      restartQuiz();
      break;
    default:
      break;
  }
}

function handleChange(event) {
  const el = event.target;
  const action = el?.dataset?.action;
  if (!el || !action) return;
  switch (action) {
    case 'toggle-study': {
      if (setItemStatus(el.dataset.id, el.checked ? 'done' : 'todo')) {
        persistSet();
        render();
      }
      break;
    }
    case 'toggle-block': {
      const file = currentMapFile();
      if (!file || file.extraction.kind !== 'text') break;
      const selected = new Set(file.mapConfig.selected || []);
      if (el.checked) selected.add(el.dataset.block);
      else selected.delete(el.dataset.block);
      file.mapConfig.selected = Array.from(selected);
      rebuildFileItems(file);
      persistSet();
      render();
      break;
    }
    case 'map-column': {
      const file = currentMapFile();
      if (!file || file.extraction.kind !== 'spreadsheet') break;
      const col = Number(el.dataset.col);
      const sheetConfig = file.mapConfig.sheets[file.mapConfig.activeSheet];
      if (!sheetConfig || !Number.isInteger(col) || col < 0 || col >= sheetConfig.mapping.length) break;
      const value = el.value;
      sheetConfig.mapping[col] = value === IGNORE_FIELD || FIELD_KEYS.includes(value) ? value : IGNORE_FIELD;
      rebuildFileItems(file);
      persistSet();
      render();
      break;
    }
    case 'map-header': {
      const file = currentMapFile();
      if (!file || file.extraction.kind !== 'spreadsheet') break;
      const sheetIndex = file.mapConfig.activeSheet;
      const sheet = file.extraction.sheets[sheetIndex];
      const rowIndex = Number(el.value);
      if (!sheet || !Number.isInteger(rowIndex) || rowIndex < 0 || rowIndex >= sheet.rows.length) break;
      const detected = detectColumns(sheet.rows[rowIndex] || []);
      file.mapConfig.sheets[sheetIndex] = {
        headerRow: rowIndex,
        mapping: detected.map((column) => column.field || IGNORE_FIELD),
      };
      rebuildFileItems(file);
      persistSet();
      render();
      break;
    }
    case 'filter-level':
      state.filters.level = el.value;
      state.resetConfirm = false;
      render();
      break;
    case 'filter-bentuk':
      state.filters.bentuk = el.value;
      state.resetConfirm = false;
      render();
      break;
    case 'filter-sumber':
      state.filters.sumber = el.value;
      state.resetConfirm = false;
      render();
      break;
    default:
      break;
  }
}

function handleInput(event) {
  const el = event.target;
  const action = el?.dataset?.action;
  if (!el || !action) return;
  if (action === 'search') {
    state.filters.query = el.value;
    state.resetConfirm = false;
    render();
  } else if (action === 'topic-input') {
    const file = currentMapFile();
    if (!file || file.extraction.kind !== 'text') return;
    file.mapConfig.defaultTopic = el.value;
    rebuildFileItems(file);
    persistSet();
    render();
  }
}

function handleFileInput() {
  const files = Array.from(fileInput.files || []);
  fileInput.value = '';
  if (files.length) handleFiles(files);
}

function setupDropzoneEvents() {
  const hasFiles = (event) => Array.from(event.dataTransfer?.types || []).includes('Files');
  viewRoot.addEventListener('dragover', (event) => {
    const zone = event.target.closest?.('[data-dropzone]');
    if (!zone || !hasFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    zone.classList.add('is-dragging');
  });
  viewRoot.addEventListener('dragleave', (event) => {
    const zone = event.target.closest?.('[data-dropzone]');
    if (!zone) return;
    if (event.relatedTarget && zone.contains(event.relatedTarget)) return;
    zone.classList.remove('is-dragging');
  });
  viewRoot.addEventListener('drop', (event) => {
    const zone = event.target.closest?.('[data-dropzone]');
    if (!zone || !hasFiles(event)) return;
    event.preventDefault();
    zone.classList.remove('is-dragging');
    const files = event.dataTransfer?.files;
    if (files && files.length) handleFiles(files);
  });
  window.addEventListener('dragover', (event) => {
    if (!hasFiles(event)) return;
    if (!event.target.closest?.('[data-dropzone]')) event.preventDefault();
  });
  window.addEventListener('drop', (event) => {
    if (!hasFiles(event)) return;
    if (!event.target.closest?.('[data-dropzone]')) event.preventDefault();
  });
}

document.addEventListener('click', handleClick);
document.addEventListener('change', handleChange);
document.addEventListener('input', handleInput);
themeBtn.addEventListener('click', toggleTheme);
fileInput.addEventListener('change', handleFileInput);
setupDropzoneEvents();
boot();



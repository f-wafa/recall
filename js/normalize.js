export const IGNORE_FIELD = '__ignore__';
export const TEXT_LIMIT = 240;
export const NONE_TOPIC = '__none__';

export const FIELDS = [
  {
    key: 'materi',
    label: 'Materi / topik',
    hint: 'Kompetensi, bab, atau topik',
    aliases: [
      'materi', 'materi pokok', 'pokok', 'pokok bahasan', 'bab', 'topik', 'topic',
      'kompetensi', 'kd', 'cp', 'lingkup', 'lingkup materi', 'unit', 'chapter', 'elemen',
    ],
  },
  {
    key: 'deskripsi',
    label: 'Deskripsi / indikator',
    hint: 'Indikator soal atau butir yang diuji',
    aliases: [
      'indikator', 'indikator soal', 'deskripsi', 'description', 'soal', 'uraian', 'kisi',
      'kisi kisi', 'indicator', 'tujuan', 'tujuan pembelajaran', 'butir soal',
      'deskripsi soal', 'kompetensi yang diuji',
    ],
  },
  {
    key: 'level',
    label: 'Level kognitif',
    hint: 'C1–C6, level, atau dimensi',
    aliases: [
      'level', 'kognitif', 'level kognitif', 'c1 c6', 'dimensi', 'cognitive',
      'tingkat kognitif', 'ranah kognitif', 'taksonomi', 'level taksonomi', 'proses kognitif',
    ],
  },
  {
    key: 'bentuk',
    label: 'Bentuk soal',
    hint: 'Pilihan ganda, uraian, dan sejenisnya',
    aliases: [
      'bentuk', 'bentuk soal', 'jenis', 'jenis soal', 'tipe', 'tipe soal', 'model', 'type',
      'form', 'tipe pertanyaan', 'bentuk pertanyaan',
    ],
  },
  {
    key: 'nomor',
    label: 'Nomor butir',
    hint: 'Nomor urut atau nomor soal',
    aliases: ['no', 'nomor', 'nomor soal', 'nomor urut', 'no soal', 'no urut', 'urut', 'number', 'urutan'],
  },
];

export const FIELD_KEYS = FIELDS.map((field) => field.key);
const FIELD_BY_KEY = new Map(FIELDS.map((field) => [field.key, field]));
const NORMALIZED_ALIASES = FIELDS.map((field) => ({
  key: field.key,
  aliases: field.aliases.map((alias) => normalizeHeader(alias)),
}));

export function normalizeText(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

export function normalizeHeader(value) {
  return normalizeText(value)
    .toLowerCase()
    .replace(/№/g, ' no ')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function fieldMeta(key) {
  return FIELD_BY_KEY.get(key) || null;
}

export function capText(value, limit = TEXT_LIMIT) {
  const text = normalizeText(value);
  if (limit <= 0) return '';
  if (text.length <= limit) return text;
  if (limit === 1) return '…';
  return `${text.slice(0, limit - 1).trimEnd()}…`;
}

function aliasScore(normalizedHeader, alias) {
  if (!normalizedHeader || !alias) return 0;
  // Equal-class matches tie so the leftmost column wins (e.g. "No." beats "Number").
  if (normalizedHeader === alias) return 1000;
  const padded = ` ${normalizedHeader} `;
  if (padded.includes(` ${alias} `)) return 500;
  return 0;
}

function bestFieldForHeader(header) {
  const normalized = normalizeHeader(header);
  if (!normalized) return { field: null, score: 0 };
  let best = { field: null, score: 0 };
  for (const group of NORMALIZED_ALIASES) {
    for (const alias of group.aliases) {
      const score = aliasScore(normalized, alias);
      if (score > best.score) best = { field: group.key, score };
    }
  }
  return best;
}

export function columnsForRow(headerRow) {
  return (headerRow || []).map((cell, index) => ({
    index,
    header: normalizeText(cell),
    field: null,
    score: 0,
  }));
}

/**
 * Detects one column per field. Columns without a confident alias stay unmapped so the
 * user can assign them manually. Each field is assigned at most once automatically.
 */
export function detectColumns(headerRow) {
  const columns = columnsForRow(headerRow);
  const candidates = [];
  for (const column of columns) {
    const match = bestFieldForHeader(column.header);
    column.score = match.score;
    if (match.field) candidates.push({ column, field: match.field, score: match.score });
  }
  candidates.sort((a, b) => b.score - a.score || a.column.index - b.column.index);
  const used = new Set();
  for (const candidate of candidates) {
    if (used.has(candidate.field)) continue;
    candidate.column.field = candidate.field;
    used.add(candidate.field);
  }
  return columns;
}

export function firstNonEmptyRowIndex(rows) {
  for (let index = 0; index < rows.length; index += 1) {
    if ((rows[index] || []).some((cell) => normalizeText(cell) !== '')) return index;
  }
  return -1;
}

/**
 * Scans the first rows for the row that looks most like a header. Falls back to the
 * first non-empty row when nothing matches, returning an all-unmapped column list.
 */
export function detectHeaderRow(rows, maxScan = 10) {
  const first = firstNonEmptyRowIndex(rows);
  if (first === -1) return { headerRow: -1, columns: [] };
  const firstColumns = detectColumns(rows[first]);
  const firstMatches = firstColumns.filter((column) => column.field).length;
  let best = {
    headerRow: first,
    columns: firstColumns,
    matches: firstMatches,
    score: scoreColumns(firstColumns),
  };
  const limit = Math.min(rows.length, Math.max(maxScan, first + 1));
  for (let index = first + 1; index < limit; index += 1) {
    const row = rows[index] || [];
    if (!row.some((cell) => normalizeText(cell) !== '')) continue;
    const columns = detectColumns(row);
    const matches = columns.filter((column) => column.field).length;
    // Data rows can accidentally contain one alias word ("Bab Dua"); require at
    // least two mapped columns before preferring a later row over the first.
    if (matches < 2) continue;
    const score = scoreColumns(columns);
    if (matches > best.matches || (matches === best.matches && score > best.score)) {
      best = { headerRow: index, columns, matches, score };
    }
  }
  return { headerRow: best.headerRow, columns: best.columns };
}

function scoreColumns(columns) {
  return (columns || []).reduce((sum, column) => sum + (column.score || 0), 0);
}

export function fieldLabel(key) {
  if (!key || key === IGNORE_FIELD) return 'Abaikan kolom';
  return FIELD_BY_KEY.get(key)?.label || key;
}

function cellValue(value) {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return normalizeText(value);
}

/**
 * Turns spreadsheet rows into study items using the user's mapping. Columns set to
 * null/IGNORE are skipped. When two columns map to one field, the first non-empty wins.
 * Rows with no mapped values are ignored. Item ids use the real 1-based sheet row number.
 */
export function mapSpreadsheetRows(rows, options = {}) {
  const {
    headerRow = 0,
    mapping = [],
    source = '',
    idPrefix = 'sheet',
  } = options;
  if (!Array.isArray(rows) || headerRow < 0 || headerRow >= rows.length) return [];
  const active = [];
  for (let col = 0; col < mapping.length; col += 1) {
    const field = mapping[col];
    if (field && FIELD_BY_KEY.has(field)) active.push({ col, field });
  }
  if (active.length === 0) return [];

  const items = [];
  for (let rowIndex = headerRow + 1; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex] || [];
    const values = {};
    let hasValue = false;
    for (const { col, field } of active) {
      if (values[field]) continue;
      const value = cellValue(row[col]);
      if (value !== '') {
        values[field] = value;
        hasValue = true;
      }
    }
    if (!hasValue) continue;
    items.push({
      id: `${idPrefix}-r${rowIndex + 1}`,
      materi: values.materi || null,
      deskripsi: values.deskripsi || null,
      level: values.level || null,
      bentuk: values.bentuk || null,
      nomor: values.nomor || null,
      sumber: normalizeText(source) || null,
      status: 'todo',
    });
  }
  return items;
}

export function defaultSelectForBlock(block) {
  if (typeof block?.defaultSelected === 'boolean') return block.defaultSelected;
  if (block?.kind === 'heading' || block?.kind === 'bullet') return true;
  return normalizeText(block?.text).length <= TEXT_LIMIT;
}

export function blockToItem(block, options = {}) {
  const { id, source = '', defaultTopic = '' } = options;
  const deskripsi = capText(block?.text, TEXT_LIMIT) || null;
  const materi = normalizeText(block?.materi) || normalizeText(defaultTopic) || null;
  return {
    id,
    materi,
    deskripsi,
    level: null,
    bentuk: null,
    nomor: null,
    sumber: normalizeText(source) || null,
    status: 'todo',
  };
}

/**
 * Compiles selected text blocks (docx/pptx/pdf) into items. Ids stay bound to each
 * block's original index so selecting/deselecting never shifts other items' progress.
 */
export function compileTextItems(blocks, options = {}) {
  const { selectedIds, idPrefix = 'doc', source = '', defaultTopic = '' } = options;
  const selected = selectedIds instanceof Set ? selectedIds : new Set(selectedIds || []);
  const items = [];
  (blocks || []).forEach((block, index) => {
    if (!selected.has(block.id)) return;
    if (!normalizeText(block.text)) return;
    items.push(blockToItem(block, {
      id: `${idPrefix}-${block.id || `b${index + 1}`}`,
      source,
      defaultTopic,
    }));
  });
  return items;
}

export function createTodoItem(fields = {}) {
  return {
    id: fields.id || 'item',
    materi: normalizeText(fields.materi) || null,
    deskripsi: normalizeText(fields.deskripsi) || null,
    level: normalizeText(fields.level) || null,
    bentuk: normalizeText(fields.bentuk) || null,
    nomor: normalizeText(fields.nomor) || null,
    sumber: normalizeText(fields.sumber) || null,
    status: fields.status === 'done' || fields.status === 'repeat' ? fields.status : 'todo',
  };
}

export function groupItemsByMateri(items) {
  const groups = [];
  const indexByKey = new Map();
  for (const item of items || []) {
    const key = normalizeText(item.materi) || NONE_TOPIC;
    let group = indexByKey.get(key);
    if (!group) {
      group = { key, materi: key === NONE_TOPIC ? null : key, items: [] };
      indexByKey.set(key, group);
      groups.push(group);
    }
    group.items.push(item);
  }
  return groups;
}

export function computeCounts(items) {
  const counts = { total: 0, done: 0, repeat: 0, todo: 0 };
  for (const item of items || []) {
    counts.total += 1;
    if (item.status === 'done') counts.done += 1;
    else if (item.status === 'repeat') counts.repeat += 1;
    else counts.todo += 1;
  }
  return counts;
}

export function itemLabel(item) {
  return normalizeText(item?.deskripsi) || normalizeText(item?.materi) || 'Butir tanpa deskripsi';
}

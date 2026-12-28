import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TEXT_LIMIT,
  capText,
  compileTextItems,
  computeCounts,
  defaultSelectForBlock,
  detectColumns,
  detectHeaderRow,
  firstNonEmptyRowIndex,
  groupItemsByMateri,
  mapSpreadsheetRows,
  normalizeHeader,
  normalizeText,
} from '../js/normalize.js';

test('normalizeHeader lowers, strips diacritics and punctuation', () => {
  assert.equal(normalizeHeader('  Indikator Soal (Kognitif)  '), 'indikator soal kognitif');
  assert.equal(normalizeHeader('KISI-KISI'), 'kisi kisi');
  assert.equal(normalizeHeader('Café № 2'), 'cafe no 2');
  assert.equal(normalizeText('  a\n\t b  '), 'a b');
});

test('detectColumns maps common Indonesian blueprint headers and ignores extras', () => {
  const columns = detectColumns(['No', 'Materi', 'Indikator Soal', 'Level Kognitif', 'Bentuk Soal', 'Kunci Jawaban']);
  assert.deepEqual(columns.map((column) => column.field), ['nomor', 'materi', 'deskripsi', 'level', 'bentuk', null]);
});

test('detectColumns accepts English and long variants, one column per field', () => {
  const columns = detectColumns([
    'No.', 'Topic', 'Indicator', 'Cognitive Level', 'Type', 'Number', 'Uraian Soal',
  ]);
  assert.equal(columns[0].field, 'nomor');
  assert.equal(columns[1].field, 'materi');
  assert.equal(columns[2].field, 'deskripsi');
  assert.equal(columns[3].field, 'level');
  assert.equal(columns[4].field, 'bentuk');
  // Number is a weaker duplicate for nomor, and Uraian Soal duplicates deskripsi: neither is auto-assigned twice.
  assert.equal(columns[5].field, null);
  assert.equal(columns[6].field, null);
});

test('detectColumns handles punctuation and level ranges in headers', () => {
  const columns = detectColumns(['No. Soal', 'Pokok Bahasan', 'Indikator Soal', 'Level Kognitif (C1–C6)', 'Jenis Soal']);
  assert.deepEqual(columns.map((column) => column.field), ['nomor', 'materi', 'deskripsi', 'level', 'bentuk']);
});

test('detectHeaderRow skips title rows and finds the real header row', () => {
  const rows = [
    ['KISI-KISI PENILAIAN AKHIR SEMESTER GANJIL', '', '', '', ''],
    ['No', 'Materi', 'Indikator Soal', 'Level Kognitif', 'Bentuk Soal'],
    ['1', 'Aljabar', 'Menentukan akar persamaan kuadrat', 'C3', 'Pilihan ganda'],
  ];
  const detected = detectHeaderRow(rows);
  assert.equal(detected.headerRow, 1);
  assert.equal(detected.columns.filter((column) => column.field).length, 5);
});

test('detectHeaderRow falls back to first non-empty row when nothing matches', () => {
  const rows = [
    ['', '', ''],
    ['Kolom A', 'Kolom B', 'Kolom C'],
    ['isi 1', 'isi 2', 'isi 3'],
  ];
  const detected = detectHeaderRow(rows);
  assert.equal(firstNonEmptyRowIndex(rows), 1);
  assert.equal(detected.headerRow, 1);
  assert.deepEqual(detected.columns.map((column) => column.field), [null, null, null]);
});

test('50-row blueprint maps automatically without manual correction', () => {
  const rows = [['No', 'Materi', 'Indikator Soal', 'Level Kognitif', 'Bentuk Soal']];
  for (let index = 1; index <= 50; index += 1) {
    rows.push([
      String(index),
      `Topik ${Math.ceil(index / 10)}`,
      `Peserta didik dapat menjelaskan konsep nomor ${index}`,
      `C${(index % 4) + 1}`,
      index % 2 === 0 ? 'Pilihan ganda' : 'Uraian',
    ]);
  }
  const { headerRow, columns } = detectHeaderRow(rows);
  assert.equal(headerRow, 0);
  assert.deepEqual(columns.map((column) => column.field), ['nomor', 'materi', 'deskripsi', 'level', 'bentuk']);
  const items = mapSpreadsheetRows(rows, {
    headerRow,
    mapping: columns.map((column) => column.field),
    source: 'kisi-kisi.xlsx',
    idPrefix: 'f1',
  });
  assert.equal(items.length, 50);
  assert.deepEqual(items[0], {
    id: 'f1-r2',
    materi: 'Topik 1',
    deskripsi: 'Peserta didik dapat menjelaskan konsep nomor 1',
    level: 'C2',
    bentuk: 'Uraian',
    nomor: '1',
    sumber: 'kisi-kisi.xlsx',
    status: 'todo',
  });
  assert.equal(items[49].id, 'f1-r51');
  assert.equal(items[49].nomor, '50');
});

test('manual mapping works when headers are unknown and ignores empty rows', () => {
  const rows = [
    ['A', 'B', 'C'],
    ['Bab Satu', 'Menjelaskan sesuatu', ''],
    ['', '', ''],
    ['', '', 'hanya kolom tak terpetakan'],
    ['Bab Dua', '', 'C4'],
  ];
  const detected = detectHeaderRow(rows);
  assert.deepEqual(detected.columns.map((column) => column.field), [null, null, null]);
  // User manually maps A -> materi, B -> deskripsi, C -> level.
  const items = mapSpreadsheetRows(rows, {
    headerRow: 0,
    mapping: ['materi', 'deskripsi', 'level'],
    source: 'manual.xlsx',
    idPrefix: 'f2',
  });
  assert.equal(items.length, 3);
  assert.equal(items[0].materi, 'Bab Satu');
  assert.equal(items[0].level, null);
  assert.equal(items[1].materi, null);
  assert.equal(items[1].deskripsi, null);
  assert.equal(items[1].level, 'hanya kolom tak terpetakan');
  assert.equal(items[2].id, 'f2-r5');
  assert.equal(items[2].level, 'C4');
});

test('duplicate mapped columns use the first non-empty value', () => {
  const rows = [
    ['Materi', 'Topik', 'Indikator'],
    ['', 'Topik Cadangan', 'Menjelaskan A'],
    ['Topik Utama', 'Diabaikan', 'Menjelaskan B'],
  ];
  const items = mapSpreadsheetRows(rows, {
    headerRow: 0,
    mapping: ['materi', 'materi', 'deskripsi'],
    source: 'x.xlsx',
    idPrefix: 'f1',
  });
  assert.equal(items.length, 2);
  assert.equal(items[0].materi, 'Topik Cadangan');
  assert.equal(items[1].materi, 'Topik Utama');
});

test('rows with no mapped values are ignored and no mapped field yields no items', () => {
  const rows = [['No', 'Materi'], ['1', 'Aljabar'], ['', ''], ['2', 'Geometri']];
  const items = mapSpreadsheetRows(rows, { headerRow: 0, mapping: ['nomor', 'materi'], source: 'a.xlsx', idPrefix: 'f1' });
  assert.deepEqual(items.map((item) => item.id), ['f1-r2', 'f1-r4']);
  assert.deepEqual(mapSpreadsheetRows(rows, { headerRow: 0, mapping: [null, null], source: 'a.xlsx', idPrefix: 'f1' }), []);
});

test('capText trims, keeps one paragraph together and caps at 240 characters with an ellipsis', () => {
  const short = '  Satu   paragraf.  Dua kalimat.  ';
  assert.equal(capText(short), 'Satu paragraf. Dua kalimat.');
  const long = `${'Siswa dapat menjelaskan konsep penting. '.repeat(12)}Selesai.`;
  const capped = capText(long);
  assert.equal(capped.length, TEXT_LIMIT);
  assert.ok(capped.endsWith('…'));
  assert.ok(!capped.includes('Selesai.'));
});

test('defaultSelectForBlock prefers headings, bullets and short paragraphs', () => {
  assert.equal(defaultSelectForBlock({ kind: 'heading', text: 'x'.repeat(300) }), true);
  assert.equal(defaultSelectForBlock({ kind: 'bullet', text: 'x'.repeat(300) }), true);
  assert.equal(defaultSelectForBlock({ kind: 'paragraph', text: 'x'.repeat(240) }), true);
  assert.equal(defaultSelectForBlock({ kind: 'paragraph', text: 'x'.repeat(241) }), false);
  assert.equal(defaultSelectForBlock({ kind: 'paragraph', text: 'x'.repeat(241), defaultSelected: true }), true);
});

test('compileTextItems selects only chosen blocks, caps text and keeps stable ids', () => {
  const blocks = [
    { id: 'b1', kind: 'heading', text: 'Sistem Pernapasan', materi: 'Sistem Pernapasan' },
    { id: 'b2', kind: 'bullet', text: 'Menjelaskan alveolus', materi: 'Sistem Pernapasan' },
    { id: 'b3', kind: 'paragraph', text: 'Paragraf panjang. '.repeat(30), materi: 'Sistem Pernapasan' },
    { id: 'b4', kind: 'bullet', text: 'Butir tanpa bagian', materi: null },
  ];
  const items = compileTextItems(blocks, {
    selectedIds: ['b2', 'b4'],
    idPrefix: 'f3',
    source: 'handout.docx',
    defaultTopic: 'Biologi Dasar',
  });
  assert.equal(items.length, 2);
  assert.deepEqual(items[0], {
    id: 'f3-b2',
    materi: 'Sistem Pernapasan',
    deskripsi: 'Menjelaskan alveolus',
    level: null,
    bentuk: null,
    nomor: null,
    sumber: 'handout.docx',
    status: 'todo',
  });
  assert.equal(items[1].id, 'f3-b4');
  assert.equal(items[1].materi, 'Biologi Dasar');

  const withLong = compileTextItems(blocks, {
    selectedIds: ['b3'],
    idPrefix: 'f3',
    source: 'handout.docx',
    defaultTopic: 'Biologi Dasar',
  });
  assert.equal(withLong.length, 1);
  assert.equal(withLong[0].deskripsi.length, 240);
  assert.ok(withLong[0].deskripsi.endsWith('…'));
});

test('groupItemsByMateri preserves first-seen order and groups missing topics together', () => {
  const items = [
    { id: '1', materi: 'B', status: 'done' },
    { id: '2', materi: 'A', status: 'todo' },
    { id: '3', materi: null, status: 'repeat' },
    { id: '4', materi: 'B', status: 'todo' },
    { id: '5', materi: '', status: 'todo' },
  ];
  const groups = groupItemsByMateri(items);
  assert.deepEqual(groups.map((group) => group.materi), ['B', 'A', null]);
  assert.equal(groups[0].items.length, 2);
  assert.equal(groups[2].items.length, 2);
  assert.deepEqual(computeCounts(items), { total: 5, done: 1, repeat: 1, todo: 3 });
});

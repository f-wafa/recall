import {
  compileTextItems,
  detectHeaderRow,
  IGNORE_FIELD,
  mapSpreadsheetRows,
} from './normalize.js';

export const DEMO_TITLE = 'Contoh Biologi Kelas XI';

function makeSpreadsheetFile({ id, name, size, sheetName, header, rows, statusByRow = {} }) {
  const allRows = [header, ...rows];
  const detected = detectHeaderRow(allRows);
  const mapping = detected.columns.map((column) => column.field || IGNORE_FIELD);
  const items = mapSpreadsheetRows(allRows, {
    headerRow: detected.headerRow,
    mapping,
    source: name,
    idPrefix: id,
  }).map((item) => {
    const rowNumber = Number(item.id.slice(item.id.lastIndexOf('-r') + 2));
    return { ...item, status: statusByRow[rowNumber] || 'todo' };
  });
  return {
    id,
    name,
    size,
    ext: 'xlsx',
    status: 'ready',
    error: null,
    demo: true,
    extraction: { kind: 'spreadsheet', sheets: [{ name: sheetName, rows: allRows }] },
    mapConfig: {
      activeSheet: 0,
      sheets: [{ headerRow: detected.headerRow, mapping: [...mapping] }],
    },
    items,
  };
}

function makeTextFile({ id, name, size, ext, format, blocks, defaultTopic, statusById = {} }) {
  const normalizedBlocks = blocks.map((block, index) => ({
    id: `b${index + 1}`,
    kind: 'bullet',
    page: null,
    slide: null,
    section: null,
    materi: null,
    defaultSelected: true,
    ...block,
  }));
  const items = compileTextItems(normalizedBlocks, {
    selectedIds: normalizedBlocks.map((block) => block.id),
    idPrefix: id,
    source: name,
    defaultTopic,
  }).map((item) => ({
    ...item,
    status: statusById[item.id.slice(item.id.lastIndexOf('-') + 1)] || 'todo',
  }));
  return {
    id,
    name,
    size,
    ext,
    status: 'ready',
    error: null,
    demo: true,
    extraction: { kind: 'text', format, blocks: normalizedBlocks, defaultTopic },
    mapConfig: {
      defaultTopic,
      selected: normalizedBlocks.map((block) => block.id),
    },
    items,
  };
}

/**
 * Synthetic demo set. Authored for Recall so the whole Drop → Map → Study → Quiz
 * flow can be explored without files. It is not real exam material.
 */
export function createDemoSet() {
  const ecology = 'Ekologi & Perubahan Lingkungan';
  const cell = 'Sel & Bioteknologi';

  const spreadsheet = makeSpreadsheetFile({
    id: 'demo-f1',
    name: 'Kisi-kisi Biologi Kelas XI.xlsx',
    size: 48210,
    sheetName: 'Kisi-kisi',
    header: ['No', 'Materi', 'Indikator Soal', 'Level Kognitif', 'Bentuk Soal'],
    rows: [
      ['1', 'Sistem Pernapasan', 'Menjelaskan struktur dan fungsi alveolus dalam pertukaran gas di paru-paru', 'C2', 'Pilihan ganda'],
      ['2', 'Sistem Pernapasan', 'Menguraikan mekanisme inspirasi dan ekspirasi pada otot diafragma serta otot antar tulang rusuk', 'C3', 'Uraian'],
      ['3', 'Sistem Pernapasan', 'Menganalisis gangguan pada sistem pernapasan beserta penyebab dan cara pencegahannya', 'C4', 'Studi kasus'],
      ['4', 'Sistem Pernapasan', 'Menghitung kapasitas vital paru-paru berdasarkan data volume pernapasan', 'C3', 'Pilihan ganda'],
      ['5', 'Sistem Pernapasan', 'Membandingkan kadar oksigen dan karbon dioksida pada udara inhalasi dan ekshalasi', 'C2', 'Pilihan ganda'],
      ['6', 'Sistem Sirkulasi', 'Menjelaskan perbedaan struktur pembuluh arteri, vena, dan kapiler', 'C2', 'Pilihan ganda'],
      ['7', 'Sistem Sirkulasi', 'Mengurutkan jalur peredaran darah besar dan peredaran darah kecil', 'C3', 'Uraian'],
      ['8', 'Sistem Sirkulasi', 'Menghubungkan golongan darah donor dan resipien dengan aturan transfusi', 'C3', 'Pilihan ganda'],
      ['9', 'Sistem Sirkulasi', 'Menganalisis kelainan pada jantung dan pembuluh darah berdasarkan gejala yang disajikan', 'C4', 'Studi kasus'],
      ['10', 'Sistem Sirkulasi', 'Menjelaskan peran sistem limfatik dalam menjaga keseimbangan cairan tubuh', 'C2', 'Pilihan ganda'],
    ],
    statusByRow: { 2: 'done', 3: 'done', 5: 'repeat' },
  });

  const slides = makeTextFile({
    id: 'demo-f2',
    name: 'Slide Ekologi & Perubahan Lingkungan.pptx',
    size: 281440,
    ext: 'pptx',
    format: 'pptx',
    defaultTopic: ecology,
    blocks: [
      { text: 'Menjelaskan aliran energi dan daur materi dalam rantai makanan serta jaring-jaring makanan', slide: 1, section: ecology, materi: ecology },
      { text: 'Membedakan interaksi simbiosis mutualisme, komensalisme, dan parasitisme melalui contoh', slide: 2, section: ecology, materi: ecology },
      { text: 'Menganalisis dampak pencemaran air terhadap keanekaragaman hayati di ekosistem sungai', slide: 3, section: ecology, materi: ecology },
      { text: 'Menghitung kepadatan populasi suatu organisme menggunakan data kuadrat', slide: 4, section: ecology, materi: ecology },
      { text: 'Mengusulkan langkah mitigasi perubahan iklim yang dapat dilakukan siswa di sekolah', slide: 5, section: ecology, materi: ecology },
    ],
  });

  const pdf = makeTextFile({
    id: 'demo-f3',
    name: 'Modul Sel & Bioteknologi.pdf',
    size: 186320,
    ext: 'pdf',
    format: 'pdf',
    defaultTopic: cell,
    blocks: [
      { text: 'Membandingkan struktur sel prokariotik dan eukariotik beserta contoh organismenya', page: 1 },
      { text: 'Menjelaskan peran membran sel dalam transpor pasif dan transpor aktif', page: 1 },
      { text: 'Menganalisis pengaruh larutan hipertonik dan hipotonik terhadap bentuk sel tumbuhan', page: 2 },
      { text: 'Menjelaskan prinsip kultur jaringan dan manfaatnya bagi pertanian', page: 2 },
      { text: 'Mengevaluasi penerapan bioteknologi konvensional dan modern dalam kehidupan sehari-hari', page: 3 },
    ],
  });

  return [spreadsheet, slides, pdf];
}

export function isDemoFiles(files) {
  return Array.isArray(files) && files.length > 0 && files.every((file) => file.demo);
}

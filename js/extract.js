import { normalizeText, TEXT_LIMIT } from './normalize.js';
import { extOf, formatBytes, humanizeName } from './utils.js';

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const SUPPORTED_EXTENSIONS = ['xlsx', 'xls', 'docx', 'pptx', 'pdf'];

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const A_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const P_NS = 'http://schemas.openxmlformats.org/presentationml/2006/main';
const DC_NS = 'http://purl.org/dc/elements/1.1/';

const MESSAGES = {
  unsupported: 'Format tidak didukung. Gunakan .xlsx, .xls, .docx, .pptx, atau .pdf.',
  empty: 'Berkas kosong (0 byte). Coba simpan ulang dari aplikasi asalnya.',
  corruptDocx: 'Berkas Word rusak atau terkunci. Coba simpan ulang dari aplikasi asalnya.',
  corruptPptx: 'Berkas slide rusak atau terkunci. Coba simpan ulang dari aplikasi asalnya.',
  corruptXlsx: 'Berkas Excel rusak atau terkunci. Coba simpan ulang sebagai .xlsx, lalu masukkan lagi.',
  corruptPdf: 'PDF rusak atau tidak bisa dibaca. Coba simpan ulang atau ekspor ulang PDF-nya.',
  lockedPdf: 'PDF ini terkunci dengan kata sandi dan belum bisa dibaca. Buka kuncinya, lalu masukkan lagi.',
  scannedPdf: 'PDF ini tampaknya hasil pindai dan belum didukung di v0.1. Gunakan PDF dengan lapisan teks, atau salin materinya ke DOCX.',
  emptyDocx: 'Dokumen ini tidak berisi teks yang bisa dibaca.',
  emptyPptx: 'Slide tidak berisi teks yang bisa dibaca.',
  emptyXlsx: 'Spreadsheet ini tidak berisi data yang bisa dibaca.',
  emptyPdf: 'PDF ini tidak berisi teks yang bisa dibaca.',
};

export class ExtractError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'ExtractError';
    this.code = code;
  }
}

/** Validates extension and size before any bytes are read. */
export function validateFileDescriptor(file) {
  const name = String(file?.name || 'berkas');
  const size = Number(file?.size) || 0;
  const ext = extOf(name);
  if (!SUPPORTED_EXTENSIONS.includes(ext)) {
    return { ok: false, code: 'UNSUPPORTED', ext, message: MESSAGES.unsupported };
  }
  if (size <= 0) {
    return { ok: false, code: 'EMPTY', ext, message: MESSAGES.empty };
  }
  if (size > MAX_FILE_BYTES) {
    return {
      ok: false,
      code: 'TOO_LARGE',
      ext,
      message: `Ukuran ${formatBytes(size)} melebihi batas 25 MB. Kompres atau pecah berkas ini, lalu coba lagi.`,
    };
  }
  return { ok: true, ext };
}

function xmlError(doc) {
  return doc.getElementsByTagName('parsererror').length > 0
    || doc.documentElement?.nodeName === 'parsererror';
}

function parseXml(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (xmlError(doc)) throw new Error('XML tidak valid');
  return doc;
}

function elementsByLocal(root, ns, local) {
  return Array.from(root.getElementsByTagNameNS(ns, local));
}

function directChildren(root, ns, local) {
  return Array.from(root.childNodes).filter(
    (node) => node.nodeType === 1 && node.localName === local && (!ns || node.namespaceURI === ns),
  );
}

function attributeNS(element, local, ns) {
  if (!element) return '';
  return element.getAttributeNS(ns, local) || element.getAttribute(local) || '';
}

async function openZip(buffer, corruptMessage) {
  const JSZip = globalThis.JSZip;
  if (!JSZip) {
    throw new ExtractError('LIBRARY', 'Pustaka pembaca dokumen belum termuat. Muat ulang halaman, lalu coba lagi.');
  }
  try {
    return await JSZip.loadAsync(buffer);
  } catch {
    throw new ExtractError('CORRUPT', corruptMessage);
  }
}

async function readCoreTitle(zip) {
  const core = zip.file('docProps/core.xml');
  if (!core) return '';
  try {
    const doc = parseXml(await core.async('string'));
    const title = doc.getElementsByTagNameNS(DC_NS, 'title')[0];
    return normalizeText(title?.textContent || '');
  } catch {
    return '';
  }
}

function cleanSheetRows(rows) {
  const cleaned = (rows || []).map((row) => (Array.isArray(row) ? row.map((cell) => normalizeText(cell)) : []));
  let lastRow = cleaned.length - 1;
  while (lastRow >= 0 && !cleaned[lastRow].some((cell) => cell !== '')) lastRow -= 1;
  if (lastRow < 0) return [];
  const trimmedRows = cleaned.slice(0, lastRow + 1);
  let maxCols = 0;
  for (const row of trimmedRows) {
    for (let col = row.length - 1; col >= 0; col -= 1) {
      if (row[col] !== '') {
        if (col + 1 > maxCols) maxCols = col + 1;
        break;
      }
    }
  }
  if (maxCols === 0) return [];
  return trimmedRows.map((row) => Array.from({ length: maxCols }, (_, index) => row[index] || ''));
}

function extractSpreadsheet(buffer) {
  const XLSX = globalThis.XLSX;
  if (!XLSX || typeof XLSX.read !== 'function') {
    throw new ExtractError('LIBRARY', 'Pustaka pembaca spreadsheet belum termuat. Muat ulang halaman, lalu coba lagi.');
  }
  let workbook;
  try {
    workbook = XLSX.read(buffer, { type: 'array', cellDates: false, dense: false });
  } catch (error) {
    const message = String(error?.message || '');
    if (/password|encrypt/i.test(message)) throw new ExtractError('ENCRYPTED', MESSAGES.corruptXlsx);
    throw new ExtractError('CORRUPT', MESSAGES.corruptXlsx);
  }
  const sheets = [];
  for (const name of workbook?.SheetNames || []) {
    const sheet = workbook.Sheets?.[name];
    if (!sheet) continue;
    let rows = [];
    try {
      rows = XLSX.utils.sheet_to_json(sheet, {
        header: 1,
        raw: false,
        defval: '',
        blankrows: true,
        dateNF: 'yyyy-mm-dd',
      });
    } catch {
      continue;
    }
    const cleaned = cleanSheetRows(rows);
    if (cleaned.length > 0) sheets.push({ name: String(name), rows: cleaned });
  }
  if (sheets.length === 0) throw new ExtractError('EMPTY_CONTENT', MESSAGES.emptyXlsx);
  return { kind: 'spreadsheet', sheets };
}

function defaultForTextKind(kind, text) {
  if (kind === 'heading' || kind === 'bullet') return true;
  return text.length <= TEXT_LIMIT;
}

function stripBulletMarker(text) {
  return text.replace(/^(?:[•●▪◦‣∙·–—-]|\d{1,3}[.)])\s+/, '').trim();
}

async function extractDocx(buffer, fileName) {
  const zip = await openZip(buffer, MESSAGES.corruptDocx);
  const documentFile = zip.file('word/document.xml');
  if (!documentFile) throw new ExtractError('CORRUPT', MESSAGES.corruptDocx);
  let doc;
  try {
    doc = parseXml(await documentFile.async('string'));
  } catch {
    throw new ExtractError('CORRUPT', MESSAGES.corruptDocx);
  }
  const body = elementsByLocal(doc, W_NS, 'body')[0] || doc.documentElement;
  const paragraphs = elementsByLocal(body, W_NS, 'p');
  const blocks = [];
  let section = null;
  let firstHeading = '';

  for (const paragraph of paragraphs) {
    let raw = normalizeText(elementsByLocal(paragraph, W_NS, 't').map((node) => node.textContent).join(''));
    if (!raw) continue;

    const pPr = directChildren(paragraph, W_NS, 'pPr')[0] || null;
    const style = pPr ? attributeNS(pPr.getElementsByTagNameNS(W_NS, 'pStyle')[0], 'val', W_NS) : '';
    const outline = pPr ? pPr.getElementsByTagNameNS(W_NS, 'outlineLvl')[0] : null;
    const numbering = pPr ? pPr.getElementsByTagNameNS(W_NS, 'numPr')[0] : null;
    let kind = 'paragraph';
    if (/^(heading|judul|title)\s*[1-6]?$/i.test(style) || outline) kind = 'heading';
    else if (numbering) kind = 'bullet';
    else if (/^[•●▪◦‣∙·–—-]\s+/.test(raw)) kind = 'bullet';

    if (kind === 'bullet') raw = stripBulletMarker(raw);
    const text = normalizeText(raw);
    if (!text) continue;
    if (kind === 'heading') {
      section = text;
      if (!firstHeading) firstHeading = text;
    }
    blocks.push({
      id: '',
      kind,
      text,
      page: null,
      slide: null,
      section,
      materi: kind === 'heading' ? text : section,
      defaultSelected: defaultForTextKind(kind, text),
    });
  }

  if (blocks.length === 0) throw new ExtractError('EMPTY_CONTENT', MESSAGES.emptyDocx);
  blocks.forEach((block, index) => { block.id = `b${index + 1}`; });

  const coreTitle = await readCoreTitle(zip);
  return {
    kind: 'text',
    format: 'docx',
    blocks,
    defaultTopic: coreTitle || firstHeading || humanizeName(fileName),
  };
}

function slideParagraphs(container, ns) {
  return elementsByLocal(container, ns, 'p');
}

function paragraphText(paragraph, ns) {
  return normalizeText(elementsByLocal(paragraph, ns, 't').map((node) => node.textContent).join(''));
}

async function extractPptx(buffer, fileName) {
  const zip = await openZip(buffer, MESSAGES.corruptPptx);
  const slideEntries = Object.keys(zip.files)
    .map((path) => {
      const match = /^ppt\/slides\/slide(\d+)\.xml$/i.exec(path);
      return match ? { path, number: Number(match[1]) } : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.number - b.number);

  if (slideEntries.length === 0) throw new ExtractError('CORRUPT', MESSAGES.corruptPptx);

  const blocks = [];
  let firstTitle = '';

  for (const entry of slideEntries) {
    let doc;
    try {
      doc = parseXml(await zip.files[entry.path].async('string'));
    } catch {
      throw new ExtractError('CORRUPT', MESSAGES.corruptPptx);
    }
    const shapes = elementsByLocal(doc, P_NS, 'sp');
    let slideTitle = '';
    const bodyShapes = [];

    for (const shape of shapes) {
      const placeholder = shape.getElementsByTagNameNS(P_NS, 'ph')[0] || null;
      const placeholderType = placeholder ? (attributeNS(placeholder, 'type', P_NS) || 'body') : '';
      const textBody = shape.getElementsByTagNameNS(P_NS, 'txBody')[0];
      if (!textBody) continue;

      if (placeholderType === 'title' || placeholderType === 'ctrTitle') {
        if (!slideTitle) slideTitle = paragraphText(textBody, A_NS);
        continue;
      }
      if (['sldNum', 'dt', 'ftr', 'hdr'].includes(placeholderType)) continue;
      bodyShapes.push(textBody);
    }

    if (slideTitle && !firstTitle) firstTitle = slideTitle;
    // Slide titles become materi; untitled slides fall back to the set's default topic.
    const topic = slideTitle || null;
    let added = 0;

    for (const textBody of bodyShapes) {
      for (const paragraph of slideParagraphs(textBody, A_NS)) {
        let raw = paragraphText(paragraph, A_NS);
        if (!raw) continue;
        const pPr = directChildren(paragraph, A_NS, 'pPr')[0] || null;
        const hasAutoBullet = pPr && (
          pPr.getElementsByTagNameNS(A_NS, 'buChar').length > 0
          || pPr.getElementsByTagNameNS(A_NS, 'buAutoNum').length > 0
          || pPr.getElementsByTagNameNS(A_NS, 'buBlip').length > 0
        );
        const bulletOff = pPr && pPr.getElementsByTagNameNS(A_NS, 'buNone').length > 0;
        const level = pPr ? attributeNS(pPr, 'lvl', A_NS) : '';
        let kind = (hasAutoBullet || (!bulletOff && level !== '')) ? 'bullet' : 'paragraph';
        if (/^[•●▪◦‣∙·–—-]\s+/.test(raw)) {
          kind = 'bullet';
          raw = stripBulletMarker(raw);
        }
        const text = normalizeText(raw);
        if (!text) continue;
        blocks.push({
          id: '',
          kind,
          text,
          page: null,
          slide: entry.number,
          section: topic,
          materi: topic,
          defaultSelected: true,
        });
        added += 1;
      }
    }
    if (added === 0) continue;
  }

  if (blocks.length === 0) throw new ExtractError('EMPTY_CONTENT', MESSAGES.emptyPptx);
  blocks.forEach((block, index) => { block.id = `b${index + 1}`; });
  const coreTitle = await readCoreTitle(zip);
  return {
    kind: 'text',
    format: 'pptx',
    blocks,
    defaultTopic: coreTitle || firstTitle || humanizeName(fileName),
  };
}

let pdfjsPromise = null;

function loadPdfJs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import('../vendor/pdfjs/pdf.min.mjs')
      .then((library) => {
        library.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
        return library;
      })
      .catch(() => {
        pdfjsPromise = null;
        throw new ExtractError('LIBRARY', 'Mesin pembaca PDF belum termuat. Muat ulang halaman, lalu coba lagi.');
      });
  }
  return pdfjsPromise;
}

function pdfErrorToExtractError(error) {
  if (error instanceof ExtractError) return error;
  const name = String(error?.name || '');
  const message = String(error?.message || '');
  if (name === 'PasswordException' || /password/i.test(message)) {
    return new ExtractError('ENCRYPTED', MESSAGES.lockedPdf);
  }
  return new ExtractError('CORRUPT', MESSAGES.corruptPdf);
}

function linesFromTextContent(content) {
  const lines = [];
  let line = '';
  for (const part of content.items || []) {
    if (typeof part?.str !== 'string') continue;
    const chunk = part.str.replace(/\u00a0/g, ' ');
    if (chunk) {
      if (line && !/\s$/.test(line) && !/^[\s,.;:!?)\]}%]/.test(chunk)) line += ' ';
      line += chunk;
    }
    if (part.hasEOL) {
      if (line.trim()) lines.push(line);
      line = '';
    }
  }
  if (line.trim()) lines.push(line);
  return lines.flatMap((value) => value.split(/\r?\n/));
}

async function extractPdf(buffer, fileName) {
  const pdfjs = await loadPdfJs();
  let loadingTask = null;
  let doc = null;
  try {
    loadingTask = pdfjs.getDocument({
      data: new Uint8Array(buffer),
      isEvalSupported: false,
      useWorkerFetch: false,
      disableFontFace: true,
      useSystemFonts: false,
    });
    doc = await loadingTask.promise;
  } catch (error) {
    try { await loadingTask?.destroy(); } catch { /* ignore */ }
    throw pdfErrorToExtractError(error);
  }

  try {
    let docTitle = '';
    try {
      const metadata = await doc.getMetadata();
      docTitle = normalizeText(metadata?.info?.Title || '');
    } catch {
      docTitle = '';
    }

    const draftBlocks = [];
    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
      const page = await doc.getPage(pageNumber);
      let content;
      try {
        content = await page.getTextContent();
      } finally {
        page.cleanup();
      }
      for (const rawLine of linesFromTextContent(content)) {
        const text = normalizeText(rawLine);
        if (!text) continue;
        const bulletMatch = /^(?:[•●▪◦‣∙·–—-]|\d{1,3}[.)]|[a-zA-Z][.)])\s+(.+)$/.exec(text);
        if (bulletMatch) {
          const clean = normalizeText(bulletMatch[1]);
          if (!clean) continue;
          draftBlocks.push({
            kind: 'bullet',
            text: clean,
            page: pageNumber,
            slide: null,
            section: null,
            materi: null,
            defaultSelected: true,
          });
        } else {
          // Only bullet/numbered lines become items by default; other lines stay optional.
          draftBlocks.push({
            kind: 'paragraph',
            text,
            page: pageNumber,
            slide: null,
            section: null,
            materi: null,
            defaultSelected: false,
          });
        }
      }
    }

    if (draftBlocks.length === 0) throw new ExtractError('SCANNED_PDF', MESSAGES.scannedPdf);
    const blocks = draftBlocks.map((block, index) => ({ id: `b${index + 1}`, ...block }));
    return {
      kind: 'text',
      format: 'pdf',
      blocks,
      defaultTopic: docTitle || humanizeName(fileName),
      pageCount: doc.numPages,
    };
  } finally {
    try { await doc.destroy(); } catch { /* ignore */ }
  }
}

/**
 * Extracts a supported File entirely in the browser. Throws ExtractError with a
 * user-facing Indonesian message; callers handle failures per file.
 */
export async function extractFile(file) {
  const validation = validateFileDescriptor(file);
  if (!validation.ok) throw new ExtractError(validation.code, validation.message);
  const buffer = await file.arrayBuffer();
  if (buffer.byteLength === 0) throw new ExtractError('EMPTY', MESSAGES.empty);
  try {
    switch (validation.ext) {
      case 'xlsx':
      case 'xls':
        return extractSpreadsheet(buffer);
      case 'docx':
        return extractDocx(buffer, file.name);
      case 'pptx':
        return extractPptx(buffer, file.name);
      case 'pdf':
        return extractPdf(buffer, file.name);
      default:
        throw new ExtractError('UNSUPPORTED', MESSAGES.unsupported);
    }
  } catch (error) {
    if (error instanceof ExtractError) throw error;
    throw new ExtractError('CORRUPT', 'Berkas tidak bisa dibaca. Coba simpan ulang dari aplikasi asalnya, lalu masukkan lagi.');
  }
}

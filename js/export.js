import { groupItemsByMateri, computeCounts, normalizeText } from './normalize.js';
import { formatDateTime, slugify } from './utils.js';

function metaLine(item, { includeRepeat = true } = {}) {
  const parts = [];
  if (item.level) parts.push(`Level: ${item.level}`);
  if (item.bentuk) parts.push(`Bentuk: ${item.bentuk}`);
  if (item.nomor) parts.push(`Nomor: ${item.nomor}`);
  if (item.sumber) parts.push(`Sumber: ${item.sumber}`);
  if (includeRepeat && item.status === 'repeat') parts.push('Perlu diulang');
  return parts.join(' · ');
}

function checklistLabel(item) {
  return normalizeText(item.deskripsi) || normalizeText(item.materi) || 'Butir tanpa deskripsi';
}

export function buildMarkdown(items, meta = {}) {
  const title = meta.title || 'Materi Ujian';
  const counts = computeCounts(items);
  const exportedAt = meta.exportedAt instanceof Date ? meta.exportedAt : new Date();
  const lines = [
    `# Checklist Belajar — ${title}`,
    '',
    `> Diekspor dari Recall pada ${formatDateTime(exportedAt)} · ${counts.done}/${counts.total} butir dikuasai${counts.repeat ? ` · ${counts.repeat} perlu diulang` : ''}`,
    '',
  ];
  for (const group of groupItemsByMateri(items)) {
    lines.push(`## ${group.materi || 'Tanpa materi'}`, '');
    for (const item of group.items) {
      const checked = item.status === 'done' ? 'x' : ' ';
      lines.push(`- [${checked}] **${checklistLabel(item)}**`);
      const info = metaLine(item);
      if (info) lines.push(`  - ${info}`);
    }
    lines.push('');
  }
  return `${lines.join('\n').trimEnd()}\n`;
}

export function buildJSON(items, meta = {}) {
  const counts = computeCounts(items);
  const exportedAt = meta.exportedAt instanceof Date ? meta.exportedAt : new Date();
  return {
    app: 'Recall',
    version: '0.1.0',
    exportedAt: exportedAt.toISOString(),
    set: {
      title: meta.title || 'Materi Ujian',
      hash: meta.hash || null,
      total: counts.total,
      done: counts.done,
      repeat: counts.repeat,
      todo: counts.todo,
    },
    items: (items || []).map((item) => ({
      id: item.id,
      materi: item.materi ?? null,
      deskripsi: item.deskripsi ?? null,
      level: item.level ?? null,
      bentuk: item.bentuk ?? null,
      nomor: item.nomor ?? null,
      sumber: item.sumber ?? null,
      status: item.status || 'todo',
    })),
  };
}

export function exportFilename(extension, title = '', date = new Date()) {
  const stamp = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
  const base = slugify(title, 'checklist').slice(0, 28);
  return `recall-${base}-${stamp}.${extension}`;
}

export function downloadText(filename, text, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.hidden = true;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

/**
 * Builds the print-only checklist sheet with safe DOM methods. The screen app hides
 * this section; @media print shows only it.
 */
export function renderPrintSheet(container, items, meta = {}) {
  container.replaceChildren();
  const exportedAt = meta.exportedAt instanceof Date ? meta.exportedAt : new Date();
  const counts = computeCounts(items);

  const header = el('header', 'print-head');
  const brand = el('div', 'print-brand');
  brand.append(el('span', 'print-mark', 'R'), el('span', 'print-brand-name', 'Recall'));
  header.append(brand, el('span', 'print-kicker', 'Checklist Belajar'));

  const title = el('h1', 'print-title', meta.title || 'Materi Ujian');
  const summary = el(
    'p',
    'print-summary',
    `${formatDateTime(exportedAt)} · ${counts.done} dari ${counts.total} butir dikuasai · ${counts.repeat} perlu diulang`,
  );
  container.append(header, title, summary);

  for (const group of groupItemsByMateri(items)) {
    const section = el('section', 'print-group');
    const head = el('div', 'print-group-head');
    const doneInGroup = group.items.filter((item) => item.status === 'done').length;
    head.append(
      el('h2', 'print-group-title', group.materi || 'Tanpa materi'),
      el('span', 'print-group-count', `${doneInGroup}/${group.items.length}`),
    );
    section.append(head);

    for (const item of group.items) {
      const row = el('div', `print-row${item.status === 'done' ? ' is-done' : ''}${item.status === 'repeat' ? ' is-repeat' : ''}`);
      const boxClass = `print-box${item.status === 'done' ? ' is-done' : ''}${item.status === 'repeat' ? ' is-repeat' : ''}`;
      const box = el('span', boxClass, item.status === 'done' ? '✓' : '');
      box.setAttribute('aria-hidden', 'true');
      const body = el('div', 'print-row-body');
      const label = el('p', 'print-row-label', checklistLabel(item));
      const info = el('p', 'print-row-meta', metaLine(item, { includeRepeat: false }) || '');
      body.append(label);
      if (item.status === 'repeat') {
        const warn = el('span', 'print-repeat', 'Perlu diulang');
        body.append(warn);
      }
      if (info.textContent) body.append(info);
      row.append(box, body);
      section.append(row);
    }
    container.append(section);
  }
}

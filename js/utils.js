const HTML_ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

export function extOf(name) {
  const match = /\.([a-z0-9]+)$/i.exec(String(name ?? '').trim());
  return match ? match[1].toLowerCase() : '';
}

export function humanizeName(name) {
  const base = String(name ?? '').replace(/\.[a-z0-9]+$/i, '');
  const cleaned = base.replace(/[_]+/g, ' ').replace(/\s*[-–—]\s*/g, ' – ').replace(/\s+/g, ' ').trim();
  return cleaned || 'Materi tanpa judul';
}

export function formatBytes(bytes) {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value <= 0) return '0 B';
  if (value < 1024) return `${Math.round(value)} B`;
  const units = ['KB', 'MB', 'GB'];
  let size = value / 1024;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  const formatted = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(size);
  return `${formatted} ${units[unit]}`;
}

export function formatNumber(value) {
  return new Intl.NumberFormat('id-ID').format(Number(value) || 0);
}

export function formatDateTime(date = new Date()) {
  try {
    return new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeStyle: 'short' }).format(date);
  } catch {
    return date.toISOString();
  }
}

export function slugify(value, fallback = 'materi') {
  const slug = String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || fallback;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function debounce(fn, wait = 150) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

export function icon(name, extraClass = '') {
  const safe = String(name).replace(/[^a-z-]/g, '');
  const cls = extraClass ? `icon ${extraClass}` : 'icon';
  return `<svg class="${cls}" aria-hidden="true" focusable="false"><use href="#i-${safe}"></use></svg>`;
}

export function iconButton(iconName, label, attrs = '') {
  return `<button class="icon-btn" type="button" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}" ${attrs}>${icon(iconName)}</button>`;
}

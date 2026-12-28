import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml, extOf, formatBytes, humanizeName, slugify } from '../js/utils.js';
import { hashSetKey, setStorageKey } from '../js/store.js';
import { buildJSON, buildMarkdown, exportFilename } from '../js/export.js';

test('escapeHtml escapes markup from file names and content', () => {
  assert.equal(escapeHtml(`<img src=x onerror="alert('x')">&`), '&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt;&amp;');
  assert.equal(escapeHtml(null), '');
});

test('file helpers normalize extensions and display names', () => {
  assert.equal(extOf('Kisi-Kisi.XLSX'), 'xlsx');
  assert.equal(extOf('no-extension'), '');
  assert.equal(humanizeName('kisi-kisi_biologi-kelas-XI.xlsx'), 'kisi – kisi biologi – kelas – XI');
  assert.equal(slugify('Biologi: Sistem Pernapasan!'), 'biologi-sistem-pernapasan');
  assert.equal(slugify('***'), 'materi');
});

test('formatBytes uses Indonesian decimal formatting', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(1024), '1 KB');
  assert.equal(formatBytes(48210), '47,1 KB');
  assert.equal(formatBytes(25 * 1024 * 1024), '25 MB');
});

test('hash key is deterministic, order independent, and differs by name or size', () => {
  const a = hashSetKey([{ name: 'a.pdf', size: 10 }, { name: 'b.docx', size: 20 }]);
  const b = hashSetKey([{ name: 'b.docx', size: 20 }, { name: 'a.pdf', size: 10 }]);
  const c = hashSetKey([{ name: 'a.pdf', size: 11 }, { name: 'b.docx', size: 20 }]);
  assert.match(a, /^[0-9a-f]{8}$/);
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.equal(setStorageKey('abcd1234'), 'recall:set:abcd1234');
});

test('Markdown export is a grouped checklist with statuses and metadata', () => {
  const items = [
    { id: '1', materi: 'Aljabar', deskripsi: 'Menentukan akar', level: 'C3', bentuk: 'Pilihan ganda', nomor: '1', sumber: 'kisi.xlsx', status: 'done' },
    { id: '2', materi: 'Aljabar', deskripsi: 'Menyusun model', level: 'C4', bentuk: 'Uraian', nomor: '2', sumber: 'kisi.xlsx', status: 'repeat' },
    { id: '3', materi: null, deskripsi: null, level: null, bentuk: null, nomor: null, sumber: null, status: 'todo' },
  ];
  const md = buildMarkdown(items, { title: 'Matematika', exportedAt: new Date('2026-12-27T10:00:00Z') });
  assert.match(md, /^# Checklist Belajar — Matematika/);
  assert.match(md, /## Aljabar/);
  assert.match(md, /- \[x\] \*\*Menentukan akar\*\*/);
  assert.match(md, /- \[ \] \*\*Menyusun model\*\*/);
  assert.match(md, /Perlu diulang/);
  assert.match(md, /## Tanpa materi/);
  assert.match(md, /- \[ \] \*\*Butir tanpa deskripsi\*\*/);
  assert.match(md, /1\/3 butir dikuasai/);
});

test('JSON export includes the stable data model and counts', () => {
  const items = [
    { id: 'f1-r2', materi: 'Aljabar', deskripsi: 'Akar', level: 'C3', bentuk: 'Pilihan ganda', nomor: '1', sumber: 'kisi.xlsx', status: 'repeat' },
  ];
  const payload = buildJSON(items, { title: 'Matematika', hash: 'abcd1234', exportedAt: new Date('2026-12-27T10:00:00Z') });
  assert.equal(payload.app, 'Recall');
  assert.equal(payload.version, '0.1.0');
  assert.equal(payload.set.hash, 'abcd1234');
  assert.deepEqual(payload.set, {
    title: 'Matematika', hash: 'abcd1234', total: 1, done: 0, repeat: 1, todo: 0,
  });
  assert.deepEqual(payload.items[0], {
    id: 'f1-r2', materi: 'Aljabar', deskripsi: 'Akar', level: 'C3', bentuk: 'Pilihan ganda', nomor: '1', sumber: 'kisi.xlsx', status: 'repeat',
  });
});

test('export filenames are safe and dated', () => {
  const name = exportFilename('md', 'Biologi: Sistem Pernapasan!', new Date(2026, 11, 27));
  assert.equal(name, 'recall-biologi-sistem-pernapasan-2026-12-27.md');
});

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';

/* ============================================================================
 * SIMULASI TKA - SDN JOGOSARI I PANDAAN (SATU KESATUAN UTUH)
 * ----------------------------------------------------------------------------
 * File ini siap disalin/diunggah langsung ke: src/App.jsx (Vite + React)
 * Fitur Utama:
 *  1. Halaman Ujian Siswa (Chromebook & HP) - bersih tanpa tautan Portal Guru
 *     & tanpa tampilan Token. Token disampaikan langsung oleh guru.
 *  2. Mode Fokus Jujur (Smart Proctoring): deteksi tab baru, pindah aplikasi,
 *     blur jendela, klik kanan, copy/cut/paste, cooldown anti-duplikat,
 *     opsi 3x/5x Auto-Selesai, Catat Saja, atau Nonaktif.
 *  3. Unggah Gambar Langsung ke Supabase Storage (bucket: tka-images)
 *     dengan kompresi otomatis (JPEG) agar ringan diakses 200+ siswa serentak.
 *     (Tersedia fallback lokal otomatis jika Supabase belum dikonfigurasi.)
 *  4. Tambah/Hapus Pilihan Jawaban Dinamis (2 s.d. 8 opsi: A-H) untuk
 *     Pilihan Ganda (PG) dan PG Kompleks (skor parsial), lengkap dengan
 *     penyesuaian kunci jawaban otomatis saat opsi dihapus.
 *  5. Import Soal CSV Tangguh (RFC 4180): auto-deteksi koma/titik-koma/tab,
 *     hapus BOM Excel, aman terhadap Enter & tanda kutip di dalam sel,
 *     ID unik anti-timpa, pratinjau & laporan baris yang dilewati, + Template CSV.
 *  6. Portal Guru & Admin terpisah (TEACHER_PASSWORD & ADMIN_PASSWORD):
 *     - Rekap Nilai real-time (auto-refresh 10 detik), filter 6A-6D,
 *       mode Per Kelas / Gabungan, statistik, Export Excel (.xls) & CSV (.csv).
 *     - Paket & Bank Soal (CRUD penuh + Import CSV + Unggah Gambar).
 *     - Analisis Butir Soal (CTT): Tingkat Kesukaran (P), Daya Pembeda (D),
 *       dan distribusi pengecoh dinamis (A-H).
 *     - Pengaturan & SQL Setup Supabase + Uji Koneksi.
 *
 * CARA MEMBUKA PORTAL GURU (tersembunyi dari layar siswa):
 *  - Tambahkan #guru atau ?portal=guru di akhir alamat web
 *  - ATAU tekan Ctrl + Shift + G di keyboard (Chromebook/Laptop)
 *  - ATAU ketuk/klik badge nama sekolah 5 kali cepat (di HP/Tablet)
 * ========================================================================== */

const env = (typeof import.meta !== 'undefined' && import.meta.env) ? import.meta.env : {};

const CONFIG = {
  SCHOOL_NAME: 'SDN Jogosari I Pandaan',
  APP_TITLE: 'Simulasi TKA',
  // GANTI 4 NILAI DI BAWAH (atau atur di Vercel Environment Variables dengan prefix VITE_)
  SUPABASE_URL: env.VITE_SUPABASE_URL || 'https://dcrslhcaqatmxbbuptyv.supabase.co/rest/v1/',
  SUPABASE_ANON_KEY: env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_dFVSCfi2KIbG9N-IP_UDNg_JNLmD3TI',
  SUPABASE_BUCKET: env.VITE_SUPABASE_BUCKET || 'tka-images',
  TEACHER_PASSWORD: env.VITE_TEACHER_PASSWORD || 'guru123',
  ADMIN_PASSWORD: env.VITE_ADMIN_PASSWORD || 'admin123',

  TABLES: {
    packages: 'tka_packages',
    questions: 'tka_questions',
    results: 'tka_results',
  },
  CLASSES: ['6A', '6B', '6C', '6D'],
  AUTO_REFRESH_MS: 10000,
  PROCTOR_COOLDOWN_MS: 2500,
};

const STORAGE_KEYS = {
  packages: 'tka_jogosari_packages_v2',
  questions: 'tka_jogosari_questions_v2',
  results: 'tka_jogosari_results_v2',
};

const PROCTOR_MODES = [
  { value: 'strict_3', label: '3x Pelanggaran → Auto-Selesai', limit: 3 },
  { value: 'strict_5', label: '5x Pelanggaran → Auto-Selesai', limit: 5 },
  { value: 'log_only', label: 'Catat Saja (Tanpa Auto-Selesai)', limit: Infinity },
  { value: 'off', label: 'Nonaktif', limit: Infinity },
];

const SUPABASE_SETUP_SQL = `-- Jalankan skrip ini satu kali di Supabase SQL Editor
create table if not exists public.tka_packages (
  id text primary key,
  title text not null,
  subject text default '',
  duration_minutes integer not null default 60,
  token text not null default '',
  proctor_mode text not null default 'strict_3',
  is_active boolean not null default true,
  shuffle_questions boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tka_questions (
  id text primary key,
  package_id text not null references public.tka_packages(id) on delete cascade,
  order_index integer not null default 0,
  question_type text not null default 'pg',
  passage text default '',
  passage_image text default '',
  question_text text not null,
  question_image text default '',
  options jsonb not null default '[]'::jsonb,
  correct_answer text default '',
  correct_answers jsonb not null default '[]'::jsonb,
  explanation text default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_tka_questions_pkg on public.tka_questions(package_id, order_index);

create table if not exists public.tka_results (
  id text primary key,
  package_id text not null,
  package_title text default '',
  student_name text not null,
  student_class text not null,
  birth_date text default '',
  submitted_at timestamptz not null default now(),
  score numeric not null default 0,
  correct_count numeric not null default 0,
  total_questions integer not null default 0,
  violation_count integer not null default 0,
  proctor_status text default 'Aman',
  score_status text default 'Terkirim',
  proctor_logs jsonb not null default '[]'::jsonb,
  answers jsonb not null default '{}'::jsonb
);

create index if not exists idx_tka_results_pkg on public.tka_results(package_id, student_class);

-- Aktifkan RLS & izin operasional (gunakan HTTPS + sandi guru/admin yang kuat)
alter table public.tka_packages enable row level security;
alter table public.tka_questions enable row level security;
alter table public.tka_results enable row level security;

drop policy if exists "tka_packages_all" on public.tka_packages;
create policy "tka_packages_all" on public.tka_packages for all using (true) with check (true);

drop policy if exists "tka_questions_all" on public.tka_questions;
create policy "tka_questions_all" on public.tka_questions for all using (true) with check (true);

drop policy if exists "tka_results_all" on public.tka_results;
create policy "tka_results_all" on public.tka_results for all using (true) with check (true);

-- Storage bucket untuk unggah gambar soal & wacana (maks. 1 MB setelah kompresi)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tka-images', 'tka-images', true, 1048576, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = true,
  file_size_limit = 1048576,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "Public read tka-images" on storage.objects;
create policy "Public read tka-images" on storage.objects for select using (bucket_id = 'tka-images');

drop policy if exists "Allow upload tka-images" on storage.objects;
create policy "Allow upload tka-images" on storage.objects for insert with check (bucket_id = 'tka-images');`;

/* ============================================================================
 * HELPER UMUM, KEAMANAN, DAN FORMATTING
 * ========================================================================== */

const isSupabaseConfigured = () => {
  const url = String(CONFIG.SUPABASE_URL || '').trim();
  const key = String(CONFIG.SUPABASE_ANON_KEY || '').trim();
  return (
    url.startsWith('https://') &&
    !url.includes('ISI-PROJECT-ID') &&
    key.length > 15 &&
    !key.includes('ISI-SUPABASE')
  );
};

const safeNum = (val, fallback = 0) => {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
};

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatDateTimeID = (iso) => {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
};

const formatTimer = (seconds) => {
  const s = Math.max(0, Math.floor(safeNum(seconds, 0)));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
};

const makeUniqueId = (prefix = 'id', index = 0) => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 8)}`;
};

const makeUniqueQuestionId = (index = 0) => makeUniqueId('q', index);

const toOptionLabel = (index) => String.fromCharCode(65 + index);

const toOptionIndex = (label) => {
  const clean = String(label || '').trim().toUpperCase();
  return /^[A-Z]$/.test(clean) ? clean.charCodeAt(0) - 65 : -1;
};

function remapKeyAfterRemove(key, removedIndex) {
  const idx = toOptionIndex(key);
  if (idx === -1 || idx === removedIndex) return '';
  return toOptionLabel(idx > removedIndex ? idx - 1 : idx);
}

function remapMultipleKeysAfterRemove(keys, removedIndex) {
  return (Array.isArray(keys) ? keys : [])
    .map((k) => remapKeyAfterRemove(k, removedIndex))
    .filter(Boolean)
    .sort();
}

function validateQuestionOptions({ options, isMultiple, correctAnswer, correctAnswers }) {
  const cleanOptions = (Array.isArray(options) ? options : []).map((o) => String(o ?? '').trim());
  if (cleanOptions.length < 2) {
    return 'Minimal harus terdapat 2 pilihan jawaban.';
  }
  const emptyIndex = cleanOptions.findIndex((o) => o === '');
  if (emptyIndex !== -1) {
    return `Pilihan ${toOptionLabel(emptyIndex)} masih kosong.`;
  }
  if (isMultiple) {
    const validKeys = (Array.isArray(correctAnswers) ? correctAnswers : []).filter((k) => {
      const idx = toOptionIndex(k);
      return idx >= 0 && idx < cleanOptions.length;
    });
    if (validKeys.length === 0) {
      return 'Pilih minimal 1 kunci jawaban untuk soal PG Kompleks.';
    }
  } else {
    const idx = toOptionIndex(correctAnswer);
    if (idx < 0 || idx >= cleanOptions.length) {
      return 'Pilih 1 kunci jawaban sesuai pilihan yang tersedia.';
    }
  }
  return '';
}

function normalizeQuestion(q, idx = 0) {
  let opts = q?.options;
  if (typeof opts === 'string') {
    try {
      opts = JSON.parse(opts);
    } catch {
      opts = [];
    }
  }
  if (!Array.isArray(opts)) {
    // Mendukung jika data lama menyimpan objek { A: '...', B: '...' }
    if (opts && typeof opts === 'object') {
      const keys = Object.keys(opts).sort();
      opts = keys.map((k) => String(opts[k] ?? ''));
    } else {
      opts = [];
    }
  }
  const cleanOptions = opts.map((o) => (typeof o === 'object' && o !== null ? String(o.text ?? o.label ?? '') : String(o ?? '')));

  let correctArr = q?.correct_answers ?? q?.correctAnswers ?? [];
  if (typeof correctArr === 'string') {
    try {
      correctArr = JSON.parse(correctArr);
    } catch {
      correctArr = correctArr.split(/[,;|/\s]+/).filter(Boolean);
    }
  }
  const isMultiple = String(q?.question_type ?? q?.type ?? 'pg').toLowerCase() === 'pg_kompleks';
  const normalizedSingle = String(q?.correct_answer ?? q?.correctAnswer ?? '').trim().toUpperCase();
  const normalizedMultiple = Array.isArray(correctArr)
    ? [...new Set(correctArr.map((k) => String(k || '').trim().toUpperCase()).filter((k) => /^[A-H]$/.test(k)))].sort()
    : [];

  return {
    id: String(q?.id || makeUniqueQuestionId(idx)),
    package_id: String(q?.package_id || ''),
    order_index: safeNum(q?.order_index, idx),
    question_type: isMultiple ? 'pg_kompleks' : 'pg',
    passage: String(q?.passage || ''),
    passage_image: String(q?.passage_image || ''),
    question_text: String(q?.question_text || q?.question || ''),
    question_image: String(q?.question_image || q?.image_url || ''),
    options: cleanOptions.length >= 2 ? cleanOptions : ['', '', '', ''],
    correct_answer: normalizedSingle,
    correct_answers: normalizedMultiple.length > 0 ? normalizedMultiple : (isMultiple && normalizedSingle ? [normalizedSingle] : []),
    explanation: String(q?.explanation || ''),
  };
}

function getProctorConfig(mode) {
  return PROCTOR_MODES.find((m) => m.value === mode) || PROCTOR_MODES[0];
}

function computeQuestionScoreRatio(question, studentSelection) {
  const isMultiple = question.question_type === 'pg_kompleks';
  if (!isMultiple) {
    const selected = Array.isArray(studentSelection) ? String(studentSelection[0] || '') : String(studentSelection || '');
    return selected.toUpperCase() === String(question.correct_answer || '').toUpperCase() && selected !== '' ? 1 : 0;
  }
  const keys = new Set((question.correct_answers || []).map((k) => String(k).toUpperCase()));
  if (keys.size === 0) return 0;
  const chosenArr = Array.isArray(studentSelection)
    ? studentSelection
    : studentSelection
      ? [studentSelection]
      : [];
  const chosen = new Set(chosenArr.map((k) => String(k).toUpperCase()));
  let right = 0;
  let wrong = 0;
  chosen.forEach((k) => {
    if (keys.has(k)) right += 1;
    else wrong += 1;
  });
  return Math.max(0, (right - wrong) / keys.size);
}

/* ============================================================================
 * REST CLIENT SUPABASE (BEBAS DEPENDENSI & SUPPORT sb_publishable_ + eyJ...)
 * ========================================================================== */

function buildSupabaseHeaders(extra = {}) {
  const cleanKey = String(CONFIG.SUPABASE_ANON_KEY || '').trim();
  const headers = {
    apikey: cleanKey,
    ...extra,
  };
  // Kunci JWT lama (eyJ...) membutuhkan header Authorization Bearer
  if (cleanKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${cleanKey}`;
  }
  return headers;
}

const sbBaseUrl = () => String(CONFIG.SUPABASE_URL || '').replace(/\/+$/, '');

async function sbRequest(path, { method = 'GET', body, headers = {} } = {}) {
  const url = `${sbBaseUrl()}/rest/v1/${path}`;
  const reqHeaders = buildSupabaseHeaders({
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...headers,
  });
  const res = await fetch(url, {
    method,
    headers: reqHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Supabase (${res.status}): ${errText || res.statusText}`);
  }
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/* Local storage helpers (dipakai bila Supabase belum dikonfigurasi) */
function readLocal(key, fallback = []) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (err) {
    console.warn('Gagal menyimpan ke localStorage:', err);
  }
}

/* Data API Wrapper */
const db = {
  async listPackages() {
    if (!isSupabaseConfigured()) {
      return readLocal(STORAGE_KEYS.packages, []);
    }
    const rows = await sbRequest(`${CONFIG.TABLES.packages}?select=*&order=created_at.desc`);
    return Array.isArray(rows) ? rows : [];
  },
  async upsertPackage(pkg) {
    const payload = { ...pkg, updated_at: new Date().toISOString() };
    if (!isSupabaseConfigured()) {
      const list = readLocal(STORAGE_KEYS.packages, []);
      const idx = list.findIndex((p) => p.id === payload.id);
      if (idx >= 0) list[idx] = { ...list[idx], ...payload };
      else list.unshift({ ...payload, created_at: new Date().toISOString() });
      writeLocal(STORAGE_KEYS.packages, list);
      return payload;
    }
    const rows = await sbRequest(`${CONFIG.TABLES.packages}?on_conflict=id`, {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: payload,
    });
    return Array.isArray(rows) && rows[0] ? rows[0] : payload;
  },
  async deletePackage(id) {
    if (!isSupabaseConfigured()) {
      writeLocal(STORAGE_KEYS.packages, readLocal(STORAGE_KEYS.packages, []).filter((p) => p.id !== id));
      writeLocal(STORAGE_KEYS.questions, readLocal(STORAGE_KEYS.questions, []).filter((q) => q.package_id !== id));
      return;
    }
    await sbRequest(`${CONFIG.TABLES.packages}?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  async listQuestions(packageId) {
    if (!isSupabaseConfigured()) {
      const all = readLocal(STORAGE_KEYS.questions, []);
      const filtered = packageId ? all.filter((q) => q.package_id === packageId) : all;
      return filtered.sort((a, b) => safeNum(a.order_index) - safeNum(b.order_index)).map(normalizeQuestion);
    }
    const filter = packageId ? `package_id=eq.${encodeURIComponent(packageId)}&` : '';
    const rows = await sbRequest(`${CONFIG.TABLES.questions}?${filter}select=*&order=order_index.asc`);
    return (Array.isArray(rows) ? rows : []).map(normalizeQuestion);
  },
  async upsertQuestion(question) {
    const clean = normalizeQuestion(question);
    const payload = {
      id: clean.id,
      package_id: clean.package_id,
      order_index: safeNum(clean.order_index, 0),
      question_type: clean.question_type,
      passage: clean.passage,
      passage_image: clean.passage_image,
      question_text: clean.question_text,
      question_image: clean.question_image,
      options: clean.options,
      correct_answer: clean.question_type === 'pg_kompleks' ? '' : clean.correct_answer,
      correct_answers: clean.question_type === 'pg_kompleks' ? clean.correct_answers : [],
      explanation: clean.explanation,
    };
    if (!isSupabaseConfigured()) {
      const list = readLocal(STORAGE_KEYS.questions, []);
      const idx = list.findIndex((q) => q.id === payload.id);
      if (idx >= 0) list[idx] = payload;
      else list.push(payload);
      writeLocal(STORAGE_KEYS.questions, list);
      return clean;
    }
    await sbRequest(`${CONFIG.TABLES.questions}?on_conflict=id`, {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: payload,
    });
    return clean;
  },
  async insertQuestionsBatch(questions, replacePackageId = null) {
    const normalized = questions.map((q, i) => {
      const c = normalizeQuestion(q, i);
      return {
        id: c.id,
        package_id: c.package_id,
        order_index: safeNum(c.order_index, i),
        question_type: c.question_type,
        passage: c.passage,
        passage_image: c.passage_image,
        question_text: c.question_text,
        question_image: c.question_image,
        options: c.options,
        correct_answer: c.question_type === 'pg_kompleks' ? '' : c.correct_answer,
        correct_answers: c.question_type === 'pg_kompleks' ? c.correct_answers : [],
        explanation: c.explanation,
      };
    });
    if (!isSupabaseConfigured()) {
      let list = readLocal(STORAGE_KEYS.questions, []);
      if (replacePackageId) list = list.filter((q) => q.package_id !== replacePackageId);
      writeLocal(STORAGE_KEYS.questions, [...list, ...normalized]);
      return normalized.length;
    }
    if (replacePackageId) {
      await sbRequest(`${CONFIG.TABLES.questions}?package_id=eq.${encodeURIComponent(replacePackageId)}`, {
        method: 'DELETE',
      });
    }
    // Kirim per batch 50 soal agar aman dari batas ukuran request
    const chunkSize = 50;
    for (let i = 0; i < normalized.length; i += chunkSize) {
      const chunk = normalized.slice(i, i + chunkSize);
      await sbRequest(`${CONFIG.TABLES.questions}?on_conflict=id`, {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates' },
        body: chunk,
      });
    }
    return normalized.length;
  },
  async deleteQuestion(id) {
    if (!isSupabaseConfigured()) {
      writeLocal(STORAGE_KEYS.questions, readLocal(STORAGE_KEYS.questions, []).filter((q) => q.id !== id));
      return;
    }
    await sbRequest(`${CONFIG.TABLES.questions}?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  async listResults(packageId = '') {
    if (!isSupabaseConfigured()) {
      const all = readLocal(STORAGE_KEYS.results, []);
      return packageId ? all.filter((r) => r.package_id === packageId) : all;
    }
    const filter = packageId ? `package_id=eq.${encodeURIComponent(packageId)}&` : '';
    const rows = await sbRequest(`${CONFIG.TABLES.results}?${filter}select=*&order=submitted_at.desc&limit=1000`);
    return Array.isArray(rows) ? rows : [];
  },
  async insertResult(result) {
    if (!isSupabaseConfigured()) {
      const list = readLocal(STORAGE_KEYS.results, []);
      list.unshift(result);
      writeLocal(STORAGE_KEYS.results, list);
      return result;
    }
    const rows = await sbRequest(`${CONFIG.TABLES.results}`, {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: result,
    });
    return Array.isArray(rows) && rows[0] ? rows[0] : result;
  },
  async deleteResult(id) {
    if (!isSupabaseConfigured()) {
      writeLocal(STORAGE_KEYS.results, readLocal(STORAGE_KEYS.results, []).filter((r) => r.id !== id));
      return;
    }
    await sbRequest(`${CONFIG.TABLES.results}?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  async clearResultsByPackage(packageId) {
    if (!isSupabaseConfigured()) {
      writeLocal(STORAGE_KEYS.results, readLocal(STORAGE_KEYS.results, []).filter((r) => r.package_id !== packageId));
      return;
    }
    await sbRequest(`${CONFIG.TABLES.results}?package_id=eq.${encodeURIComponent(packageId)}`, { method: 'DELETE' });
  },
};

/* ============================================================================
 * PERBAIKAN #1: KOMPRESI & UNGGAH GAMBAR LANGSUNG KE SUPABASE STORAGE
 * ========================================================================== */

function compressImageToBlob(file, maxWidth = 960, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File bukan gambar yang valid.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / Math.max(1, img.width));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Browser tidak mendukung kompresi gambar.'));
          return;
        }
        // Latar putih agar PNG transparan tidak menjadi hitam saat dikonversi ke JPEG
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => {
            if (!blob) reject(new Error('Gagal mengompresi gambar.'));
            else resolve(blob);
          },
          'image/jpeg',
          quality
        );
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal mengonversi gambar lokal.'));
    reader.readAsDataURL(blob);
  });
}

async function uploadImageAsset(file) {
  if (!file || !file.type || !file.type.startsWith('image/')) {
    throw new Error('Pilih file gambar berformat JPG, PNG, atau WebP.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Ukuran file terlalu besar (maksimal 5 MB sebelum kompresi).');
  }

  if (!isSupabaseConfigured()) {
    const blob = await compressImageToBlob(file, 760, 0.72);
    const dataUrl = await blobToDataUrl(blob);
    return { url: dataUrl, mode: 'local', sizeKb: Math.round(blob.size / 1024) };
  }

  const blob = await compressImageToBlob(file, 960, 0.78);
  const bucket = CONFIG.SUPABASE_BUCKET;
  const filePath = `soal/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`;
  const endpoint = `${sbBaseUrl()}/storage/v1/object/${bucket}/${filePath}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: buildSupabaseHeaders({ 'Content-Type': 'image/jpeg' }),
    body: blob,
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gagal mengunggah ke Supabase (${res.status}): ${errText || 'Pastikan bucket tka-images & policy sudah dibuat.'}`);
  }
  const publicUrl = `${sbBaseUrl()}/storage/v1/object/public/${bucket}/${filePath}`;
  return { url: publicUrl, mode: 'supabase', sizeKb: Math.round(blob.size / 1024) };
}

/* ============================================================================
 * PERBAIKAN #2: PARSER CSV RFC 4180 TANGGUH & PEMETAAN SOAL FLEKSIBEL
 * ========================================================================== */

function parseCSVRobust(rawText) {
  const text = String(rawText || '').replace(/^\uFEFF/, '').replace(/^[\r\n]+/, '');
  if (!text.trim()) return [];

  // Deteksi pemisah kolom dari baris header di luar tanda kutip
  let commaCount = 0;
  let semiCount = 0;
  let tabCount = 0;
  let inHeaderQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (ch === '"') {
      if (inHeaderQuotes && next === '"') i++;
      else inHeaderQuotes = !inHeaderQuotes;
    } else if (!inHeaderQuotes && (ch === '\n' || ch === '\r')) {
      break;
    } else if (!inHeaderQuotes) {
      if (ch === ',') commaCount++;
      else if (ch === ';') semiCount++;
      else if (ch === '\t') tabCount++;
    }
  }

  let delimiter = ',';
  if (semiCount > commaCount && semiCount >= tabCount) delimiter = ';';
  else if (tabCount > commaCount && tabCount > semiCount) delimiter = '\t';

  const rows = [];
  let currentRow = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"') {
        if (next === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"' && currentField.trim() === '') {
        currentField = '';
        inQuotes = true;
      } else if (ch === delimiter) {
        currentRow.push(currentField);
        currentField = '';
      } else if (ch === '\r' && next === '\n') {
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else {
        currentField += ch;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows.filter((row) => row.some((cell) => String(cell ?? '').trim() !== ''));
}

function normalizeHeaderName(raw) {
  return String(raw || '')
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
}

function parseAnswerKeyList(rawKey, isMultiple) {
  const clean = String(rawKey || '').trim().toUpperCase();
  if (!clean) return [];
  // Izinkan input angka 1-8 sebagai A-H
  const normalizeToken = (t) => {
    const s = t.trim();
    if (/^[A-H]$/.test(s)) return s;
    if (/^[1-8]$/.test(s)) return toOptionLabel(parseInt(s, 10) - 1);
    return '';
  };

  let tokens = clean.split(/[,;|/\s]+/).filter(Boolean);
  if (tokens.length === 1 && tokens[0].length > 1 && /^[A-H]+$/.test(tokens[0]) && isMultiple) {
    tokens = tokens[0].split('');
  }
  const letters = [...new Set(tokens.map(normalizeToken).filter(Boolean))];
  return isMultiple ? letters.sort() : letters.slice(0, 1);
}

function mapCSVRowsToQuestions(rawText, packageId, startOrderIndex = 0) {
  const rows = parseCSVRobust(rawText);
  if (rows.length < 2) {
    return {
      questions: [],
      skipped: [{ rowNum: 1, reason: 'File CSV kosong atau tidak memiliki baris data di bawah header.' }],
    };
  }

  const headerRow = rows[0].map(normalizeHeaderName);
  const findCol = (aliases) => headerRow.findIndex((h) => aliases.includes(h));

  const idxPassage = findCol(['wacana', 'bacaan', 'passage', 'teks', 'stimulus', 'teks_bacaan']);
  const idxPassageImg = findCol(['gambar_wacana', 'passage_image', 'url_gambar_wacana']);
  const idxQuestion = findCol(['pertanyaan', 'soal', 'question', 'teks_soal', 'isi_soal', 'question_text']);
  const idxQuestionImg = findCol(['gambar', 'gambar_soal', 'image', 'image_url', 'url_gambar', 'question_image']);
  const idxType = findCol(['tipe', 'type', 'jenis', 'jenis_soal', 'question_type']);
  const idxKey = findCol(['kunci', 'kunci_jawaban', 'jawaban', 'answer', 'correct', 'correct_answer', 'kunci_benar']);
  const idxExp = findCol(['pembahasan', 'penjelasan', 'explanation']);

  const optionIndices = [];
  for (let i = 0; i < 8; i++) {
    const letter = toOptionLabel(i).toLowerCase();
    const col = findCol([
      `opsi_${letter}`, `opsi${letter}`,
      `pilihan_${letter}`, `pilihan${letter}`,
      `option_${letter}`, `option${letter}`,
      `jwb_${letter}`, letter,
    ]);
    if (col !== -1) optionIndices.push({ index: i, col });
  }

  if (idxQuestion === -1 || optionIndices.length < 2 || idxKey === -1) {
    return {
      questions: [],
      skipped: [
        {
          rowNum: 1,
          reason:
            'Header wajib tidak ditemukan. Pastikan terdapat kolom: pertanyaan (atau soal), opsi_a, opsi_b, ..., dan kunci.',
        },
      ],
    };
  }

  const questions = [];
  const skipped = [];

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const rowNum = r + 1;
    const getCell = (col) => (col >= 0 && col < row.length ? String(row[col] ?? '').trim() : '');

    const qText = getCell(idxQuestion);
    if (!qText) {
      skipped.push({ rowNum, reason: 'Teks pertanyaan kosong.' });
      continue;
    }

    const rawType = getCell(idxType).toLowerCase();
    const isMultiple =
      rawType.includes('kompleks') ||
      rawType === 'pgk' ||
      rawType.includes('multi') ||
      rawType.includes('check') ||
      rawType === 'pk';

    // Ambil semua opsi yang tersedia dan hapus trailing opsi kosong agar jumlah opsi dinamis akurat
    const rawOpts = optionIndices.map((o) => getCell(o.col));
    while (rawOpts.length > 0 && rawOpts[rawOpts.length - 1] === '') {
      rawOpts.pop();
    }
    const cleanOpts = rawOpts.map((o) => o);
    if (cleanOpts.length < 2) {
      skipped.push({ rowNum, reason: 'Kurang dari 2 pilihan jawaban terisi.' });
      continue;
    }
    const gapIdx = cleanOpts.findIndex((o) => o === '');
    if (gapIdx !== -1) {
      skipped.push({ rowNum, reason: `Pilihan ${toOptionLabel(gapIdx)} kosong di tengah urutan pilihan.` });
      continue;
    }

    const rawKey = getCell(idxKey);
    const parsedKeys = parseAnswerKeyList(rawKey, isMultiple);
    if (parsedKeys.length === 0) {
      skipped.push({ rowNum, reason: `Kunci jawaban "${rawKey || '(kosong)'}" tidak valid.` });
      continue;
    }
    const invalidKey = parsedKeys.find((k) => toOptionIndex(k) >= cleanOpts.length);
    if (invalidKey) {
      skipped.push({
        rowNum,
        reason: `Kunci "${invalidKey}" tidak tersedia (soal ini hanya memiliki pilihan A–${toOptionLabel(cleanOpts.length - 1)}).`,
      });
      continue;
    }

    questions.push({
      id: makeUniqueQuestionId(r),
      package_id: packageId,
      order_index: startOrderIndex + questions.length,
      question_type: isMultiple ? 'pg_kompleks' : 'pg',
      passage: getCell(idxPassage),
      passage_image: getCell(idxPassageImg),
      question_text: qText,
      question_image: getCell(idxQuestionImg),
      options: cleanOpts,
      correct_answer: isMultiple ? '' : parsedKeys[0],
      correct_answers: isMultiple ? parsedKeys : [],
      explanation: getCell(idxExp),
    });
  }

  return { questions, skipped };
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function csvCell(val) {
  const str = String(val ?? '');
  if (/[",\r\n;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadTemplateCSV() {
  const header = ['tipe', 'wacana', 'pertanyaan', 'opsi_a', 'opsi_b', 'opsi_c', 'opsi_d', 'opsi_e', 'kunci', 'pembahasan'];
  const sampleRows = [
    ['pg', 'Rina rajin membaca buku setiap pagi sebelum berangkat sekolah.', 'Kebiasaan baik yang dilakukan Rina pada teks adalah ...', 'Bermain gim', 'Membaca buku', 'Menonton TV', 'Tidur pagi', '', 'B', 'Tertulis pada kalimat pertama.'],
    ['pg', '', 'Ibu membeli 3 kg apel. Jika 1 kg berisi 6 buah apel, berapa total buah apel ibu?', '12 buah', '15 buah', '18 buah', '21 buah', '24 buah', 'C', '3 × 6 = 18 buah apel.'],
    ['pg_kompleks', 'Air sangat penting bagi kehidupan makhluk hidup.', 'Pilih DUA manfaat air bersih bagi tubuh manusia!', 'Membantu pencernaan', 'Menjaga suhu tubuh', 'Membuat tulang rapuh', 'Menyebabkan sakit perut', '', 'A,B', 'Air bersih membantu pencernaan dan menjaga suhu tubuh.'],
  ];
  const csv = '\uFEFF' + [header, ...sampleRows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  downloadFile('template_soal_tka.csv', csv, 'text/csv;charset=utf-8;');
}

/* ============================================================================
 * EXPORT REKAP NILAI (CSV & EXCEL .XLS)
 * ========================================================================== */

function exportResultsCSV(rows, filename = 'rekap_nilai_tka.csv') {
  const header = [
    'No',
    'Nama Siswa',
    'Kelas',
    'Tanggal Lahir',
    'Waktu Selesai',
    'Nilai Akhir',
    'Pelanggaran Tab',
    'Status Pengawasan',
    'Status Nilai',
  ];
  const lines = rows.map((r, idx) =>
    [
      idx + 1,
      r.student_name,
      r.student_class,
      r.birth_date || '-',
      formatDateTimeID(r.submitted_at),
      safeNum(r.score, 0).toFixed(2),
      safeNum(r.violation_count, 0),
      r.proctor_status || 'Aman',
      r.score_status || 'Terkirim',
    ]
      .map(csvCell)
      .join(',')
  );
  const content = '\uFEFF' + [header.map(csvCell).join(','), ...lines].join('\r\n');
  downloadFile(filename, content, 'text/csv;charset=utf-8;');
}

function exportResultsExcel(rows, title, filename = 'rekap_nilai_tka.xls') {
  const tableRows = rows
    .map(
      (r, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td>${escapeHtml(r.student_name)}</td>
        <td style="text-align:center;">${escapeHtml(r.student_class)}</td>
        <td style="text-align:center;">${escapeHtml(r.birth_date || '-')}</td>
        <td style="text-align:center;">${escapeHtml(formatDateTimeID(r.submitted_at))}</td>
        <td style="text-align:right;">${safeNum(r.score, 0).toFixed(2)}</td>
        <td style="text-align:center;">${safeNum(r.violation_count, 0)}</td>
        <td style="text-align:center;">${escapeHtml(r.proctor_status || 'Aman')}</td>
        <td style="text-align:center;">${escapeHtml(r.score_status || 'Terkirim')}</td>
      </tr>`
    )
    .join('');

  const html = `
  <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
    <head><meta charset="utf-8" /></head>
    <body>
      <h3>${escapeHtml(title)}</h3>
      <table border="1" cellpadding="5" cellspacing="0" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:11pt;">
        <thead>
          <tr style="background:#1E3A8A;color:#FFFFFF;font-weight:bold;">
            <th>No</th>
            <th>Nama Siswa</th>
            <th>Kelas</th>
            <th>Tanggal Lahir</th>
            <th>Waktu Selesai</th>
            <th>Nilai Akhir</th>
            <th>Pelanggaran Tab</th>
            <th>Status Pengawasan</th>
            <th>Status Nilai</th>
          </tr>
        </thead>
        <tbody>${tableRows}</tbody>
      </table>
    </body>
  </html>`;
  downloadFile(filename, '\uFEFF' + html, 'application/vnd.ms-excel;charset=utf-8;');
}

/* ============================================================================
 * KOMPONEN REUSABLE: IMAGE UPLOAD FIELD & OPTIONS EDITOR
 * ========================================================================== */

function ImageUploadField({ value, onChange, label = 'Gambar', helper = '' }) {
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const result = await uploadImageAsset(file);
      onChange(result.url);
      setStatusMsg(
        result.mode === 'supabase'
          ? `Terunggah ke Supabase (${result.sizeKb} KB)`
          : `Tersimpan lokal (${result.sizeKb} KB) — hubungkan Supabase agar siap untuk 200+ siswa`
      );
    } catch (err) {
      setErrorMsg(err.message || 'Terjadi kendala saat mengunggah gambar.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <label className="block text-sm font-semibold text-slate-700">{label}</label>
          {helper && <p className="text-xs text-slate-500">{helper}</p>}
        </div>
        <div className="flex items-center gap-2">
          <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition ${uploading ? 'bg-slate-400 cursor-wait' : 'bg-blue-600 hover:bg-blue-700'}`}>
            <span>{uploading ? 'Mengunggah...' : value ? 'Ganti Gambar' : 'Unggah Gambar'}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              disabled={uploading}
              onChange={handleFileChange}
            />
          </label>
          {value && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                setStatusMsg('');
                setErrorMsg('');
              }}
              className="rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
            >
              Hapus
            </button>
          )}
        </div>
      </div>

      {statusMsg && <p className="text-xs font-medium text-emerald-700">{statusMsg}</p>}
      {errorMsg && <p className="text-xs font-medium text-red-600">{errorMsg}</p>}
      {value && (
        <div className="rounded-lg border border-slate-200 bg-white p-2 flex justify-center">
          <img
            src={value}
            alt="Pratinjau gambar"
            className="max-h-48 w-auto rounded object-contain"
          />
        </div>
      )}
    </div>
  );
}

function OptionsEditor({
  options = [],
  isMultiple = false,
  correctAnswer = '',
  correctAnswers = [],
  onChange,
  minOptions = 2,
  maxOptions = 8,
}) {
  const [warning, setWarning] = useState('');
  const safeOptions = Array.isArray(options) ? options : [];
  const normalizedMultiple = (Array.isArray(correctAnswers) ? correctAnswers : [])
    .map((k) => String(k || '').trim().toUpperCase())
    .filter((k) => /^[A-H]$/.test(k));

  const handleTextChange = (index, value) => {
    const nextOptions = safeOptions.map((opt, i) => (i === index ? value : opt));
    onChange({ options: nextOptions, correctAnswer, correctAnswers: normalizedMultiple });
  };

  const handleSelectKey = (label) => {
    setWarning('');
    if (isMultiple) {
      const exists = normalizedMultiple.includes(label);
      const nextMultiple = exists
        ? normalizedMultiple.filter((k) => k !== label)
        : [...normalizedMultiple, label].sort();
      onChange({ options: safeOptions, correctAnswer, correctAnswers: nextMultiple });
    } else {
      onChange({ options: safeOptions, correctAnswer: label, correctAnswers: normalizedMultiple });
    }
  };

  const handleAddOption = () => {
    if (safeOptions.length >= maxOptions) return;
    setWarning('');
    onChange({
      options: [...safeOptions, ''],
      correctAnswer,
      correctAnswers: normalizedMultiple,
    });
  };

  const handleRemoveOption = (index) => {
    if (safeOptions.length <= minOptions) return;
    const nextOptions = safeOptions.filter((_, i) => i !== index);
    if (isMultiple) {
      const keyRemoved = normalizedMultiple.some((k) => toOptionIndex(k) === index);
      const nextMultiple = remapMultipleKeysAfterRemove(normalizedMultiple, index);
      setWarning(
        keyRemoved ? 'Pilihan yang dihapus adalah kunci jawaban. Periksa kembali kunci jawaban.' : ''
      );
      onChange({ options: nextOptions, correctAnswer, correctAnswers: nextMultiple });
    } else {
      const keyRemoved = toOptionIndex(correctAnswer) === index;
      const nextSingle = remapKeyAfterRemove(correctAnswer, index);
      setWarning(
        keyRemoved ? 'Kunci jawaban sebelumnya ikut terhapus. Silakan pilih kunci jawaban baru.' : ''
      );
      onChange({ options: nextOptions, correctAnswer: nextSingle, correctAnswers: normalizedMultiple });
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <label className="block text-sm font-semibold text-slate-700">
            Pilihan Jawaban ({safeOptions.length}/{maxOptions})
          </label>
          <p className="text-xs text-slate-500">
            {isMultiple
              ? 'Klik huruf di sebelah kiri untuk memilih satu atau lebih kunci jawaban benar.'
              : 'Klik huruf di sebelah kiri untuk menandai satu kunci jawaban benar.'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleAddOption}
          disabled={safeOptions.length >= maxOptions}
          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          + Tambah Pilihan
        </button>
      </div>

      <div className="space-y-2">
        {safeOptions.map((opt, idx) => {
          const label = toOptionLabel(idx);
          const isKey = isMultiple
            ? normalizedMultiple.includes(label)
            : toOptionIndex(correctAnswer) === idx;
          return (
            <div key={idx} className="flex items-center gap-2">
              <button
                type="button"
                aria-pressed={isKey}
                title={isKey ? 'Kunci jawaban aktif' : `Jadikan ${label} sebagai kunci`}
                onClick={() => handleSelectKey(label)}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border text-sm font-bold transition ${
                  isKey
                    ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
              <input
                type="text"
                value={opt}
                onChange={(e) => handleTextChange(idx, e.target.value)}
                placeholder={`Tulis teks pilihan ${label}`}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={() => handleRemoveOption(idx)}
                disabled={safeOptions.length <= minOptions}
                title={safeOptions.length <= minOptions ? `Minimal ${minOptions} pilihan` : `Hapus pilihan ${label}`}
                className="shrink-0 rounded-lg border border-red-200 bg-white px-2.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Hapus
              </button>
            </div>
          );
        })}
      </div>

      {warning && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
          {warning}
        </p>
      )}
    </div>
  );
}

/* ============================================================================
 * KOMPONEN UTAMA APP
 * ========================================================================== */

export default function App() {
  const [route, setRoute] = useState(() => {
    const hash = (window.location.hash || '').toLowerCase();
    const search = new URLSearchParams(window.location.search || '');
    if (hash.includes('guru') || hash.includes('admin') || search.get('portal') === 'guru') {
      return 'teacher_login';
    }
    return 'student_login';
  });

  const [role, setRole] = useState(null); // null | 'teacher' | 'admin'
  const [packages, setPackages] = useState([]);
  const [loadingGlobal, setLoadingGlobal] = useState(true);
  const [globalError, setGlobalError] = useState('');

  // State untuk akses tersembunyi Portal Guru (ketuk logo 5x cepat)
  const secretTapRef = useRef({ count: 0, timer: null });

  const openTeacherPortal = useCallback(() => {
    if (role) setRoute('teacher_dashboard');
    else setRoute('teacher_login');
  }, [role]);

  // Shortcut keyboard Ctrl + Shift + G untuk membuka Portal Guru
  useEffect(() => {
    const handleKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        openTeacherPortal();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [openTeacherPortal]);

  // Pantau perubahan hash (#guru)
  useEffect(() => {
    const onHash = () => {
      const h = (window.location.hash || '').toLowerCase();
      if (h.includes('guru') || h.includes('admin')) openTeacherPortal();
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [openTeacherPortal]);

  const handleLogoSecretTap = () => {
    const ref = secretTapRef.current;
    ref.count += 1;
    if (ref.timer) clearTimeout(ref.timer);
    if (ref.count >= 5) {
      ref.count = 0;
      openTeacherPortal();
      return;
    }
    ref.timer = setTimeout(() => {
      ref.count = 0;
    }, 1500);
  };

  const loadPackages = useCallback(async () => {
    try {
      setGlobalError('');
      const data = await db.listPackages();
      setPackages(data);
    } catch (err) {
      setGlobalError(err.message || 'Gagal memuat daftar paket ujian.');
    } finally {
      setLoadingGlobal(false);
    }
  }, []);

  useEffect(() => {
    loadPackages();
  }, [loadPackages]);

  // State sesi ujian siswa aktif
  const [activeSession, setActiveSession] = useState(null);
  const [finishedSummary, setFinishedSummary] = useState(null);

  if (route === 'student_exam' && activeSession) {
    return (
      <StudentExamView
        session={activeSession}
        onFinish={(summary) => {
          setActiveSession(null);
          setFinishedSummary(summary);
          setRoute('student_done');
        }}
      />
    );
  }

  if (route === 'student_done' && finishedSummary) {
    return (
      <StudentDoneView
        summary={finishedSummary}
        onBack={() => {
          setFinishedSummary(null);
          setRoute('student_login');
          window.location.hash = '';
        }}
      />
    );
  }

  if (route === 'teacher_login') {
    return (
      <TeacherLoginView
        onSuccess={(userRole) => {
          setRole(userRole);
          setRoute('teacher_dashboard');
        }}
        onBack={() => {
          window.location.hash = '';
          setRoute('student_login');
        }}
      />
    );
  }

  if (route === 'teacher_dashboard' && role) {
    return (
      <TeacherDashboardView
        role={role}
        packages={packages}
        refreshPackages={loadPackages}
        onLogout={() => {
          setRole(null);
          window.location.hash = '';
          setRoute('student_login');
        }}
      />
    );
  }

  return (
    <StudentLoginView
      packages={packages}
      loading={loadingGlobal}
      errorMsg={globalError}
      onLogoTap={handleLogoSecretTap}
      onStartExam={(session) => {
        setActiveSession(session);
        setRoute('student_exam');
      }}
    />
  );
}

/* ============================================================================
 * 1. HALAMAN MASUK SISWA (BERSIH TANPA LINK GURU & TANPA TOKEN)
 * ========================================================================== */

function StudentLoginView({ packages, loading, errorMsg, onLogoTap, onStartExam }) {
  const [name, setName] = useState('');
  const [studentClass, setStudentClass] = useState('6A');
  const [birthDate, setBirthDate] = useState('');
  const [token, setToken] = useState('');
  const [formErr, setFormErr] = useState('');
  const [starting, setStarting] = useState(false);

  const activePackages = useMemo(() => packages.filter((p) => p.is_active !== false), [packages]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormErr('');
    const cleanName = name.trim();
    const cleanToken = token.trim().toUpperCase();

    if (cleanName.length < 2) {
      setFormErr('Isi nama lengkap sesuai absen terlebih dahulu.');
      return;
    }
    if (!birthDate) {
      setFormErr('Pilih tanggal lahirmu terlebih dahulu.');
      return;
    }
    if (!cleanToken) {
      setFormErr('Masukkan Token Sesi dari Bapak/Ibu Guru.');
      return;
    }

    const matchedPkg = activePackages.find(
      (p) => String(p.token || '').trim().toUpperCase() === cleanToken
    );
    if (!matchedPkg) {
      setFormErr('Token tidak sesuai atau ujian sedang ditutup. Tanyakan token kepada Bapak/Ibu Guru.');
      return;
    }

    setStarting(true);
    try {
      const qs = await db.listQuestions(matchedPkg.id);
      if (qs.length === 0) {
        setFormErr('Paket ujian ini belum memiliki soal. Hubungi Bapak/Ibu Guru.');
        setStarting(false);
        return;
      }
      let finalQuestions = [...qs];
      if (matchedPkg.shuffle_questions) {
        for (let i = finalQuestions.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [finalQuestions[i], finalQuestions[j]] = [finalQuestions[j], finalQuestions[i]];
        }
      }
      onStartExam({
        studentName: cleanName,
        studentClass,
        birthDate,
        pkg: matchedPkg,
        questions: finalQuestions,
        startedAt: new Date().toISOString(),
      });
    } catch (err) {
      setFormErr(err.message || 'Gagal memuat soal. Periksa jaringan internet dan coba lagi.');
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-blue-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl shadow-blue-900/5 overflow-hidden">
        <div className="bg-gradient-to-r from-blue-700 to-sky-600 px-6 py-6 text-center text-white">
          <div
            onClick={onLogoTap}
            className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 text-lg font-extrabold tracking-wide select-none"
          >
            TKA
          </div>
          <h1 className="text-xl font-bold tracking-tight">{CONFIG.APP_TITLE}</h1>
          <p className="text-sm text-blue-100">{CONFIG.SCHOOL_NAME}</p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="rounded-xl border border-blue-100 bg-blue-50/70 px-3.5 py-2.5 text-xs text-blue-900 leading-relaxed">
            <strong>Mode Fokus Jujur aktif saat ujian dimulai.</strong> Pastikan kamu tetap berada di halaman Chrome dan jangan berpindah aplikasi.
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Nama Lengkap</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Ahmad Pratama"
              autoComplete="off"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Kelas</label>
              <select
                value={studentClass}
                onChange={(e) => setStudentClass(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
              >
                {CONFIG.CLASSES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Tanggal Lahir</label>
              <input
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Token Sesi</label>
            <input
              type="text"
              value={token}
              onChange={(e) => setToken(e.target.value.toUpperCase().replace(/\s+/g, ''))}
              placeholder="Masukkan token dari guru"
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-center font-mono text-base font-bold tracking-widest uppercase focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {formErr && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {formErr}
            </div>
          )}

          <button
            type="submit"
            disabled={starting || loading}
            className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 transition disabled:opacity-60"
          >
            {starting ? 'Menyiapkan Soal...' : loading ? 'Menghubungkan...' : 'Mulai Mengerjakan Ujian'}
          </button>
        </form>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. HALAMAN UJIAN SISWA + MODE FOKUS JUJUR (SMART PROCTORING)
 * ========================================================================== */

function StudentExamView({ session, onFinish }) {
  const { studentName, studentClass, birthDate, pkg, questions } = session;
  const proctorCfg = getProctorConfig(pkg.proctor_mode);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [flagged, setFlagged] = useState({});
  const [remainingSec, setRemainingSec] = useState(Math.max(60, safeNum(pkg.duration_minutes, 60) * 60));
  const [showNavMobile, setShowNavMobile] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [violations, setViolations] = useState([]);
  const [warningPopup, setWarningPopup] = useState(null);

  const answersRef = useRef(answers);
  const violationsRef = useRef(violations);
  const submittingRef = useRef(false);
  const lastViolationTsRef = useRef(0);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    violationsRef.current = violations;
  }, [violations]);

  const finishExam = useCallback(
    async (scoreStatus = 'Terkirim') => {
      if (submittingRef.current) return;
      submittingRef.current = true;
      setSubmitting(true);

      const finalAnswers = answersRef.current;
      const finalLogs = violationsRef.current;
      const totalQ = questions.length;
      let earned = 0;

      questions.forEach((q) => {
        earned += computeQuestionScoreRatio(q, finalAnswers[q.id]);
      });

      const rawScore = totalQ > 0 ? (earned / totalQ) * 100 : 0;
      const finalScore = Number.isFinite(rawScore) ? Number(rawScore.toFixed(2)) : 0;
      const vCount = finalLogs.length;

      let proctorStatus = 'Aman';
      if (scoreStatus.includes('Auto-Selesai')) {
        proctorStatus = 'Auto-Selesai';
      } else if (vCount > 0) {
        proctorStatus = `Perlu Cek (${vCount}x)`;
      }

      const resultPayload = {
        id: makeUniqueId('res'),
        package_id: pkg.id,
        package_title: pkg.title,
        student_name: studentName,
        student_class: studentClass,
        birth_date: birthDate,
        submitted_at: new Date().toISOString(),
        score: finalScore,
        correct_count: Number(earned.toFixed(2)),
        total_questions: totalQ,
        violation_count: vCount,
        proctor_status: proctorStatus,
        score_status: scoreStatus,
        proctor_logs: finalLogs,
        answers: finalAnswers,
      };

      try {
        await db.insertResult(resultPayload);
      } catch (err) {
        // Simpan cadangan di perangkat siswa agar data tidak hilang jika sinyal putus saat submit
        const backup = readLocal('tka_unsynced_backup', []);
        backup.push(resultPayload);
        writeLocal('tka_unsynced_backup', backup);
        console.error('Gagal kirim langsung ke Supabase, disimpan cadangan lokal:', err);
      }

      onFinish({
        studentName,
        studentClass,
        packageTitle: pkg.title,
        totalQuestions: totalQ,
        answeredCount: Object.keys(finalAnswers).filter((k) => {
          const v = finalAnswers[k];
          return Array.isArray(v) ? v.length > 0 : Boolean(v);
        }).length,
        violationCount: vCount,
        scoreStatus,
        submittedAt: resultPayload.submitted_at,
      });
    },
    [birthDate, onFinish, pkg.id, pkg.title, questions, studentClass, studentName]
  );

  // Timer hitung mundur
  useEffect(() => {
    const id = setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          finishExam('Waktu Habis');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [finishExam]);

  // Pengawas otomatis: Mode Fokus Jujur
  useEffect(() => {
    if (proctorCfg.value === 'off') return;

    const recordViolation = (reason) => {
      if (submittingRef.current) return;
      const now = Date.now();
      if (now - lastViolationTsRef.current < CONFIG.PROCTOR_COOLDOWN_MS) return;
      lastViolationTsRef.current = now;

      const entry = {
        time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        iso: new Date().toISOString(),
        reason,
      };
      const updated = [...violationsRef.current, entry];
      violationsRef.current = updated;
      setViolations(updated);

      if (Number.isFinite(proctorCfg.limit) && updated.length >= proctorCfg.limit) {
        finishExam(`Auto-Selesai (${updated.length}x Pelanggaran)`);
      } else {
        setWarningPopup({
          count: updated.length,
          limit: Number.isFinite(proctorCfg.limit) ? proctorCfg.limit : null,
          reason,
        });
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        recordViolation('Keluar dari tab ujian atau berpindah aplikasi');
      }
    };
    const onBlur = () => {
      recordViolation('Meninggalkan layar ujian');
    };
    const onContext = (e) => {
      e.preventDefault();
      recordViolation('Mencoba membuka menu klik kanan / tahan teks');
    };
    const onCopyCutPaste = (e) => {
      e.preventDefault();
      recordViolation(`Mencoba melakukan ${e.type === 'paste' ? 'tempel (paste)' : 'salin (copy)'}`);
    };
    const onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      if (
        k === 'f12' ||
        ((e.ctrlKey || e.metaKey) && ['c', 'v', 'x', 'u', 'p'].includes(k)) ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c'].includes(k))
      ) {
        e.preventDefault();
        recordViolation('Menggunakan pintasan tombol terlarang');
      }
    };
    const onBeforeUnload = (e) => {
      if (!submittingRef.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    document.addEventListener('contextmenu', onContext);
    document.addEventListener('copy', onCopyCutPaste);
    document.addEventListener('cut', onCopyCutPaste);
    document.addEventListener('paste', onCopyCutPaste);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('contextmenu', onContext);
      document.removeEventListener('copy', onCopyCutPaste);
      document.removeEventListener('cut', onCopyCutPaste);
      document.removeEventListener('paste', onCopyCutPaste);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [finishExam, proctorCfg.limit, proctorCfg.value]);

  const currentQ = questions[currentIndex];
  const isMultiple = currentQ.question_type === 'pg_kompleks';
  const currentAnswer = answers[currentQ.id];

  const isAnswered = (qId) => {
    const val = answers[qId];
    return Array.isArray(val) ? val.length > 0 : Boolean(val);
  };

  const answeredCount = questions.filter((q) => isAnswered(q.id)).length;

  const selectSingle = (label) => {
    setAnswers((prev) => ({ ...prev, [currentQ.id]: label }));
  };

  const toggleMultiple = (label) => {
    setAnswers((prev) => {
      const curr = Array.isArray(prev[currentQ.id]) ? prev[currentQ.id] : [];
      const next = curr.includes(label) ? curr.filter((x) => x !== label) : [...curr, label].sort();
      return { ...prev, [currentQ.id]: next };
    });
  };

  const toggleFlag = () => {
    setFlagged((prev) => ({ ...prev, [currentQ.id]: !prev[currentQ.id] }));
  };

  return (
    <div className="min-h-screen bg-slate-100 select-none flex flex-col">
      {/* Header Ujian */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white shadow-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2.5">
          <div className="min-w-0">
            <h1 className="truncate text-sm sm:text-base font-bold text-slate-900">{pkg.title}</h1>
            <p className="truncate text-xs text-slate-500">
              {studentName} • Kelas {studentClass}
              {proctorCfg.value !== 'off' && (
                <span className="ml-2 inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                  Mode Fokus Jujur
                  {violations.length > 0 ? ` (${violations.length}${Number.isFinite(proctorCfg.limit) ? `/${proctorCfg.limit}` : ''})` : ''}
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className={`rounded-xl px-3 py-1.5 font-mono text-sm font-bold ${remainingSec <= 300 ? 'bg-red-100 text-red-700 animate-pulse' : 'bg-blue-50 text-blue-800'}`}>
              {formatTimer(remainingSec)}
            </div>
            <button
              type="button"
              onClick={() => setShowNavMobile((v) => !v)}
              className="lg:hidden rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
            >
              Nomor ({answeredCount}/{questions.length})
            </button>
          </div>
        </div>
      </header>

      {/* Isi Utama */}
      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-[1fr_270px]">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm flex flex-col">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 min-w-[2rem] items-center justify-center rounded-lg bg-blue-600 px-2 text-sm font-bold text-white">
                {currentIndex + 1}
              </span>
              <span className="text-sm font-semibold text-slate-600">dari {questions.length} soal</span>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${isMultiple ? 'bg-purple-100 text-purple-800' : 'bg-sky-100 text-sky-800'}`}>
                {isMultiple ? 'PG Kompleks (Pilih >1)' : 'Pilihan Ganda'}
              </span>
            </div>
            <button
              type="button"
              onClick={toggleFlag}
              className={`rounded-lg border px-3 py-1 text-xs font-semibold transition ${
                flagged[currentQ.id]
                  ? 'border-amber-400 bg-amber-100 text-amber-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {flagged[currentQ.id] ? 'Ditandai Ragu-Ragu' : 'Tandai Ragu-Ragu'}
            </button>
          </div>

          {/* Wacana / Teks Bacaan */}
          {(currentQ.passage || currentQ.passage_image) && (
            <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Wacana / Bacaan</p>
              {currentQ.passage_image && (
                <img
                  src={currentQ.passage_image}
                  alt="Gambar wacana"
                  className="mx-auto max-h-72 rounded-lg border border-slate-200 bg-white object-contain"
                />
              )}
              {currentQ.passage && (
                <p className="whitespace-pre-line text-sm leading-relaxed text-slate-800">{currentQ.passage}</p>
              )}
            </div>
          )}

          {/* Gambar Soal */}
          {currentQ.question_image && (
            <div className="mb-4 flex justify-center rounded-xl border border-slate-200 bg-white p-2">
              <img
                src={currentQ.question_image}
                alt="Gambar soal"
                className="max-h-72 w-auto rounded object-contain"
              />
            </div>
          )}

          {/* Pertanyaan */}
          <p className="mb-5 whitespace-pre-line text-base font-medium leading-relaxed text-slate-900">
            {currentQ.question_text}
          </p>

          {/* Pilihan Jawaban Dinamis (A-H) */}
          <div className="space-y-2.5 flex-1">
            {currentQ.options.map((optText, idx) => {
              const label = toOptionLabel(idx);
              const selected = isMultiple
                ? Array.isArray(currentAnswer) && currentAnswer.includes(label)
                : currentAnswer === label;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => (isMultiple ? toggleMultiple(label) : selectSingle(label))}
                  className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                    selected
                      ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600'
                      : 'border-slate-200 bg-white hover:border-blue-300 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center border text-xs font-bold ${
                      isMultiple ? 'rounded-md' : 'rounded-full'
                    } ${
                      selected
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    {label}
                  </span>
                  <span className="pt-0.5 text-sm leading-relaxed text-slate-800 whitespace-pre-line">{optText}</span>
                </button>
              );
            })}
          </div>

          {/* Navigasi Sebelumnya / Selanjutnya / Selesai */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              disabled={currentIndex === 0}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              ← Sebelumnya
            </button>

            {currentIndex < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
              >
                Selanjutnya →
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowConfirmModal(true)}
                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
              >
                Selesai & Kirim Jawaban
              </button>
            )}
          </div>
        </section>

        {/* Panel Nomor Soal */}
        <aside className={`${showNavMobile ? 'block' : 'hidden'} lg:block rounded-2xl border border-slate-200 bg-white p-4 shadow-sm h-fit lg:sticky lg:top-20`}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800">Daftar Nomor Soal</h2>
            <span className="text-xs font-semibold text-slate-500">
              {answeredCount}/{questions.length}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {questions.map((q, idx) => {
              const isCurr = idx === currentIndex;
              const isAns = isAnswered(q.id);
              const isFlg = Boolean(flagged[q.id]);
              let cls = 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50';
              if (isFlg) cls = 'border-amber-400 bg-amber-100 text-amber-900';
              else if (isAns) cls = 'border-emerald-600 bg-emerald-600 text-white';
              if (isCurr) cls += ' ring-2 ring-blue-600 ring-offset-1';
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    setCurrentIndex(idx);
                    setShowNavMobile(false);
                  }}
                  className={`h-9 rounded-lg border text-xs font-bold transition ${cls}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
          <div className="mt-4 space-y-1 text-[11px] text-slate-500">
            <p><span className="inline-block h-2.5 w-2.5 rounded bg-emerald-600 mr-1.5" />Sudah dijawab</p>
            <p><span className="inline-block h-2.5 w-2.5 rounded bg-amber-200 border border-amber-400 mr-1.5" />Ragu-ragu</p>
            <p><span className="inline-block h-2.5 w-2.5 rounded bg-white border border-slate-300 mr-1.5" />Belum dijawab</p>
          </div>
          <button
            type="button"
            onClick={() => setShowConfirmModal(true)}
            className="mt-4 w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
          >
            Selesai & Kirim
          </button>
        </aside>
      </main>

      {/* Modal Peringatan Pengawas */}
      {warningPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700 font-bold text-xl">
              !
            </div>
            <h3 className="text-lg font-bold text-slate-900">Peringatan Mode Fokus Jujur</h3>
            <p className="text-sm text-slate-600">
              Terdeteksi aktivitas: <strong>{warningPopup.reason}</strong>. Kejadian ini tercatat otomatis untuk Bapak/Ibu Guru.
            </p>
            <p className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-bold text-amber-900">
              Peringatan ke-{warningPopup.count}
              {warningPopup.limit ? ` dari batas maksimal ${warningPopup.limit} kali.` : '.'}
            </p>
            <button
              type="button"
              onClick={() => setWarningPopup(null)}
              className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
            >
              Saya Mengerti, Lanjut Mengerjakan
            </button>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Kirim */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-slate-900">Kirim Jawaban Sekarang?</h3>
            <p className="text-sm text-slate-600">
              Kamu telah menjawab <strong>{answeredCount} dari {questions.length}</strong> soal.
              {answeredCount < questions.length && (
                <span className="block mt-1 font-medium text-amber-700">
                  Masih ada {questions.length - answeredCount} soal yang belum dijawab.
                </span>
              )}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowConfirmModal(false)}
                className="flex-1 rounded-xl border border-slate-300 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Periksa Lagi
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => finishExam('Terkirim')}
                className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {submitting ? 'Mengirim...' : 'Ya, Kirim'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 3. HALAMAN KONFIRMASI SELESAI SISWA
 * ========================================================================== */

function StudentDoneView({ summary, onBack }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-sky-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-xl space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 text-2xl font-bold">
          ✓
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Jawaban Berhasil Tersimpan!</h1>
          <p className="text-sm text-slate-600 mt-1">{summary.packageTitle}</p>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-left text-sm space-y-1.5">
          <div className="flex justify-between"><span className="text-slate-500">Nama</span><span className="font-semibold text-slate-800">{summary.studentName}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Kelas</span><span className="font-semibold text-slate-800">{summary.studentClass}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Terjawab</span><span className="font-semibold text-slate-800">{summary.answeredCount} / {summary.totalQuestions}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Status</span><span className="font-semibold text-emerald-700">{summary.scoreStatus}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Waktu</span><span className="font-semibold text-slate-800">{formatDateTimeID(summary.submittedAt)}</span></div>
        </div>
        <p className="text-xs text-slate-500 leading-relaxed">
          Hasil ujianmu sudah masuk untuk direkap di Portal Guru. Tetap duduk tenang dan tunggu arahan Bapak/Ibu Guru sebelum menutup browser.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="w-full rounded-xl border border-slate-300 bg-white py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Kembali ke Halaman Awal
        </button>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. LOGIN PORTAL GURU / ADMIN (TERPISAH)
 * ========================================================================== */

function TeacherLoginView({ onSuccess, onBack }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleLogin = (e) => {
    e.preventDefault();
    setError('');
    const input = password.trim();
    if (!input) {
      setError('Masukkan kata sandi Guru atau Admin.');
      return;
    }
    const adminPass = String(CONFIG.ADMIN_PASSWORD || '').trim();
    const teacherPass = String(CONFIG.TEACHER_PASSWORD || '').trim();

    if (adminPass && input === adminPass) {
      onSuccess('admin');
      return;
    }
    if (teacherPass && input === teacherPass) {
      onSuccess('teacher');
      return;
    }
    setError('Kata sandi tidak sesuai.');
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl space-y-4">
        <div className="text-center">
          <span className="inline-block rounded-full bg-slate-100 px-3 py-1 text-xs font-bold uppercase tracking-wide text-slate-600">
            Akses Terbatas
          </span>
          <h1 className="mt-2 text-xl font-bold text-slate-900">Portal Guru & Admin</h1>
          <p className="text-xs text-slate-500">{CONFIG.SCHOOL_NAME}</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-3">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Kata Sandi</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan sandi guru / admin"
              autoFocus
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>
          {error && <p className="text-xs font-medium text-red-600">{error}</p>}
          <button
            type="submit"
            className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
          >
            Masuk Portal
          </button>
        </form>

        <button
          type="button"
          onClick={onBack}
          className="w-full text-center text-xs font-semibold text-slate-500 hover:text-slate-800"
        >
          ← Kembali ke Halaman Siswa
        </button>
      </div>
    </div>
  );
}

/* ============================================================================
 * 5. DASHBOARD PORTAL GURU & ADMIN
 * ========================================================================== */

function TeacherDashboardView({ role, packages, refreshPackages, onLogout }) {
  const [tab, setTab] = useState('rekap'); // rekap | bank | ctt | settings
  const sbOnline = isSupabaseConfigured();

  const tabs = [
    { id: 'rekap', label: 'Rekap Nilai' },
    { id: 'bank', label: 'Paket & Bank Soal' },
    { id: 'ctt', label: 'Analisis Butir (CTT)' },
    { id: 'settings', label: 'Pengaturan & SQL' },
  ];

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white shadow-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold text-slate-900">Portal Guru — {CONFIG.APP_TITLE}</h1>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold uppercase ${role === 'admin' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'}`}>
                {role === 'admin' ? 'Admin' : 'Guru'}
              </span>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${sbOnline ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                {sbOnline ? 'Supabase Aktif' : 'Mode Lokal'}
              </span>
            </div>
            <p className="text-xs text-slate-500">{CONFIG.SCHOOL_NAME}</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Keluar
          </button>
        </div>
        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`shrink-0 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
                tab === t.id
                  ? 'border-blue-600 text-blue-700'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 p-4 space-y-4">
        {!sbOnline && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <strong>Mode Lokal aktif:</strong> Supabase belum dikonfigurasi pada bagian <code>CONFIG</code> di <code>src/App.jsx</code> (atau Environment Variables Vercel). Data saat ini hanya tersimpan di browser ini dan belum siap dipakai serentak 200+ siswa. Buka tab <strong>Pengaturan & SQL</strong> untuk panduan aktivasi.
          </div>
        )}

        {tab === 'rekap' && <RekapTab role={role} packages={packages} />}
        {tab === 'bank' && <BankSoalTab role={role} packages={packages} refreshPackages={refreshPackages} />}
        {tab === 'ctt' && <AnalysisTab packages={packages} />}
        {tab === 'settings' && <SettingsTab role={role} />}
      </main>
    </div>
  );
}

/* --- TAB 1: REKAP NILAI (AUTO-REFRESH 10 DETIK) --- */

function RekapTab({ role, packages }) {
  const [selectedPkg, setSelectedPkg] = useState('');
  const [selectedClass, setSelectedClass] = useState('ALL');
  const [viewMode, setViewMode] = useState('gabungan'); // gabungan | per_kelas
  const [search, setSearch] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [detailRow, setDetailRow] = useState(null);
  const [errMsg, setErrMsg] = useState('');

  const fetchResults = useCallback(async () => {
    setLoading(true);
    setErrMsg('');
    try {
      const data = await db.listResults(selectedPkg);
      setResults(data);
      setLastUpdated(new Date());
    } catch (err) {
      setErrMsg(err.message || 'Gagal memuat rekap nilai.');
    } finally {
      setLoading(false);
    }
  }, [selectedPkg]);

  useEffect(() => {
    fetchResults();
  }, [fetchResults]);

  useEffect(() => {
    if (!autoRefresh || !isSupabaseConfigured()) return;
    const id = setInterval(fetchResults, CONFIG.AUTO_REFRESH_MS);
    return () => clearInterval(id);
  }, [autoRefresh, fetchResults]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return results.filter((r) => {
      const okClass = selectedClass === 'ALL' || r.student_class === selectedClass;
      const okSearch = !q || String(r.student_name || '').toLowerCase().includes(q);
      return okClass && okSearch;
    });
  }, [results, search, selectedClass]);

  const stats = useMemo(() => {
    const n = filtered.length;
    if (n === 0) return { count: 0, avg: 0, max: 0, flagged: 0 };
    const scores = filtered.map((r) => safeNum(r.score, 0));
    const sum = scores.reduce((a, b) => a + b, 0);
    return {
      count: n,
      avg: sum / n,
      max: Math.max(...scores),
      flagged: filtered.filter((r) => safeNum(r.violation_count, 0) > 0).length,
    };
  }, [filtered]);

  const grouped = useMemo(() => {
    if (viewMode !== 'per_kelas') return [{ label: selectedClass === 'ALL' ? 'Semua Kelas' : `Kelas ${selectedClass}`, rows: filtered }];
    const classes = selectedClass === 'ALL' ? CONFIG.CLASSES : [selectedClass];
    return classes
      .map((c) => ({ label: `Kelas ${c}`, rows: filtered.filter((r) => r.student_class === c) }))
      .filter((g) => g.rows.length > 0);
  }, [filtered, selectedClass, viewMode]);

  const handleDeleteRow = async (id) => {
    if (!window.confirm('Hapus data hasil ujian siswa ini secara permanen?')) return;
    try {
      await db.deleteResult(id);
      fetchResults();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleClearPackage = async () => {
    if (!selectedPkg) {
      alert('Pilih paket ujian terlebih dahulu.');
      return;
    }
    if (!window.confirm('Hapus SEMUA nilai siswa pada paket ini? Tindakan tidak dapat dibatalkan!')) return;
    try {
      await db.clearResultsByPackage(selectedPkg);
      fetchResults();
    } catch (err) {
      alert(err.message);
    }
  };

  const activePkgTitle = packages.find((p) => p.id === selectedPkg)?.title || 'Semua Paket Ujian';

  return (
    <div className="space-y-4">
      {/* Filter & Aksi */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <select
            value={selectedPkg}
            onChange={(e) => setSelectedPkg(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Semua Paket Ujian</option>
            {packages.map((p) => (
              <option key={p.id} value={p.id}>{p.title}</option>
            ))}
          </select>

          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="ALL">Semua Kelas</option>
            {CONFIG.CLASSES.map((c) => (
              <option key={c} value={c}>Kelas {c}</option>
            ))}
          </select>

          <select
            value={viewMode}
            onChange={(e) => setViewMode(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="gabungan">Tampilan Gabungan</option>
            <option value="per_kelas">Tampilan Per Kelas</option>
          </select>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama siswa..."
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <button
              type="button"
              onClick={fetchResults}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
            >
              {loading ? 'Memuat...' : 'Segarkan'}
            </button>
            {isSupabaseConfigured() && (
              <button
                type="button"
                onClick={() => setAutoRefresh((v) => !v)}
                className={`rounded-lg border px-3 py-1.5 font-semibold ${
                  autoRefresh ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-slate-300 bg-white text-slate-600'
                }`}
              >
                Auto-refresh 10 dtk: {autoRefresh ? 'ON' : 'OFF'}
              </button>
            )}
            {lastUpdated && <span>Update: {lastUpdated.toLocaleTimeString('id-ID')}</span>}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={() => exportResultsExcel(filtered, `Rekap Nilai - ${activePkgTitle}`, `rekap_${selectedClass}.xls`)}
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
            >
              Export Excel (.xls)
            </button>
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={() => exportResultsCSV(filtered, `rekap_${selectedClass}.csv`)}
              className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
            >
              Export CSV (.csv)
            </button>
            {role === 'admin' && selectedPkg && (
              <button
                type="button"
                onClick={handleClearPackage}
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                Kosongkan Paket
              </button>
            )}
          </div>
        </div>
        {errMsg && <p className="text-xs text-red-600">{errMsg}</p>}
      </div>

      {/* Statistik */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Jumlah Peserta" value={stats.count} tone="blue" />
        <StatCard label="Rata-Rata Nilai" value={stats.avg.toFixed(2)} tone="emerald" />
        <StatCard label="Nilai Tertinggi" value={stats.max.toFixed(2)} tone="purple" />
        <StatCard label="Ada Pelanggaran" value={stats.flagged} tone="amber" />
      </div>

      {/* Tabel Rekap */}
      {grouped.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          Belum ada data nilai siswa untuk filter ini.
        </div>
      ) : (
        grouped.map((group) => (
          <div key={group.label} className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            {viewMode === 'per_kelas' && (
              <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-bold text-slate-800">
                {group.label} ({group.rows.length} siswa)
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase">
                  <tr>
                    <th className="px-3 py-2.5">No</th>
                    <th className="px-3 py-2.5">Nama Siswa</th>
                    <th className="px-3 py-2.5">Kelas</th>
                    <th className="px-3 py-2.5">Tgl Lahir</th>
                    <th className="px-3 py-2.5">Waktu Selesai</th>
                    <th className="px-3 py-2.5 text-right">Nilai</th>
                    <th className="px-3 py-2.5 text-center">Pelanggaran</th>
                    <th className="px-3 py-2.5">Pengawasan</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {group.rows.map((r, i) => {
                    const vCount = safeNum(r.violation_count, 0);
                    return (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 text-slate-500">{i + 1}</td>
                        <td className="px-3 py-2.5 font-semibold text-slate-900">{r.student_name}</td>
                        <td className="px-3 py-2.5">{r.student_class}</td>
                        <td className="px-3 py-2.5 text-slate-600">{r.birth_date || '-'}</td>
                        <td className="px-3 py-2.5 text-slate-600">{formatDateTimeID(r.submitted_at)}</td>
                        <td className="px-3 py-2.5 text-right font-bold text-slate-900">{safeNum(r.score, 0).toFixed(2)}</td>
                        <td className="px-3 py-2.5 text-center font-bold">{vCount}</td>
                        <td className="px-3 py-2.5">
                          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            vCount === 0
                              ? 'bg-emerald-100 text-emerald-800'
                              : String(r.proctor_status).includes('Auto')
                                ? 'bg-red-100 text-red-800'
                                : 'bg-amber-100 text-amber-800'
                          }`}>
                            {r.proctor_status || 'Aman'}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">{r.score_status || 'Terkirim'}</td>
                        <td className="px-3 py-2.5 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => setDetailRow(r)}
                            className="font-semibold text-blue-600 hover:underline"
                          >
                            Log
                          </button>
                          {role === 'admin' && (
                            <button
                              type="button"
                              onClick={() => handleDeleteRow(r.id)}
                              className="font-semibold text-red-600 hover:underline"
                            >
                              Hapus
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ))
      )}

      {/* Modal Detail Log Pelanggaran */}
      {detailRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">{detailRow.student_name}</h3>
                <p className="text-xs text-slate-500">Kelas {detailRow.student_class} • Nilai {safeNum(detailRow.score, 0).toFixed(2)}</p>
              </div>
              <button
                type="button"
                onClick={() => setDetailRow(null)}
                className="text-slate-400 hover:text-slate-700 font-bold"
              >
                ✕
              </button>
            </div>
            <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2 text-xs">
              {Array.isArray(detailRow.proctor_logs) && detailRow.proctor_logs.length > 0 ? (
                detailRow.proctor_logs.map((log, i) => (
                  <div key={i} className="rounded-lg bg-white border border-slate-200 px-3 py-2">
                    <span className="font-mono font-bold text-amber-700">[{log.time}]</span>{' '}
                    <span className="text-slate-700">{log.reason}</span>
                  </div>
                ))
              ) : (
                <p className="text-emerald-700 font-medium text-center py-4">Tidak ada catatan pelanggaran pengawasan.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, tone = 'blue' }) {
  const tones = {
    blue: 'bg-blue-50 border-blue-200 text-blue-900',
    emerald: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    purple: 'bg-purple-50 border-purple-200 text-purple-900',
    amber: 'bg-amber-50 border-amber-200 text-amber-900',
  };
  return (
    <div className={`rounded-2xl border p-4 ${tones[tone] || tones.blue}`}>
      <p className="text-xs font-semibold opacity-75">{label}</p>
      <p className="mt-1 text-2xl font-extrabold">{value}</p>
    </div>
  );
}

/* --- TAB 2: PAKET & BANK SOAL (UNGGAH GAMBAR + OPSI DINAMIS + IMPORT CSV) --- */

function BankSoalTab({ role, packages, refreshPackages }) {
  const [selectedPkgId, setSelectedPkgId] = useState(packages[0]?.id || '');
  const [questions, setQuestions] = useState([]);
  const [loadingQ, setLoadingQ] = useState(false);

  const [editingPkg, setEditingPkg] = useState(null);
  const [editingQ, setEditingQ] = useState(null);
  const [showCsvModal, setShowCsvModal] = useState(false);

  useEffect(() => {
    if (!selectedPkgId && packages.length > 0) {
      setSelectedPkgId(packages[0].id);
    }
  }, [packages, selectedPkgId]);

  const loadQuestions = useCallback(async () => {
    if (!selectedPkgId) {
      setQuestions([]);
      return;
    }
    setLoadingQ(true);
    try {
      const qs = await db.listQuestions(selectedPkgId);
      setQuestions(qs);
    } catch (err) {
      alert(err.message);
    } finally {
      setLoadingQ(false);
    }
  }, [selectedPkgId]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  const selectedPkg = packages.find((p) => p.id === selectedPkgId);

  const openNewPackage = () => {
    setEditingPkg({
      id: makeUniqueId('pkg'),
      title: '',
      subject: 'Literasi / Numerasi',
      duration_minutes: 60,
      token: 'TKA' + Math.floor(100 + Math.random() * 900),
      proctor_mode: 'strict_3',
      is_active: true,
      shuffle_questions: false,
    });
  };

  const handleDeletePackage = async (pkg) => {
    if (!window.confirm(`Hapus paket "${pkg.title}" beserta seluruh soalnya?`)) return;
    try {
      await db.deletePackage(pkg.id);
      await refreshPackages();
      if (selectedPkgId === pkg.id) setSelectedPkgId('');
    } catch (err) {
      alert(err.message);
    }
  };

  const openNewQuestion = () => {
    setEditingQ({
      id: makeUniqueQuestionId(questions.length),
      package_id: selectedPkgId,
      order_index: questions.length,
      question_type: 'pg',
      passage: '',
      passage_image: '',
      question_text: '',
      question_image: '',
      options: ['', '', '', ''],
      correct_answer: 'A',
      correct_answers: [],
      explanation: '',
    });
  };

  const handleDeleteQuestion = async (qId) => {
    if (!window.confirm('Hapus butir soal ini?')) return;
    try {
      await db.deleteQuestion(qId);
      loadQuestions();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[310px_1fr]">
      {/* Daftar Paket */}
      <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 h-fit">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">Paket Ujian</h2>
          <button
            type="button"
            onClick={openNewPackage}
            className="rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            + Paket
          </button>
        </div>

        <div className="space-y-2">
          {packages.length === 0 && (
            <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">
              Belum ada paket ujian. Klik <strong>+ Paket</strong> untuk memulai.
            </p>
          )}
          {packages.map((p) => {
            const active = p.id === selectedPkgId;
            return (
              <div
                key={p.id}
                onClick={() => setSelectedPkgId(p.id)}
                className={`cursor-pointer rounded-xl border p-3 transition ${
                  active ? 'border-blue-600 bg-blue-50/70' : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">{p.title}</p>
                    <p className="text-[11px] text-slate-500">
                      Token: <span className="font-mono font-bold text-slate-800">{p.token}</span> • {p.duration_minutes} mnt
                    </p>
                    <p className="text-[11px] mt-0.5 text-slate-500">
                      {getProctorConfig(p.proctor_mode).label}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${p.is_active !== false ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>
                    {p.is_active !== false ? 'Aktif' : 'Tutup'}
                  </span>
                </div>
                <div className="mt-2 flex gap-2 text-xs">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingPkg({ ...p });
                    }}
                    className="font-semibold text-blue-700 hover:underline"
                  >
                    Edit
                  </button>
                  {role === 'admin' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeletePackage(p);
                      }}
                      className="font-semibold text-red-600 hover:underline"
                    >
                      Hapus
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </aside>

      {/* Daftar Soal */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
        {!selectedPkg ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Pilih atau buat paket ujian di sebelah kiri untuk mengelola soal.
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">{selectedPkg.title}</h2>
                <p className="text-xs text-slate-500">
                  {questions.length} butir soal • Token Guru: <strong className="font-mono text-slate-800">{selectedPkg.token}</strong>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={downloadTemplateCSV}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Template CSV
                </button>
                <button
                  type="button"
                  onClick={() => setShowCsvModal(true)}
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Import CSV
                </button>
                <button
                  type="button"
                  onClick={openNewQuestion}
                  className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  + Tambah Soal
                </button>
              </div>
            </div>

            {loadingQ ? (
              <p className="py-8 text-center text-sm text-slate-500">Memuat daftar soal...</p>
            ) : questions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                Belum ada soal pada paket ini. Gunakan tombol <strong>+ Tambah Soal</strong> atau <strong>Import CSV</strong>.
              </div>
            ) : (
              <div className="space-y-3">
                {questions.map((q, idx) => (
                  <div key={q.id} className="rounded-xl border border-slate-200 p-3.5 hover:border-slate-300 transition space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex h-6 min-w-[1.5rem] items-center justify-center rounded bg-slate-900 px-1.5 text-xs font-bold text-white">
                          {idx + 1}
                        </span>
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${q.question_type === 'pg_kompleks' ? 'bg-purple-100 text-purple-800' : 'bg-sky-100 text-sky-800'}`}>
                          {q.question_type === 'pg_kompleks' ? 'PG Kompleks' : 'PG'}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {q.options.length} opsi
                        </span>
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                          Kunci: {q.question_type === 'pg_kompleks' ? (q.correct_answers.join(', ') || '-') : (q.correct_answer || '-')}
                        </span>
                        {(q.question_image || q.passage_image) && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                            Ada Gambar
                          </span>
                        )}
                      </div>
                      <div className="flex gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => setEditingQ({ ...q })}
                          className="font-semibold text-blue-600 hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteQuestion(q.id)}
                          className="font-semibold text-red-600 hover:underline"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>

                    <p className="text-sm font-medium text-slate-900 line-clamp-2">{q.question_text}</p>
                    <div className="flex flex-wrap gap-1.5 text-xs text-slate-600">
                      {q.options.map((opt, oi) => {
                        const lbl = toOptionLabel(oi);
                        const isKey = q.question_type === 'pg_kompleks'
                          ? q.correct_answers.includes(lbl)
                          : q.correct_answer === lbl;
                        return (
                          <span
                            key={oi}
                            className={`rounded-md border px-2 py-0.5 ${isKey ? 'border-emerald-300 bg-emerald-50 font-semibold text-emerald-800' : 'border-slate-200 bg-slate-50'}`}
                          >
                            {lbl}. {opt.length > 35 ? opt.slice(0, 35) + '…' : opt}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      {/* Modal Form Paket */}
      {editingPkg && (
        <PackageEditorModal
          initial={editingPkg}
          onClose={() => setEditingPkg(null)}
          onSaved={async (saved) => {
            setEditingPkg(null);
            await refreshPackages();
            setSelectedPkgId(saved.id);
          }}
        />
      )}

      {/* Modal Form Soal (Unggah Gambar + OptionsEditor Dinamis) */}
      {editingQ && (
        <QuestionEditorModal
          initial={editingQ}
          onClose={() => setEditingQ(null)}
          onSaved={() => {
            setEditingQ(null);
            loadQuestions();
          }}
        />
      )}

      {/* Modal Import CSV Robust */}
      {showCsvModal && selectedPkg && (
        <CSVImportModal
          pkg={selectedPkg}
          currentCount={questions.length}
          onClose={() => setShowCsvModal(false)}
          onImported={() => {
            setShowCsvModal(false);
            loadQuestions();
          }}
        />
      )}
    </div>
  );
}

function PackageEditorModal({ initial, onClose, onSaved }) {
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return alert('Judul paket wajib diisi.');
    if (!form.token.trim()) return alert('Token sesi wajib diisi.');
    setSaving(true);
    try {
      const saved = await db.upsertPackage({
        ...form,
        title: form.title.trim(),
        token: form.token.trim().toUpperCase().replace(/\s+/g, ''),
        duration_minutes: Math.max(5, safeNum(form.duration_minutes, 60)),
      });
      onSaved(saved);
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <form onSubmit={handleSave} className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-3">
        <h3 className="text-base font-bold text-slate-900">Pengaturan Paket Ujian</h3>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Judul Paket</label>
          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Contoh: Simulasi TKA Literasi Paket 1"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Token Sesi</label>
            <input
              type="text"
              value={form.token}
              onChange={(e) => setForm({ ...form, token: e.target.value.toUpperCase().replace(/\s+/g, '') })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm font-bold uppercase"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Durasi (Menit)</label>
            <input
              type="number"
              min="5"
              value={form.duration_minutes}
              onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Mode Pengawasan (Mode Fokus Jujur)</label>
          <select
            value={form.proctor_mode}
            onChange={(e) => setForm({ ...form, proctor_mode: e.target.value })}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {PROCTOR_MODES.map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-4 pt-1 text-xs">
          <label className="inline-flex items-center gap-2 font-medium text-slate-700">
            <input
              type="checkbox"
              checked={form.is_active !== false}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
            />
            Paket Aktif (Bisa dikerjakan siswa)
          </label>
          <label className="inline-flex items-center gap-2 font-medium text-slate-700">
            <input
              type="checkbox"
              checked={Boolean(form.shuffle_questions)}
              onChange={(e) => setForm({ ...form, shuffle_questions: e.target.checked })}
            />
            Acak urutan soal
          </label>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700">
            Batal
          </button>
          <button type="submit" disabled={saving} className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700">
            {saving ? 'Menyimpan...' : 'Simpan Paket'}
          </button>
        </div>
      </form>
    </div>
  );
}

function QuestionEditorModal({ initial, onClose, onSaved }) {
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const isMultiple = form.question_type === 'pg_kompleks';

  const handleSave = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!form.question_text.trim()) {
      setErrorMsg('Teks pertanyaan wajib diisi.');
      return;
    }
    const optErr = validateQuestionOptions({
      options: form.options,
      isMultiple,
      correctAnswer: form.correct_answer,
      correctAnswers: form.correct_answers,
    });
    if (optErr) {
      setErrorMsg(optErr);
      return;
    }

    setSaving(true);
    try {
      await db.upsertQuestion({
        ...form,
        question_text: form.question_text.trim(),
        passage: form.passage.trim(),
        explanation: form.explanation.trim(),
        options: form.options.map((o) => String(o ?? '').trim()),
      });
      onSaved();
    } catch (err) {
      setErrorMsg(err.message || 'Gagal menyimpan soal.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-6 overflow-y-auto">
      <form onSubmit={handleSave} className="my-auto w-full max-w-2xl rounded-2xl bg-white p-5 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-base font-bold text-slate-900">Form Butir Soal</h3>
          <button type="button" onClick={onClose} className="font-bold text-slate-400 hover:text-slate-700">✕</button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tipe Soal</label>
            <select
              value={form.question_type}
              onChange={(e) => {
                const nextType = e.target.value;
                setForm((prev) => ({
                  ...prev,
                  question_type: nextType,
                  correct_answer: nextType === 'pg' ? (prev.correct_answer || prev.correct_answers?.[0] || 'A') : '',
                  correct_answers: nextType === 'pg_kompleks' ? (prev.correct_answers?.length ? prev.correct_answers : (prev.correct_answer ? [prev.correct_answer] : [])) : [],
                }));
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="pg">Pilihan Ganda (1 jawaban benar)</option>
              <option value="pg_kompleks">PG Kompleks (skor parsial, &gt;1 jawaban)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Urutan Soal</label>
            <input
              type="number"
              min="0"
              value={form.order_index}
              onChange={(e) => setForm({ ...form, order_index: safeNum(e.target.value, 0) })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Wacana / Bacaan (Opsional)</label>
          <textarea
            rows={3}
            value={form.passage}
            onChange={(e) => setForm({ ...form, passage: e.target.value })}
            placeholder="Tempel teks bacaan atau stimulus soal di sini jika ada..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <ImageUploadField
          label="Gambar Wacana (Opsional)"
          helper="Format JPG, PNG, atau WebP (dikompresi otomatis agar ringan)."
          value={form.passage_image}
          onChange={(url) => setForm((prev) => ({ ...prev, passage_image: url }))}
        />

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Pertanyaan *</label>
          <textarea
            rows={3}
            value={form.question_text}
            onChange={(e) => setForm({ ...form, question_text: e.target.value })}
            placeholder="Tulis pertanyaan dengan jelas..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <ImageUploadField
          label="Gambar Soal (Opsional)"
          helper="Unggah langsung dari Chromebook/HP — tidak perlu URL gambar."
          value={form.question_image}
          onChange={(url) => setForm((prev) => ({ ...prev, question_image: url }))}
        />

        <div className="rounded-xl border border-slate-200 p-3.5 bg-white">
          <OptionsEditor
            options={form.options}
            isMultiple={isMultiple}
            correctAnswer={form.correct_answer}
            correctAnswers={form.correct_answers}
            onChange={({ options, correctAnswer, correctAnswers }) =>
              setForm((prev) => ({ ...prev, options, correctAnswer, correctAnswers }))
            }
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Pembahasan (Opsional)</label>
          <textarea
            rows={2}
            value={form.explanation}
            onChange={(e) => setForm({ ...form, explanation: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        {errorMsg && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
            {errorMsg}
          </p>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700">
            Batal
          </button>
          <button type="submit" disabled={saving} className="rounded-lg bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-700">
            {saving ? 'Menyimpan...' : 'Simpan Soal'}
          </button>
        </div>
      </form>
    </div>
  );
}

function CSVImportModal({ pkg, currentCount, onClose, onImported }) {
  const [rawText, setRawText] = useState('');
  const [mode, setMode] = useState('append'); // append | replace
  const [parsed, setParsed] = useState(null);
  const [saving, setSaving] = useState(false);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    setRawText(text);
    setParsed(mapCSVRowsToQuestions(text, pkg.id, mode === 'append' ? currentCount : 0));
  };

  const handleParseText = () => {
    setParsed(mapCSVRowsToQuestions(rawText, pkg.id, mode === 'append' ? currentCount : 0));
  };

  const handleSaveImport = async () => {
    if (!parsed || parsed.questions.length === 0) return;
    setSaving(true);
    try {
      const replacePkg = mode === 'replace' ? pkg.id : null;
      const toSave = parsed.questions.map((q, i) => ({
        ...q,
        order_index: (mode === 'append' ? currentCount : 0) + i,
      }));
      await db.insertQuestionsBatch(toSave, replacePkg);
      alert(
        `${toSave.length} soal berhasil diimpor!` +
          (parsed.skipped.length > 0 ? ` (${parsed.skipped.length} baris dilewati.)` : '')
      );
      onImported();
    } catch (err) {
      alert(err.message || 'Gagal mengimpor soal ke database.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-6 overflow-y-auto">
      <div className="my-auto w-full max-w-2xl rounded-2xl bg-white p-5 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">Import Soal Format CSV</h3>
            <p className="text-xs text-slate-500">Mendukung koma (,), titik koma (;) dari Excel Indonesia, tanda kutip, dan Enter di dalam sel.</p>
          </div>
          <button type="button" onClick={onClose} className="font-bold text-slate-400 hover:text-slate-700">✕</button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <label className="cursor-pointer rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700">
              Pilih File CSV
              <input type="file" accept=".csv,.txt" className="hidden" onChange={handleFile} />
            </label>
            <button
              type="button"
              onClick={downloadTemplateCSV}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Unduh Template CSV
            </button>
          </div>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
          >
            <option value="append">Tambahkan ke soal yang ada</option>
            <option value="replace">Ganti seluruh soal paket</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Atau Tempel Isi CSV Secara Langsung</label>
          <textarea
            rows={4}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="tipe,wacana,pertanyaan,opsi_a,opsi_b,opsi_c,opsi_d,kunci,pembahasan"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
          />
          <button
            type="button"
            onClick={handleParseText}
            className="mt-2 rounded-lg border border-blue-300 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
          >
            Periksa & Pratinjau CSV
          </button>
        </div>

        {parsed && (
          <div className="space-y-3 rounded-xl border border-slate-200 p-3.5 bg-slate-50/50">
            <div className="flex flex-wrap gap-3 text-xs font-bold">
              <span className="text-emerald-700">✓ {parsed.questions.length} soal siap diimpor</span>
              <span className={parsed.skipped.length > 0 ? 'text-amber-700' : 'text-slate-500'}>
                ! {parsed.skipped.length} baris dilewati
              </span>
            </div>

            {parsed.skipped.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900 space-y-1 max-h-32 overflow-y-auto">
                {parsed.skipped.map((s, i) => (
                  <p key={i}><strong>Baris {s.rowNum}:</strong> {s.reason}</p>
                ))}
              </div>
            )}

            {parsed.questions.length > 0 && (
              <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-white">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-slate-100 text-slate-600 sticky top-0">
                    <tr>
                      <th className="px-2 py-1.5">#</th>
                      <th className="px-2 py-1.5">Tipe</th>
                      <th className="px-2 py-1.5">Pertanyaan</th>
                      <th className="px-2 py-1.5">Opsi</th>
                      <th className="px-2 py-1.5">Kunci</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsed.questions.map((q, i) => (
                      <tr key={q.id}>
                        <td className="px-2 py-1.5">{i + 1}</td>
                        <td className="px-2 py-1.5">{q.question_type === 'pg_kompleks' ? 'PGK' : 'PG'}</td>
                        <td className="px-2 py-1.5 max-w-[260px] truncate">{q.question_text}</td>
                        <td className="px-2 py-1.5">{q.options.length}</td>
                        <td className="px-2 py-1.5 font-bold text-emerald-700">
                          {q.question_type === 'pg_kompleks' ? q.correct_answers.join(',') : q.correct_answer}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700">
            Batal
          </button>
          <button
            type="button"
            disabled={saving || !parsed || parsed.questions.length === 0}
            onClick={handleSaveImport}
            className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-40"
          >
            {saving ? 'Menyimpan...' : `Simpan ${parsed?.questions.length || 0} Soal`}
          </button>
        </div>
      </div>
    </div>
  );
}

/* --- TAB 3: ANALISIS BUTIR SOAL (CTT) --- */

function AnalysisTab({ packages }) {
  const [selectedPkgId, setSelectedPkgId] = useState(packages[0]?.id || '');
  const [selectedClass, setSelectedClass] = useState('ALL');
  const [questions, setQuestions] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedPkgId && packages.length > 0) setSelectedPkgId(packages[0].id);
  }, [packages, selectedPkgId]);

  useEffect(() => {
    if (!selectedPkgId) return;
    let alive = true;
    setLoading(true);
    Promise.all([db.listQuestions(selectedPkgId), db.listResults(selectedPkgId)])
      .then(([qs, rs]) => {
        if (!alive) return;
        setQuestions(qs);
        setResults(rs);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [selectedPkgId]);

  const analysis = useMemo(() => {
    const filtered = results.filter((r) => selectedClass === 'ALL' || r.student_class === selectedClass);
    const n = filtered.length;
    if (n === 0 || questions.length === 0) return { n, items: [] };

    const sorted = [...filtered].sort((a, b) => safeNum(b.score) - safeNum(a.score));
    const groupSize = Math.max(1, Math.round(n * 0.27));
    const upper = sorted.slice(0, groupSize);
    const lower = sorted.slice(-groupSize);

    const items = questions.map((q, idx) => {
      const avg = (list) => {
        if (list.length === 0) return 0;
        const total = list.reduce((acc, r) => acc + computeQuestionScoreRatio(q, (r.answers || {})[q.id]), 0);
        return total / list.length;
      };
      const pVal = avg(filtered);
      const dVal = n >= 2 ? avg(upper) - avg(lower) : 0;

      let diffLabel = 'Sedang';
      if (pVal < 0.3) diffLabel = 'Sukar';
      else if (pVal > 0.7) diffLabel = 'Mudah';

      let discLabel = 'Revisi';
      if (dVal >= 0.4) discLabel = 'Sangat Baik';
      else if (dVal >= 0.3) discLabel = 'Baik';
      else if (dVal >= 0.2) discLabel = 'Cukup';

      const distractorCounts = q.options.map((_, oi) => {
        const lbl = toOptionLabel(oi);
        const cnt = filtered.filter((r) => {
          const a = (r.answers || {})[q.id];
          return Array.isArray(a) ? a.includes(lbl) : a === lbl;
        }).length;
        return { label: lbl, count: cnt, pct: n > 0 ? (cnt / n) * 100 : 0 };
      });

      return { id: q.id, num: idx + 1, type: q.question_type, text: q.question_text, pVal, dVal, diffLabel, discLabel, keys: q.question_type === 'pg_kompleks' ? q.correct_answers : [q.correct_answer], distractorCounts };
    });

    return { n, items };
  }, [questions, results, selectedClass]);

  const exportCTT = () => {
    const header = ['No', 'Tipe', 'Ringkasan Soal', 'Tingkat Kesukaran (P)', 'Kategori P', 'Daya Pembeda (D)', 'Kategori D', 'Kunci'];
    const lines = analysis.items.map((it) => [it.num, it.type, it.text.slice(0, 80), it.pVal.toFixed(2), it.diffLabel, it.dVal.toFixed(2), it.discLabel, it.keys.join(',')].map(csvCell).join(','));
    downloadFile('analisis_butir_ctt.csv', '\uFEFF' + [header.join(','), ...lines].join('\r\n'), 'text/csv;charset=utf-8;');
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <select value={selectedPkgId} onChange={(e) => setSelectedPkgId(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
            {packages.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
          <select value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="ALL">Semua Kelas</option>
            {CONFIG.CLASSES.map((c) => <option key={c} value={c}>Kelas {c}</option>)}
          </select>
        </div>
        <button type="button" disabled={analysis.items.length === 0} onClick={exportCTT} className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40">
          Export Analisis CSV
        </button>
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-slate-500">Menghitung analisis butir...</p>
      ) : analysis.n === 0 || analysis.items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          Memerlukan minimal 1 paket bersoal dan 1 peserta yang sudah mengumpulkan jawaban.
        </div>
      ) : (
        <div className="space-y-3">
          <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-2.5 text-xs text-blue-900">
            Analisis dihitung dari <strong>{analysis.n} peserta</strong> (kelompok atas & bawah 27%). Disarankan minimal 15–30 peserta agar indeks Daya Pembeda (D) stabil.
          </div>
          {analysis.items.map((it) => (
            <div key={it.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-slate-500">Soal #{it.num} • {it.type === 'pg_kompleks' ? 'PG Kompleks' : 'PG'}</p>
                  <p className="text-sm font-semibold text-slate-900 line-clamp-2">{it.text}</p>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold">
                    P = {it.pVal.toFixed(2)} ({it.diffLabel})
                  </span>
                  <span className={`rounded-lg px-2.5 py-1 font-semibold ${it.dVal >= 0.3 ? 'bg-emerald-100 text-emerald-800' : it.dVal >= 0.2 ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-800'}`}>
                    D = {it.dVal.toFixed(2)} ({it.discLabel})
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {it.distractorCounts.map((dc) => {
                  const isKey = it.keys.includes(dc.label);
                  return (
                    <div key={dc.label} className="flex items-center gap-2 text-xs">
                      <span className={`w-6 font-bold ${isKey ? 'text-emerald-700' : 'text-slate-600'}`}>{dc.label}{isKey ? '*' : ''}</span>
                      <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div className={`h-full ${isKey ? 'bg-emerald-500' : 'bg-slate-400'}`} style={{ width: `${Math.min(100, dc.pct)}%` }} />
                      </div>
                      <span className="w-20 text-right text-slate-600">{dc.count} ({dc.pct.toFixed(0)}%)</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* --- TAB 4: PENGATURAN & SQL SUPABASE --- */

function SettingsTab({ role }) {
  const [testResult, setTestResult] = useState('');
  const [testing, setTesting] = useState(false);

  const runHealthCheck = async () => {
    if (!isSupabaseConfigured()) {
      setTestResult('Supabase belum diisi pada CONFIG di src/App.jsx atau Environment Variables Vercel.');
      return;
    }
    setTesting(true);
    setTestResult('Memeriksa koneksi database & storage...');
    try {
      await sbRequest(`${CONFIG.TABLES.packages}?select=id&limit=1`);
      const bucketCheck = await fetch(`${sbBaseUrl()}/storage/v1/object/list/${CONFIG.SUPABASE_BUCKET}`, {
        method: 'POST',
        headers: buildSupabaseHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ prefix: '', limit: 1 }),
      });
      if (bucketCheck.ok) {
        setTestResult('BERHASIL: Tabel database Supabase dan bucket tka-images merespons normal.');
      } else {
        setTestResult(`Database OK, tetapi bucket "${CONFIG.SUPABASE_BUCKET}" belum merespons (${bucketCheck.status}). Jalankan skrip SQL di bawah.`);
      }
    } catch (err) {
      setTestResult(`GAGAL: ${err.message}`);
    } finally {
      setTesting(false);
    }
  };

  const copySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SETUP_SQL);
      alert('Skrip SQL berhasil disalin! Tempel ke Supabase SQL Editor lalu klik Run.');
    } catch {
      alert('Gagal menyalin otomatis. Silakan blok dan salin teks SQL secara manual.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        <h2 className="text-base font-bold text-slate-900">Status & Cara Akses Portal Guru</h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
            <p className="font-bold text-slate-800">Koneksi Database</p>
            <p className="text-slate-600">Status: <strong>{isSupabaseConfigured() ? 'Supabase Terhubung' : 'Belum Dikonfigurasi (Mode Lokal)'}</strong></p>
            <p className="text-slate-600">Bucket Gambar: <code>{CONFIG.SUPABASE_BUCKET}</code></p>
            <button type="button" onClick={runHealthCheck} disabled={testing} className="mt-2 rounded-lg bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
              {testing ? 'Menguji...' : 'Uji Koneksi Supabase'}
            </button>
            {testResult && <p className="pt-1 font-medium text-slate-800">{testResult}</p>}
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
            <p className="font-bold text-slate-800">Cara Membuka Portal Guru (Tersembunyi dari Siswa)</p>
            <ul className="list-disc pl-4 space-y-1 text-slate-600">
              <li>Tambahkan <code>#guru</code> atau <code>?portal=guru</code> di akhir alamat web</li>
              <li>Tekan <code>Ctrl + Shift + G</code> pada keyboard Chromebook/laptop</li>
              <li>Ketuk badge <strong>TKA</strong> di halaman siswa 5 kali cepat (khusus HP)</li>
            </ul>
          </div>
        </div>
      </div>

      {role === 'admin' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">Skrip Setup SQL Supabase (Tabel + Bucket Gambar)</h2>
              <p className="text-xs text-slate-500">Jalankan satu kali di menu <strong>SQL Editor</strong> dasbor Supabase.</p>
            </div>
            <button type="button" onClick={copySql} className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800">
              Salin SQL
            </button>
          </div>
          <pre className="max-h-96 overflow-auto rounded-xl bg-slate-900 p-4 text-[11px] leading-relaxed text-emerald-200">
            {SUPABASE_SETUP_SQL}
          </pre>
        </div>
      )}
    </div>
  );
}

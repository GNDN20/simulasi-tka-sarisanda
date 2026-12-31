import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';

/* ============================================================================
 * SIMULASI TKA - SDN JOGOSARI I PANDAAN (VERSI 2.2 - SATU KESATUAN UTUH)
 * ----------------------------------------------------------------------------
 * File ini siap disalin/diunggah langsung ke: src/App.jsx (Vite + React)
 * Pembaruan Utama v2.2 (Zero-Migration — tanpa mengubah skema SQL Supabase):
 *  - Unggah Gambar pada Pernyataan / Pilihan Jawaban tipe Benar-Salah:
 *    mendukung teks saja, gambar saja, atau kombinasi teks + gambar, kompresi
 *    otomatis (subfolder opsi/), pratinjau + status/error per baris berbasis ID,
 *    kunci tombol Simpan Soal saat mengunggah, tombol Perbesar (lightbox) di
 *    layar siswa, thumbnail di Bank Soal & Analisis Butir, serta dukungan kolom
 *    CSV gambar_opsi_a..h untuk soal Benar-Salah.
 * Pembaruan Utama v2.1 (Zero-Migration — tanpa mengubah skema SQL Supabase):
 *  0. Unggah Gambar pada Pilihan Jawaban (PG & PG Kompleks): mendukung teks,
 *     gambar saja, atau kombinasi teks + gambar, kompresi ringan (subfolder
 *     opsi/), grid 2 kolom otomatis + tombol Perbesar di layar siswa, thumbnail
 *     di Bank Soal & Analisis Butir, kolom CSV gambar_opsi_a..h, serta
 *     perbaikan bug penyimpanan kunci jawaban di form edit soal.
 * Pembaruan Utama v2.0 (Zero-Migration — tetap kompatibel penuh):
 *  1. 4 Tipe Soal Lengkap: Pilihan Ganda (PG, 2–8 opsi), PG Kompleks,
 *     Benar-Salah (multi pernyataan), dan Menjodohkan (+ pengecoh opsional).
 *  2. Editor Teks Kaya & Rumus Matematika Offline (Tanpa CDN Eksternal):
 *     Toolbar Tebal (**), Miring (*), Garis Bawah (__), Pecahan, Pangkat,
 *     Subskrip, Akar, serta simbol matematika ($...$ dan $$...$$).
 *  3. Dual-Mode Penskoran: Otomatis (bobot 1) atau Bobot Manual (>= 0.5)
 *     plus opsi Skor Parsial vs Benar Semua (All-or-Nothing).
 *  4. Nilai Akhir Langsung Tampil di halaman selesai siswa beserta rincian
 *     poin, jumlah terjawab, status pengiriman, dan pesan apresiasi.
 *  5. Tab Pengawasan Langsung (Real-Time) untuk memantau pelanggaran,
 *     distribusi bentuk pelanggaran, dan log detail per siswa.
 *  6. Koreksi Nilai Manual di Portal Guru (Rekap Nilai) & Export Excel/CSV
 *     dilengkapi kolom Poin Diperoleh dan Bentuk Pelanggaran.
 *  7. Import CSV v2 (mendukung 4 tipe soal, pengecoh, mode_skor, bobot,
 *     parsial, dan tetap kompatibel penuh dengan CSV v1).
 *  8. AppErrorBoundary & tombol Lihat/Sembunyikan sandi Login Guru.
 *
 * CARA MEMBUKA PORTAL GURU (tersembunyi dari layar siswa):
 *  - Tambahkan #guru atau ?portal=guru di akhir alamat web
 *  - ATAU tekan Ctrl + Shift + G di keyboard (Chromebook/Laptop)
 *  - ATAU ketuk/klik badge TKA 5 kali cepat (di HP/Tablet)
 * ========================================================================== */

const env = (typeof import.meta !== 'undefined' && import.meta.env) ? import.meta.env : {};

const CONFIG = {
  SCHOOL_NAME: 'SDN Jogosari I Pandaan',
  APP_TITLE: 'Simulasi TKA',
  // GANTI 4 NILAI DI BAWAH (atau atur di Vercel Environment Variables dengan prefix VITE_)
  SUPABASE_URL: env.VITE_SUPABASE_URL || 'https://dcrslhcaqatmxbbuptyv.supabase.co',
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

const QUESTION_TYPES = [
  { value: 'pg', label: 'Pilihan Ganda', short: 'PG', badge: 'bg-sky-100 text-sky-800 border-sky-200' },
  { value: 'pg_kompleks', label: 'PG Kompleks', short: 'PGK', badge: 'bg-purple-100 text-purple-800 border-purple-200' },
  { value: 'benar_salah', label: 'Benar - Salah', short: 'B/S', badge: 'bg-amber-100 text-amber-800 border-amber-200' },
  { value: 'menjodohkan', label: 'Menjodohkan', short: 'Jodoh', badge: 'bg-teal-100 text-teal-800 border-teal-200' },
];

const getQuestionTypeMeta = (type) =>
  QUESTION_TYPES.find((t) => t.value === type) || QUESTION_TYPES[0];

const APP_VERSION = 'v2.2';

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

-- Storage bucket untuk unggah gambar soal, wacana & pilihan jawaban (maks. 1 MB setelah kompresi)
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

function validateQuestionOptions({ options, optionImages = [], isMultiple, correctAnswer, correctAnswers }) {
  const cleanOptions = (Array.isArray(options) ? options : []).map((o) => String(o ?? '').trim());
  const cleanImages = cleanOptions.map((_, i) => String(optionImages?.[i] ?? '').trim());
  if (cleanOptions.length < 2) {
    return 'Minimal harus terdapat 2 pilihan jawaban.';
  }
  const emptyIndex = cleanOptions.findIndex((o, i) => o === '' && cleanImages[i] === '');
  if (emptyIndex !== -1) {
    return `Pilihan ${toOptionLabel(emptyIndex)} masih kosong (isi teks atau unggah gambar).`;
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

function normalizeProctorLogs(raw) {
  let list = raw;
  if (typeof list === 'string') {
    try {
      list = JSON.parse(list);
    } catch {
      return list.trim() ? [{ time: '-', iso: '', reason: list.trim() }] : [];
    }
  }
  if (!Array.isArray(list)) return [];
  return list
    .map((entry) => {
      if (typeof entry === 'string') {
        const clean = entry.trim();
        return clean ? { time: '-', iso: '', reason: clean } : null;
      }
      if (entry && typeof entry === 'object') {
        const reason = String(entry.reason || entry.message || entry.event || 'Pelanggaran terdeteksi').trim();
        return {
          time: String(entry.time || '-'),
          iso: String(entry.iso || ''),
          reason,
        };
      }
      return null;
    })
    .filter(Boolean);
}

function formatViolationSummaryText(logsRaw) {
  const logs = normalizeProctorLogs(logsRaw);
  if (logs.length === 0) return '-';
  const grouped = logs.reduce((acc, l) => {
    acc[l.reason] = (acc[l.reason] || 0) + 1;
    return acc;
  }, {});
  return Object.entries(grouped)
    .map(([r, c]) => `${c}x ${r}`)
    .join('; ');
}

function normalizeQuestionType(rawType) {
  const t = String(rawType || 'pg').trim().toLowerCase();
  if (t.includes('kompleks') || ['pgk', 'pk', 'mcma'].includes(t) || t.includes('multi')) return 'pg_kompleks';
  if (t.includes('benar') || ['bs', 'b/s', 'true_false', 'tf'].includes(t)) return 'benar_salah';
  if (t.includes('jodoh') || t.includes('matching') || t === 'pair') return 'menjodohkan';
  return 'pg';
}

function normalizeQuestion(q, idx = 0) {
  let rawOpts = q?.options;
  if (typeof rawOpts === 'string') {
    try {
      rawOpts = JSON.parse(rawOpts);
    } catch {
      rawOpts = [];
    }
  }

  // Deteksi format Zero-Migration v2 (__v: 2) yang tersimpan di kolom JSONB options
  const isV2Wrapper =
    rawOpts && typeof rawOpts === 'object' && !Array.isArray(rawOpts) && Number(rawOpts.__v) === 2;

  let optsList = [];
  if (isV2Wrapper) {
    optsList = Array.isArray(rawOpts.options) ? rawOpts.options : [];
  } else if (Array.isArray(rawOpts)) {
    optsList = rawOpts;
  } else if (rawOpts && typeof rawOpts === 'object') {
    const keys = Object.keys(rawOpts).sort();
    optsList = keys.map((k) => String(rawOpts[k] ?? ''));
  }

  const cleanOptions = optsList.map((o) =>
    typeof o === 'object' && o !== null ? String(o.text ?? o.label ?? '') : String(o ?? '')
  );
  const extractedOptionImages = optsList.map((o) =>
    typeof o === 'object' && o !== null ? String(o.image ?? o.image_url ?? '').trim() : ''
  );
  const rawOptImgs = isV2Wrapper
    ? (Array.isArray(rawOpts.option_images) ? rawOpts.option_images : [])
    : (Array.isArray(q?.option_images)
        ? q.option_images
        : (Array.isArray(q?.optionImages) ? q.optionImages : []));
  const finalOptions = cleanOptions.length >= 2 ? cleanOptions : ['', '', '', ''];
  const cleanOptionImages = finalOptions.map((_, oi) =>
    String(rawOptImgs[oi] ?? extractedOptionImages[oi] ?? '').trim()
  );

  const qType = normalizeQuestionType(q?.question_type ?? q?.type ?? (isV2Wrapper ? rawOpts.question_type : 'pg'));
  const isMultiple = qType === 'pg_kompleks';

  let correctArr = q?.correct_answers ?? q?.correctAnswers ?? [];
  if (typeof correctArr === 'string') {
    try {
      correctArr = JSON.parse(correctArr);
    } catch {
      correctArr = correctArr.split(/[,;|/\s]+/).filter(Boolean);
    }
  }
  const normalizedSingle = String(q?.correct_answer ?? q?.correctAnswer ?? '').trim().toUpperCase();
  const normalizedMultiple = Array.isArray(correctArr)
    ? [...new Set(correctArr.map((k) => String(k || '').trim().toUpperCase()).filter((k) => /^[A-H]$/.test(k)))].sort()
    : [];

  // Statements (Benar - Salah)
  const rawStatements = isV2Wrapper ? rawOpts.statements : q?.statements;
  const statements = Array.isArray(rawStatements) && rawStatements.length > 0
    ? rawStatements.map((s, si) => ({
        id: String(s?.id || `s${si + 1}`),
        text: String(s?.text ?? ''),
        image: String(s?.image ?? s?.image_url ?? '').trim(),
        answer: String(s?.answer || 'B').toUpperCase() === 'S' ? 'S' : 'B',
      }))
    : [{ id: 's1', text: '', image: '', answer: 'B' }];

  // Pairs & Distractors (Menjodohkan)
  const rawPairs = isV2Wrapper ? rawOpts.pairs : q?.pairs;
  const pairs = Array.isArray(rawPairs) && rawPairs.length > 0
    ? rawPairs.map((p, pi) => ({
        id: String(p?.id || `p${pi + 1}`),
        left: String(p?.left ?? ''),
        right: String(p?.right ?? ''),
      }))
    : [
        { id: 'p1', left: '', right: '' },
        { id: 'p2', left: '', right: '' },
      ];

  const rawDistractors = isV2Wrapper ? rawOpts.distractors : q?.distractors;
  const distractors = Array.isArray(rawDistractors)
    ? rawDistractors.map((d) => String(d ?? ''))
    : [];

  // Dual-mode penskoran
  const rawScoreMode = String((isV2Wrapper ? rawOpts.score_mode : q?.score_mode) || 'auto').toLowerCase();
  const scoreMode = rawScoreMode === 'manual' ? 'manual' : 'auto';
  const rawMaxScore = safeNum(isV2Wrapper ? rawOpts.max_score : q?.max_score, 1);
  const maxScore = scoreMode === 'manual' ? Math.max(0.5, rawMaxScore) : 1;
  const rawPartial = isV2Wrapper ? rawOpts.partial_scoring : q?.partial_scoring;
  const partialScoring = rawPartial === false ? false : true;

  return {
    id: String(q?.id || makeUniqueQuestionId(idx)),
    package_id: String(q?.package_id || ''),
    order_index: safeNum(q?.order_index, idx),
    question_type: qType,
    passage: String(q?.passage || ''),
    passage_image: String(q?.passage_image || ''),
    question_text: String(q?.question_text || q?.question || ''),
    question_image: String(q?.question_image || q?.image_url || ''),
    options: finalOptions,
    option_images: cleanOptionImages,
    statements,
    pairs,
    distractors,
    correct_answer: isMultiple ? '' : (qType === 'pg' ? normalizedSingle : ''),
    correct_answers: isMultiple
      ? (normalizedMultiple.length > 0 ? normalizedMultiple : (normalizedSingle ? [normalizedSingle] : []))
      : [],
    explanation: String(q?.explanation || ''),
    score_mode: scoreMode,
    max_score: maxScore,
    partial_scoring: partialScoring,
  };
}

function serializeQuestionForDb(question, fallbackOrderIndex = 0) {
  const clean = normalizeQuestion(question, fallbackOrderIndex);
  const isPG = clean.question_type === 'pg' || clean.question_type === 'pg_kompleks';
  const optionsWrapper = {
    __v: 2,
    question_type: clean.question_type,
    options: isPG ? clean.options : [],
    option_images: isPG ? clean.option_images.map((u) => String(u ?? '').trim()) : [],
    statements: clean.question_type === 'benar_salah'
      ? clean.statements.map((s) => ({
          id: String(s.id || 's1'),
          text: String(s.text ?? '').trim(),
          image: String(s.image ?? '').trim(),
          answer: String(s.answer || 'B').toUpperCase() === 'S' ? 'S' : 'B',
        }))
      : [],
    pairs: clean.question_type === 'menjodohkan' ? clean.pairs : [],
    distractors: clean.question_type === 'menjodohkan' ? clean.distractors.filter((d) => String(d).trim() !== '') : [],
    score_mode: clean.score_mode,
    max_score: clean.score_mode === 'manual' ? Math.max(0.5, safeNum(clean.max_score, 1)) : 1,
    partial_scoring: clean.partial_scoring !== false,
  };

  return {
    id: clean.id,
    package_id: clean.package_id,
    order_index: safeNum(clean.order_index, fallbackOrderIndex),
    question_type: clean.question_type,
    passage: clean.passage,
    passage_image: clean.passage_image,
    question_text: clean.question_text,
    question_image: clean.question_image,
    options: optionsWrapper,
    correct_answer: clean.question_type === 'pg' ? clean.correct_answer : '',
    correct_answers: clean.question_type === 'pg_kompleks' ? clean.correct_answers : [],
    explanation: clean.explanation,
  };
}

function getQuestionMaxWeight(question) {
  return question?.score_mode === 'manual' ? Math.max(0.5, safeNum(question?.max_score, 1)) : 1;
}

function getProctorConfig(mode) {
  return PROCTOR_MODES.find((m) => m.value === mode) || PROCTOR_MODES[0];
}

function isAnswerFilled(question, studentSelection) {
  if (!question) return false;
  const qType = question.question_type;
  if (qType === 'pg') {
    const val = Array.isArray(studentSelection) ? studentSelection[0] : studentSelection;
    return Boolean(val && String(val).trim() !== '');
  }
  if (qType === 'pg_kompleks') {
    return Array.isArray(studentSelection) && studentSelection.length > 0;
  }
  if (qType === 'benar_salah') {
    const stmts = Array.isArray(question.statements) ? question.statements : [];
    if (stmts.length === 0 || !studentSelection || typeof studentSelection !== 'object') return false;
    return stmts.every((s) => studentSelection[s.id] === 'B' || studentSelection[s.id] === 'S');
  }
  if (qType === 'menjodohkan') {
    const pairs = Array.isArray(question.pairs) ? question.pairs : [];
    if (pairs.length === 0 || !studentSelection || typeof studentSelection !== 'object') return false;
    return pairs.every((p) => String(studentSelection[p.id] || '').trim() !== '');
  }
  return false;
}

function isAnswerPartiallyFilled(question, studentSelection) {
  if (!question || isAnswerFilled(question, studentSelection)) return false;
  if (!studentSelection || typeof studentSelection !== 'object') return false;
  if (question.question_type === 'benar_salah') {
    return (question.statements || []).some((s) => studentSelection[s.id] === 'B' || studentSelection[s.id] === 'S');
  }
  if (question.question_type === 'menjodohkan') {
    return (question.pairs || []).some((p) => String(studentSelection[p.id] || '').trim() !== '');
  }
  return false;
}

function computeQuestionScoreRatio(question, studentSelection) {
  const qType = question?.question_type || 'pg';
  const allowPartial = question?.partial_scoring !== false;

  if (qType === 'pg') {
    const selected = Array.isArray(studentSelection) ? String(studentSelection[0] || '') : String(studentSelection || '');
    return selected.toUpperCase() === String(question.correct_answer || '').toUpperCase() && selected !== '' ? 1 : 0;
  }

  if (qType === 'pg_kompleks') {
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
    if (!allowPartial) {
      return right === keys.size && wrong === 0 ? 1 : 0;
    }
    return Math.max(0, (right - wrong) / keys.size);
  }

  if (qType === 'benar_salah') {
    const stmts = Array.isArray(question.statements) ? question.statements : [];
    if (stmts.length === 0) return 0;
    const map = studentSelection && typeof studentSelection === 'object' ? studentSelection : {};
    let right = 0;
    stmts.forEach((s) => {
      if (String(map[s.id] || '').toUpperCase() === String(s.answer || '').toUpperCase()) {
        right += 1;
      }
    });
    if (!allowPartial) return right === stmts.length ? 1 : 0;
    return right / stmts.length;
  }

  if (qType === 'menjodohkan') {
    const pairs = Array.isArray(question.pairs) ? question.pairs : [];
    if (pairs.length === 0) return 0;
    const map = studentSelection && typeof studentSelection === 'object' ? studentSelection : {};
    let right = 0;
    pairs.forEach((p) => {
      const picked = String(map[p.id] || '').trim();
      const target = String(p.right || '').trim();
      if (picked !== '' && picked === target) right += 1;
    });
    if (!allowPartial) return right === pairs.length ? 1 : 0;
    return right / pairs.length;
  }

  return 0;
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
    const payload = {
      id: String(pkg.id),
      title: String(pkg.title || '').trim(),
      subject: String(pkg.subject || ''),
      duration_minutes: Math.max(5, safeNum(pkg.duration_minutes, 60)),
      token: String(pkg.token || '').trim().toUpperCase().replace(/\s+/g, ''),
      proctor_mode: String(pkg.proctor_mode || 'strict_3'),
      is_active: pkg.is_active !== false,
      shuffle_questions: Boolean(pkg.shuffle_questions),
      updated_at: new Date().toISOString(),
    };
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
    const payload = serializeQuestionForDb(clean, clean.order_index);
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
    const normalized = questions.map((q, i) => serializeQuestionForDb(q, i));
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
  async updateResultScore(id, newScore, newStatus = 'Koreksi Manual') {
    const score = Math.max(0, Math.min(100, Number(safeNum(newScore, 0).toFixed(2))));
    if (!isSupabaseConfigured()) {
      const list = readLocal(STORAGE_KEYS.results, []).map((r) =>
        r.id === id ? { ...r, score, score_status: newStatus } : r
      );
      writeLocal(STORAGE_KEYS.results, list);
      return { id, score, score_status: newStatus };
    }
    const rows = await sbRequest(`${CONFIG.TABLES.results}?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: { score, score_status: newStatus },
    });
    return Array.isArray(rows) && rows[0] ? rows[0] : { id, score, score_status: newStatus };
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

async function uploadImageAsset(file, opts = {}) {
  const {
    maxWidth = 960,
    quality = 0.78,
    localMaxWidth = 760,
    localQuality = 0.72,
    folder = 'soal',
  } = opts;

  if (!file || !file.type || !file.type.startsWith('image/')) {
    throw new Error('Pilih file gambar berformat JPG, PNG, atau WebP.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Ukuran file terlalu besar (maksimal 5 MB sebelum kompresi).');
  }

  if (!isSupabaseConfigured()) {
    const blob = await compressImageToBlob(file, localMaxWidth, localQuality);
    const dataUrl = await blobToDataUrl(blob);
    return { url: dataUrl, mode: 'local', sizeKb: Math.round(blob.size / 1024) };
  }

  const blob = await compressImageToBlob(file, maxWidth, quality);
  const bucket = CONFIG.SUPABASE_BUCKET;
  const safeFolder = String(folder || 'soal').replace(/[^a-z0-9_-]/gi, '') || 'soal';
  const filePath = `${safeFolder}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`;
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
  const idxDistractors = findCol(['pengecoh', 'distractor', 'distractors']);
  const idxScoreMode = findCol(['mode_skor', 'score_mode', 'mode_bobot']);
  const idxWeight = findCol(['bobot', 'max_score', 'skor_maks', 'poin']);
  const idxPartial = findCol(['parsial', 'partial', 'partial_scoring', 'skor_parsial']);
  const idxExp = findCol(['pembahasan', 'penjelasan', 'explanation']);

  const optionIndices = [];
  const optionImageIndices = [];
  for (let i = 0; i < 8; i++) {
    const letter = toOptionLabel(i).toLowerCase();
    const col = findCol([
      `opsi_${letter}`, `opsi${letter}`,
      `pilihan_${letter}`, `pilihan${letter}`,
      `option_${letter}`, `option${letter}`,
      `jwb_${letter}`, letter,
    ]);
    if (col !== -1) optionIndices.push({ index: i, col });

    const imgCol = findCol([
      `gambar_opsi_${letter}`, `gambar_opsi${letter}`,
      `opsi_gambar_${letter}`, `gambar_pilihan_${letter}`,
      `option_image_${letter}`, `img_opsi_${letter}`,
      `img_${letter}`,
    ]);
    if (imgCol !== -1) optionImageIndices.push({ index: i, col: imgCol });
  }

  const coveredOptionSlots = new Set([
    ...optionIndices.map((o) => o.index),
    ...optionImageIndices.map((o) => o.index),
  ]);

  if (idxQuestion === -1 || coveredOptionSlots.size < 2) {
    return {
      questions: [],
      skipped: [
        {
          rowNum: 1,
          reason: 'Header wajib tidak ditemukan. Minimal harus ada kolom: pertanyaan, opsi_a, opsi_b, ... (atau gambar_opsi_a, gambar_opsi_b, ...)',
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

    const qType = normalizeQuestionType(getCell(idxType));
    const rawScoreMode = getCell(idxScoreMode).toLowerCase();
    const rawWeight = getCell(idxWeight).replace(',', '.');
    const scoreMode =
      rawScoreMode === 'manual' || (rawWeight !== '' && safeNum(rawWeight, 1) !== 1) ? 'manual' : 'auto';
    const maxScore = scoreMode === 'manual' ? Math.max(0.5, safeNum(rawWeight, 1)) : 1;

    const rawPartial = getCell(idxPartial).toLowerCase();
    const partialScoring = !['tidak', 'no', 'false', '0', 'semua', 'exact', 'all'].includes(rawPartial);

    const optTextByIdx = Array(8).fill('');
    optionIndices.forEach((o) => { optTextByIdx[o.index] = getCell(o.col); });
    const optImgByIdx = Array(8).fill('');
    optionImageIndices.forEach((o) => { optImgByIdx[o.index] = getCell(o.col); });

    const rawOpts = optionIndices.map((o) => getCell(o.col));
    while (rawOpts.length > 0 && rawOpts[rawOpts.length - 1] === '') rawOpts.pop();

    const baseObj = {
      id: makeUniqueQuestionId(r),
      package_id: packageId,
      order_index: startOrderIndex + questions.length,
      question_type: qType,
      passage: getCell(idxPassage),
      passage_image: getCell(idxPassageImg),
      question_text: qText,
      question_image: getCell(idxQuestionImg),
      options: ['', '', '', ''],
      option_images: ['', '', '', ''],
      statements: [{ id: 's1', text: '', image: '', answer: 'B' }],
      pairs: [
        { id: 'p1', left: '', right: '' },
        { id: 'p2', left: '', right: '' },
      ],
      distractors: [],
      correct_answer: '',
      correct_answers: [],
      explanation: getCell(idxExp),
      score_mode: scoreMode,
      max_score: maxScore,
      partial_scoring: partialScoring,
    };

    if (qType === 'benar_salah') {
      const stmtItems = [];
      for (let i = 0; i < 8; i++) {
        const text = optTextByIdx[i];
        const image = optImgByIdx[i];
        if (text !== '' || image !== '') stmtItems.push({ text, image });
      }
      if (stmtItems.length === 0) {
        skipped.push({
          rowNum,
          reason: 'Soal Benar-Salah memerlukan minimal 1 pernyataan di kolom opsi_a..opsi_h atau gambar_opsi_a..gambar_opsi_h.',
        });
        continue;
      }
      const keyTokens = getCell(idxKey)
        .toUpperCase()
        .split(/[,;|/\s]+/)
        .filter(Boolean)
        .map((t) =>
          ['B', 'BENAR', 'T', 'TRUE', '1', 'YA'].includes(t)
            ? 'B'
            : ['S', 'SALAH', 'F', 'FALSE', '0', 'TIDAK'].includes(t)
              ? 'S'
              : ''
        );
      if (keyTokens.length < stmtItems.length || keyTokens.slice(0, stmtItems.length).some((k) => !k)) {
        skipped.push({ rowNum, reason: `Kunci B/S harus berisi ${stmtItems.length} nilai (contoh: B,S,S).` });
        continue;
      }
      baseObj.statements = stmtItems.map((item, idx) => ({
        id: `s${idx + 1}`,
        text: item.text,
        image: item.image,
        answer: keyTokens[idx],
      }));
      questions.push(baseObj);
      continue;
    }

    if (qType === 'menjodohkan') {
      const pairItems = rawOpts
        .filter((o) => o !== '')
        .map((cell, idx) => {
          const sep = cell.includes('=>') ? '=>' : cell.includes('->') ? '->' : cell.includes('::') ? '::' : null;
          if (!sep) return null;
          const [left, ...rest] = cell.split(sep);
          const right = rest.join(sep).trim();
          if (!left.trim() || !right) return null;
          return { id: `p${idx + 1}`, left: left.trim(), right };
        })
        .filter(Boolean);
      if (pairItems.length < 2) {
        skipped.push({ rowNum, reason: 'Soal Menjodohkan memerlukan minimal 2 pasangan dengan format "Kiri => Kanan".' });
        continue;
      }
      baseObj.pairs = pairItems;
      baseObj.distractors = getCell(idxDistractors)
        .split(/[;|]/)
        .map((d) => d.trim())
        .filter(Boolean);
      questions.push(baseObj);
      continue;
    }

    // PG & PG Kompleks (mendukung teks, gambar, atau keduanya)
    const isMultiple = qType === 'pg_kompleks';
    let lastFilledIdx = -1;
    for (let i = 0; i < 8; i++) {
      if (optTextByIdx[i] !== '' || optImgByIdx[i] !== '') lastFilledIdx = i;
    }
    if (lastFilledIdx < 1) {
      skipped.push({ rowNum, reason: 'Kurang dari 2 pilihan jawaban terisi (teks maupun gambar).' });
      continue;
    }
    const finalTexts = optTextByIdx.slice(0, lastFilledIdx + 1);
    const finalImgs = optImgByIdx.slice(0, lastFilledIdx + 1);
    const gapIdx = finalTexts.findIndex((t, i) => t === '' && finalImgs[i] === '');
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
    const invalidKey = parsedKeys.find((k) => toOptionIndex(k) >= finalTexts.length);
    if (invalidKey) {
      skipped.push({
        rowNum,
        reason: `Kunci "${invalidKey}" tidak tersedia (hanya ada opsi A–${toOptionLabel(finalTexts.length - 1)}).`,
      });
      continue;
    }
    baseObj.options = finalTexts;
    baseObj.option_images = finalImgs;
    baseObj.correct_answer = isMultiple ? '' : parsedKeys[0];
    baseObj.correct_answers = isMultiple ? parsedKeys : [];
    questions.push(baseObj);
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
  const header = [
    'tipe', 'wacana', 'pertanyaan',
    'opsi_a', 'opsi_b', 'opsi_c', 'opsi_d', 'opsi_e',
    'gambar_opsi_a', 'gambar_opsi_b', 'gambar_opsi_c', 'gambar_opsi_d',
    'pengecoh', 'kunci', 'mode_skor', 'bobot', 'parsial', 'pembahasan',
  ];
  const sampleRows = [
    ['pg', 'Rina rajin membaca buku setiap pagi sebelum berangkat sekolah.\nBuku favoritnya adalah cerita rakyat Nusantara.', 'Kebiasaan baik yang dilakukan Rina pada teks adalah ...', 'Bermain gim', 'Membaca buku', 'Menonton TV', 'Tidur pagi', '', '', '', '', '', '', 'B', 'otomatis', '1', 'ya', 'Tertulis pada kalimat pertama wacana.'],
    ['pg', '', 'Hasil dari $\\frac{3}{4} + \\frac{1}{2}$ adalah ...', '$\\frac{4}{6}$', '$\\frac{5}{4}$', '$1$', '$\\frac{3}{8}$', '', '', '', '', '', '', 'B', 'otomatis', '1', 'ya', 'Samakan penyebut menjadi 4: 3/4 + 2/4 = 5/4.'],
    ['pg_kompleks', 'Air bersih sangat penting bagi kehidupan makhluk hidup.', 'Pilih **DUA** manfaat air bersih bagi tubuh manusia!', 'Membantu pencernaan', 'Menjaga suhu tubuh', 'Membuat tulang rapuh', 'Menyebabkan sakit perut', '', '', '', '', '', '', 'A,B', 'manual', '2', 'ya', 'Air bersih membantu pencernaan dan menjaga suhu tubuh.'],
    ['benar_salah', 'Perhatikan sifat-sifat bangun datar berikut.', 'Tentukan **Benar** atau **Salah** untuk setiap pernyataan!', 'Persegi memiliki 4 sisi sama panjang', 'Segitiga memiliki 4 buah sudut', 'Lingkaran memiliki 3 sisi lengkung', '', '', '', '', '', '', '', 'B,S,S', 'manual', '3', 'ya', 'B = Benar, S = Salah.'],
    ['menjodohkan', 'Jodohkan operasi hitung berikut dengan hasilnya!', 'Pasangkan soal di sebelah kiri dengan nilai yang tepat!', '$\\frac{1}{2} + \\frac{1}{2}$ => 1', '$2^{3}$ => 8', '$\\sqrt{16}$ => 4', '', '', '', '', '', '', '6;10', '', 'manual', '3', 'tidak', 'Format pasangan memakai tanda => dan pengecoh dipisah titik koma (;).'],
  ];
  const csv = '\uFEFF' + [header, ...sampleRows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  downloadFile('template_soal_tka.csv', csv, 'text/csv;charset=utf-8;');
}

/* ============================================================================
 * EXPORT REKAP NILAI (CSV & EXCEL .XLS)
 * ========================================================================== */

function exportResultsCSV(rows, filename = 'rekap_nilai_tka.csv') {
  const header = [
    'No', 'Nama Siswa', 'Kelas', 'Tanggal Lahir', 'Waktu Selesai',
    'Poin Diperoleh', 'Nilai Akhir', 'Pelanggaran Tab', 'Bentuk Pelanggaran',
    'Status Pengawasan', 'Status Nilai',
  ];
  const lines = rows.map((r, idx) =>
    [
      idx + 1,
      r.student_name,
      r.student_class,
      r.birth_date || '-',
      formatDateTimeID(r.submitted_at),
      safeNum(r.correct_count, 0).toFixed(2),
      safeNum(r.score, 0).toFixed(2),
      safeNum(r.violation_count, 0),
      formatViolationSummaryText(r.proctor_logs),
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
        <td style="text-align:right;">${safeNum(r.correct_count, 0).toFixed(2)}</td>
        <td style="text-align:right;">${safeNum(r.score, 0).toFixed(2)}</td>
        <td style="text-align:center;">${safeNum(r.violation_count, 0)}</td>
        <td>${escapeHtml(formatViolationSummaryText(r.proctor_logs))}</td>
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
            <th>Poin Diperoleh</th>
            <th>Nilai Akhir</th>
            <th>Pelanggaran Tab</th>
            <th>Bentuk Pelanggaran</th>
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
 * MODUL v2: ERROR BOUNDARY, RICH TEXT + RUMUS MATEMATIKA OFFLINE (NO CDN)
 * ========================================================================== */

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Terjadi kesalahan pada tampilan aplikasi.' };
  }
  componentDidCatch(error, info) {
    console.error('AppErrorBoundary menangkap error:', error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center shadow-lg space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-700 font-bold text-xl">
              !
            </div>
            <h1 className="text-lg font-bold text-slate-900">Terjadi Kendala Teknis</h1>
            <p className="text-xs text-slate-600 leading-relaxed">{this.state.message}</p>
            <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
              >
                Muat Ulang Halaman
              </button>
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  window.location.hash = '';
                }}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Kembali ke Awal
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const LATEX_SYMBOLS = {
  times: '×',
  div: '÷',
  pm: '±',
  mp: '∓',
  cdot: '·',
  neq: '≠',
  ne: '≠',
  leq: '≤',
  le: '≤',
  geq: '≥',
  ge: '≥',
  approx: '≈',
  equiv: '≡',
  pi: 'π',
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  theta: 'θ',
  deg: '°',
  circ: '°',
  infty: '∞',
  angle: '∠',
  triangle: '△',
  perp: '⊥',
  parallel: '∥',
  rightarrow: '→',
  to: '→',
  Rightarrow: '⇒',
  leftarrow: '←',
  leftrightarrow: '↔',
  in: '∈',
  notin: '∉',
  subset: '⊂',
  cup: '∪',
  cap: '∩',
  emptyset: '∅',
  forall: '∀',
  exists: '∃',
  because: '∵',
  therefore: '∴',
  ldots: '…',
  dots: '…',
  quad: '  ',
  qquad: '    ',
};

function readDelimited(str, startIdx, openCh, closeCh) {
  if (str[startIdx] !== openCh) return null;
  let depth = 0;
  for (let i = startIdx; i < str.length; i++) {
    if (str[i] === openCh) depth += 1;
    else if (str[i] === closeCh) {
      depth -= 1;
      if (depth === 0) {
        return { content: str.slice(startIdx + 1, i), nextIdx: i + 1 };
      }
    }
  }
  return { content: str.slice(startIdx + 1), nextIdx: str.length };
}

function parseMathNodes(tex, keyPrefix = 'm') {
  const input = String(tex || '');
  const nodes = [];
  let i = 0;
  let k = 0;

  while (i < input.length) {
    const ch = input[i];

    if (ch === '\\') {
      const rest = input.slice(i + 1);
      // Escaped single symbols
      if (/^[%,; !{}]/.test(rest)) {
        const sym = rest[0];
        nodes.push(<span key={`${keyPrefix}_${k++}`}>{sym === ',' || sym === ';' || sym === '!' ? '\u2009' : sym}</span>);
        i += 2;
        continue;
      }
      const cmdMatch = rest.match(/^[a-zA-Z]+/);
      if (!cmdMatch) {
        nodes.push(<span key={`${keyPrefix}_${k++}`}>\\</span>);
        i += 1;
        continue;
      }
      const cmd = cmdMatch[0];
      let nextIdx = i + 1 + cmd.length;
      while (nextIdx < input.length && input[nextIdx] === ' ') nextIdx += 1;

      if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac') {
        const g1 = readDelimited(input, nextIdx, '{', '}');
        if (g1) {
          let afterG1 = g1.nextIdx;
          while (afterG1 < input.length && input[afterG1] === ' ') afterG1 += 1;
          const g2 = readDelimited(input, afterG1, '{', '}');
          if (g2) {
            nodes.push(
              <span
                key={`${keyPrefix}_${k++}`}
                className="inline-flex flex-col items-center align-middle mx-0.5 leading-tight text-[0.9em]"
              >
                <span className="border-b border-current px-1 pb-0.5">
                  {parseMathNodes(g1.content, `${keyPrefix}_fn${k}`)}
                </span>
                <span className="px-1 pt-0.5">
                  {parseMathNodes(g2.content, `${keyPrefix}_fd${k}`)}
                </span>
              </span>
            );
            i = g2.nextIdx;
            continue;
          }
        }
      }

      if (cmd === 'sqrt') {
        let rootIdx = null;
        if (input[nextIdx] === '[') {
          const opt = readDelimited(input, nextIdx, '[', ']');
          if (opt) {
            rootIdx = opt.content;
            nextIdx = opt.nextIdx;
            while (nextIdx < input.length && input[nextIdx] === ' ') nextIdx += 1;
          }
        }
        const body = readDelimited(input, nextIdx, '{', '}');
        if (body) {
          nodes.push(
            <span key={`${keyPrefix}_${k++}`} className="inline-flex items-baseline mx-0.5">
              {rootIdx && <sup className="text-[0.65em] -mr-0.5">{parseMathNodes(rootIdx, `${keyPrefix}_ri${k}`)}</sup>}
              <span className="text-[1.05em] leading-none">√</span>
              <span className="border-t border-current px-0.5 leading-tight">
                {parseMathNodes(body.content, `${keyPrefix}_rb${k}`)}
              </span>
            </span>
          );
          i = body.nextIdx;
          continue;
        }
      }

      if (cmd === 'text' || cmd === 'mathrm') {
        const g = readDelimited(input, nextIdx, '{', '}');
        if (g) {
          nodes.push(<span key={`${keyPrefix}_${k++}`} className="not-italic font-sans">{g.content}</span>);
          i = g.nextIdx;
          continue;
        }
      }

      if (LATEX_SYMBOLS[cmd] !== undefined) {
        nodes.push(<span key={`${keyPrefix}_${k++}`} className="mx-0.5 not-italic">{LATEX_SYMBOLS[cmd]}</span>);
        i = i + 1 + cmd.length;
        continue;
      }

      nodes.push(<span key={`${keyPrefix}_${k++}`}>{cmd}</span>);
      i = i + 1 + cmd.length;
      continue;
    }

    if (ch === '^' || ch === '_') {
      const isSup = ch === '^';
      let nextIdx = i + 1;
      let content = '';
      if (input[nextIdx] === '{') {
        const g = readDelimited(input, nextIdx, '{', '}');
        content = g ? g.content : '';
        nextIdx = g ? g.nextIdx : nextIdx + 1;
      } else if (input[nextIdx] === '\\') {
        const cm = input.slice(nextIdx + 1).match(/^[a-zA-Z]+/);
        if (cm) {
          content = '\\' + cm[0];
          nextIdx += 1 + cm[0].length;
        }
      } else if (nextIdx < input.length) {
        content = input[nextIdx];
        nextIdx += 1;
      }
      nodes.push(
        isSup ? (
          <sup key={`${keyPrefix}_${k++}`} className="text-[0.72em] leading-none">
            {parseMathNodes(content, `${keyPrefix}_sup${k}`)}
          </sup>
        ) : (
          <sub key={`${keyPrefix}_${k++}`} className="text-[0.72em] leading-none">
            {parseMathNodes(content, `${keyPrefix}_sub${k}`)}
          </sub>
        )
      );
      i = nextIdx;
      continue;
    }

    if (ch === '{') {
      const g = readDelimited(input, i, '{', '}');
      if (g) {
        nodes.push(<span key={`${keyPrefix}_${k++}`}>{parseMathNodes(g.content, `${keyPrefix}_g${k}`)}</span>);
        i = g.nextIdx;
        continue;
      }
    }

    // Karakter biasa
    let buf = '';
    while (i < input.length && !'\\^_{}'.includes(input[i])) {
      buf += input[i];
      i += 1;
    }
    nodes.push(<span key={`${keyPrefix}_${k++}`}>{buf}</span>);
  }

  return nodes;
}

function parseRichInline(text, keyPrefix = 'r') {
  const input = String(text ?? '');
  const tokens = [];
  let cursor = 0;
  let k = 0;

  const pattern = /(\$\$[\s\S]+?\$\$|\$(?!\s)[^$\n]+?(?<!\s)\$|\*\*[^*\n]+?\*\*|__[^_\n]+?__|\*(?!\s)[^*\n]+?(?<!\s)\*)/g;
  let match;
  while ((match = pattern.exec(input)) !== null) {
    if (match.index > cursor) {
      tokens.push(
        <React.Fragment key={`${keyPrefix}_t${k++}`}>
          {input.slice(cursor, match.index)}
        </React.Fragment>
      );
    }
    const raw = match[0];
    if (raw.startsWith('$$') && raw.endsWith('$$')) {
      tokens.push(
        <span
          key={`${keyPrefix}_bm${k++}`}
          className="block my-2 text-center font-serif text-[1.08em] text-slate-900 overflow-x-auto"
        >
          {parseMathNodes(raw.slice(2, -2).trim(), `${keyPrefix}_bm${k}`)}
        </span>
      );
    } else if (raw.startsWith('$') && raw.endsWith('$')) {
      tokens.push(
        <span
          key={`${keyPrefix}_im${k++}`}
          className="inline-flex items-center font-serif px-0.5 text-slate-900"
        >
          {parseMathNodes(raw.slice(1, -1).trim(), `${keyPrefix}_im${k}`)}
        </span>
      );
    } else if (raw.startsWith('**') && raw.endsWith('**')) {
      tokens.push(
        <strong key={`${keyPrefix}_b${k++}`} className="font-bold text-slate-950">
          {parseRichInline(raw.slice(2, -2), `${keyPrefix}_bi${k}`)}
        </strong>
      );
    } else if (raw.startsWith('__') && raw.endsWith('__')) {
      tokens.push(
        <span key={`${keyPrefix}_u${k++}`} className="underline decoration-2 underline-offset-2">
          {parseRichInline(raw.slice(2, -2), `${keyPrefix}_ui${k}`)}
        </span>
      );
    } else if (raw.startsWith('*') && raw.endsWith('*')) {
      tokens.push(
        <em key={`${keyPrefix}_i${k++}`} className="italic">
          {parseRichInline(raw.slice(1, -1), `${keyPrefix}_ii${k}`)}
        </em>
      );
    }
    cursor = match.index + raw.length;
  }

  if (cursor < input.length) {
    tokens.push(<React.Fragment key={`${keyPrefix}_end`}>{input.slice(cursor)}</React.Fragment>);
  }
  return tokens;
}

function RichText({ text, className = '' }) {
  const safe = String(text ?? '');
  if (!safe) return null;
  const lines = safe.split('\n');
  return (
    <span className={`break-words ${className}`}>
      {lines.map((line, i) => (
        <React.Fragment key={i}>
          {parseRichInline(line, `ln${i}`)}
          {i < lines.length - 1 && <br />}
        </React.Fragment>
      ))}
    </span>
  );
}

function stripRichFormatting(text) {
  let out = String(text ?? '');
  out = out.replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '$1/$2');
  out = out.replace(/\\sqrt\[([^\]]*)\]\{([^}]*)\}/g, '($1√$2)');
  out = out.replace(/\\sqrt\{([^}]*)\}/g, '√$1');
  Object.entries(LATEX_SYMBOLS).forEach(([cmd, sym]) => {
    out = out.replace(new RegExp(`\\\\${cmd}\\b`, 'g'), sym);
  });
  return out
    .replace(/\$\$|\$/g, '')
    .replace(/\*\*|__/g, '')
    .replace(/\*(?!\s)([^*\n]+?)(?<!\s)\*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function RichFormattingToolbar({ targetLabel, onWrap, onInsert }) {
  const quickSymbols = ['×', '÷', '±', '≤', '≥', '≠', '°', 'π', '√', '≈', '→'];
  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-2.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-bold text-indigo-900">Toolbar Teks Kaya & Rumus Matematika (Offline)</span>
        <span className="text-indigo-700">
          Target aktif: <strong>{targetLabel || 'klik salah satu kolom teks'}</strong>
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => onWrap('**', '**', 'teks tebal')} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-extrabold hover:bg-slate-100" title="Tebal">B</button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => onWrap('*', '*', 'teks miring')} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs italic hover:bg-slate-100" title="Miring">I</button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => onWrap('__', '__', 'teks bergaris')} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs underline hover:bg-slate-100" title="Garis Bawah">U</button>
        <span className="mx-1 border-r border-indigo-200" />
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => onInsert('$\\frac{a}{b}$')} className="rounded-lg border border-indigo-200 bg-white px-2 py-1 text-[11px] font-semibold text-indigo-900 hover:bg-indigo-100">Pecahan a/b</button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => onInsert('$x^{2}$')} className="rounded-lg border border-indigo-200 bg-white px-2 py-1 text-[11px] font-semibold text-indigo-900 hover:bg-indigo-100">Pangkat x²</button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => onInsert('$x_{1}$')} className="rounded-lg border border-indigo-200 bg-white px-2 py-1 text-[11px] font-semibold text-indigo-900 hover:bg-indigo-100">Subskrip x₁</button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => onInsert('$\\sqrt{16}$')} className="rounded-lg border border-indigo-200 bg-white px-2 py-1 text-[11px] font-semibold text-indigo-900 hover:bg-indigo-100">Akar √x</button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => onInsert('$\\sqrt[3]{27}$')} className="rounded-lg border border-indigo-200 bg-white px-2 py-1 text-[11px] font-semibold text-indigo-900 hover:bg-indigo-100">Akar ∛x</button>
        <span className="mx-1 border-r border-indigo-200" />
        {quickSymbols.map((sym) => (
          <button
            key={sym}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onInsert(sym)}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            {sym}
          </button>
        ))}
      </div>
    </div>
  );
}

function ScoreSettingsPanel({ form, setForm }) {
  const showPartialOption = form.question_type !== 'pg';
  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 space-y-2.5">
      <p className="text-xs font-bold text-indigo-900">Pengaturan Bobot & Aturan Penskoran</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="block text-[11px] font-semibold text-slate-700 mb-1">Mode Bobot</label>
          <select
            value={form.score_mode || 'auto'}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                score_mode: e.target.value,
                max_score: e.target.value === 'manual' ? Math.max(0.5, safeNum(prev.max_score, 2)) : 1,
              }))
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="auto">Otomatis (Bobot 1)</option>
            <option value="manual">Manual (Bobot Kustom)</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-700 mb-1">Nilai Maksimal Soal</label>
          <input
            type="number"
            min="0.5"
            step="0.5"
            disabled={form.score_mode !== 'manual'}
            value={form.score_mode === 'manual' ? form.max_score : 1}
            onChange={(e) => setForm((prev) => ({ ...prev, max_score: safeNum(e.target.value, 1) }))}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs disabled:bg-slate-100 disabled:text-slate-400"
          />
        </div>

        {showPartialOption ? (
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">Aturan Jawaban Kompleks</label>
            <select
              value={form.partial_scoring !== false ? 'partial' : 'exact'}
              onChange={(e) => setForm((prev) => ({ ...prev, partial_scoring: e.target.value === 'partial' }))}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="partial">Skor Parsial (Sebagian Benar)</option>
              <option value="exact">Benar Semua (All-or-Nothing)</option>
            </select>
          </div>
        ) : (
          <div className="flex items-end pb-1 text-[11px] text-slate-500">
            Nilai akhir otomatis dikonversi ke skala 0–100 sesuai bobot tiap soal.
          </div>
        )}
      </div>
    </div>
  );
}

function TrueFalseEditor({
  statements = [],
  onChange,
  onStatementImageChange = null,
  onUploadingChange = null,
  onFocusField = null,
}) {
  const [uploadingMap, setUploadingMap] = useState({});
  const [statusMap, setStatusMap] = useState({});
  const [errorMap, setErrorMap] = useState({});

  const safeList =
    Array.isArray(statements) && statements.length > 0
      ? statements
      : [{ id: 's1', text: '', image: '', answer: 'B' }];

  const anyUploading = Object.values(uploadingMap).some(Boolean);

  useEffect(() => {
    if (onUploadingChange) onUploadingChange(anyUploading);
  }, [anyUploading, onUploadingChange]);

  useEffect(() => () => {
    if (onUploadingChange) onUploadingChange(false);
  }, [onUploadingChange]);

  const updateRow = (idx, patch) => {
    onChange(safeList.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const applyRowImage = (rowId, url) => {
    if (onStatementImageChange) {
      onStatementImageChange(rowId, url);
    } else {
      onChange(safeList.map((row) => (row.id === rowId ? { ...row, image: url } : row)));
    }
  };

  const handleImageUpload = async (rowId, file) => {
    if (!file) return;
    setUploadingMap((prev) => ({ ...prev, [rowId]: true }));
    setStatusMap((prev) => ({ ...prev, [rowId]: '' }));
    setErrorMap((prev) => ({ ...prev, [rowId]: '' }));
    try {
      const result = await uploadImageAsset(file, {
        maxWidth: 640,
        quality: 0.74,
        localMaxWidth: 480,
        localQuality: 0.7,
        folder: 'opsi',
      });
      applyRowImage(rowId, result.url);
      setStatusMap((prev) => ({
        ...prev,
        [rowId]:
          result.mode === 'supabase'
            ? `Terunggah ke Supabase (${result.sizeKb} KB)`
            : `Tersimpan lokal (${result.sizeKb} KB) — hubungkan Supabase agar siap untuk 200+ siswa`,
      }));
    } catch (err) {
      setErrorMap((prev) => ({
        ...prev,
        [rowId]: err.message || 'Gagal mengunggah gambar pernyataan.',
      }));
    } finally {
      setUploadingMap((prev) => ({ ...prev, [rowId]: false }));
    }
  };

  const handleRemoveImage = (rowId) => {
    applyRowImage(rowId, '');
    setStatusMap((prev) => ({ ...prev, [rowId]: '' }));
    setErrorMap((prev) => ({ ...prev, [rowId]: '' }));
  };

  const addRow = () => {
    if (safeList.length >= 10 || anyUploading) return;
    onChange([
      ...safeList,
      { id: `s${Date.now()}_${safeList.length}`, text: '', image: '', answer: 'B' },
    ]);
  };

  const removeRow = (idx) => {
    if (safeList.length <= 1 || anyUploading) return;
    const removedId = safeList[idx]?.id;
    onChange(safeList.filter((_, i) => i !== idx));
    if (removedId) {
      setStatusMap((prev) => {
        const next = { ...prev };
        delete next[removedId];
        return next;
      });
      setErrorMap((prev) => {
        const next = { ...prev };
        delete next[removedId];
        return next;
      });
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <label className="block text-sm font-semibold text-slate-700">
            Pernyataan Benar - Salah ({safeList.length}/10)
          </label>
          <p className="text-xs text-slate-500">
            Tiap pernyataan boleh teks, gambar, atau keduanya, lalu pilih kunci Benar (B) atau Salah (S).
          </p>
        </div>
        <button
          type="button"
          onClick={addRow}
          disabled={safeList.length >= 10 || anyUploading}
          className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          + Tambah Pernyataan
        </button>
      </div>

      <div className="space-y-2.5">
        {safeList.map((s, idx) => {
          const stmtImg = String(s.image || '').trim();
          const isUploading = Boolean(uploadingMap[s.id]);
          const rowStatus = statusMap[s.id];
          const rowError = errorMap[s.id];

          return (
            <div
              key={s.id}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 space-y-2"
            >
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                <span className="flex h-8 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-600">
                  {idx + 1}.
                </span>
                <input
                  type="text"
                  value={s.text}
                  onFocus={(e) =>
                    onFocusField &&
                    onFocusField(
                      `Pernyataan #${idx + 1}`,
                      e.target,
                      () => safeList[idx]?.text ?? '',
                      (v) => updateRow(idx, { text: v })
                    )
                  }
                  onChange={(e) => updateRow(idx, { text: e.target.value })}
                  placeholder={
                    stmtImg
                      ? `Keterangan teks pernyataan #${idx + 1} (opsional)`
                      : `Tulis pernyataan ke-${idx + 1} atau unggah gambar`
                  }
                  className="min-w-[160px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <label
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white transition whitespace-nowrap ${
                      isUploading ? 'bg-slate-400 cursor-wait' : 'bg-blue-600 hover:bg-blue-700'
                    }`}
                  >
                    <span>{isUploading ? 'Mengunggah...' : stmtImg ? 'Ganti Gambar' : '+ Gambar'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      disabled={isUploading}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        handleImageUpload(s.id, file);
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => updateRow(idx, { answer: 'B' })}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                      s.answer === 'B'
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-300 bg-white text-slate-600 hover:bg-emerald-50'
                    }`}
                  >
                    Benar
                  </button>
                  <button
                    type="button"
                    onClick={() => updateRow(idx, { answer: 'S' })}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                      s.answer === 'S'
                        ? 'border-rose-600 bg-rose-600 text-white'
                        : 'border-slate-300 bg-white text-slate-600 hover:bg-rose-50'
                    }`}
                  >
                    Salah
                  </button>
                  <button
                    type="button"
                    disabled={safeList.length <= 1 || anyUploading}
                    onClick={() => removeRow(idx)}
                    title={
                      anyUploading
                        ? 'Tunggu proses unggah gambar selesai'
                        : safeList.length <= 1
                          ? 'Minimal 1 pernyataan'
                          : `Hapus pernyataan ${idx + 1}`
                    }
                    className="rounded-lg border border-red-200 bg-white px-2 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Hapus
                  </button>
                </div>
              </div>

              {(rowStatus || rowError || stmtImg) && (
                <div className="sm:pl-9 space-y-1.5">
                  {rowStatus && <p className="text-[11px] font-medium text-emerald-700">{rowStatus}</p>}
                  {rowError && <p className="text-[11px] font-medium text-red-600">{rowError}</p>}
                  {stmtImg && (
                    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-2">
                      <img
                        src={stmtImg}
                        alt={`Pratinjau pernyataan ${idx + 1}`}
                        className="max-h-28 w-auto max-w-[200px] rounded object-contain border border-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(s.id)}
                        disabled={isUploading}
                        className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-100 disabled:opacity-50"
                      >
                        Hapus Gambar
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MatchingEditor({ pairs = [], distractors = [], onChange, onFocusField = null }) {
  const safePairs = Array.isArray(pairs) && pairs.length >= 2
    ? pairs
    : [
        { id: 'p1', left: '', right: '' },
        { id: 'p2', left: '', right: '' },
      ];
  const safeDistractors = Array.isArray(distractors) ? distractors : [];

  const updatePair = (idx, patch) => {
    const nextPairs = safePairs.map((p, i) => (i === idx ? { ...p, ...patch } : p));
    onChange({ pairs: nextPairs, distractors: safeDistractors });
  };

  const addPair = () => {
    if (safePairs.length >= 10) return;
    onChange({
      pairs: [...safePairs, { id: `p${Date.now()}_${safePairs.length}`, left: '', right: '' }],
      distractors: safeDistractors,
    });
  };

  const removePair = (idx) => {
    if (safePairs.length <= 2) return;
    onChange({ pairs: safePairs.filter((_, i) => i !== idx), distractors: safeDistractors });
  };

  const addDistractor = () => {
    if (safeDistractors.length >= 6) return;
    onChange({ pairs: safePairs, distractors: [...safeDistractors, ''] });
  };

  const updateDistractor = (idx, val) => {
    onChange({
      pairs: safePairs,
      distractors: safeDistractors.map((d, i) => (i === idx ? val : d)),
    });
  };

  const removeDistractor = (idx) => {
    onChange({
      pairs: safePairs,
      distractors: safeDistractors.filter((_, i) => i !== idx),
    });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <label className="block text-sm font-semibold text-slate-700">
              Pasangan Menjodohkan ({safePairs.length}/10)
            </label>
            <p className="text-xs text-slate-500">Isi pasangan benar (Kiri → Kanan). Di layar siswa, sisi kanan akan diacak otomatis.</p>
          </div>
          <button
            type="button"
            onClick={addPair}
            disabled={safePairs.length >= 10}
            className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
          >
            + Tambah Pasangan
          </button>
        </div>

        <div className="space-y-2">
          {safePairs.map((p, idx) => (
            <div key={p.id} className="grid grid-cols-1 sm:grid-cols-[24px_1fr_20px_1fr_auto] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
              <span className="text-xs font-bold text-slate-500">{idx + 1}.</span>
              <input
                type="text"
                value={p.left}
                onFocus={(e) =>
                  onFocusField &&
                  onFocusField(
                    `Kiri #${idx + 1}`,
                    e.target,
                    () => safePairs[idx]?.left ?? '',
                    (v) => updatePair(idx, { left: v })
                  )
                }
                onChange={(e) => updatePair(idx, { left: e.target.value })}
                placeholder={`Premis kiri ${idx + 1}`}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
              <span className="hidden sm:inline text-center text-slate-400 font-bold">→</span>
              <input
                type="text"
                value={p.right}
                onFocus={(e) =>
                  onFocusField &&
                  onFocusField(
                    `Kanan #${idx + 1}`,
                    e.target,
                    () => safePairs[idx]?.right ?? '',
                    (v) => updatePair(idx, { right: v })
                  )
                }
                onChange={(e) => updatePair(idx, { right: e.target.value })}
                placeholder={`Pasangan kanan ${idx + 1}`}
                className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-sm"
              />
              <button
                type="button"
                disabled={safePairs.length <= 2}
                onClick={() => removePair(idx)}
                className="rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-40"
              >
                Hapus
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/50 p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-700">Pengecoh Sisi Kanan (Opsional, {safeDistractors.length}/6)</span>
          <button
            type="button"
            onClick={addDistractor}
            disabled={safeDistractors.length >= 6}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
          >
            + Tambah Pengecoh
          </button>
        </div>
        {safeDistractors.map((d, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <input
              type="text"
              value={d}
              onFocus={(e) =>
                onFocusField &&
                onFocusField(
                  `Pengecoh #${idx + 1}`,
                  e.target,
                  () => safeDistractors[idx] ?? '',
                  (v) => updateDistractor(idx, v)
                )
              }
              onChange={(e) => updateDistractor(idx, e.target.value)}
              placeholder={`Tulis pilihan pengecoh ${idx + 1}`}
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={() => removeDistractor(idx)}
              className="rounded-lg border border-red-200 bg-white px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
            >
              Hapus
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function deterministicShuffle(items, seedStr) {
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function MatchingStudentWidget({ question, value, onChange }) {
  const [selectedLeftId, setSelectedLeftId] = useState(null);
  const currentMap = value && typeof value === 'object' ? value : {};
  const pairs = Array.isArray(question.pairs) ? question.pairs : [];

  const rightChoices = useMemo(() => {
    const raw = [
      ...pairs.map((p) => String(p.right || '').trim()).filter(Boolean),
      ...(Array.isArray(question.distractors) ? question.distractors.map((d) => String(d || '').trim()).filter(Boolean) : []),
    ];
    const unique = [...new Set(raw)];
    return deterministicShuffle(unique, String(question.id || 'q'));
  }, [pairs, question.distractors, question.id]);

  const handleAssign = (leftId, rightText) => {
    const next = { ...currentMap };
    if (!rightText) {
      delete next[leftId];
    } else {
      // Satu nilai kanan dipindahkan jika sebelumnya dipakai baris lain (jika jumlah opsi cukup/unik)
      Object.keys(next).forEach((k) => {
        if (k !== leftId && next[k] === rightText) delete next[k];
      });
      next[leftId] = rightText;
    }
    onChange(next);
    setSelectedLeftId(null);
  };

  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-teal-50 border border-teal-200 px-3 py-2 text-xs text-teal-900">
        Cara menjawab: pilih pasangan lewat menu dropdown di tiap baris, <strong>atau</strong> ketuk kotak sebelah kiri lalu ketuk pilihan jawaban di kanan.
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Kolom Kiri */}
        <div className="space-y-2.5">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Daftar Pernyataan (Kiri)</p>
          {pairs.map((p, idx) => {
            const isActive = selectedLeftId === p.id;
            const chosen = currentMap[p.id] || '';
            return (
              <div
                key={p.id}
                onClick={() => setSelectedLeftId(isActive ? null : p.id)}
                className={`cursor-pointer rounded-xl border p-3 space-y-2 transition ${
                  isActive
                    ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600'
                    : chosen
                      ? 'border-teal-400 bg-teal-50/50'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-medium text-slate-900 leading-relaxed">
                    <span className="mr-1.5 inline-flex h-5 w-5 items-center justify-center rounded bg-slate-800 text-[11px] font-bold text-white">
                      {idx + 1}
                    </span>
                    <RichText text={p.left} />
                  </div>
                  {chosen && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAssign(p.id, '');
                      }}
                      className="shrink-0 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-red-600 hover:bg-red-50"
                    >
                      Hapus
                    </button>
                  )}
                </div>

                <select
                  value={chosen}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => handleAssign(p.id, e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                >
                  <option value="">-- Pilih pasangan kanan --</option>
                  {rightChoices.map((rc, rci) => (
                    <option key={rci} value={rc}>
                      {stripRichFormatting(rc)}
                    </option>
                  ))}
                </select>

                {chosen && (
                  <p className="text-xs font-semibold text-teal-800">
                    Pasangan: <RichText text={chosen} />
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Kolom Kanan (Pilihan Tap-to-Pair) */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Pilihan Pasangan (Kanan)</p>
            {Object.keys(currentMap).length > 0 && (
              <button
                type="button"
                onClick={() => onChange({})}
                className="text-[11px] font-semibold text-red-600 hover:underline"
              >
                Ulangi Semua
              </button>
            )}
          </div>
          <div className="space-y-2">
            {rightChoices.map((rc, idx) => {
              const matchedPairIndex = pairs.findIndex((p) => currentMap[p.id] === rc);
              const isUsed = matchedPairIndex !== -1;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    if (selectedLeftId) handleAssign(selectedLeftId, rc);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl border p-3 text-left text-sm transition ${
                    selectedLeftId
                      ? 'border-blue-400 bg-white hover:bg-blue-50 cursor-pointer shadow-sm'
                      : isUsed
                        ? 'border-teal-300 bg-teal-50/70 text-teal-900'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  <span><RichText text={rc} /></span>
                  {isUsed && (
                    <span className="shrink-0 rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-bold text-white">
                      #{matchedPairIndex + 1}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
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
  optionImages = [],
  isMultiple = false,
  correctAnswer = '',
  correctAnswers = [],
  onChange,
  onOptionImageChange = null,
  onUploadingChange = null,
  minOptions = 2,
  maxOptions = 8,
  onFocusField = null,
}) {
  const [warning, setWarning] = useState('');
  const [uploadingMap, setUploadingMap] = useState({});
  const [statusMap, setStatusMap] = useState({});
  const [errorMap, setErrorMap] = useState({});

  const safeOptions = Array.isArray(options) ? options : [];
  const safeImages = safeOptions.map((_, i) => String(optionImages?.[i] ?? ''));
  const normalizedMultiple = (Array.isArray(correctAnswers) ? correctAnswers : [])
    .map((k) => String(k || '').trim().toUpperCase())
    .filter((k) => /^[A-H]$/.test(k));
  const anyUploading = Object.values(uploadingMap).some(Boolean);

  useEffect(() => {
    if (onUploadingChange) onUploadingChange(anyUploading);
  }, [anyUploading, onUploadingChange]);

  useEffect(() => () => {
    if (onUploadingChange) onUploadingChange(false);
  }, [onUploadingChange]);

  const handleTextChange = (index, value) => {
    const nextOptions = safeOptions.map((opt, i) => (i === index ? value : opt));
    onChange({
      options: nextOptions,
      optionImages: safeImages,
      correctAnswer,
      correctAnswers: normalizedMultiple,
    });
  };

  const handleImageUpload = async (index, file) => {
    if (!file) return;
    setUploadingMap((prev) => ({ ...prev, [index]: true }));
    setStatusMap((prev) => ({ ...prev, [index]: '' }));
    setErrorMap((prev) => ({ ...prev, [index]: '' }));
    try {
      const result = await uploadImageAsset(file, {
        maxWidth: 640,
        quality: 0.74,
        localMaxWidth: 480,
        localQuality: 0.7,
        folder: 'opsi',
      });
      if (onOptionImageChange) {
        onOptionImageChange(index, result.url);
      } else {
        const nextImages = safeImages.map((img, i) => (i === index ? result.url : img));
        onChange({
          options: safeOptions,
          optionImages: nextImages,
          correctAnswer,
          correctAnswers: normalizedMultiple,
        });
      }
      setStatusMap((prev) => ({
        ...prev,
        [index]:
          result.mode === 'supabase'
            ? `Terunggah ke Supabase (${result.sizeKb} KB)`
            : `Tersimpan lokal (${result.sizeKb} KB) — hubungkan Supabase agar siap untuk 200+ siswa`,
      }));
    } catch (err) {
      setErrorMap((prev) => ({
        ...prev,
        [index]: err.message || 'Gagal mengunggah gambar pilihan.',
      }));
    } finally {
      setUploadingMap((prev) => ({ ...prev, [index]: false }));
    }
  };

  const handleRemoveImage = (index) => {
    if (onOptionImageChange) {
      onOptionImageChange(index, '');
    } else {
      const nextImages = safeImages.map((img, i) => (i === index ? '' : img));
      onChange({
        options: safeOptions,
        optionImages: nextImages,
        correctAnswer,
        correctAnswers: normalizedMultiple,
      });
    }
    setStatusMap((prev) => ({ ...prev, [index]: '' }));
    setErrorMap((prev) => ({ ...prev, [index]: '' }));
  };

  const handleSelectKey = (label) => {
    setWarning('');
    if (isMultiple) {
      const exists = normalizedMultiple.includes(label);
      const nextMultiple = exists
        ? normalizedMultiple.filter((k) => k !== label)
        : [...normalizedMultiple, label].sort();
      onChange({
        options: safeOptions,
        optionImages: safeImages,
        correctAnswer,
        correctAnswers: nextMultiple,
      });
    } else {
      onChange({
        options: safeOptions,
        optionImages: safeImages,
        correctAnswer: label,
        correctAnswers: normalizedMultiple,
      });
    }
  };

  const handleAddOption = () => {
    if (safeOptions.length >= maxOptions || anyUploading) return;
    setWarning('');
    onChange({
      options: [...safeOptions, ''],
      optionImages: [...safeImages, ''],
      correctAnswer,
      correctAnswers: normalizedMultiple,
    });
  };

  const handleRemoveOption = (index) => {
    if (safeOptions.length <= minOptions || anyUploading) return;
    const nextOptions = safeOptions.filter((_, i) => i !== index);
    const nextImages = safeImages.filter((_, i) => i !== index);
    setStatusMap({});
    setErrorMap({});
    if (isMultiple) {
      const keyRemoved = normalizedMultiple.some((k) => toOptionIndex(k) === index);
      const nextMultiple = remapMultipleKeysAfterRemove(normalizedMultiple, index);
      setWarning(
        keyRemoved ? 'Pilihan yang dihapus adalah kunci jawaban. Periksa kembali kunci jawaban.' : ''
      );
      onChange({
        options: nextOptions,
        optionImages: nextImages,
        correctAnswer,
        correctAnswers: nextMultiple,
      });
    } else {
      const keyRemoved = toOptionIndex(correctAnswer) === index;
      const nextSingle = remapKeyAfterRemove(correctAnswer, index);
      setWarning(
        keyRemoved ? 'Kunci jawaban sebelumnya ikut terhapus. Silakan pilih kunci jawaban baru.' : ''
      );
      onChange({
        options: nextOptions,
        optionImages: nextImages,
        correctAnswer: nextSingle,
        correctAnswers: normalizedMultiple,
      });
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
              ? 'Klik huruf kiri untuk memilih satu/lebih kunci benar. Tiap opsi boleh teks, gambar, atau keduanya.'
              : 'Klik huruf kiri untuk memilih satu kunci benar. Tiap opsi boleh teks, gambar, atau keduanya.'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleAddOption}
          disabled={safeOptions.length >= maxOptions || anyUploading}
          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          + Tambah Pilihan
        </button>
      </div>

      <div className="space-y-2.5">
        {safeOptions.map((opt, idx) => {
          const label = toOptionLabel(idx);
          const optImg = safeImages[idx];
          const isUploading = Boolean(uploadingMap[idx]);
          const rowStatus = statusMap[idx];
          const rowError = errorMap[idx];
          const isKey = isMultiple
            ? normalizedMultiple.includes(label)
            : toOptionIndex(correctAnswer) === idx;
          return (
            <div
              key={idx}
              className={`rounded-xl border p-2.5 space-y-2 transition ${
                isKey ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200 bg-slate-50/60'
              }`}
            >
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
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
                  onFocus={(e) =>
                    onFocusField &&
                    onFocusField(
                      `Pilihan ${label}`,
                      e.target,
                      () => safeOptions[idx] ?? '',
                      (v) => handleTextChange(idx, v)
                    )
                  }
                  onChange={(e) => handleTextChange(idx, e.target.value)}
                  placeholder={optImg ? `Keterangan teks pilihan ${label} (opsional)` : `Tulis teks pilihan ${label} atau unggah gambar`}
                  className="min-w-[160px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <div className="flex items-center gap-1.5 shrink-0">
                  <label
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-semibold text-white transition whitespace-nowrap ${
                      isUploading ? 'bg-slate-400 cursor-wait' : 'bg-blue-600 hover:bg-blue-700'
                    }`}
                  >
                    <span>{isUploading ? 'Mengunggah...' : optImg ? 'Ganti Gambar' : '+ Gambar'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      disabled={isUploading}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        handleImageUpload(idx, file);
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => handleRemoveOption(idx)}
                    disabled={safeOptions.length <= minOptions || anyUploading}
                    title={
                      anyUploading
                        ? 'Tunggu proses unggah gambar selesai'
                        : safeOptions.length <= minOptions
                          ? `Minimal ${minOptions} pilihan`
                          : `Hapus pilihan ${label}`
                    }
                    className="shrink-0 rounded-lg border border-red-200 bg-white px-2.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Hapus
                  </button>
                </div>
              </div>

              {(rowStatus || rowError || optImg) && (
                <div className="sm:pl-11 space-y-1.5">
                  {rowStatus && <p className="text-[11px] font-medium text-emerald-700">{rowStatus}</p>}
                  {rowError && <p className="text-[11px] font-medium text-red-600">{rowError}</p>}
                  {optImg && (
                    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-2">
                      <img
                        src={optImg}
                        alt={`Pratinjau pilihan ${label}`}
                        className="max-h-28 w-auto max-w-[200px] rounded object-contain border border-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(idx)}
                        disabled={isUploading}
                        className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-100 disabled:opacity-50"
                      >
                        Hapus Gambar
                      </button>
                    </div>
                  )}
                </div>
              )}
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

function AppInner() {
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

export default function App() {
  return (
    <AppErrorBoundary>
      <AppInner />
    </AppErrorBoundary>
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
  const [zoomImage, setZoomImage] = useState(null);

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
      let maxPoints = 0;

      questions.forEach((q) => {
        const w = getQuestionMaxWeight(q);
        maxPoints += w;
        earned += computeQuestionScoreRatio(q, finalAnswers[q.id]) * w;
      });

      const rawScore = maxPoints > 0 ? (earned / maxPoints) * 100 : 0;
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
        answeredCount: questions.filter((q) => isAnswerFilled(q, finalAnswers[q.id])).length,
        finalScore,
        earnedPoints: Number(earned.toFixed(2)),
        maxPoints: Number(maxPoints.toFixed(2)),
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
  const qMeta = getQuestionTypeMeta(currentQ.question_type);
  const isMultiple = currentQ.question_type === 'pg_kompleks';
  const isPG = currentQ.question_type === 'pg' || isMultiple;
  const isTrueFalse = currentQ.question_type === 'benar_salah';
  const isMatching = currentQ.question_type === 'menjodohkan';
  const currentAnswer = answers[currentQ.id];
  const hasOptionImages =
    isPG &&
    Array.isArray(currentQ.option_images) &&
    currentQ.option_images.some((u) => String(u || '').trim() !== '');

  useEffect(() => {
    setZoomImage(null);
  }, [currentIndex]);

  useEffect(() => {
    if (!zoomImage) return undefined;
    const onEsc = (e) => {
      if (e.key === 'Escape') setZoomImage(null);
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [zoomImage]);

  const isAnswered = (qId) => {
    const qObj = questions.find((q) => q.id === qId);
    return qObj ? isAnswerFilled(qObj, answers[qId]) : false;
  };

  const isPartial = (qId) => {
    const qObj = questions.find((q) => q.id === qId);
    return qObj ? isAnswerPartiallyFilled(qObj, answers[qId]) : false;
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
              <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${qMeta.badge}`}>
                {isMultiple ? 'PG Kompleks (Pilih >1)' : qMeta.label}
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
                <div className="text-sm leading-relaxed text-slate-800">
                  <RichText text={currentQ.passage} />
                </div>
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
          <div className="mb-5 text-base font-medium leading-relaxed text-slate-900">
            <RichText text={currentQ.question_text} />
          </div>

          {/* Area Jawaban Dinamis: 4 Tipe Soal */}
          <div className={isPG && hasOptionImages ? 'grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2 content-start' : 'space-y-2.5 flex-1'}>
            {isPG &&
              currentQ.options.map((optText, idx) => {
                const label = toOptionLabel(idx);
                const optImg = String(currentQ.option_images?.[idx] ?? '').trim();
                const hasText = String(optText ?? '').trim() !== '';
                const selected = isMultiple
                  ? Array.isArray(currentAnswer) && currentAnswer.includes(label)
                  : currentAnswer === label;
                const handleChoose = () => (isMultiple ? toggleMultiple(label) : selectSingle(label));
                return (
                  <div
                    key={idx}
                    role={isMultiple ? 'checkbox' : 'radio'}
                    aria-checked={selected}
                    tabIndex={0}
                    onClick={handleChoose}
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleChoose();
                      }
                    }}
                    className={`flex w-full cursor-pointer select-none ${
                      hasOptionImages ? 'flex-col gap-2.5' : 'items-start gap-3'
                    } rounded-xl border p-3.5 text-left transition focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      selected
                        ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600'
                        : 'border-slate-200 bg-white hover:border-blue-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start gap-3 w-full">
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
                      {hasText && (
                        <span className="pt-0.5 text-sm leading-relaxed text-slate-800 break-words min-w-0 flex-1">
                          <RichText text={optText} />
                        </span>
                      )}
                    </div>
                    {optImg && (
                      <div className="flex flex-col items-center gap-1.5 rounded-lg border border-slate-200 bg-white p-2 w-full">
                        <img
                          src={optImg}
                          alt={`Gambar pilihan ${label}`}
                          className="max-h-48 w-full rounded object-contain"
                        />
                        <div className="flex w-full justify-end">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setZoomImage({
                                src: optImg,
                                label: `Pilihan ${label}`,
                                caption: hasText ? stripRichFormatting(optText) : '',
                              });
                            }}
                            className="rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700"
                          >
                            Perbesar
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

            {isTrueFalse && (() => {
              const tfMap = currentAnswer && typeof currentAnswer === 'object' ? currentAnswer : {};
              const stmts = Array.isArray(currentQ.statements) ? currentQ.statements : [];
              const done = stmts.filter((s) => tfMap[s.id] === 'B' || tfMap[s.id] === 'S').length;
              return (
                <div className="space-y-2.5">
                  <p className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-medium text-amber-900">
                    Pilih <strong>Benar</strong> atau <strong>Salah</strong> untuk setiap pernyataan ({done}/{stmts.length} terisi).
                  </p>
                  {stmts.map((s, idx) => {
                    const picked = tfMap[s.id] || '';
                    const stmtImg = String(s.image || '').trim();
                    const hasText = String(s.text || '').trim() !== '';
                    return (
                      <div
                        key={s.id}
                        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-2.5">
                            <div className="flex items-start gap-1.5 text-sm leading-relaxed text-slate-800">
                              <strong className="shrink-0 text-slate-500">{idx + 1}.</strong>
                              {hasText ? (
                                <span className="min-w-0 break-words">
                                  <RichText text={s.text} />
                                </span>
                              ) : (
                                <span className="text-xs italic text-slate-400">(Lihat gambar di bawah)</span>
                              )}
                            </div>
                            {stmtImg && (
                              <div className="flex max-w-md flex-col items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/60 p-2">
                                <img
                                  src={stmtImg}
                                  alt={`Gambar pernyataan ${idx + 1}`}
                                  className="max-h-48 w-full rounded bg-white object-contain"
                                />
                                <div className="flex w-full justify-end">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setZoomImage({
                                        src: stmtImg,
                                        label: `Pernyataan ${idx + 1}`,
                                        caption: hasText ? stripRichFormatting(s.text) : '',
                                      })
                                    }
                                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                                  >
                                    Perbesar
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                          <div className="flex shrink-0 gap-2 sm:pt-0.5">
                            <button
                              type="button"
                              onClick={() =>
                                setAnswers((prev) => ({
                                  ...prev,
                                  [currentQ.id]: { ...(prev[currentQ.id] || {}), [s.id]: 'B' },
                                }))
                              }
                              className={`rounded-xl border px-4 py-2 text-xs font-bold transition ${
                                picked === 'B'
                                  ? 'border-emerald-600 bg-emerald-600 text-white'
                                  : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-emerald-50'
                              }`}
                            >
                              Benar
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setAnswers((prev) => ({
                                  ...prev,
                                  [currentQ.id]: { ...(prev[currentQ.id] || {}), [s.id]: 'S' },
                                }))
                              }
                              className={`rounded-xl border px-4 py-2 text-xs font-bold transition ${
                                picked === 'S'
                                  ? 'border-rose-600 bg-rose-600 text-white'
                                  : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-rose-50'
                              }`}
                            >
                              Salah
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}

            {isMatching && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-500">
                  Pasangan terhubung: {Object.keys(currentAnswer && typeof currentAnswer === 'object' ? currentAnswer : {}).length} / {(currentQ.pairs || []).length}
                </p>
                <MatchingStudentWidget
                  question={currentQ}
                  value={currentAnswer}
                  onChange={(nextMap) => setAnswers((prev) => ({ ...prev, [currentQ.id]: nextMap }))}
                />
              </div>
            )}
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
              const isPart = isPartial(q.id);
              const isFlg = Boolean(flagged[q.id]);
              let cls = 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50';
              if (isFlg) cls = 'border-amber-400 bg-amber-100 text-amber-900';
              else if (isAns) cls = 'border-emerald-600 bg-emerald-600 text-white';
              else if (isPart) cls = 'border-sky-400 bg-sky-100 text-sky-900';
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
            <p><span className="inline-block h-2.5 w-2.5 rounded bg-emerald-600 mr-1.5" />Lengkap dijawab</p>
            <p><span className="inline-block h-2.5 w-2.5 rounded bg-sky-200 border border-sky-400 mr-1.5" />Sebagian terisi</p>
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

      {/* Modal Perbesar Gambar Pilihan */}
      {zoomImage && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/80 p-4"
          onClick={() => setZoomImage(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl bg-white p-4 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900">{zoomImage.label}</p>
                {zoomImage.caption && (
                  <p className="text-xs text-slate-600 truncate">{zoomImage.caption}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setZoomImage(null)}
                className="shrink-0 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Tutup
              </button>
            </div>
            <div className="flex justify-center rounded-xl border border-slate-200 bg-slate-50 p-2 max-h-[75vh] overflow-auto">
              <img
                src={zoomImage.src}
                alt={zoomImage.label}
                className="max-h-[70vh] w-auto object-contain rounded"
              />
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
  const scoreVal = safeNum(summary.finalScore, 0);
  const badgeTone =
    scoreVal >= 85
      ? 'from-emerald-600 to-teal-500'
      : scoreVal >= 70
        ? 'from-blue-600 to-sky-500'
        : 'from-amber-600 to-orange-500';
  const noteMsg =
    scoreVal >= 85
      ? 'Hebat! Pertahankan semangat belajarmu.'
      : scoreVal >= 70
        ? 'Bagus! Terus berlatih agar hasilmu semakin maksimal.'
        : 'Terima kasih sudah berusaha! Terus semangat belajar dan berlatih ya.';

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-sky-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-xl space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 text-2xl font-bold">
          ✓
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Ujian Selesai & Tersimpan!</h1>
          <p className="text-sm text-slate-600 mt-1">{summary.packageTitle}</p>
        </div>

        {/* Kartu Nilai Akhir Langsung Tampil */}
        <div className={`rounded-2xl bg-gradient-to-r ${badgeTone} px-5 py-4 text-white shadow-md`}>
          <p className="text-xs font-semibold uppercase tracking-wider opacity-90">Nilai Akhir Kamu</p>
          <p className="mt-1 text-5xl font-extrabold tracking-tight">{scoreVal.toFixed(2)}</p>
          {Number.isFinite(summary.maxPoints) && summary.maxPoints > 0 && (
            <p className="mt-1 text-xs opacity-90">
              Poin: <strong>{safeNum(summary.earnedPoints, 0).toFixed(2)}</strong> / {safeNum(summary.maxPoints, 0).toFixed(2)}
            </p>
          )}
        </div>

        <p className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700">
          {noteMsg}
        </p>

        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-left text-sm space-y-1.5">
          <div className="flex justify-between"><span className="text-slate-500">Nama</span><span className="font-semibold text-slate-800">{summary.studentName}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Kelas</span><span className="font-semibold text-slate-800">{summary.studentClass}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Soal Lengkap</span><span className="font-semibold text-slate-800">{summary.answeredCount} / {summary.totalQuestions}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Pelanggaran Fokus</span><span className="font-semibold text-slate-800">{safeNum(summary.violationCount, 0)}x</span></div>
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
  const [showPwd, setShowPwd] = useState(false);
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
            <div className="relative">
              <input
                type={showPwd ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan sandi guru / admin"
                autoFocus
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-24 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
              >
                {showPwd ? 'Sembunyikan' : 'Lihat'}
              </button>
            </div>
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
    { id: 'proctor', label: 'Pengawasan Langsung' },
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
              <h1 className="text-base sm:text-lg font-bold text-slate-900">Portal Guru — {CONFIG.APP_TITLE} <span className="text-xs font-semibold text-blue-600">{APP_VERSION}</span></h1>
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
        {tab === 'proctor' && <ProctorLiveTab packages={packages} />}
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
  const [editScoreRow, setEditScoreRow] = useState(null);
  const [manualScoreInput, setManualScoreInput] = useState('');
  const [savingScore, setSavingScore] = useState(false);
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
                    <th className="px-3 py-2.5 text-right">Poin</th>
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
                        <td className="px-3 py-2.5 text-right text-slate-600">{safeNum(r.correct_count, 0).toFixed(2)}</td>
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
                            onClick={() => {
                              setEditScoreRow(r);
                              setManualScoreInput(String(safeNum(r.score, 0)));
                            }}
                            className="font-semibold text-indigo-600 hover:underline"
                          >
                            Nilai
                          </button>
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
              {(() => {
                const logs = normalizeProctorLogs(detailRow.proctor_logs);
                return logs.length > 0 ? (
                  logs.map((log, i) => (
                    <div key={i} className="rounded-lg bg-white border border-slate-200 px-3 py-2">
                      <span className="font-mono font-bold text-amber-700">[{log.time}]</span>{' '}
                      <span className="text-slate-700">{log.reason}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-emerald-700 font-medium text-center py-4">Tidak ada catatan pelanggaran pengawasan.</p>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Modal Koreksi Nilai Manual */}
      {editScoreRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSavingScore(true);
              try {
                await db.updateResultScore(editScoreRow.id, manualScoreInput, 'Koreksi Manual');
                setEditScoreRow(null);
                fetchResults();
              } catch (err) {
                alert(err.message || 'Gagal memperbarui nilai.');
              } finally {
                setSavingScore(false);
              }
            }}
            className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl space-y-3"
          >
            <h3 className="text-base font-bold text-slate-900">Koreksi Nilai Manual</h3>
            <p className="text-xs text-slate-500">
              {editScoreRow.student_name} • Kelas {editScoreRow.student_class} (Poin awal: {safeNum(editScoreRow.correct_count, 0).toFixed(2)})
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nilai Baru (0 – 100)</label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={manualScoreInput}
                onChange={(e) => setManualScoreInput(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditScoreRow(null)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingScore}
                className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {savingScore ? 'Menyimpan...' : 'Simpan Nilai'}
              </button>
            </div>
          </form>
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

/* --- TAB BARU v2: PENGAWASAN LANGSUNG (MODE FOKUS JUJUR) --- */

function ProctorLiveTab({ packages }) {
  const [selectedPkg, setSelectedPkg] = useState('');
  const [selectedClass, setSelectedClass] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL'); // ALL | flagged | auto | clean
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [detailRow, setDetailRow] = useState(null);

  const fetchMonitor = useCallback(async () => {
    setLoading(true);
    try {
      const data = await db.listResults(selectedPkg);
      setResults(data);
      setLastUpdated(new Date());
    } catch (err) {
      console.error('Gagal memuat data pengawasan:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedPkg]);

  useEffect(() => {
    fetchMonitor();
  }, [fetchMonitor]);

  useEffect(() => {
    if (!autoRefresh || !isSupabaseConfigured()) return;
    const id = setInterval(fetchMonitor, CONFIG.AUTO_REFRESH_MS);
    return () => clearInterval(id);
  }, [autoRefresh, fetchMonitor]);

  const classRows = useMemo(() => {
    return results.filter((r) => selectedClass === 'ALL' || r.student_class === selectedClass);
  }, [results, selectedClass]);

  const filtered = useMemo(() => {
    return classRows
      .filter((r) => {
        const vCount = safeNum(r.violation_count, 0);
        const isAuto = String(r.proctor_status || '').includes('Auto');
        if (statusFilter === 'flagged') return vCount > 0;
        if (statusFilter === 'auto') return isAuto;
        if (statusFilter === 'clean') return vCount === 0;
        return true;
      })
      .sort((a, b) => {
        const va = safeNum(a.violation_count, 0);
        const vb = safeNum(b.violation_count, 0);
        if (vb !== va) return vb - va;
        return new Date(b.submitted_at || 0).getTime() - new Date(a.submitted_at || 0).getTime();
      });
  }, [classRows, statusFilter]);

  const summary = useMemo(() => {
    const total = classRows.length;
    const clean = classRows.filter((r) => safeNum(r.violation_count, 0) === 0).length;
    const autoDone = classRows.filter((r) => String(r.proctor_status || '').includes('Auto')).length;
    const flagged = classRows.filter((r) => safeNum(r.violation_count, 0) > 0).length;
    const totalEvents = classRows.reduce((acc, r) => acc + safeNum(r.violation_count, 0), 0);

    const reasonCounts = {};
    classRows.forEach((r) => {
      normalizeProctorLogs(r.proctor_logs).forEach((l) => {
        reasonCounts[l.reason] = (reasonCounts[l.reason] || 0) + 1;
      });
    });
    const topReasons = Object.entries(reasonCounts).sort((a, b) => b[1] - a[1]);
    return { total, clean, flagged, autoDone, totalEvents, topReasons };
  }, [classRows]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <select value={selectedPkg} onChange={(e) => setSelectedPkg(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="">Semua Paket Ujian</option>
            {packages.map((p) => (
              <option key={p.id} value={p.id}>{p.title}</option>
            ))}
          </select>
          <select value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="ALL">Semua Kelas</option>
            {CONFIG.CLASSES.map((c) => (
              <option key={c} value={c}>Kelas {c}</option>
            ))}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="ALL">Semua Status</option>
            <option value="flagged">Ada Pelanggaran Saja</option>
            <option value="auto">Auto-Selesai Saja</option>
            <option value="clean">Aman (0 Pelanggaran)</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={fetchMonitor} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50">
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
                Live 10 dtk: {autoRefresh ? 'ON' : 'OFF'}
              </button>
            )}
            {lastUpdated && <span>Update: {lastUpdated.toLocaleTimeString('id-ID')}</span>}
          </div>
          <span className="text-[11px] text-slate-500">Diurutkan dari pelanggaran terbanyak agar mudah ditinjau guru.</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label="Total Masuk" value={summary.total} tone="blue" />
        <StatCard label="Aman (0x)" value={summary.clean} tone="emerald" />
        <StatCard label="Perlu Cek" value={summary.flagged} tone="amber" />
        <StatCard label="Auto-Selesai" value={summary.autoDone} tone="purple" />
        <StatCard label="Total Kejadian" value={summary.totalEvents} tone="amber" />
      </div>

      {summary.topReasons.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-amber-900">Ringkasan Bentuk Pelanggaran Terdeteksi</h3>
          <div className="flex flex-wrap gap-2">
            {summary.topReasons.map(([reason, count]) => (
              <span key={reason} className="rounded-full border border-amber-300 bg-white px-3 py-1 text-xs font-semibold text-amber-900">
                {reason}: <strong>{count}x</strong>
              </span>
            ))}
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          Tidak ada data pengawasan yang cocok dengan filter ini.
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase">
                <tr>
                  <th className="px-3 py-2.5">Siswa</th>
                  <th className="px-3 py-2.5">Kelas</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-center">Jumlah</th>
                  <th className="px-3 py-2.5">Bentuk Pelanggaran</th>
                  <th className="px-3 py-2.5">Waktu Masuk</th>
                  <th className="px-3 py-2.5 text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((r) => {
                  const vCount = safeNum(r.violation_count, 0);
                  const isAuto = String(r.proctor_status || '').includes('Auto');
                  return (
                    <tr key={r.id} className={isAuto ? 'bg-red-50/40' : vCount > 0 ? 'bg-amber-50/30' : ''}>
                      <td className="px-3 py-2.5 font-semibold text-slate-900">{r.student_name}</td>
                      <td className="px-3 py-2.5">{r.student_class}</td>
                      <td className="px-3 py-2.5">
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          vCount === 0
                            ? 'bg-emerald-100 text-emerald-800'
                            : isAuto
                              ? 'bg-red-100 text-red-800'
                              : 'bg-amber-100 text-amber-800'
                        }`}>
                          {r.proctor_status || 'Aman'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center font-bold">{vCount}x</td>
                      <td className="px-3 py-2.5 text-slate-700 max-w-xs">{formatViolationSummaryText(r.proctor_logs)}</td>
                      <td className="px-3 py-2.5 text-slate-500">{formatDateTimeID(r.submitted_at)}</td>
                      <td className="px-3 py-2.5 text-right">
                        <button type="button" onClick={() => setDetailRow(r)} className="font-semibold text-blue-600 hover:underline">
                          Lihat Log
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {detailRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">{detailRow.student_name}</h3>
                <p className="text-xs text-slate-500">Kelas {detailRow.student_class} • Nilai {safeNum(detailRow.score, 0).toFixed(2)}</p>
              </div>
              <button type="button" onClick={() => setDetailRow(null)} className="text-slate-400 hover:text-slate-700 font-bold">✕</button>
            </div>
            <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2 text-xs">
              {(() => {
                const logs = normalizeProctorLogs(detailRow.proctor_logs);
                return logs.length > 0 ? (
                  logs.map((log, i) => (
                    <div key={i} className="rounded-lg bg-white border border-slate-200 px-3 py-2">
                      <span className="font-mono font-bold text-amber-700">[{log.time}]</span>{' '}
                      <span className="text-slate-700">{log.reason}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-emerald-700 font-medium text-center py-4">Tidak ada catatan pelanggaran.</p>
                );
              })()}
            </div>
          </div>
        </div>
      )}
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
      option_images: ['', '', '', ''],
      statements: [{ id: 's1', text: '', image: '', answer: 'B' }],
      pairs: [
        { id: 'p1', left: '', right: '' },
        { id: 'p2', left: '', right: '' },
      ],
      distractors: [],
      correct_answer: 'A',
      correct_answers: [],
      explanation: '',
      score_mode: 'auto',
      max_score: 1,
      partial_scoring: true,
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
                {questions.map((q, idx) => {
                  const meta = getQuestionTypeMeta(q.question_type);
                  const isPG = q.question_type === 'pg' || q.question_type === 'pg_kompleks';
                  const hasPgOptImg = isPG && Array.isArray(q.option_images) && q.option_images.some((u) => String(u || '').trim() !== '');
                  const hasStmtImg = q.question_type === 'benar_salah' && Array.isArray(q.statements) && q.statements.some((s) => String(s?.image || '').trim() !== '');
                  const hasOptImg = hasPgOptImg || hasStmtImg;
                  const keyBadgeText =
                    q.question_type === 'pg_kompleks'
                      ? (q.correct_answers.join(', ') || '-')
                      : q.question_type === 'benar_salah'
                        ? (q.statements || []).map((s) => s.answer).join(',')
                        : q.question_type === 'menjodohkan'
                          ? `${(q.pairs || []).length} pasang`
                          : (q.correct_answer || '-');
                  return (
                    <div key={q.id} className="rounded-xl border border-slate-200 p-3.5 hover:border-slate-300 transition space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex h-6 min-w-[1.5rem] items-center justify-center rounded bg-slate-900 px-1.5 text-xs font-bold text-white">
                            {idx + 1}
                          </span>
                          <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badge}`}>
                            {meta.label}
                          </span>
                          <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[11px] font-semibold text-indigo-800">
                            {q.score_mode === 'manual' ? `Bobot ${q.max_score}` : 'Otomatis (1)'}
                            {q.question_type !== 'pg' ? ` • ${q.partial_scoring !== false ? 'Parsial' : 'Benar Semua'}` : ''}
                          </span>
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                            Kunci: {keyBadgeText}
                          </span>
                          {(q.question_image || q.passage_image || hasOptImg) && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                              {hasStmtImg ? 'Gambar Pernyataan' : hasPgOptImg ? 'Gambar Opsi' : 'Ada Gambar'}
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

                      <div className="text-sm font-medium text-slate-900 line-clamp-2">
                        <RichText text={q.question_text} />
                      </div>

                      {isPG && (
                        <div className="flex flex-wrap gap-1.5 text-xs text-slate-600">
                          {q.options.map((opt, oi) => {
                            const lbl = toOptionLabel(oi);
                            const optImg = String(q.option_images?.[oi] ?? '').trim();
                            const isKey = q.question_type === 'pg_kompleks'
                              ? q.correct_answers.includes(lbl)
                              : q.correct_answer === lbl;
                            const cleanOpt = stripRichFormatting(opt);
                            const displayTxt = cleanOpt
                              ? (cleanOpt.length > 35 ? cleanOpt.slice(0, 35) + '…' : cleanOpt)
                              : (optImg ? '(Gambar)' : '');
                            return (
                              <span
                                key={oi}
                                className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 ${isKey ? 'border-emerald-300 bg-emerald-50 font-semibold text-emerald-800' : 'border-slate-200 bg-slate-50'}`}
                              >
                                <span>{lbl}.</span>
                                {optImg && (
                                  <img
                                    src={optImg}
                                    alt={`Opsi ${lbl}`}
                                    className="h-5 w-5 rounded object-cover border border-slate-200 bg-white shrink-0"
                                  />
                                )}
                                <span>{displayTxt}</span>
                              </span>
                            );
                          })}
                        </div>
                      )}

                      {q.question_type === 'benar_salah' && (
                        <div className="flex flex-wrap gap-1.5 text-xs">
                          {(q.statements || []).map((s, si) => {
                            const sImg = String(s?.image || '').trim();
                            const cleanTxt = stripRichFormatting(s.text);
                            const displayTxt = cleanTxt
                              ? (cleanTxt.length > 30 ? cleanTxt.slice(0, 30) + '…' : cleanTxt)
                              : (sImg ? '(Gambar)' : '');
                            return (
                              <span
                                key={s.id}
                                className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50/70 px-2 py-0.5 text-amber-900"
                              >
                                <span>{si + 1}.</span>
                                {sImg && (
                                  <img
                                    src={sImg}
                                    alt={`Pernyataan ${si + 1}`}
                                    className="h-5 w-5 rounded object-cover border border-amber-200 bg-white shrink-0"
                                  />
                                )}
                                <span>{displayTxt} ({s.answer})</span>
                              </span>
                            );
                          })}
                        </div>
                      )}

                      {q.question_type === 'menjodohkan' && (
                        <div className="flex flex-wrap gap-1.5 text-xs">
                          {(q.pairs || []).map((p) => (
                            <span key={p.id} className="rounded-md border border-teal-200 bg-teal-50/70 px-2 py-0.5 text-teal-900">
                              {stripRichFormatting(p.left).slice(0, 20)} → {stripRichFormatting(p.right).slice(0, 20)}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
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
  const [form, setForm] = useState(() => normalizeQuestion(initial));
  const [saving, setSaving] = useState(false);
  const [optUploading, setOptUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [activeLabel, setActiveLabel] = useState('');
  const activeFieldRef = useRef(null);

  const isMultiple = form.question_type === 'pg_kompleks';

  const registerField = (label, el, getVal, setVal) => {
    setActiveLabel(label);
    activeFieldRef.current = { el, getVal, setVal };
  };

  const applyAtCursor = (transform) => {
    const field = activeFieldRef.current;
    if (!field || !field.el) {
      setErrorMsg('Klik salah satu kolom teks (Wacana, Pertanyaan, Opsi, atau Pembahasan) terlebih dahulu.');
      return;
    }
    setErrorMsg('');
    const el = field.el;
    const current = String(field.getVal() ?? '');
    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    const { nextText, caretPos } = transform(current, start, end);
    field.setVal(nextText);
    requestAnimationFrame(() => {
      el.focus();
      if (typeof el.setSelectionRange === 'function') {
        el.setSelectionRange(caretPos, caretPos);
      }
    });
  };

  const handleWrap = (prefix, suffix, placeholder) =>
    applyAtCursor((current, start, end) => {
      const selected = current.slice(start, end) || placeholder;
      const inserted = `${prefix}${selected}${suffix}`;
      return {
        nextText: current.slice(0, start) + inserted + current.slice(end),
        caretPos: start + inserted.length,
      };
    });

  const handleInsert = (snippet) =>
    applyAtCursor((current, start, end) => ({
      nextText: current.slice(0, start) + snippet + current.slice(end),
      caretPos: start + snippet.length,
    }));

  const handleSave = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!form.question_text.trim()) {
      setErrorMsg('Teks pertanyaan wajib diisi.');
      return;
    }

    if (form.score_mode === 'manual' && safeNum(form.max_score, 0) < 0.5) {
      setErrorMsg('Bobot manual minimal adalah 0.5 poin.');
      return;
    }

    if (optUploading) {
      setErrorMsg('Tunggu proses unggah gambar pilihan selesai terlebih dahulu.');
      return;
    }

    if (form.question_type === 'pg' || form.question_type === 'pg_kompleks') {
      const optErr = validateQuestionOptions({
        options: form.options,
        optionImages: form.option_images,
        isMultiple,
        correctAnswer: form.correct_answer,
        correctAnswers: form.correct_answers,
      });
      if (optErr) {
        setErrorMsg(optErr);
        return;
      }
    } else if (form.question_type === 'benar_salah') {
      if (!form.statements.length) {
        setErrorMsg('Minimal harus ada 1 pernyataan Benar-Salah.');
        return;
      }
      const emptyIdx = form.statements.findIndex(
        (s) => !String(s.text || '').trim() && !String(s.image || '').trim()
      );
      if (emptyIdx !== -1) {
        setErrorMsg(`Pernyataan #${emptyIdx + 1} belum diisi (wajib isi teks atau unggah gambar).`);
        return;
      }
    } else if (form.question_type === 'menjodohkan') {
      if (form.pairs.length < 2) {
        setErrorMsg('Minimal harus ada 2 pasangan menjodohkan.');
        return;
      }
      const badIdx = form.pairs.findIndex((p) => !String(p.left || '').trim() || !String(p.right || '').trim());
      if (badIdx !== -1) {
        setErrorMsg(`Pasangan #${badIdx + 1} (kiri/kanan) masih kosong.`);
        return;
      }
    }

    setSaving(true);
    try {
      await db.upsertQuestion({
        ...form,
        question_text: form.question_text.trim(),
        passage: form.passage.trim(),
        explanation: form.explanation.trim(),
        options: form.options.map((o) => String(o ?? '').trim()),
        option_images: form.options.map((_, i) => String(form.option_images?.[i] ?? '').trim()),
        statements: form.statements.map((s) => ({
          ...s,
          text: String(s.text ?? '').trim(),
          image: String(s.image ?? '').trim(),
        })),
        pairs: form.pairs.map((p) => ({
          ...p,
          left: String(p.left ?? '').trim(),
          right: String(p.right ?? '').trim(),
        })),
        distractors: form.distractors.map((d) => String(d ?? '').trim()).filter(Boolean),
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
      <form onSubmit={handleSave} className="my-auto w-full max-w-3xl rounded-2xl bg-white p-5 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-base font-bold text-slate-900">Form Butir Soal</h3>
          <button type="button" onClick={onClose} className="font-bold text-slate-400 hover:text-slate-700">✕</button>
        </div>

        <RichFormattingToolbar targetLabel={activeLabel} onWrap={handleWrap} onInsert={handleInsert} />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tipe Soal</label>
            <select
              value={form.question_type}
              disabled={optUploading}
              onChange={(e) => {
                const nextType = e.target.value;
                setForm((prev) => ({
                  ...prev,
                  question_type: nextType,
                  correct_answer: nextType === 'pg' ? (prev.correct_answer || prev.correct_answers?.[0] || 'A') : '',
                  correct_answers:
                    nextType === 'pg_kompleks'
                      ? (prev.correct_answers?.length ? prev.correct_answers : (prev.correct_answer ? [prev.correct_answer] : []))
                      : [],
                }));
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {QUESTION_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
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

        <ScoreSettingsPanel form={form} setForm={setForm} />

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Wacana / Bacaan (Opsional)</label>
          <textarea
            rows={3}
            value={form.passage}
            onFocus={(e) =>
              registerField('Wacana', e.target, () => form.passage, (v) => setForm((p) => ({ ...p, passage: v })))
            }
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
            onFocus={(e) =>
              registerField(
                'Pertanyaan',
                e.target,
                () => form.question_text,
                (v) => setForm((p) => ({ ...p, question_text: v }))
              )
            }
            onChange={(e) => setForm({ ...form, question_text: e.target.value })}
            placeholder="Tulis pertanyaan dengan jelas..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          {form.question_text && (
            <div className="mt-1.5 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-700">
              <span className="font-bold text-slate-400 mr-1.5 uppercase">Pratinjau:</span>
              <RichText text={form.question_text} />
            </div>
          )}
        </div>

        <ImageUploadField
          label="Gambar Soal (Opsional)"
          helper="Unggah langsung dari Chromebook/HP — tidak perlu URL gambar."
          value={form.question_image}
          onChange={(url) => setForm((prev) => ({ ...prev, question_image: url }))}
        />

        <div className="rounded-xl border border-slate-200 p-3.5 bg-white">
          {(form.question_type === 'pg' || form.question_type === 'pg_kompleks') && (
            <OptionsEditor
              options={form.options}
              optionImages={form.option_images}
              isMultiple={isMultiple}
              correctAnswer={form.correct_answer}
              correctAnswers={form.correct_answers}
              onFocusField={registerField}
              onUploadingChange={setOptUploading}
              onChange={({ options, optionImages, correctAnswer, correctAnswers }) =>
                setForm((prev) => ({
                  ...prev,
                  options,
                  option_images: Array.isArray(optionImages) ? optionImages : prev.option_images,
                  correct_answer: correctAnswer,
                  correct_answers: correctAnswers,
                }))
              }
              onOptionImageChange={(idx, url) =>
                setForm((prev) => {
                  const nextImgs = prev.options.map((_, i) => String(prev.option_images?.[i] ?? ''));
                  nextImgs[idx] = url;
                  return { ...prev, option_images: nextImgs };
                })
              }
            />
          )}
          {form.question_type === 'benar_salah' && (
            <TrueFalseEditor
              statements={form.statements}
              onChange={(statements) => setForm((prev) => ({ ...prev, statements }))}
              onUploadingChange={setOptUploading}
              onStatementImageChange={(rowId, url) =>
                setForm((prev) => ({
                  ...prev,
                  statements: prev.statements.map((row) =>
                    row.id === rowId ? { ...row, image: url } : row
                  ),
                }))
              }
              onFocusField={registerField}
            />
          )}
          {form.question_type === 'menjodohkan' && (
            <MatchingEditor
              pairs={form.pairs}
              distractors={form.distractors}
              onChange={({ pairs, distractors }) => setForm((prev) => ({ ...prev, pairs, distractors }))}
              onFocusField={registerField}
            />
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Pembahasan (Opsional)</label>
          <textarea
            rows={2}
            value={form.explanation}
            onFocus={(e) =>
              registerField(
                'Pembahasan',
                e.target,
                () => form.explanation,
                (v) => setForm((p) => ({ ...p, explanation: v }))
              )
            }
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
          <button type="submit" disabled={saving || optUploading} className="rounded-lg bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50">
            {optUploading ? 'Mengunggah gambar...' : saving ? 'Menyimpan...' : 'Simpan Soal'}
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
            placeholder="tipe,wacana,pertanyaan,opsi_a,opsi_b,opsi_c,opsi_d,opsi_e,gambar_opsi_a,gambar_opsi_b,gambar_opsi_c,gambar_opsi_d,pengecoh,kunci,mode_skor,bobot,parsial,pembahasan"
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
                      <th className="px-2 py-1.5">Item</th>
                      <th className="px-2 py-1.5">Kunci</th>
                      <th className="px-2 py-1.5">Skor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsed.questions.map((q, i) => {
                      const meta = getQuestionTypeMeta(q.question_type);
                      const itemCount =
                        q.question_type === 'benar_salah'
                          ? (q.statements || []).length
                          : q.question_type === 'menjodohkan'
                            ? (q.pairs || []).length
                            : (q.options || []).length;
                      const keyLabel =
                        q.question_type === 'pg_kompleks'
                          ? (q.correct_answers || []).join(',')
                          : q.question_type === 'benar_salah'
                            ? (q.statements || []).map((s) => s.answer).join(',')
                            : q.question_type === 'menjodohkan'
                              ? `${(q.pairs || []).length} pasang`
                              : q.correct_answer;
                      const imgCount =
                        (q.question_type === 'pg' || q.question_type === 'pg_kompleks')
                          ? (Array.isArray(q.option_images) ? q.option_images.filter((u) => String(u || '').trim() !== '').length : 0)
                          : q.question_type === 'benar_salah'
                            ? (Array.isArray(q.statements) ? q.statements.filter((s) => String(s?.image || '').trim() !== '').length : 0)
                            : 0;
                      return (
                        <tr key={q.id}>
                          <td className="px-2 py-1.5">{i + 1}</td>
                          <td className="px-2 py-1.5">{meta.short}</td>
                          <td className="px-2 py-1.5 max-w-[230px] truncate">{stripRichFormatting(q.question_text)}</td>
                          <td className="px-2 py-1.5 whitespace-nowrap">
                            {itemCount}
                            {imgCount > 0 && (
                              <span className="ml-1 text-[10px] font-semibold text-amber-700">
                                (+{imgCount} gbr)
                              </span>
                            )}
                          </td>
                          <td className="px-2 py-1.5 font-bold text-emerald-700">{keyLabel}</td>
                          <td className="px-2 py-1.5 text-[10px]">
                            {q.score_mode === 'manual' ? `Bobot ${q.max_score}` : 'Otomatis'}
                            {q.question_type !== 'pg' ? ` / ${q.partial_scoring !== false ? 'Parsial' : 'Semua'}` : ''}
                          </td>
                        </tr>
                      );
                    })}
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

      const isPG = q.question_type === 'pg' || q.question_type === 'pg_kompleks';
      const distractorCounts = isPG
        ? q.options.map((_, oi) => {
            const lbl = toOptionLabel(oi);
            const cnt = filtered.filter((r) => {
              const a = (r.answers || {})[q.id];
              return Array.isArray(a) ? a.includes(lbl) : a === lbl;
            }).length;
            return {
              label: lbl,
              count: cnt,
              pct: n > 0 ? (cnt / n) * 100 : 0,
              imageUrl: String(q.option_images?.[oi] ?? '').trim(),
            };
          })
        : [];

      const keys =
        q.question_type === 'pg_kompleks'
          ? q.correct_answers
          : q.question_type === 'pg'
            ? [q.correct_answer]
            : q.question_type === 'benar_salah'
              ? (q.statements || []).map((s, si) => `${si + 1}:${s.answer}`)
              : (q.pairs || []).map((p, pi) => `${pi + 1}:${stripRichFormatting(p.right)}`);

      const statementThumbs = q.question_type === 'benar_salah'
        ? (q.statements || []).map((s, si) => ({
            num: si + 1,
            answer: s.answer,
            image: String(s?.image || '').trim(),
          }))
        : [];

      return { id: q.id, num: idx + 1, type: q.question_type, text: stripRichFormatting(q.question_text), pVal, dVal, diffLabel, discLabel, keys, distractorCounts, statementThumbs };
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
                  <p className="text-xs font-bold text-slate-500">Soal #{it.num} • {getQuestionTypeMeta(it.type).label}</p>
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
              {it.distractorCounts.length > 0 ? (
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {it.distractorCounts.map((dc) => {
                    const isKey = it.keys.includes(dc.label);
                    return (
                      <div key={dc.label} className="flex items-center gap-2 text-xs">
                        <span className={`w-6 shrink-0 font-bold ${isKey ? 'text-emerald-700' : 'text-slate-600'}`}>{dc.label}{isKey ? '*' : ''}</span>
                        {dc.imageUrl && (
                          <img
                            src={dc.imageUrl}
                            alt={`Opsi ${dc.label}`}
                            className="h-5 w-5 rounded object-cover border border-slate-200 bg-white shrink-0"
                          />
                        )}
                        <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div className={`h-full ${isKey ? 'bg-emerald-500' : 'bg-slate-400'}`} style={{ width: `${Math.min(100, dc.pct)}%` }} />
                        </div>
                        <span className="w-20 text-right text-slate-600">{dc.count} ({dc.pct.toFixed(0)}%)</span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-600 space-y-1.5">
                  <div>Kunci ringkas: <strong className="text-emerald-700">{it.keys.join(' | ')}</strong></div>
                  {it.statementThumbs?.some((st) => st.image) && (
                    <div className="flex flex-wrap gap-1.5">
                      {it.statementThumbs.map((st) => (
                        <span
                          key={st.num}
                          className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700"
                        >
                          <span className="font-bold text-amber-800">{st.num}:{st.answer}</span>
                          {st.image && (
                            <img
                              src={st.image}
                              alt={`Pernyataan ${st.num}`}
                              className="h-5 w-5 rounded object-cover border border-slate-200"
                            />
                          )}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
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
            <p className="text-slate-600">Versi Aplikasi: <strong>{APP_VERSION}</strong> (Zero-Migration — skema SQL v1 tetap kompatibel)</p>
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

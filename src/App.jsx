import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  BookOpen,
  Calculator,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Flag,
  LogOut,
  Plus,
  Trash2,
  Edit3,
  Save,
  X,
  Lock,
  User,
  Users,
  BarChart3,
  Download,
  Upload,
  Search,
  Database,
  RefreshCw,
  FileSpreadsheet,
  ShieldAlert,
  Eye,
  EyeOff,
  Layers,
  List,
  Copy,
  Check,
  FileText,
  Award,
  KeyRound,
  Cloud,
  CloudOff,
  Play,
  Type,
  HelpCircle,
  Send
} from 'lucide-react';

// ============================================================================
// 1. KONFIGURASI UTAMA (ISI URL, KEY, & KATA SANDI SEKOLAH DI SINI)
// ============================================================================

const SCHOOL_NAME = 'SDN JOGOSARI I PANDAAN';

// Kata sandi masuk Portal Guru & Admin (ubah sesuai kebutuhan sekolah)
const TEACHER_PASSWORD = 'guru123';
const ADMIN_PASSWORD = 'admin123';

// Koneksi default Supabase agar seluruh Chromebook siswa otomatis terhubung
// Contoh URL: 'https://abcdefghijkl.supabase.co' (tanpa /rest/v1 di belakang)
const DEFAULT_SUPABASE_URL = 'https://dcrslhcaqatmxbbuptyv.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRjcnNsaGNhcWF0bXhiYnVwdHl2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3MjM5MjMsImV4cCI6MjExMTI5OTkyM30.skqwTcJ4Xf9w1kkp59d6O6XgY-XXn5vbTk7MNa_lKZA';

// Batas default peringatan keluar tab/jendela (3x -> otomatis selesai & terkirim)
const DEFAULT_ANTI_CHEAT_LIMIT = 3;
const BASE_CLASSES = ['6A', '6B', '6C', '6D'];

const STORAGE_KEYS = {
  packages: 'tka_jogosari_packages_v1',
  stimuli: 'tka_jogosari_stimuli_v1',
  questions: 'tka_jogosari_questions_v1',
  sessions: 'tka_jogosari_sessions_v1',
  supabaseCfg: 'tka_jogosari_supabase_cfg_v1',
  activeExam: 'tka_jogosari_active_exam_v1',
};

// ============================================================================
// 2. DATA AWAL (SIMULASI MATEMATIKA & BAHASA INDONESIA KELAS 6 SD)
// ============================================================================

const INITIAL_PACKAGES = [
  {
    id: 'pkg-tka-mtk-01',
    title: 'Simulasi TKA Matematika — Paket 1',
    subject: 'Matematika',
    token: 'MTK6SD1',
    durationMinutes: 30,
    antiCheatLimit: DEFAULT_ANTI_CHEAT_LIMIT,
    isActive: true,
    createdAt: '2026-11-20',
  },
  {
    id: 'pkg-tka-bind-01',
    title: 'Simulasi TKA Bahasa Indonesia — Paket 1',
    subject: 'Bahasa Indonesia',
    token: 'BIN6SD1',
    durationMinutes: 30,
    antiCheatLimit: DEFAULT_ANTI_CHEAT_LIMIT,
    isActive: true,
    createdAt: '2026-11-20',
  },
];

const INITIAL_STIMULI = [
  {
    id: 'stim-mtk-1',
    packageId: 'pkg-tka-mtk-01',
    title: 'Data Hasil Panen Kebun Sekolah',
    type: 'text',
    content:
      'Siswa kelas 6 SDN Jogosari I Pandaan mencatat hasil panen tanaman toga dan sayuran di kebun sekolah selama 3 minggu:\n• Minggu 1: Tomat 12 kg, Cabai 4 kg, Sawi 8 kg\n• Minggu 2: Tomat 15 kg, Cabai 6 kg, Sawi 10 kg\n• Minggu 3: Tomat 9 kg, Cabai 5 kg, Sawi 12 kg\n\nSeluruh hasil panen dijual ke koperasi sekolah dengan harga Tomat Rp10.000/kg, Cabai Rp20.000/kg, dan Sawi Rp5.000/kg.',
    mediaUrl: '',
  },
  {
    id: 'stim-bind-1',
    packageId: 'pkg-tka-bind-01',
    title: 'Gerakan Bank Sampah di Sekolahku',
    type: 'text',
    content:
      'Setiap hari Jumat pagi, halaman sekolah kami selalu tampak ramai dan penuh semangat. Siswa dari kelas 1 hingga kelas 6 membawa botol plastik bekas, kertas koran, dan kardus bersih dari rumah untuk ditimbang di Bank Sampah Sekolah.\n\nProgram ini dimulai sejak tahun lalu untuk mengurangi tumpukan sampah plastik di lingkungan sekolah. Sampah yang terkumpul dipilah berdasarkan jenisnya lalu disetorkan ke pengepul daur ulang. Uang hasil penjualan sampah dicatat di buku tabungan kelas masing-masing dan digunakan untuk membeli bibit tanaman serta perlengkapan kebersihan.\n\nSelain membuat sekolah menjadi lebih bersih dan asri, kegiatan ini juga mengajarkan siswa pentingnya tanggung jawab dan kerja sama sejak dini.',
    mediaUrl: '',
  },
];

const INITIAL_QUESTIONS = [
  // ---- PAKET MATEMATIKA (4 TIPE SOAL TKA) ----
  {
    id: 'q-mtk-1',
    packageId: 'pkg-tka-mtk-01',
    stimulusId: null,
    subject: 'Matematika',
    topic: 'Pecahan & Desimal',
    difficulty: 'Mudah',
    type: 'PG',
    weight: 1,
    questionText: 'Ibu membeli 3/4 kg gula pasir, lalu digunakan untuk membuat kue sebanyak 1/2 kg. Sisa gula pasir Ibu adalah ... kg.',
    mediaUrl: '',
    options: [
      { id: 'A', text: '1/4 kg' },
      { id: 'B', text: '1/2 kg' },
      { id: 'C', text: '2/6 kg' },
      { id: 'D', text: '5/4 kg' },
    ],
    correctAnswer: 'A',
    explanation: 'Samakan penyebut menjadi 4: 3/4 - 1/2 = 3/4 - 2/4 = 1/4 kg.',
  },
  {
    id: 'q-mtk-2',
    packageId: 'pkg-tka-mtk-01',
    stimulusId: 'stim-mtk-1',
    subject: 'Matematika',
    topic: 'Pengolahan Data',
    difficulty: 'Sedang',
    type: 'PGK',
    weight: 2,
    questionText:
      'Berdasarkan data hasil panen kebun sekolah, pilihlah SEMUA pernyataan yang BENAR (boleh lebih dari satu jawaban):',
    mediaUrl: '',
    options: [
      { id: '1', text: 'Total hasil panen tomat selama 3 minggu adalah 36 kg.' },
      { id: '2', text: 'Hasil panen sawi selalu meningkat setiap minggunya.' },
      { id: '3', text: 'Total hasil panen cabai lebih banyak daripada sawi.' },
      { id: '4', text: 'Pendapatan dari penjualan sawi pada Minggu 2 sebesar Rp100.000.' },
    ],
    correctAnswer: ['1', '2'],
    explanation:
      'Tomat = 12 + 15 + 9 = 36 kg (Benar). Sawi: 8 kg -> 10 kg -> 12 kg selalu naik (Benar). Cabai = 15 kg < Sawi 30 kg (Salah). Sawi Minggu 2 = 10 x Rp5.000 = Rp50.000 (Salah).',
  },
  {
    id: 'q-mtk-3',
    packageId: 'pkg-tka-mtk-01',
    stimulusId: null,
    subject: 'Matematika',
    topic: 'Geometri & Pengukuran',
    difficulty: 'Sedang',
    type: 'BS',
    weight: 2,
    questionText:
      'Diketahui sebuah taman berbentuk persegi panjang memiliki panjang 12 meter dan lebar 8 meter. Tentukan Benar atau Salah untuk setiap pernyataan berikut:',
    mediaUrl: '',
    options: [
      { id: 'p1', text: 'Luas taman tersebut adalah 96 meter persegi.' },
      { id: 'p2', text: 'Keliling taman tersebut adalah 20 meter.' },
      { id: 'p3', text: 'Jika sekeliling taman diberi pagar 1 lapis, panjang pagar yang dibutuhkan adalah 40 meter.' },
    ],
    correctAnswer: { p1: true, p2: false, p3: true },
    explanation:
      'Luas = p x l = 12 x 8 = 96 m2 (Benar). Keliling = 2 x (12 + 8) = 40 m, jadi pernyataan 20 m Salah dan panjang pagar 40 m Benar.',
  },
  {
    id: 'q-mtk-4',
    packageId: 'pkg-tka-mtk-01',
    stimulusId: null,
    subject: 'Matematika',
    topic: 'Satuan & Pengukuran',
    difficulty: 'Sulit',
    type: 'MATCH',
    weight: 2,
    questionText: 'Pasangkan satuan panjang di sebelah kiri dengan nilai konversi yang tepat di sebelah kanan:',
    mediaUrl: '',
    options: {
      left: [
        { id: 'L1', text: '2,5 km' },
        { id: 'L2', text: '350 cm' },
        { id: 'L3', text: '400 mm' },
      ],
      right: [
        { id: 'R1', text: '40 cm' },
        { id: 'R2', text: '3,5 m' },
        { id: 'R3', text: '2.500 m' },
      ],
    },
    correctAnswer: { L1: 'R3', L2: 'R2', L3: 'R1' },
    explanation: '2,5 km = 2,5 x 1.000 = 2.500 m. 350 cm = 350 / 100 = 3,5 m. 400 mm = 400 / 10 = 40 cm.',
  },

  // ---- PAKET BAHASA INDONESIA (4 TIPE SOAL TKA) ----
  {
    id: 'q-bind-1',
    packageId: 'pkg-tka-bind-01',
    stimulusId: 'stim-bind-1',
    subject: 'Bahasa Indonesia',
    topic: 'Ide Pokok Paragraf',
    difficulty: 'Mudah',
    type: 'PG',
    weight: 1,
    questionText: 'Ide pokok paragraf kedua pada teks "Gerakan Bank Sampah di Sekolahku" adalah ...',
    mediaUrl: '',
    options: [
      { id: 'A', text: 'Jadwal piket kebersihan halaman sekolah setiap hari Jumat.' },
      { id: 'B', text: 'Tujuan, pengelolaan, dan pemanfaatan hasil program Bank Sampah.' },
      { id: 'C', text: 'Jenis-jenis tanaman yang ditanam di kebun belakang kelas.' },
      { id: 'D', text: 'Cara membuat kerajinan tangan dari botol plastik bekas.' },
    ],
    correctAnswer: 'B',
    explanation:
      'Paragraf kedua menjelaskan awal mula tujuan program, cara memilah dan menyetor sampah, serta pemanfaatan uang tabungan kelas dari penjualan sampah.',
  },
  {
    id: 'q-bind-2',
    packageId: 'pkg-tka-bind-01',
    stimulusId: 'stim-bind-1',
    subject: 'Bahasa Indonesia',
    topic: 'Informasi Tersurat',
    difficulty: 'Sedang',
    type: 'PGK',
    weight: 2,
    questionText: 'Pilihlah SEMUA benda yang dikumpulkan siswa pada kegiatan Bank Sampah sesuai isi bacaan:',
    mediaUrl: '',
    options: [
      { id: '1', text: 'Botol plastik bekas' },
      { id: '2', text: 'Kertas koran' },
      { id: '3', text: 'Kardus bersih' },
      { id: '4', text: 'Kaca jendela rusak' },
    ],
    correctAnswer: ['1', '2', '3'],
    explanation:
      'Paragraf pertama menyebutkan siswa membawa botol plastik bekas, kertas koran, dan kardus bersih. Kaca jendela rusak tidak disebutkan.',
  },
  {
    id: 'q-bind-3',
    packageId: 'pkg-tka-bind-01',
    stimulusId: 'stim-bind-1',
    subject: 'Bahasa Indonesia',
    topic: 'Simpulan & Pemahaman Teks',
    difficulty: 'Sedang',
    type: 'BS',
    weight: 2,
    questionText: 'Tentukan Benar atau Salah pernyataan berikut berdasarkan teks bacaan:',
    mediaUrl: '',
    options: [
      { id: 'p1', text: 'Kegiatan Bank Sampah dilaksanakan setiap hari Jumat pagi.' },
      { id: 'p2', text: 'Hasil penjualan sampah dibagikan langsung sebagai uang saku siswa.' },
      { id: 'p3', text: 'Kegiatan ini melatih siswa bertanggung jawab dan bekerja sama.' },
    ],
    correctAnswer: { p1: true, p2: false, p3: true },
    explanation:
      'Dilaksanakan tiap Jumat pagi (Benar). Uang disimpan di tabungan kelas untuk membeli bibit tanaman dan alat kebersihan, bukan uang saku (Salah). Melatih tanggung jawab dan kerja sama (Benar).',
  },
  {
    id: 'q-bind-4',
    packageId: 'pkg-tka-bind-01',
    stimulusId: null,
    subject: 'Bahasa Indonesia',
    topic: 'Kosakata & Makna Kata',
    difficulty: 'Sedang',
    type: 'MATCH',
    weight: 2,
    questionText: 'Pasangkan kata tidak baku di kiri dengan bentuk bakunya yang tepat di kanan:',
    mediaUrl: '',
    options: {
      left: [
        { id: 'L1', text: 'apotik' },
        { id: 'L2', text: 'nasehat' },
        { id: 'L3', text: 'aktifitas' },
      ],
      right: [
        { id: 'R1', text: 'aktivitas' },
        { id: 'R2', text: 'apotek' },
        { id: 'R3', text: 'nasihat' },
      ],
    },
    correctAnswer: { L1: 'R2', L2: 'R3', L3: 'R1' },
    explanation: 'Sesuai KBBI, bentuk baku yang tepat adalah apotek, nasihat, dan aktivitas.',
  },
];

const INITIAL_SESSIONS = [
  {
    id: 'sess-1',
    packageId: 'pkg-tka-mtk-01',
    studentName: 'Alya Putri Ramadhani',
    studentClass: '6A',
    birthDate: '2014-05-12',
    finishedAt: '2026-11-26 08:22',
    violations: 0,
    violationLogs: [],
    copyAttempts: 0,
    autoSubmittedByCheat: false,
    answers: {
      'q-mtk-1': 'A',
      'q-mtk-2': ['1', '2'],
      'q-mtk-3': { p1: true, p2: false, p3: true },
      'q-mtk-4': { L1: 'R3', L2: 'R2', L3: 'R1' },
    },
  },
  {
    id: 'sess-2',
    packageId: 'pkg-tka-mtk-01',
    studentName: 'Bima Pratama Putra',
    studentClass: '6A',
    birthDate: '2014-08-03',
    finishedAt: '2026-11-26 08:25',
    violations: 0,
    violationLogs: [],
    copyAttempts: 0,
    autoSubmittedByCheat: false,
    answers: {
      'q-mtk-1': 'A',
      'q-mtk-2': ['1', '2', '3'],
      'q-mtk-3': { p1: true, p2: false, p3: false },
      'q-mtk-4': { L1: 'R3', L2: 'R2', L3: 'R1' },
    },
  },
  {
    id: 'sess-3',
    packageId: 'pkg-tka-mtk-01',
    studentName: 'Citra Kirana Dewi',
    studentClass: '6B',
    birthDate: '2014-02-19',
    finishedAt: '2026-11-26 08:27',
    violations: 0,
    violationLogs: [],
    copyAttempts: 0,
    autoSubmittedByCheat: false,
    answers: {
      'q-mtk-1': 'B',
      'q-mtk-2': ['1'],
      'q-mtk-3': { p1: true, p2: true, p3: true },
      'q-mtk-4': { L1: 'R2', L2: 'R3', L3: 'R1' },
    },
  },
  {
    id: 'sess-4',
    packageId: 'pkg-tka-mtk-01',
    studentName: 'Dimas Arya Nugroho',
    studentClass: '6B',
    birthDate: '2014-11-21',
    finishedAt: '2026-11-26 08:29',
    violations: 1,
    violationLogs: [{ time: '08:17:42', reason: 'Membuka tab baru / meminimalkan browser' }],
    copyAttempts: 0,
    autoSubmittedByCheat: false,
    answers: {
      'q-mtk-1': 'A',
      'q-mtk-2': ['1', '2'],
      'q-mtk-3': { p1: true, p2: false, p3: true },
      'q-mtk-4': { L1: 'R3', L2: 'R2', L3: 'R1' },
    },
  },
  {
    id: 'sess-5',
    packageId: 'pkg-tka-mtk-01',
    studentName: 'Nadia Safira',
    studentClass: '6C',
    birthDate: '2014-07-14',
    finishedAt: '2026-11-26 08:31',
    violations: 0,
    violationLogs: [],
    copyAttempts: 0,
    autoSubmittedByCheat: false,
    answers: {
      'q-mtk-1': 'A',
      'q-mtk-2': ['1', '2'],
      'q-mtk-3': { p1: true, p2: false, p3: false },
      'q-mtk-4': { L1: 'R3', L2: 'R1', L3: 'R2' },
    },
  },
  {
    id: 'sess-6',
    packageId: 'pkg-tka-bind-01',
    studentName: 'Raka Maulana',
    studentClass: '6D',
    birthDate: '2014-03-09',
    finishedAt: '2026-11-26 09:15',
    violations: 0,
    violationLogs: [],
    copyAttempts: 0,
    autoSubmittedByCheat: false,
    answers: {
      'q-bind-1': 'B',
      'q-bind-2': ['1', '2', '3'],
      'q-bind-3': { p1: true, p2: false, p3: true },
      'q-bind-4': { L1: 'R2', L2: 'R3', L3: 'R1' },
    },
  },
];

// ============================================================================
// 3. FUNGSI PEMBANTU (PENILAIAN, KEAMANAN, SUPABASE, CSV, & FORMAT)
// ============================================================================

const safeLoadJson = (key, fallback) => {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed === null || parsed === undefined ? fallback : parsed;
  } catch {
    return fallback;
  }
};

const safeSaveJson = (key, value) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Abaikan jika penyimpanan lokal dibatasi mode samaran Chromebook
  }
};

const cleanSupabaseUrl = (rawUrl) => {
  let u = String(rawUrl || '').trim();
  u = u.replace(/\/+$/, '');
  u = u.replace(/\/rest\/v1$/i, '');
  u = u.replace(/\/+$/, '');
  return u;
};

// Mendukung kunci baru (sb_publishable_...) maupun kunci lama (eyJ...)
// Untuk sb_publishable_..., jangan kirim di Authorization: Bearer agar tidak memicu HTTP 401
const buildSupabaseHeaders = (apiKey, extra = {}) => {
  const cleanKey = String(apiKey || '').trim();
  const headers = {
    'Content-Type': 'application/json',
    apikey: cleanKey,
    ...extra,
  };
  if (cleanKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${cleanKey}`;
  }
  return headers;
};

const formatSupabaseError = (status, rawText) => {
  const detail = String(rawText || '').slice(0, 220);
  if (status === 401 || status === 403) {
    return `Kode ${status}: Akses ditolak (${detail || 'periksa API Key & jalankan SQL Bagian 3 dan 4 tanpa RLS di Supabase'}).`;
  }
  if (status === 404) {
    return `Kode 404: Tabel atau URL tidak ditemukan (${detail || 'pastikan URL hanya sampai .supabase.co dan SQL Bagian 4 sudah dijalankan'}).`;
  }
  return `Kode ${status}: ${detail || 'Gagal menghubungi server Supabase.'}`;
};

const escapeCsvCell = (value) => {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  return `"${str.replace(/"/g, '""')}"`;
};

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const formatNowTimeOnly = () => {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(
    now.getSeconds()
  ).padStart(2, '0')}`;
};

const formatTime = (totalSeconds) => {
  const safeSec = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const mins = Math.floor(safeSec / 60);
  const secs = safeSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const generateRandomToken = (subject = 'Matematika') => {
  const prefix = subject === 'Bahasa Indonesia' ? 'BIN' : 'MTK';
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let rand = '';
  for (let i = 0; i < 4; i += 1) {
    rand += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}${rand}`;
};

const QUESTION_TYPE_LABELS = {
  PG: 'Pilihan Ganda',
  PGK: 'PG Kompleks',
  BS: 'Benar / Salah',
  MATCH: 'Menjodohkan',
};

const isQuestionAnswered = (q, answer) => {
  if (!q) return false;
  if (q.type === 'PG') return typeof answer === 'string' && answer.trim() !== '';
  if (q.type === 'PGK') return Array.isArray(answer) && answer.length > 0;
  if (q.type === 'BS') {
    if (!answer || typeof answer !== 'object' || Array.isArray(answer)) return false;
    return Object.keys(answer).some((k) => typeof answer[k] === 'boolean');
  }
  if (q.type === 'MATCH') {
    if (!answer || typeof answer !== 'object' || Array.isArray(answer)) return false;
    return Object.values(answer).some((v) => typeof v === 'string' && v !== '');
  }
  return false;
};

// Sistem Skor Parsial sesuai Blueprint TKA
const evaluateQuestion = (q, answer) => {
  const maxScore = Number(q?.weight) > 0 ? Number(q.weight) : 1;
  if (!q) return { score: 0, maxScore, status: 'WRONG' };

  if (q.type === 'PG') {
    const isCorrect = typeof answer === 'string' && answer === q.correctAnswer;
    return {
      score: isCorrect ? maxScore : 0,
      maxScore,
      status: isCorrect ? 'CORRECT' : 'WRONG',
    };
  }

  if (q.type === 'PGK') {
    const keyArr = Array.isArray(q.correctAnswer) ? q.correctAnswer : [];
    const ansArr = Array.isArray(answer) ? answer : [];
    if (keyArr.length === 0) return { score: 0, maxScore, status: 'WRONG' };
    const keySet = new Set(keyArr);
    let B = 0;
    let S = 0;
    Array.from(new Set(ansArr)).forEach((id) => {
      if (keySet.has(id)) B += 1;
      else S += 1;
    });
    const ratio = Math.max(0, (B - S) / keyArr.length);
    const score = Number((ratio * maxScore).toFixed(4));
    const status = B === keyArr.length && S === 0 ? 'CORRECT' : score > 0 ? 'PARTIAL' : 'WRONG';
    return { score, maxScore, status };
  }

  if (q.type === 'BS') {
    const stmts = Array.isArray(q.options) ? q.options : [];
    if (stmts.length === 0) return { score: 0, maxScore, status: 'WRONG' };
    const keyObj = q.correctAnswer && typeof q.correctAnswer === 'object' ? q.correctAnswer : {};
    const ansObj = answer && typeof answer === 'object' && !Array.isArray(answer) ? answer : {};
    let correctCount = 0;
    stmts.forEach((st) => {
      if (typeof ansObj[st.id] === 'boolean' && ansObj[st.id] === Boolean(keyObj[st.id])) {
        correctCount += 1;
      }
    });
    const score = Number(((correctCount / stmts.length) * maxScore).toFixed(4));
    const status = correctCount === stmts.length ? 'CORRECT' : correctCount > 0 ? 'PARTIAL' : 'WRONG';
    return { score, maxScore, status };
  }

  if (q.type === 'MATCH') {
    const leftItems = Array.isArray(q.options?.left) ? q.options.left : [];
    if (leftItems.length === 0) return { score: 0, maxScore, status: 'WRONG' };
    const keyObj = q.correctAnswer && typeof q.correctAnswer === 'object' ? q.correctAnswer : {};
    const ansObj = answer && typeof answer === 'object' && !Array.isArray(answer) ? answer : {};
    let correctCount = 0;
    leftItems.forEach((item) => {
      if (ansObj[item.id] && ansObj[item.id] === keyObj[item.id]) {
        correctCount += 1;
      }
    });
    const score = Number(((correctCount / leftItems.length) * maxScore).toFixed(4));
    const status = correctCount === leftItems.length ? 'CORRECT' : correctCount > 0 ? 'PARTIAL' : 'WRONG';
    return { score, maxScore, status };
  }

  return { score: 0, maxScore, status: 'WRONG' };
};

const normalizeSessions = (rawSessions, allQuestions) => {
  if (!Array.isArray(rawSessions)) return [];
  return rawSessions.filter(Boolean).map((s) => {
    const pkgQs = (Array.isArray(allQuestions) ? allQuestions : []).filter((q) => q.packageId === s.packageId);
    const ansMap = s.answers && typeof s.answers === 'object' ? s.answers : {};
    let obtained = 0;
    let max = 0;
    const itemScores = {};

    pkgQs.forEach((q) => {
      const res = evaluateQuestion(q, ansMap[q.id]);
      itemScores[q.id] = res.score;
      obtained += res.score;
      max += res.maxScore;
    });

    const computedScore = max > 0 ? Number(((obtained / max) * 100).toFixed(1)) : Number(s.scoreTotal) || 0;
    return {
      ...s,
      studentName: s.studentName || 'Tanpa Nama',
      studentClass: s.studentClass || '6A',
      birthDate: s.birthDate || '',
      finishedAt: s.finishedAt || '-',
      answers: ansMap,
      itemScores: Object.keys(itemScores).length > 0 ? itemScores : s.itemScores || {},
      scoreTotal: Number.isFinite(computedScore) ? computedScore : 0,
      violations: Number(s.violations) || 0,
      violationLogs: Array.isArray(s.violationLogs) ? s.violationLogs : [],
      copyAttempts: Number(s.copyAttempts) || 0,
      autoSubmittedByCheat: Boolean(s.autoSubmittedByCheat),
    };
  });
};

const createEmptyQuestionForm = (subject = 'Matematika', type = 'PG') => {
  const base = {
    type,
    subject,
    topic: '',
    difficulty: 'Sedang',
    weight: 1,
    stimulusId: '',
    questionText: '',
    mediaUrl: '',
    explanation: '',
  };
  if (type === 'PG') {
    return {
      ...base,
      options: [
        { id: 'A', text: '' },
        { id: 'B', text: '' },
        { id: 'C', text: '' },
        { id: 'D', text: '' },
      ],
      correctAnswer: 'A',
    };
  }
  if (type === 'PGK') {
    return {
      ...base,
      weight: 2,
      options: [
        { id: '1', text: '' },
        { id: '2', text: '' },
        { id: '3', text: '' },
        { id: '4', text: '' },
      ],
      correctAnswer: ['1'],
    };
  }
  if (type === 'BS') {
    return {
      ...base,
      weight: 2,
      options: [
        { id: 'p1', text: '' },
        { id: 'p2', text: '' },
        { id: 'p3', text: '' },
      ],
      correctAnswer: { p1: true, p2: false, p3: true },
    };
  }
  return {
    ...base,
    weight: 2,
    options: {
      left: [
        { id: 'L1', text: '' },
        { id: 'L2', text: '' },
        { id: 'L3', text: '' },
      ],
      right: [
        { id: 'R1', text: '' },
        { id: 'R2', text: '' },
        { id: 'R3', text: '' },
      ],
    },
    correctAnswer: { L1: 'R1', L2: 'R2', L3: 'R3' },
  };
};

// Parser CSV aman (mendukung koma maupun titik koma, serta tanda kutip)
const parseCsvRows = (rawText) => {
  const text = String(rawText || '').replace(/^\uFEFF/, '').trim();
  if (!text) return [];
  const firstLine = text.split(/\r?\n/)[0] || '';
  const delimiter = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ';' : ',';

  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && next === '\n') i += 1;
      row.push(field.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((c) => c !== '')) rows.push(row);
  return rows;
};

// ============================================================================
// 4. KOMPONEN UTAMA APLIKASI
// ============================================================================

export default function App() {
  // ---- NOTIFIKASI TOAST ----
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 3500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // ---- DATA UTAMA APLIKASI ----
  const [portalMode, setPortalMode] = useState('STUDENT'); // 'STUDENT' | 'TEACHER'
  const [packages, setPackages] = useState(() => {
    const loaded = safeLoadJson(STORAGE_KEYS.packages, null);
    return Array.isArray(loaded) && loaded.length > 0 ? loaded : INITIAL_PACKAGES;
  });
  const [stimuli, setStimuli] = useState(() => {
    const loaded = safeLoadJson(STORAGE_KEYS.stimuli, null);
    return Array.isArray(loaded) ? loaded : INITIAL_STIMULI;
  });
  const [questions, setQuestions] = useState(() => {
    const loaded = safeLoadJson(STORAGE_KEYS.questions, null);
    return Array.isArray(loaded) && loaded.length > 0 ? loaded : INITIAL_QUESTIONS;
  });
  const [sessions, setSessions] = useState(() => {
    const loadedQs = safeLoadJson(STORAGE_KEYS.questions, INITIAL_QUESTIONS);
    const loadedSess = safeLoadJson(STORAGE_KEYS.sessions, null);
    const baseSess = Array.isArray(loadedSess) ? loadedSess : INITIAL_SESSIONS;
    return normalizeSessions(baseSess, Array.isArray(loadedQs) ? loadedQs : INITIAL_QUESTIONS);
  });

  // Persistensi lokal otomatis
  useEffect(() => {
    safeSaveJson(STORAGE_KEYS.packages, packages);
  }, [packages]);
  useEffect(() => {
    safeSaveJson(STORAGE_KEYS.stimuli, stimuli);
  }, [stimuli]);
  useEffect(() => {
    safeSaveJson(STORAGE_KEYS.questions, questions);
  }, [questions]);
  useEffect(() => {
    safeSaveJson(STORAGE_KEYS.sessions, sessions);
  }, [sessions]);

  // ---- KONFIGURASI & SINKRONISASI SUPABASE ----
  const [supabaseConfig, setSupabaseConfig] = useState(() => {
    const saved = safeLoadJson(STORAGE_KEYS.supabaseCfg, null);
    const url = cleanSupabaseUrl(DEFAULT_SUPABASE_URL || saved?.url || '');
    const anonKey = String(DEFAULT_SUPABASE_ANON_KEY || saved?.anonKey || '').trim();
    return {
      url,
      anonKey,
      connected: Boolean(url && anonKey),
      syncing: false,
      errorMsg: '',
    };
  });
  const [cloudForm, setCloudForm] = useState(() => ({
    url: supabaseConfig.url,
    anonKey: supabaseConfig.anonKey,
  }));
  const [showCloudKey, setShowCloudKey] = useState(false);
  const [autoRefreshLive, setAutoRefreshLive] = useState(true);
  const [lastLiveRefreshAt, setLastLiveRefreshAt] = useState('');

  const didAutoLoadCloudRef = useRef(false);
  const questionsRef = useRef(questions);
  useEffect(() => {
    questionsRef.current = questions;
  }, [questions]);

  const upsertCloudRows = useCallback(
    async (table, rows, cfgOverride = null) => {
      const cfg = cfgOverride || supabaseConfig;
      const url = cleanSupabaseUrl(cfg?.url);
      const anonKey = String(cfg?.anonKey || '').trim();
      if (!url || !anonKey || !Array.isArray(rows) || rows.length === 0) {
        return { ok: false, skipped: true };
      }
      try {
        const res = await fetch(`${url}/rest/v1/${table}`, {
          method: 'POST',
          headers: buildSupabaseHeaders(anonKey, {
            Prefer: 'resolution=merge-duplicates,return=minimal',
          }),
          body: JSON.stringify(rows),
        });
        if (!res.ok) {
          const errText = await res.text();
          return { ok: false, status: res.status, error: formatSupabaseError(res.status, errText) };
        }
        return { ok: true };
      } catch (err) {
        return { ok: false, error: `Koneksi gagal: ${err?.message || 'Periksa internet.'}` };
      }
    },
    [supabaseConfig]
  );

  const deleteCloudRow = useCallback(
    async (table, id) => {
      const url = cleanSupabaseUrl(supabaseConfig.url);
      const anonKey = String(supabaseConfig.anonKey || '').trim();
      if (!url || !anonKey || !id) return;
      try {
        await fetch(`${url}/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: buildSupabaseHeaders(anonKey),
        });
      } catch {
        // Biarkan tetap terhapus secara lokal jika jaringan terputus
      }
    },
    [supabaseConfig]
  );

  // ---- STATE PORTAL GURU ----
  const [teacherAuthed, setTeacherAuthed] = useState(false);
  const [teacherRole, setTeacherRole] = useState('TEACHER'); // 'TEACHER' | 'ADMIN'
  const [teacherPasswordInput, setTeacherPasswordInput] = useState('');
  const [teacherLoginError, setTeacherLoginError] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [teacherTab, setTeacherTab] = useState('PACKAGES'); // 'PACKAGES' | 'QUESTIONS' | 'RESULTS' | 'ANALYSIS' | 'CLOUD'
  const [adminPkgId, setAdminPkgId] = useState(() => packages[0]?.id || 'pkg-tka-mtk-01');

  const [showNewPkgModal, setShowNewPkgModal] = useState(false);
  const [newPkgForm, setNewPkgForm] = useState({
    title: '',
    subject: 'Matematika',
    token: '',
    durationMinutes: 45,
    antiCheatLimit: DEFAULT_ANTI_CHEAT_LIMIT,
  });

  const [questionSubTab, setQuestionSubTab] = useState('LIST'); // 'LIST' | 'STIMULI'
  const [showQuestionModal, setShowQuestionModal] = useState(false);
  const [editingQuestionId, setEditingQuestionId] = useState(null);
  const [questionForm, setQuestionForm] = useState(() => createEmptyQuestionForm('Matematika', 'PG'));

  const [showStimulusModal, setShowStimulusModal] = useState(false);
  const [editingStimulusId, setEditingStimulusId] = useState(null);
  const [stimulusForm, setStimulusForm] = useState({ title: '', content: '', mediaUrl: '' });

  const [showImportCsvModal, setShowImportCsvModal] = useState(false);
  const [csvImportText, setCsvImportText] = useState('');
  const [csvImportError, setCsvImportError] = useState('');

  const [resultClassFilter, setResultClassFilter] = useState('ALL');
  const [resultSearch, setResultSearch] = useState('');
  const [resultViewMode, setResultViewMode] = useState('GROUPED'); // 'GROUPED' | 'FLAT'
  const [selectedLogSession, setSelectedLogSession] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const pullAllFromSupabase = useCallback(
    async (cfgOverride = null, silent = false) => {
      const cfg = cfgOverride || supabaseConfig;
      const url = cleanSupabaseUrl(cfg?.url);
      const anonKey = String(cfg?.anonKey || '').trim();
      if (!url || !anonKey) return { ok: false, error: 'URL atau API Key Supabase belum diisi.' };

      if (!silent) setSupabaseConfig((prev) => ({ ...prev, syncing: true, errorMsg: '' }));
      try {
        const headers = buildSupabaseHeaders(anonKey);
        const [pkgRes, stimRes, qRes, sessRes] = await Promise.all([
          fetch(`${url}/rest/v1/tka_packages?select=id,data`, { headers }),
          fetch(`${url}/rest/v1/tka_stimuli?select=id,package_id,data`, { headers }),
          fetch(`${url}/rest/v1/tka_questions?select=id,package_id,data`, { headers }),
          fetch(`${url}/rest/v1/tka_sessions?select=id,package_id,data&order=created_at.desc`, { headers }),
        ]);

        const firstBad = [pkgRes, stimRes, qRes, sessRes].find((r) => !r.ok);
        if (firstBad) {
          const errText = await firstBad.text();
          const msg = formatSupabaseError(firstBad.status, errText);
          setSupabaseConfig((prev) => ({ ...prev, connected: false, syncing: false, errorMsg: msg }));
          if (!silent) showToast(msg, 'error');
          return { ok: false, error: msg };
        }

        const [pkgRows, stimRows, qRows, sessRows] = await Promise.all([
          pkgRes.json(),
          stimRes.json(),
          qRes.json(),
          sessRes.json(),
        ]);

        let latestQuestions = questionsRef.current;

        if (Array.isArray(pkgRows) && pkgRows.length > 0) {
          const loadedPkgs = pkgRows.map((r) => r?.data).filter(Boolean);
          if (loadedPkgs.length > 0) {
            setPackages(loadedPkgs);
            setAdminPkgId((prev) => (loadedPkgs.some((p) => p.id === prev) ? prev : loadedPkgs[0].id));
          }
        }
        if (Array.isArray(stimRows) && stimRows.length > 0) {
          setStimuli(stimRows.map((r) => r?.data).filter(Boolean));
        }
        if (Array.isArray(qRows) && qRows.length > 0) {
          const loadedQs = qRows.map((r) => r?.data).filter(Boolean);
          if (loadedQs.length > 0) {
            latestQuestions = loadedQs;
            setQuestions(loadedQs);
          }
        }
        if (Array.isArray(sessRows) && sessRows.length > 0) {
          const loadedSess = sessRows.map((r) => r?.data).filter(Boolean);
          setSessions(normalizeSessions(loadedSess, latestQuestions));
        }

        setLastLiveRefreshAt(formatNowTimeOnly());
        setSupabaseConfig({ url, anonKey, connected: true, syncing: false, errorMsg: '' });
        if (!silent) showToast('Data terbaru berhasil dimuat dari Supabase Cloud!');
        return { ok: true };
      } catch (err) {
        const msg = `Koneksi ke Supabase gagal: ${err?.message || 'Periksa internet.'}`;
        setSupabaseConfig((prev) => ({ ...prev, syncing: false, errorMsg: msg }));
        if (!silent) showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [supabaseConfig, showToast]
  );

  const refreshSessionsFromSupabase = useCallback(
    async (cfgOverride = null, silent = true) => {
      const cfg = cfgOverride || supabaseConfig;
      const url = cleanSupabaseUrl(cfg?.url);
      const anonKey = String(cfg?.anonKey || '').trim();
      if (!url || !anonKey) return;
      try {
        const res = await fetch(`${url}/rest/v1/tka_sessions?select=id,package_id,data&order=created_at.desc`, {
          headers: buildSupabaseHeaders(anonKey),
        });
        if (!res.ok) {
          if (!silent) {
            const errText = await res.text();
            showToast(formatSupabaseError(res.status, errText), 'error');
          }
          return;
        }
        const rows = await res.json();
        if (Array.isArray(rows)) {
          const loadedSess = rows.map((r) => r?.data).filter(Boolean);
          setSessions(normalizeSessions(loadedSess, questionsRef.current));
          setLastLiveRefreshAt(formatNowTimeOnly());
          if (!silent) showToast(`Rekap nilai diperbarui (${loadedSess.length} peserta).`);
        }
      } catch {
        if (!silent) showToast('Gagal memuat nilai terbaru dari Supabase.', 'error');
      }
    },
    [supabaseConfig, showToast]
  );

  // Tarik data otomatis sekali saat aplikasi dibuka jika URL & Key sudah terpasang
  useEffect(() => {
    if (didAutoLoadCloudRef.current) return;
    didAutoLoadCloudRef.current = true;
    if (supabaseConfig.url && supabaseConfig.anonKey) {
      pullAllFromSupabase(supabaseConfig, true);
    }
  }, [supabaseConfig, pullAllFromSupabase]);

  // Live Auto-Refresh Real-Time setiap 10 detik khusus di tab Rekap Nilai Guru
  useEffect(() => {
    if (
      portalMode !== 'TEACHER' ||
      !teacherAuthed ||
      teacherTab !== 'RESULTS' ||
      !supabaseConfig.connected ||
      !autoRefreshLive
    ) {
      return;
    }
    const interval = setInterval(() => {
      refreshSessionsFromSupabase(supabaseConfig, true);
    }, 10000);
    return () => clearInterval(interval);
  }, [portalMode, teacherAuthed, teacherTab, supabaseConfig, autoRefreshLive, refreshSessionsFromSupabase]);

  const handleTestAndSaveSupabase = async (e) => {
    if (e) e.preventDefault();
    const cleanedUrl = cleanSupabaseUrl(cloudForm.url);
    const cleanedKey = String(cloudForm.anonKey || '').trim();
    if (!cleanedUrl || !cleanedKey) {
      showToast('Mohon isi Project URL dan API Key terlebih dahulu.', 'error');
      return;
    }
    if (!cleanedUrl.startsWith('https://')) {
      showToast('Project URL harus diawali https://', 'error');
      return;
    }
    setSupabaseConfig((prev) => ({ ...prev, syncing: true, errorMsg: '' }));
    try {
      // Uji ke rute tabel langsung (bukan root /rest/v1/) agar kompatibel dengan publishable key
      const res = await fetch(`${cleanedUrl}/rest/v1/tka_packages?select=id&limit=1`, {
        headers: buildSupabaseHeaders(cleanedKey),
      });
      if (!res.ok) {
        const errText = await res.text();
        const msg = formatSupabaseError(res.status, errText);
        setSupabaseConfig({ url: cleanedUrl, anonKey: cleanedKey, connected: false, syncing: false, errorMsg: msg });
        showToast(msg, 'error');
        return;
      }
      const savedCfg = { url: cleanedUrl, anonKey: cleanedKey };
      safeSaveJson(STORAGE_KEYS.supabaseCfg, savedCfg);
      setCloudForm(savedCfg);
      setSupabaseConfig({ ...savedCfg, connected: true, syncing: false, errorMsg: '' });
      showToast('Koneksi Supabase berhasil & tersimpan di perangkat ini!');
      await pullAllFromSupabase({ ...savedCfg, connected: true }, true);
    } catch (err) {
      const msg = `Koneksi gagal: ${err?.message || 'Periksa alamat URL dan internet.'}`;
      setSupabaseConfig({ url: cleanedUrl, anonKey: cleanedKey, connected: false, syncing: false, errorMsg: msg });
      showToast(msg, 'error');
    }
  };

  const handlePushAllToSupabase = async () => {
    const cleanedUrl = cleanSupabaseUrl(cloudForm.url || supabaseConfig.url);
    const cleanedKey = String(cloudForm.anonKey || supabaseConfig.anonKey || '').trim();
    if (!cleanedUrl || !cleanedKey) {
      showToast('Hubungkan Supabase terlebih dahulu lewat "Uji & Simpan Koneksi".', 'error');
      return;
    }
    setSupabaseConfig((prev) => ({ ...prev, syncing: true, errorMsg: '' }));
    const cfg = { url: cleanedUrl, anonKey: cleanedKey };

    const results = await Promise.all([
      upsertCloudRows(
        'tka_packages',
        packages.map((p) => ({ id: p.id, data: p })),
        cfg
      ),
      upsertCloudRows(
        'tka_stimuli',
        stimuli.map((st) => ({ id: st.id, package_id: st.packageId, data: st })),
        cfg
      ),
      upsertCloudRows(
        'tka_questions',
        questions.map((q) => ({ id: q.id, package_id: q.packageId, data: q })),
        cfg
      ),
      upsertCloudRows(
        'tka_sessions',
        sessions.map((s) => ({ id: s.id, package_id: s.packageId, data: s })),
        cfg
      ),
    ]);

    const failed = results.find((r) => !r.ok && !r.skipped);
    if (failed) {
      const msg = failed.error || 'Sebagian data gagal diunggah ke Supabase.';
      setSupabaseConfig((prev) => ({ ...prev, syncing: false, errorMsg: msg }));
      showToast(msg, 'error');
      return;
    }

    safeSaveJson(STORAGE_KEYS.supabaseCfg, cfg);
    setSupabaseConfig({ ...cfg, connected: true, syncing: false, errorMsg: '' });
    setLastLiveRefreshAt(formatNowTimeOnly());
    showToast('Seluruh paket soal, wacana, bank soal, dan rekap nilai berhasil diunggah ke Cloud!');
  };

  // ---- STATE PORTAL SISWA ----
  const [step, setStep] = useState('TOKEN'); // 'TOKEN' | 'IDENTITY' | 'EXAM' | 'RESULT'
  const [tokenInput, setTokenInput] = useState('');
  const [tokenError, setTokenError] = useState('');
  const [selectedPackage, setSelectedPackage] = useState(null);
  const [student, setStudent] = useState({ name: '', className: '6A', birthDate: '' });
  const [identityError, setIdentityError] = useState('');

  const [answers, setAnswers] = useState({});
  const [flagged, setFlagged] = useState({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(1800);
  const [fontSize, setFontSize] = useState('base'); // 'sm' | 'base' | 'lg'
  const [showFinishModal, setShowFinishModal] = useState(false);
  const [activeMatchLeft, setActiveMatchLeft] = useState(null);
  const [reviewFilter, setReviewFilter] = useState('ALL');
  const [latestResultSession, setLatestResultSession] = useState(null);

  // Deteksi sesi ujian tertunda di browser jika halaman ter-refresh
  const [savedExamDraft, setSavedExamDraft] = useState(() => safeLoadJson(STORAGE_KEYS.activeExam, null));

  // State & ref pengawasan anti-curang
  const [violationCount, setViolationCount] = useState(0);
  const [violationLogs, setViolationLogs] = useState([]);
  const [copyAttempts, setCopyAttempts] = useState(0);
  const [cheatWarningModal, setCheatWarningModal] = useState(null);
  const [autoSubmittedByCheat, setAutoSubmittedByCheat] = useState(false);

  const submittedRef = useRef(false);
  const lastCheatEventAtRef = useRef(0);
  const examStartedAtRef = useRef(0);
  const violationCountRef = useRef(0);
  const violationLogsRef = useRef([]);
  const copyAttemptsRef = useRef(0);
  const finishExamRef = useRef(null);

  const activeQuestions = useMemo(() => {
    if (!selectedPackage) return [];
    return questions
      .filter((q) => q.packageId === selectedPackage.id)
      .map((q, idx) => ({ ...q, number: idx + 1 }));
  }, [questions, selectedPackage]);

  useEffect(() => {
    setActiveMatchLeft(null);
  }, [currentIdx]);

  // Auto-save progres ujian siswa ke localStorage selama ujian berlangsung
  useEffect(() => {
    if (portalMode !== 'STUDENT' || step !== 'EXAM' || !selectedPackage) return;
    const draft = {
      packageId: selectedPackage.id,
      student,
      answers,
      flagged,
      currentIdx,
      timeLeft,
      violationCount,
      violationLogs,
      copyAttempts,
    };
    safeSaveJson(STORAGE_KEYS.activeExam, draft);
  }, [
    portalMode,
    step,
    selectedPackage,
    student,
    answers,
    flagged,
    currentIdx,
    timeLeft,
    violationCount,
    violationLogs,
    copyAttempts,
  ]);

  const updateAnswer = useCallback((qId, val) => {
    setAnswers((prev) => ({ ...prev, [qId]: val }));
  }, []);

  const toggleFlag = useCallback((qId) => {
    setFlagged((prev) => ({ ...prev, [qId]: !prev[qId] }));
  }, []);

  const finishExamAndRecord = useCallback(
    (forcedByCheat = false, overrideViolations = null, overrideLogs = null, overrideCopy = null) => {
      if (!selectedPackage || submittedRef.current) return;
      submittedRef.current = true;
      const isForced = forcedByCheat === true;

      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          const exitPromise = document.exitFullscreen();
          if (exitPromise && typeof exitPromise.catch === 'function') {
            exitPromise.catch(() => {});
          }
        }
      } catch {
        // Abaikan pembatasan keluar fullscreen oleh browser
      }

      const itemScores = {};
      let obtained = 0;
      let max = 0;
      activeQuestions.forEach((q) => {
        const res = evaluateQuestion(q, answers[q.id]);
        itemScores[q.id] = res.score;
        obtained += res.score;
        max += res.maxScore;
      });
      const scoreTotal = max > 0 ? Number(((obtained / max) * 100).toFixed(1)) : 0;

      const now = new Date();
      const formattedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
        now.getDate()
      ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      const finalViolations = overrideViolations !== null ? overrideViolations : violationCountRef.current;
      const finalLogs = overrideLogs !== null ? overrideLogs : violationLogsRef.current;
      const finalCopy = overrideCopy !== null ? overrideCopy : copyAttemptsRef.current;

      const newSession = {
        id: `sess-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        packageId: selectedPackage.id,
        studentName: student.name.trim() || 'Tanpa Nama',
        studentClass: student.className || '6A',
        birthDate: student.birthDate || '',
        finishedAt: formattedDate,
        answers: { ...answers },
        itemScores,
        scoreTotal,
        violations: finalViolations,
        violationLogs: finalLogs,
        copyAttempts: finalCopy,
        autoSubmittedByCheat: isForced,
      };

      try {
        window.localStorage.removeItem(STORAGE_KEYS.activeExam);
      } catch {
        // Abaikan
      }
      setSavedExamDraft(null);
      setLatestResultSession(newSession);
      setAutoSubmittedByCheat(isForced);
      setCheatWarningModal(null);
      setSessions((prev) => [newSession, ...prev]);
      upsertCloudRows('tka_sessions', [{ id: newSession.id, package_id: newSession.packageId, data: newSession }]);
      setShowFinishModal(false);
      setStep('RESULT');
    },
    [activeQuestions, answers, selectedPackage, student, upsertCloudRows]
  );

  useEffect(() => {
    finishExamRef.current = finishExamAndRecord;
  }, [finishExamAndRecord]);

  // Timer ujian
  useEffect(() => {
    if (portalMode !== 'STUDENT' || step !== 'EXAM') return;
    if (timeLeft <= 0) {
      if (finishExamRef.current) finishExamRef.current(false);
      return;
    }
    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [portalMode, step, timeLeft]);

  // Detektor kecurangan (buka tab baru, pindah jendela, salin/klik kanan)
  useEffect(() => {
    if (portalMode !== 'STUDENT' || step !== 'EXAM' || !selectedPackage) return;
    const antiCheatLimit = selectedPackage.antiCheatLimit ?? DEFAULT_ANTI_CHEAT_LIMIT;
    if (antiCheatLimit === -1) return;

    const recordViolation = (reason) => {
      if (submittedRef.current) return;
      const nowMs = Date.now();
      if (nowMs - examStartedAtRef.current < 1500) return;
      if (nowMs - lastCheatEventAtRef.current < 1500) return;
      lastCheatEventAtRef.current = nowMs;

      const timeStr = formatNowTimeOnly();
      const nextCount = violationCountRef.current + 1;
      const nextLogs = [...violationLogsRef.current, { time: timeStr, reason }].slice(-20);

      violationCountRef.current = nextCount;
      violationLogsRef.current = nextLogs;
      setViolationCount(nextCount);
      setViolationLogs(nextLogs);

      if (antiCheatLimit > 0 && nextCount >= antiCheatLimit) {
        if (finishExamRef.current) {
          finishExamRef.current(true, nextCount, nextLogs, copyAttemptsRef.current);
        }
      } else {
        setCheatWarningModal({
          count: nextCount,
          limit: antiCheatLimit,
          time: timeStr,
          reason,
        });
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) recordViolation('Membuka tab baru / meminimalkan browser');
    };
    const handleWindowBlur = () => {
      recordViolation('Berpindah ke aplikasi / jendela lain di luar ujian');
    };
    const blockAction = (e, label) => {
      e.preventDefault();
      if (submittedRef.current) return;
      const nextCopy = copyAttemptsRef.current + 1;
      copyAttemptsRef.current = nextCopy;
      setCopyAttempts(nextCopy);
      showToast(`${label} dinonaktifkan selama ujian berlangsung.`, 'error');
    };

    const handleCopy = (e) => blockAction(e, 'Salin teks');
    const handleCut = (e) => blockAction(e, 'Potong teks');
    const handlePaste = (e) => blockAction(e, 'Tempel teks');
    const handleContextMenu = (e) => blockAction(e, 'Klik kanan');
    const handleKeyDown = (e) => {
      const key = String(e.key || '').toLowerCase();
      if ((e.ctrlKey || e.metaKey) && ['c', 'v', 'x', 'u', 's', 'p'].includes(key)) {
        blockAction(e, 'Pintasan keyboard');
      } else if (e.key === 'F12') {
        blockAction(e, 'Inspeksi browser');
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    document.addEventListener('copy', handleCopy);
    document.addEventListener('cut', handleCut);
    document.addEventListener('paste', handlePaste);
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('copy', handleCopy);
      document.removeEventListener('cut', handleCut);
      document.removeEventListener('paste', handlePaste);
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [portalMode, step, selectedPackage, showToast]);

  // ---- AKSI PORTAL SISWA ----
  const handleTokenSubmit = (e) => {
    e.preventDefault();
    const cleaned = tokenInput.trim().toUpperCase();
    const foundPkg = packages.find((pkg) => String(pkg.token || '').toUpperCase() === cleaned && pkg.isActive);
    if (!foundPkg) {
      setTokenError('Token tidak ditemukan atau sesi ujian sedang dinonaktifkan oleh guru.');
      return;
    }
    const pkgQuestions = questions.filter((q) => q.packageId === foundPkg.id);
    if (pkgQuestions.length === 0) {
      setTokenError('Paket soal ini belum memiliki butir soal. Hubungi guru.');
      return;
    }
    setSelectedPackage(foundPkg);
    setTokenError('');
    setStep('IDENTITY');
  };

  const handleStartExam = (e) => {
    e.preventDefault();
    if (!student.name.trim()) {
      setIdentityError('Silakan masukkan Nama Lengkap terlebih dahulu.');
      return;
    }
    if (!student.birthDate) {
      setIdentityError('Silakan pilih Tanggal Lahir terlebih dahulu.');
      return;
    }
    setIdentityError('');
    setAnswers({});
    setFlagged({});
    setCurrentIdx(0);

    submittedRef.current = false;
    lastCheatEventAtRef.current = 0;
    examStartedAtRef.current = Date.now();
    violationCountRef.current = 0;
    violationLogsRef.current = [];
    copyAttemptsRef.current = 0;
    setViolationCount(0);
    setViolationLogs([]);
    setCopyAttempts(0);
    setCheatWarningModal(null);
    setAutoSubmittedByCheat(false);
    setLatestResultSession(null);

    setTimeLeft((selectedPackage?.durationMinutes || 30) * 60);
    setStep('EXAM');

    const limit = selectedPackage?.antiCheatLimit ?? DEFAULT_ANTI_CHEAT_LIMIT;
    if (limit !== -1 && document.documentElement?.requestFullscreen) {
      try {
        const fsPromise = document.documentElement.requestFullscreen();
        if (fsPromise && typeof fsPromise.catch === 'function') fsPromise.catch(() => {});
      } catch {
        // Abaikan jika browser tidak mengizinkan mode layar penuh
      }
    }
  };

  const handleResumeDraftExam = () => {
    if (!savedExamDraft) return;
    const foundPkg = packages.find((p) => p.id === savedExamDraft.packageId && p.isActive);
    if (!foundPkg) {
      try {
        window.localStorage.removeItem(STORAGE_KEYS.activeExam);
      } catch {
        // Abaikan
      }
      setSavedExamDraft(null);
      showToast('Paket ujian sebelumnya sudah tidak aktif.', 'error');
      return;
    }
    submittedRef.current = false;
    examStartedAtRef.current = Date.now();
    lastCheatEventAtRef.current = 0;
    const vCount = Number(savedExamDraft.violationCount) || 0;
    const vLogs = Array.isArray(savedExamDraft.violationLogs) ? savedExamDraft.violationLogs : [];
    const cCount = Number(savedExamDraft.copyAttempts) || 0;

    violationCountRef.current = vCount;
    violationLogsRef.current = vLogs;
    copyAttemptsRef.current = cCount;

    setSelectedPackage(foundPkg);
    setStudent(savedExamDraft.student || { name: '', className: '6A', birthDate: '' });
    setAnswers(savedExamDraft.answers || {});
    setFlagged(savedExamDraft.flagged || {});
    setCurrentIdx(Number(savedExamDraft.currentIdx) || 0);
    setTimeLeft(Math.max(10, Number(savedExamDraft.timeLeft) || foundPkg.durationMinutes * 60));
    setViolationCount(vCount);
    setViolationLogs(vLogs);
    setCopyAttempts(cCount);
    setCheatWarningModal(null);
    setAutoSubmittedByCheat(false);
    setStep('EXAM');
  };

  const handleDiscardDraftExam = () => {
    try {
      window.localStorage.removeItem(STORAGE_KEYS.activeExam);
    } catch {
      // Abaikan
    }
    setSavedExamDraft(null);
  };

  const handleRestartStudent = () => {
    submittedRef.current = false;
    try {
      window.localStorage.removeItem(STORAGE_KEYS.activeExam);
    } catch {
      // Abaikan
    }
    setSavedExamDraft(null);
    setAnswers({});
    setFlagged({});
    setCurrentIdx(0);
    setSelectedPackage(null);
    setTokenInput('');
    setReviewFilter('ALL');
    setLatestResultSession(null);
    setViolationCount(0);
    setViolationLogs([]);
    setCopyAttempts(0);
    setCheatWarningModal(null);
    setAutoSubmittedByCheat(false);
    setStep('TOKEN');
  };

  // ---- AKSI PORTAL GURU ----
  const handleTeacherLogin = (e) => {
    e.preventDefault();
    const pwd = teacherPasswordInput;
    if (pwd === ADMIN_PASSWORD) {
      setTeacherAuthed(true);
      setTeacherRole('ADMIN');
      setTeacherLoginError('');
      setTeacherPasswordInput('');
      return;
    }
    if (pwd === TEACHER_PASSWORD) {
      setTeacherAuthed(true);
      setTeacherRole('TEACHER');
      setTeacherLoginError('');
      setTeacherPasswordInput('');
      return;
    }
    setTeacherLoginError('Kata sandi salah. Silakan periksa kembali.');
  };

  const handleCreatePackage = async (e) => {
    e.preventDefault();
    if (!newPkgForm.title.trim()) {
      showToast('Judul paket soal wajib diisi.', 'error');
      return;
    }
    const tokenVal = (newPkgForm.token.trim() || generateRandomToken(newPkgForm.subject)).toUpperCase();
    if (packages.some((p) => String(p.token || '').toUpperCase() === tokenVal)) {
      showToast('Token sudah dipakai oleh paket lain. Gunakan token berbeda.', 'error');
      return;
    }
    const created = {
      id: `pkg-${Date.now()}`,
      title: newPkgForm.title.trim(),
      subject: newPkgForm.subject,
      token: tokenVal,
      durationMinutes: Math.max(5, Number(newPkgForm.durationMinutes) || 30),
      antiCheatLimit: Number(newPkgForm.antiCheatLimit),
      isActive: true,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setPackages((prev) => [created, ...prev]);
    setAdminPkgId(created.id);
    setShowNewPkgModal(false);
    setNewPkgForm({
      title: '',
      subject: 'Matematika',
      token: '',
      durationMinutes: 45,
      antiCheatLimit: DEFAULT_ANTI_CHEAT_LIMIT,
    });
    await upsertCloudRows('tka_packages', [{ id: created.id, data: created }]);
    showToast(`Paket "${created.title}" berhasil dibuat!`);
  };

  const handleTogglePackageActive = async (pkg) => {
    const updated = { ...pkg, isActive: !pkg.isActive };
    setPackages((prev) => prev.map((p) => (p.id === pkg.id ? updated : p)));
    await upsertCloudRows('tka_packages', [{ id: updated.id, data: updated }]);
    showToast(`Paket ${updated.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`);
  };

  const handleUpdatePackageAntiCheat = async (pkg, limitVal) => {
    const updated = { ...pkg, antiCheatLimit: Number(limitVal) };
    setPackages((prev) => prev.map((p) => (p.id === pkg.id ? updated : p)));
    await upsertCloudRows('tka_packages', [{ id: updated.id, data: updated }]);
    showToast('Pengaturan deteksi kecurangan paket diperbarui!');
  };

  const handleDuplicatePackage = async (pkg) => {
    const newPkgId = `pkg-${Date.now()}`;
    const newToken = generateRandomToken(pkg.subject);
    const clonedPkg = {
      ...pkg,
      id: newPkgId,
      title: `${pkg.title} (Salinan)`,
      token: newToken,
      createdAt: new Date().toISOString().slice(0, 10),
    };

    const stimIdMap = {};
    const clonedStimuli = stimuli
      .filter((st) => st.packageId === pkg.id)
      .map((st, idx) => {
        const newId = `stim-${Date.now()}-${idx}`;
        stimIdMap[st.id] = newId;
        return { ...st, id: newId, packageId: newPkgId };
      });

    const clonedQuestions = questions
      .filter((q) => q.packageId === pkg.id)
      .map((q, idx) => ({
        ...q,
        id: `q-${Date.now()}-${idx}`,
        packageId: newPkgId,
        stimulusId: q.stimulusId ? stimIdMap[q.stimulusId] || null : null,
      }));

    setPackages((prev) => [clonedPkg, ...prev]);
    if (clonedStimuli.length > 0) setStimuli((prev) => [...prev, ...clonedStimuli]);
    if (clonedQuestions.length > 0) setQuestions((prev) => [...prev, ...clonedQuestions]);

    await Promise.all([
      upsertCloudRows('tka_packages', [{ id: clonedPkg.id, data: clonedPkg }]),
      upsertCloudRows(
        'tka_stimuli',
        clonedStimuli.map((s) => ({ id: s.id, package_id: s.packageId, data: s }))
      ),
      upsertCloudRows(
        'tka_questions',
        clonedQuestions.map((q) => ({ id: q.id, package_id: q.packageId, data: q }))
      ),
    ]);
    showToast(`Paket berhasil diduplikasi dengan token baru: ${newToken}`);
  };

  const openNewQuestionModal = () => {
    const currentPkg = packages.find((p) => p.id === adminPkgId);
    setEditingQuestionId(null);
    setQuestionForm(createEmptyQuestionForm(currentPkg?.subject || 'Matematika', 'PG'));
    setShowQuestionModal(true);
  };

  const openEditQuestionModal = (q) => {
    setEditingQuestionId(q.id);
    setQuestionForm({
      type: q.type,
      subject: q.subject || 'Matematika',
      topic: q.topic || '',
      difficulty: q.difficulty || 'Sedang',
      weight: Number(q.weight) || 1,
      stimulusId: q.stimulusId || '',
      questionText: q.questionText || '',
      mediaUrl: q.mediaUrl || '',
      explanation: q.explanation || '',
      options: JSON.parse(JSON.stringify(q.options)),
      correctAnswer: JSON.parse(JSON.stringify(q.correctAnswer)),
    });
    setShowQuestionModal(true);
  };

  const handleChangeQuestionType = (nextType) => {
    const empty = createEmptyQuestionForm(questionForm.subject, nextType);
    setQuestionForm((prev) => ({
      ...empty,
      subject: prev.subject,
      topic: prev.topic,
      difficulty: prev.difficulty,
      stimulusId: prev.stimulusId,
      questionText: prev.questionText,
      mediaUrl: prev.mediaUrl,
      explanation: prev.explanation,
    }));
  };

  const handleSaveQuestion = async (e) => {
    e.preventDefault();
    if (!questionForm.questionText.trim()) {
      showToast('Teks pertanyaan wajib diisi.', 'error');
      return;
    }
    const qObj = {
      id: editingQuestionId || `q-${Date.now()}`,
      packageId: adminPkgId,
      stimulusId: questionForm.stimulusId || null,
      subject: questionForm.subject,
      topic: questionForm.topic.trim() || 'Umum',
      difficulty: questionForm.difficulty,
      type: questionForm.type,
      weight: Math.max(0.5, Number(questionForm.weight) || 1),
      questionText: questionForm.questionText.trim(),
      mediaUrl: questionForm.mediaUrl.trim(),
      options: questionForm.options,
      correctAnswer: questionForm.correctAnswer,
      explanation: questionForm.explanation.trim(),
    };

    if (editingQuestionId) {
      setQuestions((prev) => prev.map((item) => (item.id === editingQuestionId ? qObj : item)));
    } else {
      setQuestions((prev) => [...prev, qObj]);
    }
    await upsertCloudRows('tka_questions', [{ id: qObj.id, package_id: qObj.packageId, data: qObj }]);
    setShowQuestionModal(false);
    showToast(editingQuestionId ? 'Soal berhasil diperbarui!' : 'Soal baru berhasil ditambahkan!');
  };

  const openNewStimulusModal = () => {
    setEditingStimulusId(null);
    setStimulusForm({ title: '', content: '', mediaUrl: '' });
    setShowStimulusModal(true);
  };

  const openEditStimulusModal = (st) => {
    setEditingStimulusId(st.id);
    setStimulusForm({ title: st.title || '', content: st.content || '', mediaUrl: st.mediaUrl || '' });
    setShowStimulusModal(true);
  };

  const handleSaveStimulus = async (e) => {
    e.preventDefault();
    if (!stimulusForm.title.trim() || !stimulusForm.content.trim()) {
      showToast('Judul dan isi wacana wajib diisi.', 'error');
      return;
    }
    const stimObj = {
      id: editingStimulusId || `stim-${Date.now()}`,
      packageId: adminPkgId,
      title: stimulusForm.title.trim(),
      type: 'text',
      content: stimulusForm.content.trim(),
      mediaUrl: stimulusForm.mediaUrl.trim(),
    };
    if (editingStimulusId) {
      setStimuli((prev) => prev.map((item) => (item.id === editingStimulusId ? stimObj : item)));
    } else {
      setStimuli((prev) => [...prev, stimObj]);
    }
    await upsertCloudRows('tka_stimuli', [{ id: stimObj.id, package_id: stimObj.packageId, data: stimObj }]);
    setShowStimulusModal(false);
    showToast(editingStimulusId ? 'Wacana berhasil diperbarui!' : 'Wacana baru berhasil disimpan!');
  };

  const handleDownloadCsvTemplate = () => {
    const header = [
      'tipe',
      'topik',
      'kesulitan',
      'bobot',
      'pertanyaan',
      'opsi_a',
      'opsi_b',
      'opsi_c',
      'opsi_d',
      'kunci',
      'pembahasan',
    ].join(',');
    const sample1 = [
      'PG',
      'Operasi Hitung',
      'Mudah',
      '1',
      '"Hasil dari 25 x 4 + 10 adalah..."',
      '100',
      '110',
      '120',
      '140',
      'B',
      '"25 x 4 = 100, lalu 100 + 10 = 110."',
    ].join(',');
    const sample2 = [
      'PGK',
      'Bilangan Prima',
      'Sedang',
      '2',
      '"Pilih bilangan prima di bawah 10:"',
      '2',
      '4',
      '5',
      '9',
      'A;C',
      '"2 dan 5 hanya memiliki dua faktor."',
    ].join(',');
    const blob = new Blob(['\uFEFF', [header, sample1, sample2].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'template_import_soal_tka.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsvSubmit = async (e) => {
    e.preventDefault();
    setCsvImportError('');
    const rows = parseCsvRows(csvImportText);
    if (rows.length < 2) {
      setCsvImportError('Isi minimal 1 baris header dan 1 baris soal sesuai format template.');
      return;
    }
    const currentPkg = packages.find((p) => p.id === adminPkgId);
    const imported = [];
    const startIdx = String(rows[0][0] || '').toLowerCase().includes('tipe') ? 1 : 0;

    for (let i = startIdx; i < rows.length; i += 1) {
      const r = rows[i];
      const rawType = String(r[0] || 'PG').toUpperCase();
      const topic = r[1] || 'Umum';
      const difficulty = r[2] || 'Sedang';
      const weight = Math.max(0.5, Number(r[3]) || 1);
      const questionText = r[4] || '';
      const optA = r[5] || '';
      const optB = r[6] || '';
      const optC = r[7] || '';
      const optD = r[8] || '';
      const rawKey = String(r[9] || 'A').toUpperCase().trim();
      const explanation = r[10] || '';

      if (!questionText) continue;

      if (rawType === 'PGK') {
        const letters = ['A', 'B', 'C', 'D'];
        const keys = rawKey
          .split(/[;|,\s]+/)
          .map((k) => {
            const pos = letters.indexOf(k);
            return pos >= 0 ? String(pos + 1) : k;
          })
          .filter((k) => ['1', '2', '3', '4'].includes(k));
        imported.push({
          id: `q-imp-${Date.now()}-${i}`,
          packageId: adminPkgId,
          stimulusId: null,
          subject: currentPkg?.subject || 'Matematika',
          topic,
          difficulty,
          type: 'PGK',
          weight,
          questionText,
          mediaUrl: '',
          options: [
            { id: '1', text: optA },
            { id: '2', text: optB },
            { id: '3', text: optC },
            { id: '4', text: optD },
          ],
          correctAnswer: keys.length > 0 ? keys : ['1'],
          explanation,
        });
      } else {
        const validKey = ['A', 'B', 'C', 'D'].includes(rawKey) ? rawKey : 'A';
        imported.push({
          id: `q-imp-${Date.now()}-${i}`,
          packageId: adminPkgId,
          stimulusId: null,
          subject: currentPkg?.subject || 'Matematika',
          topic,
          difficulty,
          type: 'PG',
          weight,
          questionText,
          mediaUrl: '',
          options: [
            { id: 'A', text: optA },
            { id: 'B', text: optB },
            { id: 'C', text: optC },
            { id: 'D', text: optD },
          ],
          correctAnswer: validKey,
          explanation,
        });
      }
    }

    if (imported.length === 0) {
      setCsvImportError('Tidak ada soal valid yang dapat dibaca dari CSV.');
      return;
    }

    setQuestions((prev) => [...prev, ...imported]);
    await upsertCloudRows(
      'tka_questions',
      imported.map((q) => ({ id: q.id, package_id: q.packageId, data: q }))
    );
    setCsvImportText('');
    setShowImportCsvModal(false);
    showToast(`${imported.length} soal berhasil diimpor!`);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const { type, id } = deleteTarget;
    if (type === 'PACKAGE') {
      const remaining = packages.filter((p) => p.id !== id);
      setPackages(remaining);
      setStimuli((prev) => prev.filter((st) => st.packageId !== id));
      setQuestions((prev) => prev.filter((q) => q.packageId !== id));
      setSessions((prev) => prev.filter((s) => s.packageId !== id));
      if (adminPkgId === id && remaining.length > 0) setAdminPkgId(remaining[0].id);
      await deleteCloudRow('tka_packages', id);
      showToast('Paket soal berhasil dihapus.');
    } else if (type === 'QUESTION') {
      setQuestions((prev) => prev.filter((q) => q.id !== id));
      await deleteCloudRow('tka_questions', id);
      showToast('Butir soal berhasil dihapus.');
    } else if (type === 'STIMULUS') {
      setStimuli((prev) => prev.filter((st) => st.id !== id));
      setQuestions((prev) => prev.map((q) => (q.stimulusId === id ? { ...q, stimulusId: null } : q)));
      await deleteCloudRow('tka_stimuli', id);
      showToast('Wacana berhasil dihapus.');
    }
    setDeleteTarget(null);
  };

  // ---- EXPORT CSV & EXCEL RAPI PER KOLOM / PER KELAS ----
  const handleExportResultsCsv = () => {
    const pkg = packages.find((p) => p.id === adminPkgId);
    const filtered = sessions
      .filter(
        (s) => s.packageId === adminPkgId && (resultClassFilter === 'ALL' || s.studentClass === resultClassFilter)
      )
      .sort((a, b) => {
        const clsCmp = String(a.studentClass || '').localeCompare(String(b.studentClass || ''), 'id');
        if (clsCmp !== 0) return clsCmp;
        return (Number(b.scoreTotal) || 0) - (Number(a.scoreTotal) || 0);
      });

    if (filtered.length === 0) {
      showToast('Belum ada data nilai untuk diunduh pada filter kelas ini.', 'error');
      return;
    }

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
    ]
      .map(escapeCsvCell)
      .join(',');

    const rows = filtered.map((s, idx) => {
      const score = Number(s.scoreTotal) || 0;
      const v = Number(s.violations) || 0;
      const statusNilai = score >= 75 ? 'Tuntas' : score >= 55 ? 'Cukup' : 'Pendalaman';
      const statusPengawasan = s.autoSubmittedByCheat
        ? `Auto-Submit (${v}x keluar tab)`
        : v > 0
        ? `Peringatan (${v}x keluar tab)`
        : 'Aman';
      return [
        idx + 1,
        escapeCsvCell(s.studentName),
        escapeCsvCell(s.studentClass),
        escapeCsvCell(s.birthDate),
        escapeCsvCell(s.finishedAt),
        score,
        v,
        escapeCsvCell(statusPengawasan),
        escapeCsvCell(statusNilai),
      ].join(',');
    });

    const blob = new Blob(['\uFEFF', [header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const classTag = resultClassFilter === 'ALL' ? 'semua_kelas' : `kelas_${resultClassFilter.toLowerCase()}`;
    a.href = url;
    a.download = `rekap_nilai_${(pkg?.token || 'TKA').toLowerCase()}_${classTag}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('File CSV rapi per kolom berhasil diunduh!');
  };

  const handleExportResultsExcel = () => {
    const pkg = packages.find((p) => p.id === adminPkgId);
    const filtered = sessions.filter(
      (s) => s.packageId === adminPkgId && (resultClassFilter === 'ALL' || s.studentClass === resultClassFilter)
    );
    if (filtered.length === 0) {
      showToast('Belum ada data nilai untuk diunduh pada filter kelas ini.', 'error');
      return;
    }

    const classList =
      resultClassFilter === 'ALL'
        ? Array.from(new Set(filtered.map((s) => s.studentClass || 'Tanpa Kelas'))).sort((a, b) =>
            a.localeCompare(b, 'id')
          )
        : [resultClassFilter];

    const tablesHtml = classList
      .map((cls) => {
        const rowsInClass = filtered
          .filter((s) => (s.studentClass || 'Tanpa Kelas') === cls)
          .sort((a, b) => (Number(b.scoreTotal) || 0) - (Number(a.scoreTotal) || 0));
        const avg =
          rowsInClass.length > 0
            ? (rowsInClass.reduce((acc, s) => acc + (Number(s.scoreTotal) || 0), 0) / rowsInClass.length).toFixed(1)
            : '0.0';

        const bodyRows = rowsInClass
          .map((s, idx) => {
            const score = Number(s.scoreTotal) || 0;
            const v = Number(s.violations) || 0;
            const statusNilai = score >= 75 ? 'Tuntas' : score >= 55 ? 'Cukup' : 'Pendalaman';
            const statusPengawasan = s.autoSubmittedByCheat
              ? `Auto-Submit (${v}x keluar tab)`
              : v > 0
              ? `Peringatan (${v}x keluar tab)`
              : 'Aman';
            return `
              <tr>
                <td style="text-align:center;">${idx + 1}</td>
                <td>${escapeHtml(s.studentName)}</td>
                <td style="text-align:center;">${escapeHtml(s.studentClass)}</td>
                <td style="text-align:center;mso-number-format:'\\@';">${escapeHtml(s.birthDate)}</td>
                <td style="text-align:center;mso-number-format:'\\@';">${escapeHtml(s.finishedAt)}</td>
                <td style="text-align:right;font-weight:bold;">${score}</td>
                <td style="text-align:center;">${v}</td>
                <td style="text-align:center;">${escapeHtml(statusPengawasan)}</td>
                <td style="text-align:center;">${statusNilai}</td>
              </tr>
            `;
          })
          .join('');

        return `
          <h3 style="margin-top:18px;margin-bottom:6px;font-family:Arial,sans-serif;">
            Kelas ${escapeHtml(cls)} (${rowsInClass.length} Peserta &bull; Rata-rata: ${avg})
          </h3>
          <table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:11pt;width:100%;">
            <thead>
              <tr style="background:#e2e8f0;font-weight:bold;">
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
            <tbody>${bodyRows}</tbody>
          </table>
        `;
      })
      .join('');

    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
        <head>
          <meta charset="utf-8" />
          <title>Rekap Nilai ${escapeHtml(pkg?.title || 'TKA')}</title>
        </head>
        <body>
          <h2 style="font-family:Arial,sans-serif;margin-bottom:4px;">REKAP NILAI ${escapeHtml(SCHOOL_NAME)}</h2>
          <p style="font-family:Arial,sans-serif;margin-top:0;color:#475569;">
            Paket: ${escapeHtml(pkg?.title || '-')} &bull; Token: ${escapeHtml(pkg?.token || '-')} &bull; Filter: ${
              resultClassFilter === 'ALL' ? 'Semua Kelas' : `Kelas ${escapeHtml(resultClassFilter)}`
            }
          </p>
          ${tablesHtml}
        </body>
      </html>
    `;

    const blob = new Blob(['\uFEFF', html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const classTag = resultClassFilter === 'ALL' ? 'semua_kelas' : `kelas_${resultClassFilter.toLowerCase()}`;
    a.href = url;
    a.download = `rekap_nilai_${(pkg?.token || 'TKA').toLowerCase()}_${classTag}.xls`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('File Excel (.xls) rapi per kolom & per kelas berhasil diunduh!');
  };

  // ---- DATA TURUNAN (MEMO) ----
  const adminQuestions = useMemo(() => questions.filter((q) => q.packageId === adminPkgId), [questions, adminPkgId]);
  const adminStimuli = useMemo(() => stimuli.filter((st) => st.packageId === adminPkgId), [stimuli, adminPkgId]);

  const pkgSessions = useMemo(() => {
    const query = resultSearch.trim().toLowerCase();
    return sessions.filter((s) => {
      if (s.packageId !== adminPkgId) return false;
      if (resultClassFilter !== 'ALL' && s.studentClass !== resultClassFilter) return false;
      if (query && !String(s.studentName || '').toLowerCase().includes(query)) return false;
      return true;
    });
  }, [sessions, adminPkgId, resultClassFilter, resultSearch]);

  const availableClasses = useMemo(() => {
    const classSet = new Set(BASE_CLASSES);
    sessions.forEach((s) => {
      if (s.packageId === adminPkgId && s.studentClass) classSet.add(s.studentClass);
    });
    return Array.from(classSet).sort((a, b) => a.localeCompare(b, 'id'));
  }, [sessions, adminPkgId]);

  const classSummaries = useMemo(() => {
    const pkgAllSessions = sessions.filter((s) => s.packageId === adminPkgId);
    return availableClasses.map((cls) => {
      const list = pkgAllSessions.filter((s) => s.studentClass === cls);
      const count = list.length;
      const avg =
        count > 0
          ? Number((list.reduce((acc, s) => acc + (Number(s.scoreTotal) || 0), 0) / count).toFixed(1))
          : 0;
      const maxScore = count > 0 ? Math.max(...list.map((s) => Number(s.scoreTotal) || 0)) : 0;
      const flaggedCount = list.filter((s) => (Number(s.violations) || 0) > 0 || s.autoSubmittedByCheat).length;
      return { className: cls, count, avg, maxScore, flaggedCount };
    });
  }, [sessions, adminPkgId, availableClasses]);

  // Analisis Butir Soal — Teori Tes Klasik (CTT)
  const analysisData = useMemo(() => {
    const pkgQs = questions.filter((q) => q.packageId === adminPkgId);
    const allPkgSess = sessions.filter((s) => s.packageId === adminPkgId);
    const sortedSessions = [...allPkgSess].sort((a, b) => (Number(b.scoreTotal) || 0) - (Number(a.scoreTotal) || 0));
    const n = sortedSessions.length;
    const groupSize = n >= 2 ? Math.max(1, Math.round(n * 0.27)) : 0;
    const upperGroup = groupSize > 0 ? sortedSessions.slice(0, groupSize) : [];
    const lowerGroup = groupSize > 0 ? sortedSessions.slice(n - groupSize) : [];

    const items = pkgQs.map((q, idx) => {
      const maxScore = Number(q.weight) > 0 ? Number(q.weight) : 1;
      const scoreSum = allPkgSess.reduce((acc, s) => acc + evaluateQuestion(q, s.answers?.[q.id]).score, 0);
      const P = n > 0 ? Number((scoreSum / (n * maxScore)).toFixed(2)) : 0;

      let D = null;
      if (groupSize > 0) {
        const upSum = upperGroup.reduce((acc, s) => acc + evaluateQuestion(q, s.answers?.[q.id]).score, 0);
        const lowSum = lowerGroup.reduce((acc, s) => acc + evaluateQuestion(q, s.answers?.[q.id]).score, 0);
        const pUp = upSum / (groupSize * maxScore);
        const pLow = lowSum / (groupSize * maxScore);
        D = Number((pUp - pLow).toFixed(2));
      }

      const distractors =
        q.type === 'PG' && Array.isArray(q.options)
          ? q.options.map((opt) => {
              const count = allPkgSess.filter((s) => s.answers?.[q.id] === opt.id).length;
              return {
                id: opt.id,
                text: opt.text,
                isKey: opt.id === q.correctAnswer,
                count,
                pct: n > 0 ? Math.round((count / n) * 100) : 0,
              };
            })
          : null;

      return {
        id: q.id,
        number: idx + 1,
        type: q.type,
        topic: q.topic || 'Umum',
        difficulty: q.difficulty || 'Sedang',
        weight: maxScore,
        questionText: q.questionText,
        P,
        D,
        distractors,
      };
    });

    const topicMap = {};
    items.forEach((it) => {
      if (!topicMap[it.topic]) topicMap[it.topic] = { topic: it.topic, sumP: 0, count: 0 };
      topicMap[it.topic].sumP += it.P;
      topicMap[it.topic].count += 1;
    });
    const topicSummary = Object.values(topicMap)
      .map((t) => ({
        topic: t.topic,
        count: t.count,
        masteryPct: t.count > 0 ? Math.round((t.sumP / t.count) * 100) : 0,
      }))
      .sort((a, b) => a.masteryPct - b.masteryPct);

    return { items, topicSummary, totalParticipants: n };
  }, [adminPkgId, questions, sessions]);

  const avgAllScore = useMemo(() => {
    if (sessions.length === 0) return '0.0';
    return (sessions.reduce((acc, s) => acc + (Number(s.scoreTotal) || 0), 0) / sessions.length).toFixed(1);
  }, [sessions]);

  // ---- HELPER RENDER TAMPILAN JAWABAN & FORM SOAL ----
  const fontClass = fontSize === 'sm' ? 'text-sm' : fontSize === 'lg' ? 'text-lg sm:text-xl' : 'text-base sm:text-lg';

  const renderStudentAnswerSummary = (q, ans) => {
    if (q.type === 'PG') {
      const chosen = (Array.isArray(q.options) ? q.options : []).find((o) => o.id === ans);
      return chosen ? `${chosen.id}. ${chosen.text}` : 'Tidak dijawab';
    }
    if (q.type === 'PGK') {
      if (!Array.isArray(ans) || ans.length === 0) return 'Tidak dijawab';
      return ans
        .map((id) => {
          const opt = (Array.isArray(q.options) ? q.options : []).find((o) => o.id === id);
          return opt ? opt.text : id;
        })
        .join('; ');
    }
    if (q.type === 'BS') {
      const obj = ans && typeof ans === 'object' ? ans : {};
      const stmts = Array.isArray(q.options) ? q.options : [];
      return stmts
        .map((st, i) => `${i + 1}) ${obj[st.id] === true ? 'Benar' : obj[st.id] === false ? 'Salah' : '-'}`)
        .join(' | ');
    }
    if (q.type === 'MATCH') {
      const obj = ans && typeof ans === 'object' ? ans : {};
      const lefts = Array.isArray(q.options?.left) ? q.options.left : [];
      const rights = Array.isArray(q.options?.right) ? q.options.right : [];
      return lefts
        .map((l) => {
          const rObj = rights.find((r) => r.id === obj[l.id]);
          return `${l.text} -> ${rObj ? rObj.text : '-'}`;
        })
        .join(' | ');
    }
    return '-';
  };

  const renderQuestionInteractive = (q) => {
    const currentAnswer = answers[q.id];

    if (q.type === 'PG') {
      return (
        <div className="space-y-3">
          {(Array.isArray(q.options) ? q.options : []).map((opt) => {
            const active = currentAnswer === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => updateAnswer(q.id, opt.id)}
                className={`w-full text-left p-4 rounded-2xl border-2 transition flex items-start gap-3 ${
                  active
                    ? 'bg-indigo-50 border-indigo-600 shadow-sm'
                    : 'bg-white border-slate-200 hover:border-indigo-300 hover:bg-slate-50'
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-xl flex items-center justify-center font-extrabold text-sm shrink-0 ${
                    active ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {opt.id}
                </span>
                <span className={`${fontClass} font-medium text-slate-800 leading-relaxed pt-0.5`}>{opt.text}</span>
              </button>
            );
          })}
        </div>
      );
    }

    if (q.type === 'PGK') {
      const selectedArr = Array.isArray(currentAnswer) ? currentAnswer : [];
      const toggleOpt = (optId) => {
        const next = selectedArr.includes(optId)
          ? selectedArr.filter((id) => id !== optId)
          : [...selectedArr, optId];
        updateAnswer(q.id, next);
      };
      return (
        <div className="space-y-3">
          <p className="text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 rounded-xl px-3 py-2 inline-block">
            Pilih lebih dari satu jawaban yang menurutmu benar (centang kotak).
          </p>
          {(Array.isArray(q.options) ? q.options : []).map((opt) => {
            const checked = selectedArr.includes(opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => toggleOpt(opt.id)}
                className={`w-full text-left p-4 rounded-2xl border-2 transition flex items-start gap-3 ${
                  checked
                    ? 'bg-indigo-50 border-indigo-600 shadow-sm'
                    : 'bg-white border-slate-200 hover:border-indigo-300 hover:bg-slate-50'
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-lg flex items-center justify-center border-2 shrink-0 mt-0.5 ${
                    checked ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-slate-300'
                  }`}
                >
                  {checked && <Check className="w-4 h-4 stroke-[3]" />}
                </span>
                <span className={`${fontClass} font-medium text-slate-800 leading-relaxed`}>{opt.text}</span>
              </button>
            );
          })}
        </div>
      );
    }

    if (q.type === 'BS') {
      const ansObj = currentAnswer && typeof currentAnswer === 'object' && !Array.isArray(currentAnswer) ? currentAnswer : {};
      const handleTrueFalse = (statementId, val) => {
        updateAnswer(q.id, { ...ansObj, [statementId]: val });
      };
      return (
        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 text-xs uppercase text-slate-600 border-b border-slate-200">
                <th className="py-3 px-4">Pernyataan</th>
                <th className="py-3 px-3 text-center w-24">Benar</th>
                <th className="py-3 px-3 text-center w-24">Salah</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {(Array.isArray(q.options) ? q.options : []).map((st) => (
                <tr key={st.id}>
                  <td className={`py-3.5 px-4 ${fontClass} text-slate-800 font-medium`}>{st.text}</td>
                  <td className="py-3 px-2 text-center">
                    <button
                      type="button"
                      onClick={() => handleTrueFalse(st.id, true)}
                      className={`px-3 py-1.5 rounded-xl font-bold text-xs border-2 transition ${
                        ansObj[st.id] === true
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-emerald-400'
                      }`}
                    >
                      Benar
                    </button>
                  </td>
                  <td className="py-3 px-2 text-center">
                    <button
                      type="button"
                      onClick={() => handleTrueFalse(st.id, false)}
                      className={`px-3 py-1.5 rounded-xl font-bold text-xs border-2 transition ${
                        ansObj[st.id] === false
                          ? 'bg-rose-600 border-rose-600 text-white'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-rose-400'
                      }`}
                    >
                      Salah
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    if (q.type === 'MATCH') {
      const leftItems = Array.isArray(q.options?.left) ? q.options.left : [];
      const rightItems = Array.isArray(q.options?.right) ? q.options.right : [];
      const ansObj = currentAnswer && typeof currentAnswer === 'object' && !Array.isArray(currentAnswer) ? currentAnswer : {};

      const pairColors = [
        'bg-indigo-100 border-indigo-500 text-indigo-900',
        'bg-emerald-100 border-emerald-500 text-emerald-900',
        'bg-amber-100 border-amber-500 text-amber-900',
        'bg-sky-100 border-sky-500 text-sky-900',
      ];

      const handleMatchRightClick = (rightId) => {
        if (!activeMatchLeft) {
          showToast('Klik dulu salah satu kotak di kolom kiri!', 'error');
          return;
        }
        const cleaned = { ...ansObj };
        Object.keys(cleaned).forEach((lKey) => {
          if (cleaned[lKey] === rightId) delete cleaned[lKey];
        });
        cleaned[activeMatchLeft] = rightId;
        updateAnswer(q.id, cleaned);
        setActiveMatchLeft(null);
      };

      const clearPair = (leftId) => {
        const cleaned = { ...ansObj };
        delete cleaned[leftId];
        updateAnswer(q.id, cleaned);
      };

      return (
        <div className="space-y-3">
          <p className="text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 rounded-xl px-3 py-2 inline-block">
            Cara menjawab: Klik item di kolom <b>Kiri</b>, lalu klik pasangannya di kolom <b>Kanan</b>.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2.5">
              <p className="text-xs font-extrabold uppercase text-slate-500 tracking-wide">Kolom Kiri</p>
              {leftItems.map((lItem, idx) => {
                const isSelected = activeMatchLeft === lItem.id;
                const pairedRightId = ansObj[lItem.id];
                const pairedRight = rightItems.find((r) => r.id === pairedRightId);
                const cClass = pairedRight ? pairColors[idx % pairColors.length] : 'bg-white border-slate-200';
                return (
                  <div
                    key={lItem.id}
                    className={`p-3.5 rounded-2xl border-2 transition cursor-pointer ${
                      isSelected ? 'ring-4 ring-indigo-200 border-indigo-600 bg-indigo-50' : cClass
                    }`}
                    onClick={() => setActiveMatchLeft(isSelected ? null : lItem.id)}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`${fontClass} font-bold text-slate-900`}>
                        {idx + 1}. {lItem.text}
                      </span>
                      {pairedRight && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            clearPair(lItem.id);
                          }}
                          className="p-1 rounded-lg hover:bg-white/60 text-slate-600"
                          title="Hapus pasangan"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    {pairedRight && (
                      <p className="text-xs font-bold mt-1.5 opacity-90">Pasangan: {pairedRight.text}</p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-extrabold uppercase text-slate-500 tracking-wide">Kolom Kanan</p>
              {rightItems.map((rItem) => {
                const matchedLeftIdx = leftItems.findIndex((l) => ansObj[l.id] === rItem.id);
                const isPaired = matchedLeftIdx >= 0;
                const cClass = isPaired
                  ? pairColors[matchedLeftIdx % pairColors.length]
                  : activeMatchLeft
                  ? 'bg-white border-indigo-300 hover:bg-indigo-50'
                  : 'bg-white border-slate-200';
                return (
                  <button
                    key={rItem.id}
                    type="button"
                    onClick={() => handleMatchRightClick(rItem.id)}
                    className={`w-full text-left p-3.5 rounded-2xl border-2 transition ${cClass}`}
                  >
                    <span className={`${fontClass} font-semibold text-slate-800`}>{rItem.text}</span>
                    {isPaired && (
                      <span className="ml-2 text-xs font-extrabold px-2 py-0.5 rounded-full bg-white/70">
                        #{matchedLeftIdx + 1}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    return null;
  };

  // ==========================================================================
  // 5. TAMPILAN HEADER GLOBAL & TOAST
  // ==========================================================================

  const renderToast = () =>
    toast ? (
      <div className="fixed bottom-5 right-5 z-[100] max-w-sm">
        <div
          className={`px-4 py-3 rounded-2xl shadow-xl text-sm font-bold flex items-center gap-2.5 border ${
            toast.type === 'error'
              ? 'bg-rose-600 text-white border-rose-500'
              : 'bg-slate-900 text-white border-slate-700'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      </div>
    ) : null;

  const renderTopBar = (showTeacherSwitch = true) => (
    <header className="bg-white/95 backdrop-blur border-b border-slate-200 sticky top-0 z-30">
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-600 to-sky-500 text-white flex items-center justify-center shadow-sm shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="font-extrabold text-slate-900 text-sm sm:text-base truncate">{SCHOOL_NAME}</h1>
            <p className="text-[11px] sm:text-xs font-semibold text-indigo-600 truncate">
              Simulasi TKA Kelas 6 SD
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {supabaseConfig.connected && portalMode === 'TEACHER' && teacherAuthed && (
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Cloud Aktif
            </span>
          )}
          {showTeacherSwitch && (
            <button
              type="button"
              onClick={() => setPortalMode(portalMode === 'STUDENT' ? 'TEACHER' : 'STUDENT')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 border transition ${
                portalMode === 'TEACHER'
                  ? 'bg-slate-100 border-slate-300 text-slate-800 hover:bg-slate-200'
                  : 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100'
              }`}
            >
              {portalMode === 'TEACHER' ? (
                <>
                  <User className="w-4 h-4" /> Portal Siswa
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" /> Portal Guru
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </header>
  );

  // ==========================================================================
  // 6. RENDER PORTAL SISWA
  // ==========================================================================

  if (portalMode === 'STUDENT') {
    // ---- LANGKAH 1: INPUT TOKEN (TANPA DAFTAR TOKEN AKTIF) ----
    if (step === 'TOKEN') {
      return (
        <div className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-indigo-50 flex flex-col">
          {renderTopBar(true)}
          <main className="flex-1 flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden">
              <div className="bg-gradient-to-r from-indigo-600 to-sky-600 p-6 sm:p-7 text-white text-center">
                <div className="w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-3 backdrop-blur-sm">
                  <KeyRound className="w-7 h-7" />
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold">Selamat Datang, Siswa!</h2>
                <p className="text-sky-100 text-xs sm:text-sm mt-1">
                  Masukkan Token Ujian yang diberikan oleh Bapak/Ibu Guru di kelas.
                </p>
              </div>

              <form onSubmit={handleTokenSubmit} className="p-6 sm:p-7 space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-2">
                    Token Sesi Ujian
                  </label>
                  <input
                    type="text"
                    value={tokenInput}
                    onChange={(e) => {
                      setTokenInput(e.target.value.toUpperCase());
                      setTokenError('');
                    }}
                    placeholder="CONTOH: AB12CD"
                    autoFocus
                    className="w-full px-4 py-3.5 rounded-2xl border-2 border-slate-200 focus:border-indigo-500 outline-none font-mono font-black text-center text-xl tracking-[0.2em] uppercase text-slate-900"
                  />
                </div>

                {tokenError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs sm:text-sm text-rose-700 flex items-center gap-2 font-medium">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{tokenError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-sm sm:text-base shadow-md transition flex items-center justify-center gap-2"
                >
                  Lanjutkan
                  <ChevronRight className="w-5 h-5" />
                </button>

                {savedExamDraft && (
                  <div className="mt-4 p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-2.5">
                    <p className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                      Ditemukan ujian yang belum selesai ({savedExamDraft.student?.name || 'Siswa'})
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handleResumeDraftExam}
                        className="flex-1 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
                      >
                        Lanjutkan Ujian
                      </button>
                      <button
                        type="button"
                        onClick={handleDiscardDraftExam}
                        className="px-3 py-2 rounded-xl bg-white border border-amber-300 text-amber-800 text-xs font-bold hover:bg-amber-100"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                )}
              </form>
            </div>
          </main>
          {renderToast()}
        </div>
      );
    }

    // ---- LANGKAH 2: ISI IDENTITAS SISWA (TANPA "ISI DATA CONTOH") ----
    if (step === 'IDENTITY' && selectedPackage) {
      return (
        <div className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-indigo-50 flex flex-col">
          {renderTopBar(true)}
          <main className="flex-1 flex items-center justify-center p-4">
            <div className="max-w-lg w-full bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden">
              <div className="bg-slate-900 p-6 text-white flex items-center justify-between gap-3">
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-indigo-500/30 text-indigo-200 text-xs font-bold mb-1">
                    {selectedPackage.subject}
                  </span>
                  <h2 className="text-lg sm:text-xl font-extrabold">{selectedPackage.title}</h2>
                  <p className="text-xs text-slate-300 mt-1">
                    {activeQuestions.length} Soal • Durasi {selectedPackage.durationMinutes} Menit
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep('TOKEN')}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold"
                >
                  Ganti Token
                </button>
              </div>

              <form onSubmit={handleStartExam} className="p-6 sm:p-7 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5">Nama Lengkap Siswa</label>
                  <input
                    type="text"
                    value={student.name}
                    onChange={(e) => setStudent({ ...student, name: e.target.value })}
                    placeholder="Ketik nama lengkap sesuai absen"
                    className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 focus:border-indigo-500 outline-none font-semibold text-slate-900"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">Kelas</label>
                    <select
                      value={student.className}
                      onChange={(e) => setStudent({ ...student, className: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 focus:border-indigo-500 outline-none font-bold bg-white text-slate-900"
                    >
                      {BASE_CLASSES.map((cls) => (
                        <option key={cls} value={cls}>
                          Kelas {cls}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">Tanggal Lahir</label>
                    <input
                      type="date"
                      value={student.birthDate}
                      onChange={(e) => setStudent({ ...student, birthDate: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 focus:border-indigo-500 outline-none font-semibold text-slate-900"
                    />
                  </div>
                </div>

                {identityError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-sm text-rose-700 flex items-center gap-2 font-medium">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {identityError}
                  </div>
                )}

                {(selectedPackage.antiCheatLimit ?? DEFAULT_ANTI_CHEAT_LIMIT) !== -1 && (
                  <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2.5">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <div>
                      <p className="font-bold">Pengawasan Ujian Aktif</p>
                      <p className="mt-0.5">
                        Dilarang membuka tab baru, berpindah jendela, atau menyalin soal. Setiap pelanggaran akan
                        tercatat otomatis untuk Guru
                        {(selectedPackage.antiCheatLimit ?? DEFAULT_ANTI_CHEAT_LIMIT) > 0
                          ? ` (maksimal ${selectedPackage.antiCheatLimit ?? DEFAULT_ANTI_CHEAT_LIMIT}x peringatan sebelum ujian diakhiri otomatis).`
                          : '.'}
                      </p>
                    </div>
                  </div>
                )}

                <div className="pt-1">
                  <button
                    type="submit"
                    className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-base shadow-md transition flex items-center justify-center gap-2"
                  >
                    <Play className="w-5 h-5 fill-current" />
                    Mulai Ujian Sekarang
                  </button>
                </div>
              </form>
            </div>
          </main>
          {renderToast()}
        </div>
      );
    }

    // ---- LANGKAH 3: HALAMAN PENGERJAAN UJIAN ----
    if (step === 'EXAM' && selectedPackage) {
      const currentQ = activeQuestions[currentIdx];
      const currentStimulus = currentQ?.stimulusId
        ? stimuli.find((st) => st.id === currentQ.stimulusId)
        : null;
      const answeredCount = activeQuestions.filter((q) => isQuestionAnswered(q, answers[q.id])).length;
      const unansweredCount = Math.max(0, activeQuestions.length - answeredCount);
      const antiCheatLimit = selectedPackage.antiCheatLimit ?? DEFAULT_ANTI_CHEAT_LIMIT;

      return (
        <div className="min-h-screen bg-slate-50 flex flex-col select-none">
          {/* Header Ujian */}
          <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-sm">
            <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-extrabold text-slate-900 text-sm sm:text-base truncate">
                  {selectedPackage.title}
                </p>
                <p className="text-xs text-slate-500 truncate">
                  {student.name} • Kelas {student.className}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {/* Pengatur Ukuran Huruf */}
                <div className="hidden md:flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
                  <Type className="w-3.5 h-3.5 text-slate-400 mx-1" />
                  {[
                    { key: 'sm', label: 'A-' },
                    { key: 'base', label: 'A' },
                    { key: 'lg', label: 'A+' },
                  ].map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setFontSize(f.key)}
                      className={`px-2 py-1 rounded-lg text-xs font-bold ${
                        fontSize === f.key ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {/* Timer */}
                <div
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl font-mono font-bold text-sm sm:text-base border ${
                    timeLeft <= 300
                      ? 'bg-rose-50 text-rose-700 border-rose-200 animate-pulse'
                      : 'bg-sky-50 text-sky-800 border-sky-200'
                  }`}
                >
                  <Clock className="w-4 h-4" />
                  <span>{formatTime(timeLeft)}</span>
                </div>

                {/* Indikator Pengawasan Anti-Curang */}
                {antiCheatLimit !== -1 && (
                  <div
                    className={`hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border ${
                      violationCount > 0
                        ? 'bg-rose-50 text-rose-700 border-rose-300'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                    title="Deteksi buka tab baru / keluar jendela aktif"
                  >
                    {violationCount > 0 ? (
                      <>
                        <AlertTriangle className="w-4 h-4" />
                        <span>
                          Peringatan: {violationCount}
                          {antiCheatLimit > 0 ? `/${antiCheatLimit}` : 'x'}
                        </span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-4 h-4" />
                        <span>Terawasi</span>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Konten Soal */}
          <main className="max-w-7xl w-full mx-auto px-4 py-5 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Area Soal Utama */}
            <div className="lg:col-span-9 space-y-4">
              {currentQ ? (
                <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-3 py-1 rounded-xl bg-indigo-600 text-white font-black text-sm">
                        Soal No. {currentQ.number}
                      </span>
                      <span className="px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-700 font-bold text-xs border border-indigo-100">
                        {QUESTION_TYPE_LABELS[currentQ.type] || currentQ.type}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleFlag(currentQ.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition ${
                        flagged[currentQ.id]
                          ? 'bg-amber-100 border-amber-400 text-amber-900'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-amber-50'
                      }`}
                    >
                      <Flag className="w-3.5 h-3.5" />
                      {flagged[currentQ.id] ? 'Ditandai Ragu-ragu' : 'Ragu-ragu'}
                    </button>
                  </div>

                  <div className="p-5 sm:p-7 space-y-5">
                    {currentStimulus && (
                      <div className="p-4 sm:p-5 rounded-2xl bg-sky-50/70 border border-sky-200 space-y-2.5">
                        <div className="flex items-center gap-2 text-sky-900 font-extrabold text-sm">
                          <FileText className="w-4 h-4 text-sky-600 shrink-0" />
                          <span>Wacana: {currentStimulus.title}</span>
                        </div>
                        {currentStimulus.mediaUrl && (
                          <img
                            src={currentStimulus.mediaUrl}
                            alt={currentStimulus.title}
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                            className="max-h-72 rounded-xl border border-sky-200 mx-auto object-contain"
                          />
                        )}
                        <p className={`${fontClass} text-slate-800 whitespace-pre-line leading-relaxed`}>
                          {currentStimulus.content}
                        </p>
                      </div>
                    )}

                    <div className="space-y-3">
                      {currentQ.mediaUrl && (
                        <img
                          src={currentQ.mediaUrl}
                          alt={`Ilustrasi soal ${currentQ.number}`}
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                          className="max-h-72 rounded-2xl border border-slate-200 mx-auto object-contain"
                        />
                      )}
                      <p className={`${fontClass} font-semibold text-slate-900 whitespace-pre-line leading-relaxed`}>
                        {currentQ.questionText}
                      </p>
                    </div>

                    {renderQuestionInteractive(currentQ)}
                  </div>

                  {/* Navigasi Bawah */}
                  <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      disabled={currentIdx === 0}
                      onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                      className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 font-bold text-sm flex items-center gap-1.5 disabled:opacity-40 hover:bg-slate-100"
                    >
                      <ChevronLeft className="w-4 h-4" /> Sebelumnya
                    </button>

                    {currentIdx < activeQuestions.length - 1 ? (
                      <button
                        type="button"
                        onClick={() => setCurrentIdx((i) => Math.min(activeQuestions.length - 1, i + 1))}
                        className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm flex items-center gap-1.5 shadow-sm"
                      >
                        Selanjutnya <ChevronRight className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowFinishModal(true)}
                        className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center gap-1.5 shadow-sm"
                      >
                        <Send className="w-4 h-4" /> Selesai Ujian
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="bg-white rounded-3xl p-8 text-center text-slate-500 border border-slate-200">
                  Tidak ada soal pada paket ini.
                </div>
              )}
            </div>

            {/* Panel Navigasi Nomor Soal */}
            <aside className="lg:col-span-3 space-y-4">
              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-slate-900 text-sm">Navigasi Nomor</h3>
                  <span className="text-xs font-bold text-indigo-700">
                    {answeredCount}/{activeQuestions.length} Terjawab
                  </span>
                </div>

                <div className="grid grid-cols-5 gap-2">
                  {activeQuestions.map((q, idx) => {
                    const isCurrent = idx === currentIdx;
                    const isFlagged = Boolean(flagged[q.id]);
                    const isAns = isQuestionAnswered(q, answers[q.id]);
                    let btnStyle = 'bg-slate-100 text-slate-700 border-slate-200';
                    if (isFlagged) btnStyle = 'bg-amber-400 text-amber-950 border-amber-500';
                    else if (isAns) btnStyle = 'bg-emerald-500 text-white border-emerald-600';
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setCurrentIdx(idx)}
                        className={`h-10 rounded-xl font-extrabold text-sm border-2 transition ${btnStyle} ${
                          isCurrent ? 'ring-2 ring-offset-2 ring-indigo-600' : ''
                        }`}
                      >
                        {q.number}
                      </button>
                    );
                  })}
                </div>

                <div className="text-[11px] text-slate-600 space-y-1.5 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="w-3.5 h-3.5 rounded bg-emerald-500 inline-block" /> Sudah Dijawab
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-3.5 h-3.5 rounded bg-amber-400 inline-block" /> Ragu-ragu
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-3.5 h-3.5 rounded bg-slate-100 border border-slate-300 inline-block" /> Belum Dijawab
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowFinishModal(true)}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm shadow-sm"
                >
                  Selesai &amp; Kumpulkan
                </button>
              </div>
            </aside>
          </main>

          {/* Modal Konfirmasi Selesai */}
          {showFinishModal && (
            <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
                <div className="text-center space-y-2">
                  <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <h3 className="text-xl font-extrabold text-slate-900">Akhiri Ujian Sekarang?</h3>
                  <p className="text-sm text-slate-600">
                    Kamu sudah menjawab <b>{answeredCount}</b> dari <b>{activeQuestions.length}</b> soal.
                  </p>
                  {unansweredCount > 0 && (
                    <p className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                      Perhatian: Masih ada {unansweredCount} soal yang belum dijawab!
                    </p>
                  )}
                </div>
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowFinishModal(false)}
                    className="flex-1 py-3 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold"
                  >
                    Cek Lagi
                  </button>
                  <button
                    type="button"
                    onClick={() => finishExamAndRecord(false)}
                    className="flex-1 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md"
                  >
                    Ya, Selesai!
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Modal Peringatan Kecurangan */}
          {cheatWarningModal && (
            <div className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 border-2 border-rose-200">
                <div className="text-center">
                  <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center mx-auto mb-3">
                    <AlertTriangle className="w-9 h-9" />
                  </div>
                  <h3 className="text-xl font-extrabold text-slate-900">Peringatan Kecurangan!</h3>
                  <p className="text-xs font-mono font-bold text-rose-700 mt-1">
                    Tercatat pukul {cheatWarningModal.time}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-sm text-rose-900 space-y-1.5 text-center">
                  <p className="font-bold">Terdeteksi: {cheatWarningModal.reason}</p>
                  <p className="text-xs">
                    Peringatan ke-<strong>{cheatWarningModal.count}</strong>
                    {cheatWarningModal.limit > 0
                      ? ` dari maksimal ${cheatWarningModal.limit}x.`
                      : ' (kejadian ini dicatat pada rekap Guru).'}
                  </p>
                  {cheatWarningModal.limit > 0 && (
                    <p className="text-xs font-bold pt-1">
                      Jika mencapai {cheatWarningModal.limit}x pelanggaran, ujian akan otomatis berakhir dan terkirim ke
                      Guru!
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    lastCheatEventAtRef.current = Date.now();
                    setCheatWarningModal(null);
                    const limit = selectedPackage?.antiCheatLimit ?? DEFAULT_ANTI_CHEAT_LIMIT;
                    if (limit !== -1 && !document.fullscreenElement && document.documentElement?.requestFullscreen) {
                      try {
                        const fsPromise = document.documentElement.requestFullscreen();
                        if (fsPromise && typeof fsPromise.catch === 'function') fsPromise.catch(() => {});
                      } catch {
                        // Abaikan
                      }
                    }
                  }}
                  className="w-full py-3.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold shadow-md transition"
                >
                  Saya Mengerti &amp; Kembali ke Ujian
                </button>
              </div>
            </div>
          )}

          {renderToast()}
        </div>
      );
    }

    // ---- LANGKAH 4: HASIL & PEMBAHASAN (TANPA "CEK REKAP DI PORTAL GURU") ----
    if (step === 'RESULT' && selectedPackage) {
      const resultAns = latestResultSession?.answers || answers;
      const evaluated = activeQuestions.map((q) => ({
        q,
        ans: resultAns[q.id],
        ...evaluateQuestion(q, resultAns[q.id]),
      }));
      const correctCount = evaluated.filter((e) => e.status === 'CORRECT').length;
      const partialCount = evaluated.filter((e) => e.status === 'PARTIAL').length;
      const wrongCount = evaluated.filter((e) => e.status === 'WRONG').length;
      const finalScore = latestResultSession?.scoreTotal ?? 0;

      const filteredEvaluated = evaluated.filter((item) => {
        if (reviewFilter === 'ALL') return true;
        return item.status === reviewFilter;
      });

      return (
        <div className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-indigo-50 flex flex-col">
          {renderTopBar(false)}
          <main className="max-w-4xl w-full mx-auto px-4 py-6 sm:py-8 space-y-6">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-lg overflow-hidden">
              <div className="bg-gradient-to-r from-indigo-600 to-sky-600 p-6 sm:p-8 text-white text-center">
                <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-3">
                  <Award className="w-9 h-9" />
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold">Ujian Selesai!</h2>
                <p className="text-sky-100 text-sm mt-1">
                  {student.name} • Kelas {student.className} • {selectedPackage.title}
                </p>
                <div className="mt-5 inline-flex flex-col items-center bg-white text-slate-900 rounded-3xl px-8 py-4 shadow-md">
                  <span className="text-xs font-bold uppercase text-slate-500">Nilai Akhir</span>
                  <span className="text-5xl font-black text-indigo-700 mt-1">{finalScore}</span>
                </div>
              </div>

              <div className="p-6 sm:p-8 space-y-6">
                {autoSubmittedByCheat ? (
                  <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-200 text-sm text-rose-900 flex items-start gap-3">
                    <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
                    <div>
                      <p className="font-extrabold">Ujian Diakhiri Otomatis oleh Sistem Pengawasan</p>
                      <p className="text-xs mt-0.5">
                        Sistem mendeteksi kamu meninggalkan halaman ujian sebanyak <strong>{violationCount} kali</strong>
                        . Nilai dan catatan waktu kejadian telah terkirim otomatis ke Guru.
                      </p>
                    </div>
                  </div>
                ) : violationCount > 0 ? (
                  <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2 font-semibold">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                    <span>
                      Catatan Pengawasan: Terdeteksi {violationCount}x berpindah tab/jendela selama ujian berlangsung.
                    </span>
                  </div>
                ) : null}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-center">
                    <p className="text-2xl font-black text-emerald-700">{correctCount}</p>
                    <p className="text-xs font-bold text-emerald-900">Benar Sempurna</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-center">
                    <p className="text-2xl font-black text-amber-700">{partialCount}</p>
                    <p className="text-xs font-bold text-amber-900">Benar Sebagian</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-center">
                    <p className="text-2xl font-black text-rose-700">{wrongCount}</p>
                    <p className="text-xs font-bold text-rose-900">Perlu Diperbaiki</p>
                  </div>
                </div>

                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={handleRestartStudent}
                    className="px-6 py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm shadow-md flex items-center gap-2"
                  >
                    <LogOut className="w-4 h-4" />
                    Selesai &amp; Kembali ke Halaman Awal
                  </button>
                </div>
              </div>
            </div>

            {/* Pembahasan Lengkap */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-extrabold text-slate-900">Pembahasan Setiap Nomor</h3>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { key: 'ALL', label: `Semua (${evaluated.length})` },
                    { key: 'CORRECT', label: `Benar (${correctCount})` },
                    { key: 'PARTIAL', label: `Sebagian (${partialCount})` },
                    { key: 'WRONG', label: `Salah (${wrongCount})` },
                  ].map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setReviewFilter(f.key)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                        reviewFilter === f.key
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredEvaluated.map(({ q, ans, score, maxScore, status }) => (
                <div key={q.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-slate-900">No. {q.number}</span>
                      <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600 text-xs font-bold">
                        {QUESTION_TYPE_LABELS[q.type]}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold">
                        {q.topic}
                      </span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
                        status === 'CORRECT'
                          ? 'bg-emerald-100 text-emerald-800'
                          : status === 'PARTIAL'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {status === 'CORRECT' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : status === 'PARTIAL' ? (
                        <AlertCircle className="w-3.5 h-3.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      Skor: {Number(score.toFixed(2))} / {maxScore}
                    </span>
                  </div>

                  <p className="text-sm sm:text-base font-semibold text-slate-900 whitespace-pre-line">
                    {q.questionText}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-sm">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <p className="font-bold text-slate-500 text-xs mb-1">Jawabanmu:</p>
                      <p className="font-semibold text-slate-800">{renderStudentAnswerSummary(q, ans)}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                      <p className="font-bold text-emerald-700 text-xs mb-1">Kunci Jawaban:</p>
                      <p className="font-semibold text-emerald-950">
                        {renderStudentAnswerSummary(q, q.correctAnswer)}
                      </p>
                    </div>
                  </div>

                  {q.explanation && (
                    <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-100 text-xs sm:text-sm text-indigo-950">
                      <span className="font-extrabold">Pembahasan: </span>
                      {q.explanation}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </main>
          {renderToast()}
        </div>
      );
    }

    return null;
  }

  // ==========================================================================
  // 7. RENDER LOGIN PORTAL GURU (TANPA PETUNJUK KATA SANDI DEMO)
  // ==========================================================================

  if (!teacherAuthed) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex flex-col">
        {renderTopBar(true)}
        <main className="flex-1 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
            <div className="p-7 text-center bg-slate-50 border-b border-slate-200">
              <div className="w-14 h-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center mx-auto mb-3 shadow-md">
                <Lock className="w-7 h-7" />
              </div>
              <h2 className="text-xl font-extrabold text-slate-900">Login Portal Guru &amp; Admin</h2>
              <p className="text-xs text-slate-500 mt-1">{SCHOOL_NAME}</p>
            </div>

            <form onSubmit={handleTeacherLogin} className="p-7 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">Kata Sandi</label>
                <div className="relative">
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    value={teacherPasswordInput}
                    onChange={(e) => {
                      setTeacherPasswordInput(e.target.value);
                      setTeacherLoginError('');
                    }}
                    placeholder="Masukkan kata sandi"
                    autoFocus
                    className="w-full px-4 py-3 pr-11 rounded-xl border-2 border-slate-200 focus:border-indigo-500 outline-none font-semibold text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((s) => !s)}
                    className="p-2 text-slate-400 hover:text-slate-700 absolute right-1.5 top-1/2 -translate-y-1/2"
                  >
                    {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {teacherLoginError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {teacherLoginError}
                </div>
              )}

              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-sm shadow-md transition"
              >
                Masuk ke Dashboard
              </button>
            </form>
          </div>
        </main>
        {renderToast()}
      </div>
    );
  }

  // ==========================================================================
  // 8. RENDER DASHBOARD PORTAL GURU / ADMIN
  // ==========================================================================

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {renderTopBar(true)}

      <main className="max-w-7xl w-full mx-auto px-4 py-6 space-y-5 flex-1">
        {/* Ringkasan Global */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <p className="text-xs font-bold text-slate-500">Total Paket Soal</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{packages.length}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <p className="text-xs font-bold text-slate-500">Total Butir Soal</p>
            <p className="text-2xl font-black text-indigo-700 mt-1">{questions.length}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <p className="text-xs font-bold text-slate-500">Total Peserta Selesai</p>
            <p className="text-2xl font-black text-emerald-700 mt-1">{sessions.length}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-slate-500">Rata-rata Umum</p>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
                {teacherRole === 'ADMIN' ? 'Admin' : 'Guru'}
              </span>
            </div>
            <p className="text-2xl font-black text-sky-700 mt-1">{avgAllScore}</p>
          </div>
        </div>

        {/* Navigasi Tab Guru */}
        <div className="bg-white p-2 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'PACKAGES', label: 'Paket Soal', icon: Layers },
              { id: 'QUESTIONS', label: 'Bank Soal & Wacana', icon: BookOpen },
              { id: 'RESULTS', label: 'Rekap Nilai', icon: Users },
              { id: 'ANALYSIS', label: 'Analisis Butir', icon: BarChart3 },
              { id: 'CLOUD', label: 'Cloud Supabase', icon: Database },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = teacherTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTeacherTab(tab.id)}
                  className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition ${
                    active ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => {
              setTeacherAuthed(false);
              setPortalMode('STUDENT');
            }}
            className="px-3 py-2 rounded-xl text-xs font-bold text-rose-700 hover:bg-rose-50 flex items-center gap-1.5"
          >
            <LogOut className="w-4 h-4" /> Keluar Guru
          </button>
        </div>

        {/* ================= TAB 1: PAKET SOAL ================= */}
        {teacherTab === 'PACKAGES' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">Manajemen Paket Simulasi</h2>
                <p className="text-xs text-slate-500">
                  Buat paket terpisah per sesi atau mata pelajaran lengkap dengan Token dan mode pengawasan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewPkgModal(true)}
                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" /> Buat Paket Baru
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {packages.map((pkg) => {
                const qCount = questions.filter((q) => q.packageId === pkg.id).length;
                const sCount = sessions.filter((s) => s.packageId === pkg.id).length;
                return (
                  <div
                    key={pkg.id}
                    className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold mb-1.5 ${
                              pkg.subject === 'Matematika'
                                ? 'bg-sky-100 text-sky-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {pkg.subject}
                          </span>
                          <h3 className="font-extrabold text-slate-900 text-base">{pkg.title}</h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {qCount} Soal • {sCount} Peserta • {pkg.durationMinutes} Menit
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleTogglePackageActive(pkg)}
                          className={`px-3 py-1 rounded-full text-xs font-bold border transition ${
                            pkg.isActive
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                              : 'bg-slate-100 border-slate-300 text-slate-500'
                          }`}
                        >
                          {pkg.isActive ? 'Aktif' : 'Nonaktif'}
                        </button>
                      </div>

                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500">Token Masuk Siswa:</span>
                        <span className="font-mono font-black text-base tracking-widest text-indigo-700">
                          {pkg.token}
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                          <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                          Anti-Curang (Tab Baru):
                        </span>
                        <select
                          value={pkg.antiCheatLimit ?? DEFAULT_ANTI_CHEAT_LIMIT}
                          onChange={(e) => handleUpdatePackageAntiCheat(pkg, e.target.value)}
                          className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
                        >
                          <option value={3}>3x -&gt; Auto-Selesai</option>
                          <option value={5}>5x -&gt; Auto-Selesai</option>
                          <option value={0}>Catat Saja</option>
                          <option value={-1}>Nonaktif</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => {
                          setAdminPkgId(pkg.id);
                          setTeacherTab('QUESTIONS');
                        }}
                        className="flex-1 py-2 px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center gap-1.5"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Kelola Soal
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicatePackage(pkg)}
                        className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5"
                      >
                        <Copy className="w-3.5 h-3.5" /> Duplikasi
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ type: 'PACKAGE', id: pkg.id, label: pkg.title })}
                        className="py-2 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs flex items-center gap-1"
                        title="Hapus Paket"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ================= TAB 2: BANK SOAL & WACANA ================= */}
        {teacherTab === 'QUESTIONS' && (
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="text-xs font-bold uppercase text-slate-500">Paket:</label>
                <select
                  value={adminPkgId}
                  onChange={(e) => setAdminPkgId(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl border-2 border-slate-200 font-bold text-sm bg-white outline-none focus:border-indigo-500"
                >
                  {packages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.token})
                    </option>
                  ))}
                </select>
                <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setQuestionSubTab('LIST')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                      questionSubTab === 'LIST' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                    }`}
                  >
                    Butir Soal ({adminQuestions.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuestionSubTab('STIMULI')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                      questionSubTab === 'STIMULI' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                    }`}
                  >
                    Wacana ({adminStimuli.length})
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {questionSubTab === 'LIST' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setCsvImportError('');
                        setShowImportCsvModal(true);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 font-bold text-xs flex items-center gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5" /> Import CSV
                    </button>
                    <button
                      type="button"
                      onClick={openNewQuestionModal}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-sm"
                    >
                      <Plus className="w-4 h-4" /> Tambah Soal Baru
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={openNewStimulusModal}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-sm"
                  >
                    <Plus className="w-4 h-4" /> Tambah Wacana Baru
                  </button>
                )}
              </div>
            </div>

            {questionSubTab === 'LIST' ? (
              <div className="space-y-3">
                {adminQuestions.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-400">
                    Belum ada soal di paket ini. Klik <b>Tambah Soal Baru</b> atau <b>Import CSV</b>.
                  </div>
                ) : (
                  adminQuestions.map((q, idx) => {
                    const stim = q.stimulusId ? stimuli.find((st) => st.id === q.stimulusId) : null;
                    return (
                      <div key={q.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-2.5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-black text-xs">
                              #{idx + 1}
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-bold text-xs">
                              {QUESTION_TYPE_LABELS[q.type]}
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 font-bold text-xs">
                              {q.topic}
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 font-bold text-xs">
                              Bobot: {q.weight}
                            </span>
                            {stim && (
                              <span className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 font-bold text-xs">
                                Wacana: {stim.title}
                              </span>
                            )}
                          </div>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditQuestionModal(q)}
                              className="p-2 rounded-lg bg-slate-100 hover:bg-indigo-100 text-slate-700 hover:text-indigo-700"
                              title="Edit soal"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  type: 'QUESTION',
                                  id: q.id,
                                  label: `Soal #${idx + 1}: ${q.questionText.slice(0, 40)}...`,
                                })
                              }
                              className="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700"
                              title="Hapus soal"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        <p className="text-sm sm:text-base font-semibold text-slate-900 whitespace-pre-line">
                          {q.questionText}
                        </p>
                        <p className="text-xs text-emerald-700 font-bold bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2">
                          Kunci: {renderStudentAnswerSummary(q, q.correctAnswer)}
                        </p>
                      </div>
                    );
                  })
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {adminStimuli.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-400">
                    Belum ada wacana bacaan atau tabel data di paket ini.
                  </div>
                ) : (
                  adminStimuli.map((st) => {
                    const linkedCount = questions.filter((q) => q.stimulusId === st.id).length;
                    return (
                      <div key={st.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-extrabold text-slate-900">{st.title}</h3>
                            <p className="text-xs text-sky-700 font-bold">Dipakai pada {linkedCount} soal</p>
                          </div>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditStimulusModal(st)}
                              className="p-2 rounded-lg bg-slate-100 hover:bg-indigo-100 text-slate-700"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget({ type: 'STIMULUS', id: st.id, label: st.title })}
                              className="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        <p className="text-sm text-slate-700 whitespace-pre-line">{st.content}</p>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 3: REKAP NILAI SISWA (PER KELAS & RAPI) ================= */}
        {teacherTab === 'RESULTS' &&
          (() => {
            const groupedClassEntries = Array.from(
              new Set(pkgSessions.map((s) => s.studentClass || 'Tanpa Kelas'))
            )
              .sort((a, b) => a.localeCompare(b, 'id'))
              .map((cls) => ({
                className: cls,
                rows: pkgSessions
                  .filter((s) => (s.studentClass || 'Tanpa Kelas') === cls)
                  .sort((a, b) => (Number(b.scoreTotal) || 0) - (Number(a.scoreTotal) || 0)),
              }));

            const renderResultTable = (rows) => (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                      <th className="py-3.5 px-4 text-center w-14">No</th>
                      <th className="py-3.5 px-4 min-w-[200px]">Nama Siswa</th>
                      <th className="py-3.5 px-4 text-center w-24">Kelas</th>
                      <th className="py-3.5 px-4 text-center whitespace-nowrap">Tgl Lahir</th>
                      <th className="py-3.5 px-4 text-center whitespace-nowrap">Waktu Selesai</th>
                      <th className="py-3.5 px-4 text-center w-24">Nilai</th>
                      <th className="py-3.5 px-4 text-center whitespace-nowrap">Pengawasan</th>
                      <th className="py-3.5 px-4 text-center whitespace-nowrap">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="p-8 text-center text-slate-400">
                          Belum ada data peserta untuk filter ini.
                        </td>
                      </tr>
                    ) : (
                      rows
                        .slice()
                        .sort((a, b) => (Number(b.scoreTotal) || 0) - (Number(a.scoreTotal) || 0))
                        .map((s, idx) => {
                          const score = Number(s.scoreTotal) || 0;
                          const vCount = Number(s.violations) || 0;
                          const copyCount = Number(s.copyAttempts) || 0;
                          return (
                            <tr key={s.id || `${s.studentName}-${idx}`} className="hover:bg-slate-50/80 transition">
                              <td className="py-3.5 px-4 text-center font-bold text-slate-500">{idx + 1}</td>
                              <td className="py-3.5 px-4 font-bold text-slate-900">{s.studentName}</td>
                              <td className="py-3.5 px-4 text-center">
                                <span className="inline-block px-2.5 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 font-bold text-xs border border-indigo-100">
                                  {s.studentClass}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-center text-slate-500 whitespace-nowrap">
                                {s.birthDate || '-'}
                              </td>
                              <td className="py-3.5 px-4 text-center text-xs font-mono text-slate-500 whitespace-nowrap">
                                {s.finishedAt || '-'}
                              </td>
                              <td className="py-3.5 px-4 text-center font-black text-base text-indigo-700">
                                {score}
                              </td>
                              <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                {vCount > 0 || s.autoSubmittedByCheat ? (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedLogSession(s)}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border transition ${
                                      s.autoSubmittedByCheat
                                        ? 'bg-rose-100 border-rose-300 text-rose-800 hover:bg-rose-200'
                                        : 'bg-amber-100 border-amber-300 text-amber-800 hover:bg-amber-200'
                                    }`}
                                    title="Klik untuk melihat jam dan alasan pelanggaran"
                                  >
                                    <AlertTriangle className="w-3.5 h-3.5" />
                                    {s.autoSubmittedByCheat ? `Auto-Submit (${vCount}x)` : `${vCount}x Keluar Tab`}
                                  </button>
                                ) : copyCount > 0 ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                                    Salin/Klik Kanan ({copyCount}x)
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    <CheckCircle2 className="w-3.5 h-3.5" /> Aman
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                <span
                                  className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                                    score >= 75
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : score >= 55
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-rose-100 text-rose-800'
                                  }`}
                                >
                                  {score >= 75 ? 'Tuntas' : score >= 55 ? 'Cukup' : 'Pendalaman'}
                                </span>
                              </td>
                            </tr>
                          );
                        })
                    )}
                  </tbody>
                </table>
              </div>
            );

            return (
              <div className="space-y-4">
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                      <label className="text-xs font-bold uppercase text-slate-500">Paket:</label>
                      <select
                        value={adminPkgId}
                        onChange={(e) => {
                          setAdminPkgId(e.target.value);
                          setResultClassFilter('ALL');
                        }}
                        className="px-3.5 py-2.5 rounded-xl border-2 border-slate-200 font-bold text-sm text-slate-800 bg-white outline-none focus:border-indigo-500"
                      >
                        {packages.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title} ({p.token})
                          </option>
                        ))}
                      </select>
                      {lastLiveRefreshAt && supabaseConfig.connected && (
                        <span className="text-[11px] font-mono text-slate-500">
                          Update terakhir: {lastLiveRefreshAt}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {supabaseConfig.connected && (
                        <>
                          <button
                            type="button"
                            onClick={() => setAutoRefreshLive((prev) => !prev)}
                            className={`px-3 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 border transition ${
                              autoRefreshLive
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                : 'bg-slate-50 border-slate-200 text-slate-600'
                            }`}
                            title="Otomatis menyegarkan nilai siswa setiap 10 detik"
                          >
                            <span
                              className={`w-2 h-2 rounded-full ${
                                autoRefreshLive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                              }`}
                            />
                            Live 10d: {autoRefreshLive ? 'ON' : 'OFF'}
                          </button>
                          <button
                            type="button"
                            onClick={() => refreshSessionsFromSupabase(supabaseConfig, false)}
                            className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center gap-1.5"
                          >
                            <RefreshCw className="w-3.5 h-3.5" /> Muat Terbaru
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={handleExportResultsExcel}
                        className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm"
                      >
                        <FileSpreadsheet className="w-4 h-4" />
                        Download Excel (.xls)
                      </button>
                      <button
                        type="button"
                        onClick={handleExportResultsCsv}
                        className="px-3.5 py-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 font-bold text-xs flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        CSV (Sheets)
                      </button>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setResultClassFilter('ALL')}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                          resultClassFilter === 'ALL'
                            ? 'bg-slate-900 text-white shadow-sm'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        Semua Kelas
                      </button>
                      {availableClasses.map((cls) => {
                        const summary = classSummaries.find((cs) => cs.className === cls);
                        const active = resultClassFilter === cls;
                        return (
                          <button
                            key={cls}
                            type="button"
                            onClick={() => setResultClassFilter(cls)}
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                              active
                                ? 'bg-indigo-600 text-white shadow-sm'
                                : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                            }`}
                          >
                            Kelas {cls} ({summary?.count || 0})
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {resultClassFilter === 'ALL' && (
                        <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
                          <button
                            type="button"
                            onClick={() => setResultViewMode('GROUPED')}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition ${
                              resultViewMode === 'GROUPED' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                            }`}
                          >
                            <Layers className="w-3.5 h-3.5" /> Per Kelas
                          </button>
                          <button
                            type="button"
                            onClick={() => setResultViewMode('FLAT')}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition ${
                              resultViewMode === 'FLAT' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                            }`}
                          >
                            <List className="w-3.5 h-3.5" /> Gabungan
                          </button>
                        </div>
                      )}

                      <div className="relative flex-1 sm:flex-none">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={resultSearch}
                          onChange={(e) => setResultSearch(e.target.value)}
                          placeholder="Cari nama siswa..."
                          className="w-full sm:w-52 pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs font-medium outline-none focus:border-indigo-500"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {classSummaries.map((cs) => {
                    const isSelected = resultClassFilter === cs.className;
                    return (
                      <button
                        key={cs.className}
                        type="button"
                        onClick={() => setResultClassFilter(isSelected ? 'ALL' : cs.className)}
                        className={`text-left p-4 rounded-2xl border-2 transition shadow-sm ${
                          isSelected
                            ? 'bg-indigo-50 border-indigo-500'
                            : 'bg-white border-slate-200 hover:border-indigo-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold text-slate-900 text-sm">Kelas {cs.className}</span>
                          {cs.flaggedCount > 0 ? (
                            <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">
                              {cs.flaggedCount} Catatan
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                              Aman
                            </span>
                          )}
                        </div>
                        <div className="mt-2 flex items-baseline justify-between">
                          <div>
                            <p className="text-[11px] text-slate-500">Rata-rata</p>
                            <p className="text-2xl font-black text-indigo-700">{cs.count > 0 ? cs.avg : '-'}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-[11px] text-slate-500">{cs.count} Siswa</p>
                            <p className="text-xs font-bold text-slate-700">
                              Tertinggi: {cs.count > 0 ? cs.maxScore : '-'}
                            </p>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {resultClassFilter === 'ALL' && resultViewMode === 'GROUPED' ? (
                  groupedClassEntries.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-400 shadow-sm">
                      Belum ada data peserta untuk filter ini.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {groupedClassEntries.map((group) => {
                        const avgGroup = (
                          group.rows.reduce((acc, s) => acc + (Number(s.scoreTotal) || 0), 0) / group.rows.length
                        ).toFixed(1);
                        return (
                          <div
                            key={group.className}
                            className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
                          >
                            <div className="px-5 py-3.5 bg-gradient-to-r from-slate-800 to-indigo-900 text-white flex flex-wrap items-center justify-between gap-2">
                              <h3 className="font-extrabold text-sm sm:text-base">
                                Rekap Nilai Kelas {group.className}
                              </h3>
                              <span className="text-xs font-bold bg-white/15 px-3 py-1 rounded-full">
                                {group.rows.length} Peserta • Rata-rata: {avgGroup}
                              </span>
                            </div>
                            {renderResultTable(group.rows)}
                          </div>
                        );
                      })}
                    </div>
                  )
                ) : (
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    {resultClassFilter !== 'ALL' && (
                      <div className="px-5 py-3.5 bg-gradient-to-r from-slate-800 to-indigo-900 text-white flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-extrabold text-sm sm:text-base">
                          Rekap Nilai Kelas {resultClassFilter}
                        </h3>
                        <span className="text-xs font-bold bg-white/15 px-3 py-1 rounded-full">
                          {pkgSessions.length} Peserta
                        </span>
                      </div>
                    )}
                    {renderResultTable(pkgSessions)}
                  </div>
                )}
              </div>
            );
          })()}

        {/* ================= TAB 4: ANALISIS BUTIR SOAL (CTT) ================= */}
        {teacherTab === 'ANALYSIS' && (
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <label className="text-xs font-bold uppercase text-slate-500">Paket:</label>
                <select
                  value={adminPkgId}
                  onChange={(e) => setAdminPkgId(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl border-2 border-slate-200 font-bold text-sm bg-white outline-none focus:border-indigo-500"
                >
                  {packages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.token})
                    </option>
                  ))}
                </select>
              </div>
              <span className="text-xs font-bold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-xl">
                Basis Data: {analysisData.totalParticipants} Peserta
              </span>
            </div>

            {/* Pemetaan Ketuntasan Topik */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
              <h3 className="font-extrabold text-slate-900 text-base">Pemetaan Ketuntasan per Topik / Materi</h3>
              {analysisData.topicSummary.length === 0 ? (
                <p className="text-sm text-slate-400">Belum ada butir soal untuk dianalisis.</p>
              ) : (
                <div className="space-y-3">
                  {analysisData.topicSummary.map((t) => {
                    const barColor =
                      t.masteryPct >= 75 ? 'bg-emerald-500' : t.masteryPct >= 55 ? 'bg-amber-500' : 'bg-rose-500';
                    const badge =
                      t.masteryPct >= 75 ? 'Tuntas' : t.masteryPct >= 55 ? 'Cukup' : 'Perlu Pendalaman';
                    return (
                      <div key={t.topic} className="space-y-1">
                        <div className="flex items-center justify-between text-xs sm:text-sm">
                          <span className="font-bold text-slate-800">
                            {t.topic} <span className="text-slate-400 font-normal">({t.count} soal)</span>
                          </span>
                          <span className="font-extrabold text-slate-700">
                            {t.masteryPct}% • {badge}
                          </span>
                        </div>
                        <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className={`h-full ${barColor} rounded-full transition-all`} style={{ width: `${t.masteryPct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Detail Analisis Per Butir */}
            <div className="space-y-3">
              {analysisData.items.map((it) => {
                const pLabel = it.P < 0.3 ? 'Sukar' : it.P <= 0.7 ? 'Sedang' : 'Mudah';
                const pColor =
                  it.P < 0.3
                    ? 'bg-rose-100 text-rose-800'
                    : it.P <= 0.7
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-sky-100 text-sky-800';
                const dLabel =
                  it.D === null
                    ? '-'
                    : it.D >= 0.4
                    ? 'Sangat Baik'
                    : it.D >= 0.3
                    ? 'Baik'
                    : it.D >= 0.2
                    ? 'Cukup'
                    : 'Perlu Revisi';
                return (
                  <div key={it.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-extrabold text-slate-900 text-sm">
                          No. {it.number} • {it.topic}{' '}
                          <span className="text-xs font-semibold text-slate-500">({QUESTION_TYPE_LABELS[it.type]})</span>
                        </p>
                        <p className="text-xs sm:text-sm text-slate-600 mt-0.5 line-clamp-2">{it.questionText}</p>
                      </div>
                      <div className="flex flex-wrap gap-1.5 text-xs font-bold">
                        <span className={`px-2.5 py-1 rounded-xl ${pColor}`}>
                          Kesukaran (P): {it.P.toFixed(2)} ({pLabel})
                        </span>
                        <span className="px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-800">
                          Daya Beda (D): {it.D === null ? '-' : it.D.toFixed(2)} ({dLabel})
                        </span>
                      </div>
                    </div>

                    {it.distractors && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100">
                        {it.distractors.map((d) => (
                          <div
                            key={d.id}
                            className={`p-2.5 rounded-xl border text-xs ${
                              d.isKey
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                : d.pct < 5
                                ? 'bg-amber-50 border-amber-200 text-amber-900'
                                : 'bg-slate-50 border-slate-200 text-slate-700'
                            }`}
                          >
                            <p className="font-extrabold">
                              Opsi {d.id} {d.isKey ? '(Kunci)' : ''}
                            </p>
                            <p className="font-mono font-bold mt-0.5">
                              {d.pct}% ({d.count} siswa)
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ================= TAB 5: CLOUD SUPABASE ================= */}
        {teacherTab === 'CLOUD' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                      supabaseConfig.connected ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {supabaseConfig.connected ? <Cloud className="w-6 h-6" /> : <CloudOff className="w-6 h-6" />}
                  </div>
                  <div>
                    <h2 className="font-extrabold text-slate-900 text-lg">Pengaturan Cloud Supabase</h2>
                    <p className="text-xs text-slate-500">
                      Status:{' '}
                      <b className={supabaseConfig.connected ? 'text-emerald-700' : 'text-slate-600'}>
                        {supabaseConfig.connected ? 'Terhubung ke Cloud' : 'Mode Penyimpanan Lokal'}
                      </b>
                    </p>
                  </div>
                </div>
              </div>

              <form onSubmit={handleTestAndSaveSupabase} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5">Project URL Supabase</label>
                  <input
                    type="text"
                    value={cloudForm.url}
                    onChange={(e) => setCloudForm({ ...cloudForm, url: e.target.value })}
                    placeholder="https://xxxxxxxxxxxx.supabase.co"
                    className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 focus:border-indigo-500 outline-none text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5">
                    API Key (Publishable Key / Anon Key)
                  </label>
                  <div className="relative">
                    <input
                      type={showCloudKey ? 'text' : 'password'}
                      value={cloudForm.anonKey}
                      onChange={(e) => setCloudForm({ ...cloudForm, anonKey: e.target.value })}
                      placeholder="sb_publishable_... atau eyJhbGci..."
                      className="w-full px-4 py-3 pr-11 rounded-xl border-2 border-slate-200 focus:border-indigo-500 outline-none text-sm font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCloudKey((s) => !s)}
                      className="p-2 text-slate-400 hover:text-slate-700 absolute right-1.5 top-1/2 -translate-y-1/2"
                    >
                      {showCloudKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {supabaseConfig.errorMsg && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{supabaseConfig.errorMsg}</span>
                  </div>
                )}

                <div className="flex flex-wrap gap-2.5 pt-1">
                  <button
                    type="submit"
                    disabled={supabaseConfig.syncing}
                    className="px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm flex items-center gap-2 disabled:opacity-60"
                  >
                    <KeyRound className="w-4 h-4" />
                    Uji &amp; Simpan Koneksi
                  </button>
                  <button
                    type="button"
                    disabled={supabaseConfig.syncing}
                    onClick={handlePushAllToSupabase}
                    className="px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs sm:text-sm flex items-center gap-2 disabled:opacity-60"
                  >
                    <Upload className="w-4 h-4" />
                    Unggah Semua Data ke Cloud
                  </button>
                  <button
                    type="button"
                    disabled={supabaseConfig.syncing}
                    onClick={() => pullAllFromSupabase(cloudForm, false)}
                    className="px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm flex items-center gap-2 disabled:opacity-60"
                  >
                    <Download className="w-4 h-4" />
                    Muat dari Cloud
                  </button>
                </div>
              </form>
            </div>

            <div className="lg:col-span-5 bg-indigo-50 border border-indigo-200 rounded-3xl p-6 space-y-3 text-sm text-indigo-950">
              <div className="flex items-center gap-2 font-extrabold text-indigo-900">
                <HelpCircle className="w-5 h-5" />
                <span>Catatan Koneksi 200 Chromebook</span>
              </div>
              <p className="text-xs leading-relaxed">
                Agar seluruh Chromebook siswa otomatis terhubung dan mengirimkan nilai secara <b>real-time</b> tanpa
                perlu mengisi URL dan API Key di tiap perangkat siswa:
              </p>
              <ol className="list-decimal list-inside text-xs space-y-1.5 leading-relaxed">
                <li>
                  Buka file <b>src/App.jsx</b> di repositori GitHub sekolah.
                </li>
                <li>
                  Isi konstanta <b>DEFAULT_SUPABASE_URL</b> dan <b>DEFAULT_SUPABASE_ANON_KEY</b> di bagian atas kode.
                </li>
                <li>
                  Klik <b>Commit changes</b> lalu tunggu sekitar 1 menit sampai Vercel selesai memperbarui.
                </li>
              </ol>
              <p className="text-xs text-indigo-800 pt-2 border-t border-indigo-200">
                Tip aman: Saat membuka Portal Guru dari perangkat baru, klik <b>Muat dari Cloud</b> terlebih dahulu
                sebelum menekan tombol unggah.
              </p>
            </div>
          </div>
        )}
      </main>

      {/* ================= MODAL BUAT PAKET BARU ================= */}
      {showNewPkgModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900">Buat Paket Soal Baru</h3>
              <button type="button" onClick={() => setShowNewPkgModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreatePackage} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Judul Paket Simulasi</label>
                <input
                  type="text"
                  value={newPkgForm.title}
                  onChange={(e) => setNewPkgForm({ ...newPkgForm, title: e.target.value })}
                  placeholder="Contoh: Simulasi TKA Matematika — Paket 2"
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 text-sm font-semibold"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Mata Pelajaran</label>
                  <select
                    value={newPkgForm.subject}
                    onChange={(e) => setNewPkgForm({ ...newPkgForm, subject: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 text-sm bg-white font-semibold"
                  >
                    <option value="Matematika">Matematika</option>
                    <option value="Bahasa Indonesia">Bahasa Indonesia</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Durasi (Menit)</label>
                  <input
                    type="number"
                    min={5}
                    max={180}
                    value={newPkgForm.durationMinutes}
                    onChange={(e) => setNewPkgForm({ ...newPkgForm, durationMinutes: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 text-sm font-semibold"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Token Ujian (Kosongkan untuk otomatis)
                </label>
                <input
                  type="text"
                  value={newPkgForm.token}
                  onChange={(e) => setNewPkgForm({ ...newPkgForm, token: e.target.value.toUpperCase() })}
                  placeholder="Contoh: MTK6SD2"
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 text-sm font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Pengawasan Anti-Curang (Deteksi Buka Tab Baru)
                </label>
                <select
                  value={newPkgForm.antiCheatLimit}
                  onChange={(e) => setNewPkgForm({ ...newPkgForm, antiCheatLimit: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 text-sm bg-white font-semibold"
                >
                  <option value={3}>Ketat: 3x Keluar Tab -&gt; Otomatis Selesai</option>
                  <option value={5}>Sedang: 5x Keluar Tab -&gt; Otomatis Selesai</option>
                  <option value={0}>Catat Saja (Tidak Mengakhiri Ujian)</option>
                  <option value={-1}>Nonaktifkan Deteksi</option>
                </select>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewPkgModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold text-sm text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm"
                >
                  Simpan Paket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL TAMBAH / EDIT SOAL ================= */}
      {showQuestionModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900">
                {editingQuestionId ? 'Edit Butir Soal' : 'Tambah Butir Soal Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setShowQuestionModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveQuestion} className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Tipe Soal</label>
                  <select
                    value={questionForm.type}
                    onChange={(e) => handleChangeQuestionType(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                  >
                    <option value="PG">Pilihan Ganda</option>
                    <option value="PGK">PG Kompleks</option>
                    <option value="BS">Benar / Salah</option>
                    <option value="MATCH">Menjodohkan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Topik / Materi</label>
                  <input
                    type="text"
                    value={questionForm.topic}
                    onChange={(e) => setQuestionForm({ ...questionForm, topic: e.target.value })}
                    placeholder="Contoh: Pecahan"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Kesulitan</label>
                  <select
                    value={questionForm.difficulty}
                    onChange={(e) => setQuestionForm({ ...questionForm, difficulty: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                  >
                    <option value="Mudah">Mudah</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Sulit">Sulit</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Bobot</label>
                  <input
                    type="number"
                    min={0.5}
                    step={0.5}
                    value={questionForm.weight}
                    onChange={(e) => setQuestionForm({ ...questionForm, weight: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Tautkan Wacana (Opsional)</label>
                  <select
                    value={questionForm.stimulusId}
                    onChange={(e) => setQuestionForm({ ...questionForm, stimulusId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                  >
                    <option value="">-- Tanpa Wacana --</option>
                    {adminStimuli.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">URL Gambar Soal (Opsional)</label>
                  <input
                    type="text"
                    value={questionForm.mediaUrl}
                    onChange={(e) => setQuestionForm({ ...questionForm, mediaUrl: e.target.value })}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Teks Pertanyaan</label>
                <textarea
                  rows={3}
                  value={questionForm.questionText}
                  onChange={(e) => setQuestionForm({ ...questionForm, questionText: e.target.value })}
                  placeholder="Tuliskan pertanyaan di sini..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium"
                />
              </div>

              {/* Opsi & Kunci sesuai Tipe */}
              {questionForm.type === 'PG' && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-slate-600">Pilihan Jawaban &amp; Pilih Kunci Benar:</p>
                  {questionForm.options.map((opt, idx) => (
                    <div key={opt.id} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="pgKey"
                        checked={questionForm.correctAnswer === opt.id}
                        onChange={() => setQuestionForm({ ...questionForm, correctAnswer: opt.id })}
                        className="w-4 h-4 accent-emerald-600"
                      />
                      <span className="font-bold text-xs w-5">{opt.id}.</span>
                      <input
                        type="text"
                        value={opt.text}
                        onChange={(e) => {
                          const next = questionForm.options.slice();
                          next[idx] = { ...opt, text: e.target.value };
                          setQuestionForm({ ...questionForm, options: next });
                        }}
                        placeholder={`Isi opsi ${opt.id}`}
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                      />
                    </div>
                  ))}
                </div>
              )}

              {questionForm.type === 'PGK' && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-slate-600">Pilihan Jawaban &amp; Centang Semua Kunci Benar:</p>
                  {questionForm.options.map((opt, idx) => {
                    const checked = Array.isArray(questionForm.correctAnswer)
                      ? questionForm.correctAnswer.includes(opt.id)
                      : false;
                    return (
                      <div key={opt.id} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const prevArr = Array.isArray(questionForm.correctAnswer) ? questionForm.correctAnswer : [];
                            const nextKeys = checked ? prevArr.filter((k) => k !== opt.id) : [...prevArr, opt.id];
                            setQuestionForm({ ...questionForm, correctAnswer: nextKeys });
                          }}
                          className="w-4 h-4 accent-emerald-600"
                        />
                        <input
                          type="text"
                          value={opt.text}
                          onChange={(e) => {
                            const next = questionForm.options.slice();
                            next[idx] = { ...opt, text: e.target.value };
                            setQuestionForm({ ...questionForm, options: next });
                          }}
                          placeholder={`Pernyataan / opsi ${idx + 1}`}
                          className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              {questionForm.type === 'BS' && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-slate-600">Daftar Pernyataan &amp; Kunci (Benar/Salah):</p>
                  {questionForm.options.map((st, idx) => (
                    <div key={st.id} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={st.text}
                        onChange={(e) => {
                          const next = questionForm.options.slice();
                          next[idx] = { ...st, text: e.target.value };
                          setQuestionForm({ ...questionForm, options: next });
                        }}
                        placeholder={`Pernyataan ${idx + 1}`}
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                      />
                      <select
                        value={questionForm.correctAnswer?.[st.id] ? 'true' : 'false'}
                        onChange={(e) =>
                          setQuestionForm({
                            ...questionForm,
                            correctAnswer: {
                              ...questionForm.correctAnswer,
                              [st.id]: e.target.value === 'true',
                            },
                          })
                        }
                        className="px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                      >
                        <option value="true">Benar</option>
                        <option value="false">Salah</option>
                      </select>
                    </div>
                  ))}
                </div>
              )}

              {questionForm.type === 'MATCH' && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-slate-600">Pasangan Kiri, Kanan, dan Kunci Benar:</p>
                  {questionForm.options.left.map((lItem, idx) => (
                    <div key={lItem.id} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        value={lItem.text}
                        onChange={(e) => {
                          const nextLeft = questionForm.options.left.slice();
                          nextLeft[idx] = { ...lItem, text: e.target.value };
                          setQuestionForm({
                            ...questionForm,
                            options: { ...questionForm.options, left: nextLeft },
                          });
                        }}
                        placeholder={`Kiri ${idx + 1}`}
                        className="col-span-4 px-2.5 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                      <input
                        type="text"
                        value={questionForm.options.right[idx]?.text || ''}
                        onChange={(e) => {
                          const nextRight = questionForm.options.right.slice();
                          nextRight[idx] = { ...nextRight[idx], text: e.target.value };
                          setQuestionForm({
                            ...questionForm,
                            options: { ...questionForm.options, right: nextRight },
                          });
                        }}
                        placeholder={`Kanan ${idx + 1}`}
                        className="col-span-4 px-2.5 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                      <select
                        value={questionForm.correctAnswer?.[lItem.id] || 'R1'}
                        onChange={(e) =>
                          setQuestionForm({
                            ...questionForm,
                            correctAnswer: { ...questionForm.correctAnswer, [lItem.id]: e.target.value },
                          })
                        }
                        className="col-span-4 px-2 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                      >
                        {questionForm.options.right.map((r, rIdx) => (
                          <option key={r.id} value={r.id}>
                            Kunci: Kanan {rIdx + 1}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Pembahasan Soal (Opsional)</label>
                <textarea
                  rows={2}
                  value={questionForm.explanation}
                  onChange={(e) => setQuestionForm({ ...questionForm, explanation: e.target.value })}
                  placeholder="Jelaskan langkah penyelesaian..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowQuestionModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold text-sm text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm flex items-center justify-center gap-1.5"
                >
                  <Save className="w-4 h-4" /> Simpan Soal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL TAMBAH / EDIT WACANA ================= */}
      {showStimulusModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900">
                {editingStimulusId ? 'Edit Wacana / Stimulus' : 'Tambah Wacana Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setShowStimulusModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveStimulus} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Judul Wacana</label>
                <input
                  type="text"
                  value={stimulusForm.title}
                  onChange={(e) => setStimulusForm({ ...stimulusForm, title: e.target.value })}
                  placeholder="Contoh: Bacaan Hemat Energi"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Isi Bacaan / Data</label>
                <textarea
                  rows={5}
                  value={stimulusForm.content}
                  onChange={(e) => setStimulusForm({ ...stimulusForm, content: e.target.value })}
                  placeholder="Tempelkan teks bacaan atau data tabel di sini..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">URL Gambar (Opsional)</label>
                <input
                  type="text"
                  value={stimulusForm.mediaUrl}
                  onChange={(e) => setStimulusForm({ ...stimulusForm, mediaUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs"
                />
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowStimulusModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold text-sm text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm"
                >
                  Simpan Wacana
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL IMPORT CSV ================= */}
      {showImportCsvModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900">Import Soal Massal (CSV)</h3>
              <button
                type="button"
                onClick={() => setShowImportCsvModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Tempel isi CSV (mendukung tipe <b>PG</b> dan <b>PGK</b> dengan pemisah kunci titik koma).
            </p>
            <button
              type="button"
              onClick={handleDownloadCsvTemplate}
              className="px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Unduh Template CSV
            </button>
            <form onSubmit={handleImportCsvSubmit} className="space-y-3">
              <textarea
                rows={7}
                value={csvImportText}
                onChange={(e) => setCsvImportText(e.target.value)}
                placeholder="tipe,topik,kesulitan,bobot,pertanyaan,opsi_a,opsi_b,opsi_c,opsi_d,kunci,pembahasan"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-mono"
              />
              {csvImportError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-700">
                  {csvImportError}
                </div>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowImportCsvModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold text-sm text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm"
                >
                  Impor Sekarang
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL DETAIL LOG PELANGGARAN SISWA ================= */}
      {selectedLogSession && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base">Catatan Pengawasan Ujian</h3>
                  <p className="text-xs text-slate-500">
                    {selectedLogSession.studentName} • Kelas {selectedLogSession.studentClass}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLogSession(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                <p className="text-xl font-black text-amber-800">{Number(selectedLogSession.violations) || 0}x</p>
                <p className="text-[11px] font-semibold text-amber-900">Keluar Tab / Jendela</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xl font-black text-slate-800">{Number(selectedLogSession.copyAttempts) || 0}x</p>
                <p className="text-[11px] font-semibold text-slate-600">Salin / Klik Kanan</p>
              </div>
            </div>

            {selectedLogSession.autoSubmittedByCheat && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-800">
                Ujian ini diakhiri otomatis oleh sistem karena melewati batas peringatan keluar tab.
              </div>
            )}

            <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
              {Array.isArray(selectedLogSession.violationLogs) && selectedLogSession.violationLogs.length > 0 ? (
                selectedLogSession.violationLogs.map((log, idx) => (
                  <div
                    key={`${log.time}-${idx}`}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-start gap-2.5"
                  >
                    <span className="font-mono font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md shrink-0">
                      {log.time}
                    </span>
                    <span className="text-slate-700 font-medium">{log.reason}</span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400 text-center py-4">Tidak ada rincian waktu pelanggaran.</p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSelectedLogSession(null)}
              className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm"
            >
              Tutup Catatan
            </button>
          </div>
        </div>
      )}

      {/* ================= MODAL KONFIRMASI HAPUS ================= */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">Hapus Data Ini?</h3>
              <p className="text-xs text-slate-500 mt-1">{deleteTarget.label}</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold text-sm text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {renderToast()}
    </div>
  );
}

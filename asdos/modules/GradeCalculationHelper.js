/**
 * GradeCalculationHelper.js
 * Skala mutu baku A–E dengan batas kontinu anti-celah desimal & bobot fleksibel (total = 100%).
 */

export const DEFAULT_WEIGHTS = {
  func: 40,
  code: 25,
  ui: 20,
  doc: 15,
};

export const RUBRIC_META = [
  { key: 'func', label: 'Fungsionalitas & Fitur', short: 'Fungsionalitas' },
  { key: 'code', label: 'Struktur Kode & Arsitektur', short: 'Struktur Kode' },
  { key: 'ui', label: 'UI/UX & Penanganan Error', short: 'UI/UX & Error' },
  { key: 'doc', label: 'Dokumentasi, Git & Demo', short: 'Dok, Git & Demo' },
];

export const GRADE_SCALE = [
  { huruf: 'A', bobot: 4.00, range: '85 - 100', min: 85, predikat: 'Sangat Baik', tone: 'emerald', hex: '#059669', bg: '#ECFDF5', text: '#065F46' },
  { huruf: 'B', bobot: 3.00, range: '70 - 84', min: 70, predikat: 'Baik', tone: 'blue', hex: '#2563EB', bg: '#EFF6FF', text: '#1E40AF' },
  { huruf: 'C', bobot: 2.00, range: '55 - 69', min: 55, predikat: 'Cukup', tone: 'amber', hex: '#D97706', bg: '#FFFBEB', text: '#92400E' },
  { huruf: 'D', bobot: 1.00, range: '40 - 54', min: 40, predikat: 'Kurang', tone: 'orange', hex: '#EA580C', bg: '#FFF7ED', text: '#9A3412' },
  { huruf: 'E', bobot: 0.00, range: '0 - 39', min: 0, predikat: 'Gagal', tone: 'rose', hex: '#E11D48', bg: '#FFF1F2', text: '#9F1239' },
];

export function clampScore(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

export function normalizeWeights(weights) {
  const w = weights && typeof weights === 'object' ? weights : DEFAULT_WEIGHTS;
  return {
    func: Math.max(0, Math.min(100, Number(w.func) || 0)),
    code: Math.max(0, Math.min(100, Number(w.code) || 0)),
    ui: Math.max(0, Math.min(100, Number(w.ui) || 0)),
    doc: Math.max(0, Math.min(100, Number(w.doc) || 0)),
  };
}

export function getWeightTotal(weights) {
  const w = normalizeWeights(weights);
  return +(w.func + w.code + w.ui + w.doc).toFixed(2);
}

export function isWeightsValid(weights) {
  return Math.abs(getWeightTotal(weights) - 100) < 0.001;
}

export function calculateFinalScore(rubric, weights = DEFAULT_WEIGHTS) {
  const r = rubric || {};
  const w = normalizeWeights(weights);
  const f = clampScore(r.func ?? r.web ?? 0);
  const c = clampScore(r.code ?? r.mobile ?? 0);
  const u = clampScore(r.ui ?? r.visual ?? 0);
  const d = clampScore(r.doc ?? r.proyek ?? 0);
  const total = (f * w.func + c * w.code + u * w.ui + d * w.doc) / 100;
  return Number(total.toFixed(2));
}

/**
 * Konversi kontinu anti-celah desimal:
 * >= 85 -> A, >= 70 & < 85 -> B, >= 55 & < 70 -> C, >= 40 & < 55 -> D, < 40 -> E
 */
export function convertScoreToGrade(score) {
  const s = clampScore(score);
  if (s >= 85) return GRADE_SCALE[0];
  if (s >= 70) return GRADE_SCALE[1];
  if (s >= 55) return GRADE_SCALE[2];
  if (s >= 40) return GRADE_SCALE[3];
  return GRADE_SCALE[4];
}

export function evaluateStudent(student, weights = DEFAULT_WEIGHTS) {
  const nilaiAkhir = calculateFinalScore(student.rubric || student.nilai, weights);
  const grade = convertScoreToGrade(nilaiAkhir);
  return {
    nilaiAkhir,
    nilaiFormatted: nilaiAkhir.toFixed(2),
    huruf: grade.huruf,
    bobot: grade.bobot,
    bobotFormatted: grade.bobot.toFixed(2),
    predikat: grade.predikat,
    tone: grade.tone,
    hex: grade.hex,
  };
}

export function detectAngkatanFromNim(nim) {
  const s = String(nim || '').trim();
  if (s.startsWith('24')) return '2024';
  if (s.startsWith('25')) return '2025';
  if (s.startsWith('26')) return '2026';
  if (s.startsWith('23')) return '2024';
  return '2024';
}

export function angkatanBadgeClass(angkatan) {
  const a = String(angkatan || '');
  if (a === '2024') return 'badge-ang-2024';
  if (a === '2025') return 'badge-ang-2025';
  if (a === '2026') return 'badge-ang-2026';
  return 'badge-neutral';
}

export function gradeBadgeClass(huruf) {
  switch (String(huruf || '').toUpperCase()) {
    case 'A': return 'badge-grade-a';
    case 'B': return 'badge-grade-b';
    case 'C': return 'badge-grade-c';
    case 'D': return 'badge-grade-d';
    default: return 'badge-grade-e';
  }
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

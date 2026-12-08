// Milestone Freelancer pada lamaran (FRE-TOOL-17).
// Tiga level independen per lamaran; sekali dicatat tidak dapat diubah dari UI/API.
// Aman dipakai di browser maupun server (hanya konstanta dan fungsi murni).
//
// Catatan: berkas ini dibuat lebih dulu oleh 17b agar UI punya satu sumber label.
// 17a (SQL + API) melengkapinya di berkas yang SAMA dengan isValidMilestoneLevel,
// isValidMilestoneResult, normalizeMilestoneNote, dan konstanta pesan galat server.

export const MILESTONE_RESULT = { YA: 'ya', TIDAK: 'tidak' };

// `question` = pertanyaan verifikasi; `resultLabel` = label hasil khusus level itu.
export const MILESTONE_LEVELS = [
  {
    key: 'cv',
    label: 'CV',
    question: 'CV dipakai?',
    resultLabel: { ya: 'Dipakai', tidak: 'Tidak dipakai' },
  },
  {
    key: 'cp',
    label: 'CP',
    question: 'CP dipakai klien?',
    resultLabel: { ya: 'Dipakai klien', tidak: 'Tidak dipakai klien' },
  },
  {
    key: 'hire',
    label: 'Hire',
    question: 'Hire / ditolak?',
    resultLabel: { ya: 'Hire', tidak: 'Ditolak' },
  },
];

// Batas panjang catatan (sama dengan CHECK di tabel: <= 300 karakter).
export const MILESTONE_NOTE_MAX = 300;

export const milestoneLevel = (key) => MILESTONE_LEVELS.find((l) => l.key === key) || null;

export function milestoneResultLabel(levelKey, hasil) {
  const level = milestoneLevel(levelKey);
  return (level && level.resultLabel[hasil]) || hasil || '—';
}

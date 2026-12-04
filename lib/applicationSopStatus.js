// Status SOP pelamar (Tool Freelance Madael, FRE-TOOL-15).
//
// Satu-satunya tempat daftar status SOP didefinisikan. Aman dipakai di browser
// maupun server: hanya konstanta dan fungsi murni, tanpa akses database.
//
// !! DAFTAR INI DRAFT (asumsi A1) !!
// Isinya disalin dari brief penuh, BUKAN dari SOP §4. Cocokkan dengan SOP §4
// (nama, urutan, tahap, pemetaan) sebelum SQL migrasi FRE-TOOL-15a dijalankan,
// lalu ubah di sini saja. Database sengaja TANPA CHECK nilai pada
// `applications.status_sop` (hanya batas panjang), jadi mengubah daftar tidak
// butuh migrasi.
//
// `status_sop` berdiri terpisah dari `status` (5 nilai di lib/applicationStatus.js).
// `mapsTo` = nilai `status` yang diturunkan dari status SOP; penerapannya ada di
// FRE-TOOL-15b (route ubah status), bukan di file ini.

import { APPLICATION_STATUSES } from './applicationStatus.js';

// Tahap SOP, berurutan. Label deskriptif tahap belum ada di brief, jadi memakai
// nama netral "Tahap X" sampai dicocokkan dengan SOP §4.
export const SOP_STAGES = Object.freeze([
  Object.freeze({ key: 'C', label: 'Tahap C' }),
  Object.freeze({ key: 'D', label: 'Tahap D' }),
  Object.freeze({ key: 'E', label: 'Tahap E' }),
  Object.freeze({ key: 'F', label: 'Tahap F' }),
]);

// stage: kunci di SOP_STAGES, atau null untuk status di luar tahap (SOP "—").
// requiresReason: true untuk semua status yang dipetakan ke `Ditolak`, sama
// dengan aturan status pipeline yang sudah ada (normalizeReason).
export const SOP_STATUSES = Object.freeze(
  [
    { key: 'qualified', label: 'Qualified', stage: 'C', mapsTo: 'Review', requiresReason: false },
    { key: 'not_suitable', label: 'Not Suitable', stage: 'C', mapsTo: 'Ditolak', requiresReason: true },
    { key: 'shortcall', label: 'Shortcall', stage: 'D', mapsTo: 'Review', requiresReason: false },
    { key: 'submitted', label: 'Submitted', stage: 'E', mapsTo: 'Review', requiresReason: false },
    { key: 'shortlisted', label: 'Shortlisted', stage: 'E', mapsTo: 'Interview', requiresReason: false },
    { key: 'passed', label: 'Passed', stage: 'E', mapsTo: 'Interview', requiresReason: false },
    { key: 'offering', label: 'Offering', stage: 'E', mapsTo: 'Interview', requiresReason: false },
    { key: 'hired', label: 'Hired', stage: 'F', mapsTo: 'Diterima', requiresReason: false },
    { key: 'withdrawn', label: 'Withdrawn', stage: null, mapsTo: 'Ditolak', requiresReason: true },
    { key: 'rejected', label: 'Rejected', stage: null, mapsTo: 'Ditolak', requiresReason: true },
  ].map((s) => Object.freeze(s))
);

// Map (bukan objek biasa) supaya input seperti "__proto__" atau "constructor"
// tidak pernah dianggap status yang dikenal.
const BY_KEY = new Map(SOP_STATUSES.map((s) => [s.key, s]));

function find(key) {
  return typeof key === 'string' ? BY_KEY.get(key) || null : null;
}

// true hanya untuk key yang persis ada di SOP_STATUSES.
export function isValidSopStatus(key) {
  return find(key) !== null;
}

// Label tampilan; key tidak dikenal (termasuk null/kosong) -> null.
export function sopStatusLabel(key) {
  return find(key)?.label ?? null;
}

// Status pipeline (anggota APPLICATION_STATUSES) hasil pemetaan; key tidak dikenal -> null.
export function sopMapsToPipeline(key) {
  const mapped = find(key)?.mapsTo ?? null;
  return mapped !== null && APPLICATION_STATUSES.includes(mapped) ? mapped : null;
}

// Apakah perubahan ke status SOP ini wajib beralasan; key tidak dikenal -> false.
export function sopRequiresReason(key) {
  return find(key)?.requiresReason === true;
}

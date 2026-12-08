// Pelamar Saya (Freelancer) — konstanta + pembentuk respons. Aman dipakai di browser
// dan server (hanya konstanta dan fungsi murni).
//
// SATU-SATUNYA tempat bentuk respons ditentukan: route
// /api/freelancer/applicants memanggil petakanPelamarFreelancer, bukan mengirim
// baris database apa adanya. Kolom yang tidak ada di sini TIDAK PERNAH sampai ke
// Freelancer: answers, catatan, application_notes, interview_*, tags, cv_drive_id,
// cv_filename, pic_*, referral_code_input, status_history.
//
// Catatan `catatan`: lamaran umum (tanpa lowongan) menyimpan "posisi yang diminati"
// ke kolom `catatan` (app/api/apply/route.js; tidak ada kolom `posisi_minat` di
// tabel), padahal kolom itu juga dipakai catatan lama reviewer. Karena itu `catatan`
// TIDAK dibaca di sini; lamaran umum tampil sebagai "CV Umum".

import { APPLICATION_STATUSES } from '@/lib/applicationStatus';
import { isValidDriveFileId } from '@/lib/attendancePhotoUrl';
import { sopStatusLabel } from '@/lib/applicationSopStatus';

// Daftar kolom select. `cv_drive_id` hanya untuk menurunkan has_cv; `status_sop`
// hanya untuk menurunkan label status SOP (read-only). Nilai mentah keduanya
// dibuang oleh petakanPelamarFreelancer.
export const FREELANCER_APPLICANT_COLUMNS =
  'id, created_at, nama, email, telepon, status, status_sop, job_id, cv_drive_id, job_listings ( title )';

// Untuk opsi filter posisi.
export const FREELANCER_APPLICANT_JOB_COLUMNS = 'job_id, job_listings ( title )';

export const FREELANCER_APPLICANT_PAGE_SIZE_DEFAULT = 25;
export const FREELANCER_APPLICANT_JOB_OPTIONS_MAX = 200;

// Sortir yang diizinkan (whitelist). Nilai lain jatuh ke default, tidak pernah masuk
// ke query.
export const FREELANCER_APPLICANT_SORT_COLUMNS = ['created_at', 'nama', 'status'];
export const FREELANCER_APPLICANT_DEFAULT_SORT = 'created_at';
export const FREELANCER_APPLICANT_DEFAULT_DIR = { created_at: 'desc', nama: 'asc', status: 'asc' };

// Filter status yang diizinkan = 5 status pipeline repo.
export const FREELANCER_APPLICANT_STATUSES = APPLICATION_STATUSES;

export const POSISI_CV_UMUM = 'CV Umum';
export const POSISI_LOWONGAN_TIDAK_ADA = 'Lowongan tidak tersedia';

// Relasi many-to-one PostgREST berbentuk objek; antisipasi bentuk array.
function judulLowongan(row) {
  const rel = Array.isArray(row?.job_listings) ? row.job_listings[0] : row?.job_listings;
  const title = typeof rel?.title === 'string' ? rel.title.trim() : '';
  return title || null;
}

// Teks posisi untuk tampilan: judul lowongan; tanpa job_id = lamaran umum.
export function posisiPelamarFreelancer(row) {
  if (!row?.job_id) return POSISI_CV_UMUM;
  return judulLowongan(row) || POSISI_LOWONGAN_TIDAK_ADA;
}

// Status Candidate Profile untuk daftar (FRE-TOOL-16b): hanya ada/tidaknya dan
// tanggal unggah. `ringkasanCp` = { uploaded_at } bila CP ada, null/undefined bila
// belum ada. `ringkasanCp === false` = status CP gagal dimuat -> `cp: null` (UI
// menampilkan "belum bisa dimuat", bukan menebak Belum ada). Penunjuk Drive, nama
// file, dan id dokumen tidak pernah masuk ke sini.
export function petakanCpPelamar(ringkasanCp) {
  if (ringkasanCp === false) return null;
  return { ada: Boolean(ringkasanCp), uploaded_at: ringkasanCp?.uploaded_at ?? null };
}

// Baris `applications` (kolom FREELANCER_APPLICANT_COLUMNS) -> objek respons.
// Parameter kedua BUKAN untuk dipakai langsung sebagai callback `.map` (indeks akan
// terbaca sebagai ringkasan CP); panggil lewat fungsi pembungkus.
export function petakanPelamarFreelancer(row, ringkasanCp = null) {
  return {
    id: row.id,
    created_at: row.created_at,
    nama: row.nama,
    email: row.email,
    telepon: row.telepon ?? null,
    status: row.status,
    // Label status SOP (read-only). Kunci tidak dikenal / kosong -> null, dan
    // kunci mentahnya tidak pernah dikirim.
    status_sop_label: sopStatusLabel(row.status_sop),
    job_id: row.job_id ?? null,
    posisi: posisiPelamarFreelancer(row),
    has_cv: isValidDriveFileId(row.cv_drive_id),
    cp: petakanCpPelamar(ringkasanCp),
  };
}

// Baris { job_id, job_listings } -> [{ id, title }] unik, urut judul, maks. `max`.
// Baris tanpa job_id (lamaran umum) dilewati.
export function susunOpsiPosisi(rows, max = FREELANCER_APPLICANT_JOB_OPTIONS_MAX) {
  const seen = new Map();
  for (const row of rows || []) {
    if (!row?.job_id || seen.has(row.job_id)) continue;
    seen.set(row.job_id, judulLowongan(row) || POSISI_LOWONGAN_TIDAK_ADA);
  }
  return Array.from(seen, ([id, title]) => ({ id, title }))
    .sort((a, b) => a.title.localeCompare(b.title, 'id'))
    .slice(0, max);
}

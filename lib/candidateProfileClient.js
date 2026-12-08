// CLIENT — pembantu unggah/unduh Candidate Profile (CP) untuk UI Freelancer dan Tim
// Internal (FRE-TOOL-16b). Semua keputusan akses/validasi sebenarnya ada di server;
// pengecekan di sini hanya supaya pesan galat muncul cepat dan ramah.
import { UPLOAD_MAX_BYTES, PESAN_UKURAN_UPLOAD, readUploadJson } from '@/lib/uploadLimits';
import { CP_EKSTENSI, CP_LABEL_JENIS } from '@/lib/candidateProfileConfig';

const PESAN_JARINGAN = 'Koneksi bermasalah. Periksa internet kamu lalu coba lagi.';

// Tanggal unggah dalam WIB, format Indonesia (dipaksa WIB agar tidak bergeser mengikuti
// zona waktu perangkat).
export function formatTanggalCp(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

// Pemeriksaan ringan di klien. Mengembalikan pesan galat, atau null bila lolos.
// Jenis sebenarnya tetap diperiksa server dari ISI berkas.
export function validasiFileCp(file) {
  if (!file) return 'Pilih file Candidate Profile terlebih dahulu.';
  if (file.size === 0) return 'File kosong. Pilih file Candidate Profile yang benar.';
  if (file.size > UPLOAD_MAX_BYTES) return PESAN_UKURAN_UPLOAD;
  const ext = String(file.name || '').split('.').pop().toLowerCase();
  if (!CP_EKSTENSI.includes(ext)) return `File harus berformat ${CP_LABEL_JENIS}.`;
  return null;
}

// POST multipart ke route CP. Mengembalikan metadata CP dari server ({ has_cp, ... }).
// Melempar Error berpesan ramah; `error.status` berisi kode HTTP bila ada respons
// (supaya pemanggil bisa memuat ulang pada 404/409 atau pindah ke login pada 401).
export async function kirimBerkasCp(url, file) {
  const formData = new FormData();
  formData.append('file', file);

  let res;
  try {
    res = await fetch(url, { method: 'POST', body: formData });
  } catch {
    throw new Error(PESAN_JARINGAN);
  }
  try {
    const body = await readUploadJson(res, 'Gagal mengunggah Candidate Profile.');
    return body.cp ?? null;
  } catch (err) {
    err.status = res.status;
    throw err;
  }
}

// Nama file unduhan dari Content-Disposition (sudah dibersihkan server); bila tidak ada,
// nama cadangan.
function namaFileUnduhan(res, cadangan) {
  const header = res.headers.get('Content-Disposition') || '';
  const cocok = header.match(/filename="([^"]+)"/);
  const mentah = cocok?.[1] || cadangan;
  return mentah.replace(/[^a-zA-Z0-9._-]+/g, '_');
}

// Unduh berkas CP lewat fetch (bukan tautan langsung) supaya galat — mis. berkas hilang
// di Drive (404/415) — tampil sebagai pesan ramah, bukan JSON mentah di tab baru.
// Melempar Error berpesan ramah; `error.status` berisi kode HTTP bila ada respons.
export async function unduhBerkasCp(url, cadanganNama = 'Candidate_Profile') {
  let res;
  try {
    res = await fetch(url);
  } catch {
    throw new Error(PESAN_JARINGAN);
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const err = new Error(body?.error || 'Gagal mengunduh Candidate Profile.');
    err.status = res.status;
    throw err;
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = namaFileUnduhan(res, cadanganNama);
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
}

// Candidate Profile (CP) — konstanta dan fungsi murni yang aman dipakai di browser
// dan server (FRE-TOOL-16a/16b). Tanpa import server apa pun.

// Lamaran yang sudah ditutup keputusannya: Freelancer tidak boleh lagi mengubah CP.
// Tim Internal tetap boleh mengganti.
const STATUS_LAMARAN_TERKUNCI = ['Ditolak', 'Diterima'];

export function bolehUnggahCpFreelancer(statusLamaran) {
  return !STATUS_LAMARAN_TERKUNCI.includes(statusLamaran);
}

export function pesanCpTerkunci(statusLamaran) {
  return `Lamaran ini sudah berstatus ${statusLamaran}, jadi Candidate Profile tidak dapat diubah lagi. Hubungi Tim Internal Madael bila perlu.`;
}

// Atribut `accept` untuk <input type="file"> (hanya kenyamanan; server yang menentukan).
export const CP_ACCEPT = '.pdf,.jpg,.jpeg,.png';
export const CP_EKSTENSI = ['pdf', 'jpg', 'jpeg', 'png'];
export const CP_LABEL_JENIS = 'PDF, JPG, atau PNG';

// Teks peringatan penggantian (file lama tidak disimpan versinya, tidak bisa dibuka lagi).
export const CP_PESAN_GANTI =
  'File Candidate Profile yang lama tidak dapat dibuka lagi dari sistem setelah diganti.';

export const CP_LABEL_PENGUNGGAH = { freelancer: 'Freelancer', tim: 'Tim Internal' };

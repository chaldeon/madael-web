import { NextResponse } from 'next/server';
import { downloadFreelancerFileFromDrive, uploadFreelancerFileToDrive } from '@/lib/googleDrive';
import { isValidDriveFileId } from '@/lib/attendancePhotoUrl';
import {
  FREELANCER_CV_MIME,
  FREELANCER_CV_LABEL_JENIS,
  cvRefFromDriveId,
  driveIdFromCvRef,
} from '@/lib/freelancerAdminConfig';
import { periksaFileUpload, deteksiMimeDariIsi } from '@/lib/uploadServer';
import { UPLOAD_MAX_BYTES, UPLOAD_MAX_LABEL } from '@/lib/uploadLimits';
import { UUID_RE } from '@/lib/freelancerAdminServer';
import { ringkasGalat } from '@/lib/freelancerProfile';
import { bolehUnggahCpFreelancer, pesanCpTerkunci } from '@/lib/candidateProfileConfig';

// SERVER ONLY — Candidate Profile (CP) pelamar (FRE-TOOL-16a).
//
// CP = SATU berkas (PDF/JPG/PNG, maks 4MB) per lamaran, hasil kerja Freelancer PIC.
// Berkas ada di Google Drive (folder Freelancer PIC); tabel `candidate_profiles`
// hanya menyimpan penunjuk `drive:<id>` + metadata. Tabel hanya bisa diakses service
// role, jadi SEMUA pengecekan akses dilakukan route pemanggil sebelum fungsi di sini
// dipakai: Freelancer lewat lamaran miliknya (cariLamaranFreelancer), Tim Internal
// lewat requireJobPortalAccess + canAccessJob.
//
// Penunjuk Drive (`doc_ref`) tidak pernah dikirim ke browser.

export const PESAN_LAMARAN_TIDAK_ADA = 'Lamaran tidak ditemukan.';
export const PESAN_CP_TIDAK_ADA = 'Candidate Profile belum diunggah untuk lamaran ini.';
export const PESAN_TANPA_PIC = 'Tetapkan PIC Freelancer terlebih dahulu.';

// Aturan kunci status (bolehUnggahCpFreelancer, pesanCpTerkunci) ada di
// lib/candidateProfileConfig.js supaya UI memakai aturan yang sama; diekspor ulang
// di sini agar route yang sudah ada tidak berubah.
export { bolehUnggahCpFreelancer, pesanCpTerkunci };

// Lamaran milik Freelancer ini (id lamaran DAN pic_freelancer_id = Freelancer dari sesi).
// null untuk: tidak ada, milik Freelancer lain, tanpa PIC, atau id bukan UUID — semuanya
// dijawab sama oleh pemanggil (404) supaya keberadaan lamaran orang lain tidak bocor.
export async function cariLamaranFreelancer(admin, freelancerId, applicationId) {
  if (!UUID_RE.test(String(applicationId))) return null;
  const { data, error } = await admin
    .from('applications')
    .select('id, status, pic_freelancer_id')
    .eq('id', applicationId)
    .eq('pic_freelancer_id', freelancerId)
    .maybeSingle();
  if (error) {
    // 22P02 = id bukan format yang valid untuk kolom id
    if (error.code === '22P02') return null;
    throw error;
  }
  return data || null;
}

// Lamaran untuk sisi Tim Internal (scope Job Portal dicek pemanggil lewat job_id).
export async function cariLamaranInternal(admin, applicationId) {
  if (!UUID_RE.test(String(applicationId))) return null;
  const { data, error } = await admin
    .from('applications')
    .select('id, nama, job_id, status, pic_freelancer_id')
    .eq('id', applicationId)
    .maybeSingle();
  if (error) {
    if (error.code === '22P02') return null;
    throw error;
  }
  return data || null;
}

// Bentuk metadata untuk browser. `row` null = belum ada CP.
// uploaded_by: baris yang pengunggah Freelancer-nya kosong dianggap Tim (termasuk
// akun karyawan yang sudah dihapus: uploaded_by_employee_id jadi null).
function metaUntukBrowser(row) {
  if (!row) return { has_cp: false, file_name: null, uploaded_at: null, uploaded_by: null };
  return {
    has_cp: true,
    file_name: row.file_name ?? null,
    uploaded_at: row.uploaded_at ?? null,
    uploaded_by: row.uploaded_by_freelancer_id ? 'freelancer' : 'tim',
  };
}

const CP_META_COLUMNS = 'file_name, uploaded_at, uploaded_by_freelancer_id';

// Metadata CP sebuah lamaran. Melempar error database apa adanya.
export async function ambilMetaCp(admin, applicationId) {
  const { data, error } = await admin
    .from('candidate_profiles')
    .select(CP_META_COLUMNS)
    .eq('application_id', applicationId)
    .maybeSingle();
  if (error) throw error;
  return metaUntukBrowser(data);
}

// Ringkasan ada/tidaknya CP untuk banyak lamaran sekaligus (satu query untuk satu
// halaman daftar, bukan per baris). Return Map applicationId -> { uploaded_at }.
// Hanya tanggal unggah yang keluar: tanpa penunjuk Drive, nama file, atau id berkas.
// Melempar error database apa adanya; pemanggil memutuskan apakah galat ini fatal.
export async function ambilRingkasanCpBanyak(admin, applicationIds) {
  const ringkasan = new Map();
  const ids = (applicationIds || []).filter(Boolean);
  if (ids.length === 0) return ringkasan;
  const { data, error } = await admin
    .from('candidate_profiles')
    .select('application_id, uploaded_at')
    .in('application_id', ids);
  if (error) throw error;
  for (const row of data || []) {
    ringkasan.set(row.application_id, { uploaded_at: row.uploaded_at ?? null });
  }
  return ringkasan;
}

// Nama untuk tampilan/unduhan: dari nama berkas pengguna yang dibersihkan (hanya
// a-z A-Z 0-9 _ -), ekstensi SELALU dari hasil deteksi isi. Nama di Drive dibentuk
// terpisah dan tidak memakai nama dari pengguna.
function namaBerkasAman(namaAsal, ext) {
  const dasar = String(namaAsal || '')
    .replace(/\.[^.]*$/, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
  return `${dasar || 'CP'}.${ext}`;
}

// Simpan CP (unggah baru atau ganti).
//   application : { id, pic_freelancer_id } — SUDAH lolos pengecekan akses & status
//   file        : File dari formData
//   oleh        : { tipe: 'freelancer', freelancerId, freelancerCode }
//               | { tipe: 'tim', employeeId }
// Berkas selalu masuk ke folder Freelancer PIC (FL-ID saja, seperti CV/Agreement).
// File lama TIDAK dihapus dari Drive; hanya penunjuk yang berganti.
// Return { error, status } atau { cp, diganti }.
export async function simpanCp(admin, { application, file, oleh }) {
  if (!file || typeof file === 'string') return { error: 'File CP wajib diupload.', status: 400 };

  const cek = await periksaFileUpload(file, {
    mimeAllowed: FREELANCER_CV_MIME,
    maksBytes: UPLOAD_MAX_BYTES,
    labelJenis: FREELANCER_CV_LABEL_JENIS,
    labelUkuran: UPLOAD_MAX_LABEL,
    nama: 'file CP',
  });
  if (cek.error) return { error: cek.error, status: 400 };

  let kodeFreelancer = oleh.freelancerCode;
  if (oleh.tipe === 'tim') {
    if (!application.pic_freelancer_id) return { error: PESAN_TANPA_PIC, status: 409 };
    const { data: pic, error: picError } = await admin
      .from('freelancers')
      .select('freelancer_code')
      .eq('id', application.pic_freelancer_id)
      .maybeSingle();
    if (picError) throw picError;
    if (!pic?.freelancer_code) {
      return { error: 'Data Freelancer PIC lamaran ini tidak ditemukan. Periksa penetapan PIC-nya.', status: 409 };
    }
    kodeFreelancer = pic.freelancer_code;
  }

  // Dibaca SEBELUM unggah ke Drive: kegagalan baca tidak meninggalkan file yatim.
  const { data: sudahAda, error: sudahAdaError } = await admin
    .from('candidate_profiles')
    .select('id')
    .eq('application_id', application.id)
    .maybeSingle();
  if (sudahAdaError) throw sudahAdaError;

  const namaDrive = `CP_${kodeFreelancer}_${application.id}_${Date.now()}.${cek.ext}`;
  let upload;
  try {
    upload = await uploadFreelancerFileToDrive(cek.buffer, namaDrive, cek.mime, kodeFreelancer);
  } catch (driveError) {
    console.error('Upload CP ke Drive gagal:', ringkasGalat(driveError));
    return { error: 'Gagal mengupload file ke Google Drive. Silakan coba lagi.', status: 500 };
  }

  const sekarang = new Date().toISOString();
  // Dua kolom pengunggah SELALU ditulis (satu null) supaya CHECK terpenuhi dan
  // pengunggah sebelumnya tidak tersisa saat berkas diganti.
  const baris = {
    application_id: application.id,
    doc_ref: cvRefFromDriveId(upload.fileId),
    file_name: namaBerkasAman(file.name, cek.ext),
    mime_type: cek.mime,
    uploaded_by_freelancer_id: oleh.tipe === 'freelancer' ? oleh.freelancerId : null,
    uploaded_by_employee_id: oleh.tipe === 'tim' ? oleh.employeeId : null,
    uploaded_at: sekarang,
    updated_at: sekarang,
  };
  const { data: tersimpan, error: simpanError } = await admin
    .from('candidate_profiles')
    .upsert(baris, { onConflict: 'application_id' })
    .select(CP_META_COLUMNS)
    .single();
  if (simpanError) {
    console.error('Simpan CP gagal; file Drive yatim:', upload.fileId, ringkasGalat(simpanError));
    return { error: 'Gagal menyimpan Candidate Profile. Silakan coba lagi.', status: 500 };
  }

  return { cp: metaUntukBrowser(tersimpan), diganti: Boolean(sudahAda) };
}

// Baca berkas CP dari Drive. Penunjuk diambil dari baris database (bukan input) dan
// jenis berkas ditentukan ulang dari ISI-nya. Return { error, status } atau
// { buffer, mime, namaFile }.
export async function bacaBerkasCp(admin, applicationId) {
  const { data: row, error } = await admin
    .from('candidate_profiles')
    .select('doc_ref, file_name')
    .eq('application_id', applicationId)
    .maybeSingle();
  if (error) throw error;

  const fileId = row ? driveIdFromCvRef(row.doc_ref) : null;
  if (!fileId || !isValidDriveFileId(fileId)) return { error: PESAN_CP_TIDAK_ADA, status: 404 };

  let buffer;
  try {
    buffer = await downloadFreelancerFileFromDrive(fileId);
  } catch (driveError) {
    if (driveError?.code === 404 || driveError?.status === 404) {
      return { error: 'File CP tidak ditemukan di Drive.', status: 404 };
    }
    throw driveError;
  }

  const mime = deteksiMimeDariIsi(buffer);
  const ext = mime ? FREELANCER_CV_MIME[mime] : null;
  if (!ext) return { error: 'File CP bukan PDF, JPG, atau PNG yang valid.', status: 415 };

  return { buffer, mime, namaFile: namaBerkasAman(row.file_name, ext) };
}

// Respons berkas CP. private + no-store: berkas bisa diganti dan kepemilikan lamaran
// bisa berpindah (PIC diganti), jadi salinan lama tidak boleh tetap terbuka dari cache.
export function responBerkasCp(berkas, sebagaiUnduhan) {
  return new NextResponse(berkas.buffer, {
    status: 200,
    headers: {
      'Content-Type': berkas.mime,
      'Content-Length': String(berkas.buffer.length),
      'Content-Disposition': `${sebagaiUnduhan ? 'attachment' : 'inline'}; filename="${berkas.namaFile}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

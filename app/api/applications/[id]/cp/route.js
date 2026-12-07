import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { logActivity } from '@/lib/activityLog';
import { requireJobPortalAccess, canAccessJob, OUT_OF_SCOPE_ERROR } from '@/lib/jobPortalServer';
import { jsonError } from '@/lib/freelancerAdminServer';
import { ringkasGalat } from '@/lib/freelancerProfile';
import {
  PESAN_LAMARAN_TIDAK_ADA,
  PESAN_TANPA_PIC,
  ambilMetaCp,
  cariLamaranInternal,
  simpanCp,
} from '@/lib/candidateProfileServer';

const NO_STORE = { 'Cache-Control': 'private, no-store' };

// Candidate Profile (CP) pelamar untuk Tim Internal (FRE-TOOL-16a).
// [id] = applications.id. Bentuk respons sama dengan sisi Freelancer.
//   GET  -> { cp: { has_cp, file_name, uploaded_at, uploaded_by } }
//   POST -> multipart `file` (PDF/JPG/PNG, maks 4MB); unggah baru atau ganti.
//
// Pengaman: login + akun aktif + akses Job Portal, lalu scope per lowongan
// (canAccessJob) — sama seperti route lamaran lain. Unggah hanya untuk lamaran yang
// punya PIC Freelancer (CP adalah hasil kerja Freelancer dan berkasnya disimpan di
// folder Drive Freelancer itu); tanpa PIC -> 409. Tidak ada kunci status lamaran di
// sisi Tim: Tim tetap boleh mengganti CP walau lamaran sudah Ditolak/Diterima.
async function muatLamaranDalamScope(admin, id) {
  const access = await requireJobPortalAccess(admin);
  if (access.error) return { error: access.error, status: access.status };

  const lamaran = await cariLamaranInternal(admin, id);
  if (!lamaran) return { error: PESAN_LAMARAN_TIDAK_ADA, status: 404 };
  if (!canAccessJob(access.scope, lamaran.job_id)) return { error: OUT_OF_SCOPE_ERROR, status: 403 };

  return { emp: access.emp, lamaran };
}

export async function GET(_request, { params }) {
  try {
    const { id } = await params;
    const admin = createAdminClient();

    const muat = await muatLamaranDalamScope(admin, id);
    if (muat.error) return jsonError(muat.error, muat.status);

    const cp = await ambilMetaCp(admin, muat.lamaran.id);
    return NextResponse.json({ cp }, { status: 200, headers: NO_STORE });
  } catch (err) {
    console.error('GET /api/applications/[id]/cp error:', ringkasGalat(err));
    return jsonError('Terjadi kesalahan server saat memuat Candidate Profile.', 500);
  }
}

export async function POST(request, { params }) {
  try {
    const { id } = await params;
    const admin = createAdminClient();

    const muat = await muatLamaranDalamScope(admin, id);
    if (muat.error) return jsonError(muat.error, muat.status);
    const { emp, lamaran } = muat;

    // Dicek SEBELUM membaca/mengunggah file supaya penolakan tidak meninggalkan file yatim.
    if (!lamaran.pic_freelancer_id) return jsonError(PESAN_TANPA_PIC, 409);

    let formData;
    try {
      formData = await request.formData();
    } catch {
      return jsonError('Data yang dikirim tidak valid.', 400);
    }

    const hasil = await simpanCp(admin, {
      application: lamaran,
      file: formData.get('file'),
      oleh: { tipe: 'tim', employeeId: emp.id },
    });
    if (hasil.error) return jsonError(hasil.error, hasil.status);

    await logActivity(admin, {
      userId: emp.id,
      aksi: 'unggah_cp_pelamar',
      targetTable: 'applications',
      targetId: lamaran.id,
      detail: { nama: lamaran.nama, file: hasil.cp.file_name, mengganti: hasil.diganti },
    });

    return NextResponse.json({ success: true, cp: hasil.cp }, { status: 200, headers: NO_STORE });
  } catch (err) {
    console.error('POST /api/applications/[id]/cp error:', ringkasGalat(err));
    return jsonError('Terjadi kesalahan server saat menyimpan Candidate Profile.', 500);
  }
}

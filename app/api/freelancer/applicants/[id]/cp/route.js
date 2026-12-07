import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { requireFreelancerModule } from '@/lib/freelancerAccessServer';
import { jsonError } from '@/lib/freelancerAdminServer';
import { ringkasGalat } from '@/lib/freelancerProfile';
import {
  PESAN_LAMARAN_TIDAK_ADA,
  ambilMetaCp,
  bolehUnggahCpFreelancer,
  cariLamaranFreelancer,
  pesanCpTerkunci,
  simpanCp,
} from '@/lib/candidateProfileServer';

const NO_STORE = { 'Cache-Control': 'private, no-store' };

// Candidate Profile (CP) pelamar milik Freelancer yang login (FRE-TOOL-16a).
// [id] = applications.id.
//   GET  -> { cp: { has_cp, file_name, uploaded_at, uploaded_by: 'freelancer' | 'tim' | null } }
//   POST -> multipart `file` (PDF/JPG/PNG, maks 4MB); unggah baru atau ganti.
//           Respons { success: true, cp }.
//
// Pengaman:
//   1. Gate Freelancer yang sama dengan Pelamar Saya (login, akun active, modul
//      freelancer_job_portal, syarat akses terpenuhi). Akun karyawan ditolak.
//   2. Lamaran dicari dengan id DAN pic_freelancer_id = Freelancer dari sesi. Tidak
//      ketemu, milik Freelancer lain, tanpa PIC, atau [id] bukan UUID -> 404 dengan
//      pesan yang SAMA (bukan 403), supaya keberadaan lamaran orang lain tidak bocor.
//   3. Unggah ditolak (409) bila lamaran sudah Ditolak/Diterima.
//   4. Jenis berkas diperiksa dari ISI file (bukan header), nama di Drive dibentuk
//      server, dan penunjuk Drive tidak pernah dikirim ke browser.
export async function GET(_request, { params }) {
  try {
    const { id } = await params;
    const admin = createAdminClient();
    const akses = await requireFreelancerModule(admin, ['freelancer_job_portal']);
    if (akses.error) return jsonError(akses.error, akses.status);

    const lamaran = await cariLamaranFreelancer(admin, akses.freelancer.id, id);
    if (!lamaran) return jsonError(PESAN_LAMARAN_TIDAK_ADA, 404);

    const cp = await ambilMetaCp(admin, lamaran.id);
    return NextResponse.json({ cp }, { status: 200, headers: NO_STORE });
  } catch (err) {
    console.error('GET /api/freelancer/applicants/[id]/cp error:', ringkasGalat(err));
    return jsonError('Terjadi kesalahan server saat memuat Candidate Profile.', 500);
  }
}

export async function POST(request, { params }) {
  try {
    const { id } = await params;
    const admin = createAdminClient();
    const akses = await requireFreelancerModule(admin, ['freelancer_job_portal']);
    if (akses.error) return jsonError(akses.error, akses.status);
    const { freelancer } = akses;

    const lamaran = await cariLamaranFreelancer(admin, freelancer.id, id);
    if (!lamaran) return jsonError(PESAN_LAMARAN_TIDAK_ADA, 404);

    // Dicek SEBELUM membaca/mengunggah file supaya penolakan tidak meninggalkan file yatim.
    if (!bolehUnggahCpFreelancer(lamaran.status)) {
      return jsonError(pesanCpTerkunci(lamaran.status), 409);
    }

    let formData;
    try {
      formData = await request.formData();
    } catch {
      return jsonError('Data yang dikirim tidak valid.', 400);
    }

    const hasil = await simpanCp(admin, {
      application: lamaran,
      file: formData.get('file'),
      oleh: { tipe: 'freelancer', freelancerId: freelancer.id, freelancerCode: freelancer.freelancer_code },
    });
    if (hasil.error) return jsonError(hasil.error, hasil.status);

    return NextResponse.json({ success: true, cp: hasil.cp }, { status: 200, headers: NO_STORE });
  } catch (err) {
    console.error('POST /api/freelancer/applicants/[id]/cp error:', ringkasGalat(err));
    return jsonError('Terjadi kesalahan server saat menyimpan Candidate Profile.', 500);
  }
}

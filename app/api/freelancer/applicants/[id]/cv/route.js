import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { requireFreelancerModule } from '@/lib/freelancerAccessServer';
import { jsonError, UUID_RE } from '@/lib/freelancerAdminServer';
import { ringkasGalat } from '@/lib/freelancerProfile';
import { downloadCVFromDrive } from '@/lib/googleDrive';
import { isValidDriveFileId } from '@/lib/attendancePhotoUrl';

const CV_TIDAK_DITEMUKAN = 'CV tidak ditemukan.';

// GET /api/freelancer/applicants/[id]/cv            -> PDF untuk preview inline
// GET /api/freelancer/applicants/[id]/cv?download=1 -> PDF sebagai unduhan
// [id] = applications.id (BUKAN id file Drive).
//
// Padanan route CV internal (app/api/applications/[id]/cv) untuk Freelancer, dengan
// satu tambahan inti: lamaran harus MILIK Freelancer yang login.
//
// Pengaman:
//   1. Gate Freelancer yang sama dengan daftar Pelamar Saya (login, akun active, modul
//      freelancer_job_portal, syarat akses terpenuhi). Akun karyawan ditolak.
//   2. Satu query: id lamaran = [id] DAN pic_freelancer_id = id Freelancer dari sesi.
//      Tidak ditemukan, milik Freelancer lain, tanpa PIC, atau [id] bukan UUID semuanya
//      menjawab 404 dengan pesan yang SAMA — bukan 403 — supaya keberadaan lamaran
//      orang lain tidak bocor.
//   3. File yang dibaca diambil dari baris database itu, bukan dari input client.
//   4. CV diupload publik dan tipe filenya hanya dicek di sisi client, jadi isi file
//      dicek ulang ('%PDF-') dan selalu dilayani sebagai application/pdf + nosniff.
export async function GET(request, { params }) {
  try {
    const { id } = await params;

    const admin = createAdminClient();
    const akses = await requireFreelancerModule(admin, ['freelancer_job_portal']);
    if (akses.error) return jsonError(akses.error, akses.status);
    const { freelancer } = akses;

    // Bukan UUID tidak mungkin cocok dengan lamaran mana pun: jawab sama dengan "bukan milikmu".
    if (!UUID_RE.test(String(id))) return jsonError(CV_TIDAK_DITEMUKAN, 404);

    const { data: app, error: lookupError } = await admin
      .from('applications')
      .select('id, cv_drive_id, cv_filename')
      .eq('id', id)
      .eq('pic_freelancer_id', freelancer.id)
      .maybeSingle();
    if (lookupError) {
      // 22P02 = id bukan format yang valid untuk kolom id
      if (lookupError.code === '22P02') return jsonError(CV_TIDAK_DITEMUKAN, 404);
      throw lookupError;
    }
    if (!app || !isValidDriveFileId(app.cv_drive_id)) {
      return jsonError(CV_TIDAK_DITEMUKAN, 404);
    }

    let buffer;
    try {
      buffer = await downloadCVFromDrive(app.cv_drive_id);
    } catch (driveError) {
      if (driveError?.code === 404 || driveError?.status === 404) {
        return jsonError('File CV tidak ditemukan di Drive.', 404);
      }
      throw driveError;
    }

    if (buffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
      return jsonError('File CV bukan PDF yang valid.', 415);
    }

    const asDownload = new URL(request.url).searchParams.get('download') === '1';
    const safeName = (app.cv_filename || 'cv.pdf').replace(/[^a-zA-Z0-9._-]+/g, '_');

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Length': String(buffer.length),
        'Content-Disposition': `${asDownload ? 'attachment' : 'inline'}; filename="${safeName}"`,
        // private + no-store (bukan max-age seperti route internal): kepemilikan bisa
        // berpindah saat PIC diganti, jadi salinan lama tidak boleh tetap bisa dibuka
        // dari cache browser.
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err) {
    console.error('GET /api/freelancer/applicants/[id]/cv error:', ringkasGalat(err));
    return jsonError('Terjadi kesalahan server saat membaca CV.', 500);
  }
}

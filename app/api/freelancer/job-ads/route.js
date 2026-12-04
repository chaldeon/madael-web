import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { requireFreelancerModule } from '@/lib/freelancerAccessServer';
import { jsonError } from '@/lib/freelancerAdminServer';
import { ringkasGalat } from '@/lib/freelancerProfile';
import { PUBLIC_JOB_COLUMNS } from '@/lib/jobListingOptions';
import { isJobOpen } from '@/lib/jobStatus';
import { todayJakarta } from '@/lib/serverTime';
import { parsePageParams, isRangeNotSatisfiable } from '@/lib/pagination';
import { friendlyError } from '@/lib/errorMessage';

// Daftar Job Ad untuk Freelancer: lebih kecil dari ukuran halaman admin karena
// tiap baris memuat deskripsi dan kualifikasi.
const JOB_AD_PAGE_SIZE_DEFAULT = 25;

// GET /api/freelancer/job-ads?page=&pageSize=
// Lowongan TERBUKA (aktif dan belum lewat deadline) + kode referral milik Freelancer
// yang login (FRE-TOOL-10). Baca-saja.
//
// Pengaman:
// - Gate Freelancer: login sebagai Freelancer `active`, modul `freelancer_job_portal`
//   di-grant, dan syarat akses (profil lengkap + Agreement terverifikasi) terpenuhi.
//   Belum lolos -> 403 dengan pesan apa yang kurang; syarat tidak dapat diperiksa -> 503.
//   Akun karyawan ditolak di gerbang (tidak punya baris `freelancers`).
// - Kolom lowongan = PUBLIC_JOB_COLUMNS saja (sama dengan halaman publik /karir).
//   Gaji yang disembunyikan tidak terkirim: yang dibaca public_salary_min/max
//   (NULL bila show_salary = false), bukan salary_min/salary_max.
// - Kode referral dibaca di server dari baris Freelancer yang login (id dari sesi),
//   TIDAK lewat browser, dan hanya milik sendiri. Tidak ada GRANT baru.
// - Status "terbuka" memakai isJobOpen (lib/jobStatus.js), aturan yang sama dengan
//   halaman publik dan /api/apply.
export async function GET(request) {
  try {
    const admin = createAdminClient();
    const akses = await requireFreelancerModule(admin, ['freelancer_job_portal']);
    if (akses.error) return jsonError(akses.error, akses.status);
    const { freelancer } = akses;

    const { page, pageSize, from, to } = parsePageParams(request.nextUrl.searchParams, {
      defaultSize: JOB_AD_PAGE_SIZE_DEFAULT,
    });

    // Kode referral milik Freelancer yang login saja (filter id dari sesi).
    const { data: flRow, error: codeError } = await admin
      .from('freelancers')
      .select('referral_code')
      .eq('id', freelancer.id)
      .maybeSingle();
    if (codeError) {
      console.error('Kode referral Freelancer gagal dimuat:', ringkasGalat(codeError));
      return jsonError('Kode referral gagal dimuat. Coba lagi.', 500);
    }
    const referralCode = flRow?.referral_code || null;

    // Deadline disaring di database (closes_at kosong, atau belum lewat hari ini WIB)
    // supaya paginasi dan count akurat. Aturannya sama dengan isPastDeadline; isJobOpen
    // di bawah tetap dipakai sebagai pengaman terakhir.
    const today = todayJakarta();
    const { data, error, count } = await admin
      .from('job_listings')
      .select(PUBLIC_JOB_COLUMNS, { count: 'exact' })
      .eq('is_active', true)
      .or(`closes_at.is.null,closes_at.gte.${today}`)
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(from, to);

    if (error) {
      // Halaman melewati akhir data (mis. lowongan baru ditutup): bukan error.
      if (isRangeNotSatisfiable(error)) {
        return NextResponse.json(
          { jobs: [], referral_code: referralCode, totalCount: 0, page, pageSize, outOfRange: true },
          { status: 200, headers: { 'Cache-Control': 'private, no-store' } }
        );
      }
      console.error('Daftar Job Ad Freelancer gagal dimuat:', error);
      return jsonError(friendlyError(error, 'Gagal memuat daftar Job Ad.', { context: 'Muat Job Ad Freelancer' }), 500);
    }

    const jobs = (data || []).filter((job) => isJobOpen(job, today));

    return NextResponse.json(
      { jobs, referral_code: referralCode, totalCount: count || 0, page, pageSize },
      { status: 200, headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (err) {
    console.error('GET /api/freelancer/job-ads error:', ringkasGalat(err));
    return jsonError('Terjadi kesalahan server.', 500);
  }
}

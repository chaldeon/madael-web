import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { requireFreelancerModule } from '@/lib/freelancerAccessServer';
import { jsonError, UUID_RE } from '@/lib/freelancerAdminServer';
import { ringkasGalat } from '@/lib/freelancerProfile';
import { parsePageParams, isRangeNotSatisfiable } from '@/lib/pagination';
import { sanitizeSearchTerm } from '@/lib/searchTerm';
import { friendlyError } from '@/lib/errorMessage';
import { ambilRingkasanCpBanyak } from '@/lib/candidateProfileServer';
import {
  FREELANCER_APPLICANT_COLUMNS,
  FREELANCER_APPLICANT_JOB_COLUMNS,
  FREELANCER_APPLICANT_PAGE_SIZE_DEFAULT,
  FREELANCER_APPLICANT_SORT_COLUMNS,
  FREELANCER_APPLICANT_DEFAULT_SORT,
  FREELANCER_APPLICANT_DEFAULT_DIR,
  FREELANCER_APPLICANT_STATUSES,
  petakanPelamarFreelancer,
  susunOpsiPosisi,
} from '@/lib/freelancerApplicants';

const NO_STORE = { 'Cache-Control': 'private, no-store' };

// Batas baris untuk opsi filter posisi sebelum dedup (= max-rows PostgREST bawaan).
const JOB_OPTIONS_SCAN_LIMIT = 1000;

// GET /api/freelancer/applicants?page=&pageSize=&q=&status=&job=&sort=&dir=
// "Pelamar Saya" (FRE-TOOL-13): lamaran yang PIC-nya Freelancer yang login saja.
// Baca-saja; status pipeline (5 nilai) + label status SOP (read-only, hanya label).
//
// Pengaman:
// - Gate Freelancer: login sebagai Freelancer `active`, modul `freelancer_job_portal`
//   di-grant, dan syarat akses (profil lengkap + Agreement terverifikasi) terpenuhi.
//   Belum login -> 401, belum lolos -> 403, syarat tidak dapat diperiksa -> 503.
//   Akun karyawan ditolak di gerbang (tidak punya baris `freelancers`).
// - Kepemilikan: `pic_freelancer_id` = id Freelancer dari SESI, tidak pernah dari
//   input. Lamaran tanpa PIC atau milik Freelancer lain tidak muncul.
// - Route ini memakai service role (tidak dijaga RLS), jadi bentuk respons dibatasi
//   DI SINI: kolom select eksplisit + petakanPelamarFreelancer.
// - Input query: sortir = whitelist (nilai lain -> default), `status` harus salah satu
//   dari 5 status dan `job` harus UUID (selain itu 400), `q` disanitasi sebelum masuk
//   filter PostgREST. Tidak ada input yang disisipkan mentah ke query.
export async function GET(request) {
  try {
    const admin = createAdminClient();
    const akses = await requireFreelancerModule(admin, ['freelancer_job_portal']);
    if (akses.error) return jsonError(akses.error, akses.status);
    const { freelancer } = akses;

    const sp = request.nextUrl.searchParams;
    const { page, pageSize, from, to } = parsePageParams(sp, {
      defaultSize: FREELANCER_APPLICANT_PAGE_SIZE_DEFAULT,
    });

    const statusRaw = (sp.get('status') || '').trim();
    if (statusRaw && !FREELANCER_APPLICANT_STATUSES.includes(statusRaw)) {
      return jsonError('Filter status tidak valid.', 400);
    }

    const jobRaw = (sp.get('job') || '').trim();
    if (jobRaw && !UUID_RE.test(jobRaw)) {
      return jsonError('Filter posisi tidak valid.', 400);
    }

    const sortRaw = sp.get('sort') || '';
    const sort = FREELANCER_APPLICANT_SORT_COLUMNS.includes(sortRaw)
      ? sortRaw
      : FREELANCER_APPLICANT_DEFAULT_SORT;
    const dirRaw = (sp.get('dir') || '').toLowerCase();
    const dir = dirRaw === 'asc' || dirRaw === 'desc' ? dirRaw : FREELANCER_APPLICANT_DEFAULT_DIR[sort];

    let query = admin
      .from('applications')
      .select(FREELANCER_APPLICANT_COLUMNS, { count: 'exact' })
      .eq('pic_freelancer_id', freelancer.id);

    if (statusRaw) query = query.eq('status', statusRaw);
    if (jobRaw) query = query.eq('job_id', jobRaw);

    const safeQ = sanitizeSearchTerm(sp.get('q') || '');
    if (safeQ) {
      query = query.or(`nama.ilike.%${safeQ}%,email.ilike.%${safeQ}%,telepon.ilike.%${safeQ}%`);
    }

    // `id` sebagai pemutus seri supaya urutan antar halaman deterministik.
    query = query.order(sort, { ascending: dir === 'asc' }).order('id', { ascending: true }).range(from, to);

    // Opsi filter posisi: semua posisi dari lamaran PIC yang sama (tidak ikut dipersempit
    // oleh q/status/job), dibaca paralel supaya tetap terkirim saat halaman di luar rentang.
    const optionsQuery = admin
      .from('applications')
      .select(FREELANCER_APPLICANT_JOB_COLUMNS)
      .eq('pic_freelancer_id', freelancer.id)
      .not('job_id', 'is', null)
      .order('created_at', { ascending: false })
      .limit(JOB_OPTIONS_SCAN_LIMIT);

    const [{ data, error, count }, { data: optionRows, error: optionsError }] = await Promise.all([
      query,
      optionsQuery,
    ]);

    // Opsi filter hanya pelengkap: gagal dimuat tidak menggagalkan daftar.
    let jobOptions = [];
    if (optionsError) {
      console.error('Opsi posisi Pelamar Saya gagal dimuat:', ringkasGalat(optionsError));
    } else {
      jobOptions = susunOpsiPosisi(optionRows);
    }

    if (error) {
      // Halaman melewati akhir data: bukan error (pola yang sama dengan Job Ad).
      if (isRangeNotSatisfiable(error)) {
        return NextResponse.json(
          { applicants: [], totalCount: 0, page, pageSize, jobOptions, outOfRange: true },
          { status: 200, headers: NO_STORE }
        );
      }
      return jsonError(
        friendlyError(error, 'Gagal memuat daftar pelamar.', { context: 'Muat Pelamar Saya Freelancer' }),
        500
      );
    }

    // Status CP (FRE-TOOL-16b): SATU query untuk seluruh halaman, hanya untuk id lamaran
    // yang sudah lolos filter pic_freelancer_id di atas. Pelengkap: bila gagal, daftar
    // tetap terkirim dan tiap baris membawa `cp: null` (bukan "belum ada" yang menyesatkan).
    const rows = data || [];
    let ringkasanCp = null;
    try {
      ringkasanCp = await ambilRingkasanCpBanyak(
        admin,
        rows.map((r) => r.id)
      );
    } catch (cpError) {
      console.error('Status CP Pelamar Saya gagal dimuat:', ringkasGalat(cpError));
    }
    // Map ada -> ringkasan CP per lamaran (null = belum ada); Map gagal -> false.
    const cpUntuk = (id) => (ringkasanCp ? ringkasanCp.get(id) || null : false);

    return NextResponse.json(
      {
        applicants: rows.map((r) => petakanPelamarFreelancer(r, cpUntuk(r.id))),
        totalCount: count || 0,
        page,
        pageSize,
        jobOptions,
      },
      { status: 200, headers: NO_STORE }
    );
  } catch (err) {
    console.error('GET /api/freelancer/applicants error:', ringkasGalat(err));
    return jsonError('Terjadi kesalahan server.', 500);
  }
}

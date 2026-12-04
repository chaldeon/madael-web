import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { requireJobPortalAccess } from '@/lib/jobPortalServer';
import { FREELANCER_STATUS } from '@/lib/freelancerModules';
import { fetchAllRows } from '@/lib/fetchAllRows';
import { friendlyError } from '@/lib/errorMessage';

// GET /api/applications/pic
// Baca-saja: peta PIC Freelancer per lamaran, untuk kolom & filter di halaman
// Pelamar. Nama Freelancer TIDAK bisa dibaca langsung dari browser staf Job Portal
// (tabel `freelancers` hanya terbaca modul freelancer_admin), jadi dipetakan di sini
// dengan service role. Hanya nama + kode FL + status yang keluar; tidak ada data
// rekening/NPWP/NIK, e-mail, maupun kode referral.
//   - Akses penuh   : semua lamaran ber-PIC + daftar Freelancer aktif (untuk dialog).
//   - Reviewer terbatas: hanya lamaran pada lowongan yang di-assign; tanpa daftar.
export async function GET() {
  try {
    const admin = createAdminClient();

    const access = await requireJobPortalAccess(admin);
    if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });
    const { scope } = access;

    const isFull = scope.level === 'full';
    const jobIds = isFull ? null : Array.from(scope.jobIds);
    if (!isFull && jobIds.length === 0) {
      return NextResponse.json({ assignments: {}, freelancers: [] });
    }

    const [appsRes, flRes] = await Promise.all([
      fetchAllRows(() => {
        let query = admin
          .from('applications')
          .select('id, pic_freelancer_id, pic_source, pic_assigned_at')
          .not('pic_freelancer_id', 'is', null);
        if (jobIds) query = query.in('job_id', jobIds);
        return query;
      }),
      fetchAllRows(() => admin.from('freelancers').select('id, freelancer_code, nama_lengkap, status')),
    ]);

    const failed = appsRes.error || flRes.error;
    if (failed) {
      console.error('Muat PIC Freelancer pelamar gagal:', failed);
      return NextResponse.json(
        { error: friendlyError(failed, 'Gagal memuat PIC Freelancer.', { context: 'Muat PIC Freelancer pelamar' }) },
        { status: 500 }
      );
    }

    const freelancerById = new Map((flRes.data || []).map((f) => [f.id, f]));

    const assignments = {};
    for (const row of appsRes.data || []) {
      const f = freelancerById.get(row.pic_freelancer_id);
      assignments[row.id] = {
        freelancerId: row.pic_freelancer_id,
        kode: f?.freelancer_code ?? null,
        nama: f?.nama_lengkap ?? null,
        status: f?.status ?? null,
        source: row.pic_source ?? null,
        assignedAt: row.pic_assigned_at ?? null,
      };
    }

    const freelancers = isFull
      ? (flRes.data || [])
          .filter((f) => f.status === FREELANCER_STATUS.ACTIVE)
          .map((f) => ({ id: f.id, kode: f.freelancer_code, nama: f.nama_lengkap }))
          .sort((a, b) => (a.nama || '').localeCompare(b.nama || ''))
      : [];

    return NextResponse.json({ assignments, freelancers });
  } catch (err) {
    console.error('Application PIC GET unexpected error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan pada server.' }, { status: 500 });
  }
}

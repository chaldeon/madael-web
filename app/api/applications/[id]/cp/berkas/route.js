import { createAdminClient } from '@/lib/supabase-admin';
import { requireJobPortalAccess, canAccessJob, OUT_OF_SCOPE_ERROR } from '@/lib/jobPortalServer';
import { jsonError } from '@/lib/freelancerAdminServer';
import { ringkasGalat } from '@/lib/freelancerProfile';
import {
  PESAN_LAMARAN_TIDAK_ADA,
  bacaBerkasCp,
  cariLamaranInternal,
  responBerkasCp,
} from '@/lib/candidateProfileServer';

// GET /api/applications/[id]/cp/berkas            -> berkas CP untuk dibuka inline
// GET /api/applications/[id]/cp/berkas?download=1 -> sebagai unduhan
// [id] = applications.id (BUKAN id file Drive). Akses: Job Portal + scope per lowongan
// (sama dengan route CV internal). Berkas dibaca dari baris database, bukan input client.
export async function GET(request, { params }) {
  try {
    const { id } = await params;
    const admin = createAdminClient();

    const access = await requireJobPortalAccess(admin);
    if (access.error) return jsonError(access.error, access.status);

    const lamaran = await cariLamaranInternal(admin, id);
    if (!lamaran) return jsonError(PESAN_LAMARAN_TIDAK_ADA, 404);
    if (!canAccessJob(access.scope, lamaran.job_id)) return jsonError(OUT_OF_SCOPE_ERROR, 403);

    const berkas = await bacaBerkasCp(admin, lamaran.id);
    if (berkas.error) return jsonError(berkas.error, berkas.status);

    return responBerkasCp(berkas, new URL(request.url).searchParams.get('download') === '1');
  } catch (err) {
    console.error('GET /api/applications/[id]/cp/berkas error:', ringkasGalat(err));
    return jsonError('Terjadi kesalahan server saat membaca Candidate Profile.', 500);
  }
}

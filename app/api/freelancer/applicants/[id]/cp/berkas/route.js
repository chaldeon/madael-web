import { createAdminClient } from '@/lib/supabase-admin';
import { requireFreelancerModule } from '@/lib/freelancerAccessServer';
import { jsonError } from '@/lib/freelancerAdminServer';
import { ringkasGalat } from '@/lib/freelancerProfile';
import {
  PESAN_LAMARAN_TIDAK_ADA,
  bacaBerkasCp,
  cariLamaranFreelancer,
  responBerkasCp,
} from '@/lib/candidateProfileServer';

// GET /api/freelancer/applicants/[id]/cp/berkas            -> berkas CP untuk dibuka inline
// GET /api/freelancer/applicants/[id]/cp/berkas?download=1 -> sebagai unduhan
// [id] = applications.id (BUKAN id file Drive). Berkas dibaca dari baris database
// lamaran milik Freelancer yang login, tidak pernah dari input client. Pengaman
// kepemilikan sama dengan route metadata CP (404 yang sama untuk lamaran orang lain).
export async function GET(request, { params }) {
  try {
    const { id } = await params;
    const admin = createAdminClient();
    const akses = await requireFreelancerModule(admin, ['freelancer_job_portal']);
    if (akses.error) return jsonError(akses.error, akses.status);

    const lamaran = await cariLamaranFreelancer(admin, akses.freelancer.id, id);
    if (!lamaran) return jsonError(PESAN_LAMARAN_TIDAK_ADA, 404);

    const berkas = await bacaBerkasCp(admin, lamaran.id);
    if (berkas.error) return jsonError(berkas.error, berkas.status);

    return responBerkasCp(berkas, new URL(request.url).searchParams.get('download') === '1');
  } catch (err) {
    console.error('GET /api/freelancer/applicants/[id]/cp/berkas error:', ringkasGalat(err));
    return jsonError('Terjadi kesalahan server saat membaca Candidate Profile.', 500);
  }
}

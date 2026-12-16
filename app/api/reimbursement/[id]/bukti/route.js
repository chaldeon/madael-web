import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { requireModuleAccess } from '@/lib/moduleAccessServer';
import { buatSignedUrl } from '@/lib/signedUrlServer';

// GET /api/reimbursement/[id]/bukti -> { url }
// Signed URL bukti klaim untuk halaman Kelola Reimbursement. Hanya pemegang
// akses reimbursement_admin (atau superadmin), sama dengan halamannya.
export async function GET(request, { params }) {
  try {
    const { id } = await params;
    if (!/^[A-Za-z0-9-]{1,64}$/.test(String(id || ''))) {
      return NextResponse.json({ error: 'ID klaim tidak valid.' }, { status: 400 });
    }

    const admin = createAdminClient();
    const access = await requireModuleAccess(admin, ['reimbursement_admin']);
    if (access.error) {
      return NextResponse.json({ error: access.error }, { status: access.status });
    }

    const { data: row, error } = await admin
      .from('reimbursement_requests')
      .select('bukti_path')
      .eq('id', id)
      .maybeSingle();
    if (error && error.code !== '22P02') throw error; // 22P02 = format ID salah -> 404

    const url = row?.bukti_path ? await buatSignedUrl(admin, 'reimbursement-bukti', row.bukti_path) : null;
    if (!url) {
      return NextResponse.json({ error: 'Bukti tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json({ url }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (err) {
    console.error('Bukti reimbursement error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}

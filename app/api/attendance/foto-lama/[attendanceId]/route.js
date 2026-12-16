import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { getSessionEmployee } from '@/lib/sessionEmployee';
import { isDriveRef } from '@/lib/attendancePhotoUrl';
import { buatSignedUrl, redirectPrivat } from '@/lib/signedUrlServer';

const KOLOM_FOTO = { in: 'foto_clock_in_url', out: 'foto_clock_out_url' };

// GET /api/attendance/foto-lama/[attendanceId]?jenis=in|out
// Foto absen lama yang masih di Supabase Storage (bucket 'attendance-photos').
// Hanya superadmin, sama dengan foto di Drive (/api/attendance/foto/[id]).
export async function GET(request, { params }) {
  try {
    const { attendanceId } = await params;
    const jenis = new URL(request.url).searchParams.get('jenis');
    if (!/^[A-Za-z0-9-]{1,64}$/.test(String(attendanceId || '')) || !Object.hasOwn(KOLOM_FOTO, jenis)) {
      return NextResponse.json({ error: 'Permintaan foto tidak valid.' }, { status: 400 });
    }

    const session = await getSessionEmployee('id, status, is_superadmin');
    if (session.error) {
      return NextResponse.json({ error: session.error }, { status: session.status });
    }
    if (!session.emp.is_superadmin) {
      return NextResponse.json({ error: 'Hanya superadmin yang boleh melihat foto absensi.' }, { status: 403 });
    }

    const admin = createAdminClient();
    const { data: row, error } = await admin
      .from('attendance')
      .select(KOLOM_FOTO[jenis])
      .eq('id', attendanceId)
      .maybeSingle();
    if (error && error.code !== '22P02') throw error; // 22P02 = format ID salah -> 404

    const path = row?.[KOLOM_FOTO[jenis]];
    const url = path && !isDriveRef(path) ? await buatSignedUrl(admin, 'attendance-photos', path) : null;
    if (!url) {
      return NextResponse.json({ error: 'Foto tidak ditemukan.' }, { status: 404 });
    }

    return redirectPrivat(url);
  } catch (err) {
    console.error('Foto absen lama error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server saat membaca foto.' }, { status: 500 });
  }
}

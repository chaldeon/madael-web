import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { logActivity } from '@/lib/activityLog';
import { requireJobPortalAccess } from '@/lib/jobPortalServer';
import { FREELANCER_STATUS, freelancerStatusLabel } from '@/lib/freelancerModules';
import { UUID_RE } from '@/lib/freelancerAdminServer';
import { PIC_FORBIDDEN_ERROR, PIC_SOURCE } from '@/lib/applicationPic';

const toPublic = (f, source, assignedAt) => ({
  freelancerId: f.id,
  kode: f.freelancer_code ?? null,
  nama: f.nama_lengkap ?? null,
  status: f.status ?? null,
  source,
  assignedAt,
});

// PATCH /api/applications/[id]/pic   body: { freelancerId: uuid | null, expectedFreelancerId?: uuid | null }
// Tetapkan / ganti (freelancerId = uuid) atau kosongkan (null) PIC Freelancer sebuah
// lamaran. HANYA akses penuh Job Portal; reviewer terbatas ditolak (403). Ditulis
// dengan service role karena trigger database mengosongkan pic_* dari browser.
// Freelancer tujuan harus ada dan `active`. Bila `expectedFreelancerId` dikirim dan
// tidak sama dengan PIC di database, perubahan ditolak (409) supaya dua orang yang
// mengubah bersamaan tidak saling menimpa diam-diam.
export async function PATCH(request, { params }) {
  try {
    const { id } = await params;
    const admin = createAdminClient();

    const access = await requireJobPortalAccess(admin);
    if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });
    const { emp, scope } = access;

    if (scope.level !== 'full') {
      return NextResponse.json({ error: PIC_FORBIDDEN_ERROR }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    if (!('freelancerId' in body)) {
      return NextResponse.json({ error: 'Freelancer tujuan wajib dipilih.' }, { status: 400 });
    }
    const targetId = body.freelancerId;
    if (targetId !== null && !(typeof targetId === 'string' && UUID_RE.test(targetId))) {
      return NextResponse.json({ error: 'Freelancer tidak valid.' }, { status: 400 });
    }
    const hasExpected = 'expectedFreelancerId' in body;
    const expectedId = hasExpected ? body.expectedFreelancerId : undefined;
    if (hasExpected && expectedId !== null && !(typeof expectedId === 'string' && UUID_RE.test(expectedId))) {
      return NextResponse.json({ error: 'Permintaan tidak valid.' }, { status: 400 });
    }

    const { data: app, error: lookupError } = await admin
      .from('applications')
      .select('id, nama, pic_freelancer_id, pic_source, pic_assigned_at')
      .eq('id', id)
      .maybeSingle();
    if (lookupError) {
      // 22P02 = id bukan format yang valid untuk kolom id
      if (lookupError.code === '22P02') return NextResponse.json({ error: 'Lamaran tidak ditemukan.' }, { status: 404 });
      throw lookupError;
    }
    if (!app) return NextResponse.json({ error: 'Lamaran tidak ditemukan.' }, { status: 404 });

    const currentId = app.pic_freelancer_id || null;
    if (hasExpected && (expectedId || null) !== currentId) {
      return NextResponse.json(
        { error: 'PIC lamaran ini baru saja diubah orang lain. Muat ulang halaman lalu coba lagi.' },
        { status: 409 }
      );
    }

    // Freelancer tujuan: harus ada dan aktif.
    let target = null;
    if (targetId) {
      const { data, error } = await admin
        .from('freelancers')
        .select('id, freelancer_code, nama_lengkap, status')
        .eq('id', targetId)
        .maybeSingle();
      if (error) throw error;
      if (!data) return NextResponse.json({ error: 'Freelancer tidak ditemukan.' }, { status: 400 });
      if (data.status !== FREELANCER_STATUS.ACTIVE) {
        return NextResponse.json(
          {
            error: `Freelancer ${data.nama_lengkap} berstatus ${freelancerStatusLabel(data.status)}. Hanya Freelancer aktif yang dapat ditetapkan sebagai PIC.`,
          },
          { status: 400 }
        );
      }
      target = data;
    }

    // Tidak ada perubahan (sama dengan PIC sekarang, atau sudah kosong): jangan
    // ubah sumber/waktu penetapan dan jangan catat log.
    if (currentId === (target?.id || null)) {
      let assignment = null;
      if (target) assignment = toPublic(target, app.pic_source ?? null, app.pic_assigned_at ?? null);
      return NextResponse.json({ success: true, unchanged: true, assignment });
    }

    // PIC sebelumnya (untuk log). Gagal membaca tidak menggagalkan perubahan.
    let previous = null;
    if (currentId) {
      const { data: prev, error: prevError } = await admin
        .from('freelancers')
        .select('id, freelancer_code, nama_lengkap')
        .eq('id', currentId)
        .maybeSingle();
      if (prevError) console.error('Muat PIC sebelumnya gagal:', prevError);
      previous = prev || { id: currentId };
    }

    const assignedAt = target ? new Date().toISOString() : null;
    const patch = target
      ? { pic_freelancer_id: target.id, pic_source: PIC_SOURCE.MANUAL, pic_assigned_at: assignedAt }
      : { pic_freelancer_id: null, pic_source: null, pic_assigned_at: null };

    let query = admin.from('applications').update(patch).eq('id', id);
    query = currentId ? query.eq('pic_freelancer_id', currentId) : query.is('pic_freelancer_id', null);
    const { data: updated, error: updateError } = await query.select('id').maybeSingle();
    if (updateError) throw updateError;
    if (!updated) {
      return NextResponse.json(
        { error: 'PIC lamaran ini baru saja diubah orang lain. Muat ulang halaman lalu coba lagi.' },
        { status: 409 }
      );
    }

    const brief = (f, source) =>
      f ? { freelancer_code: f.freelancer_code ?? null, nama: f.nama_lengkap ?? null, ...(source ? { sumber: source } : {}) } : null;

    await logActivity(admin, {
      userId: emp.id,
      aksi: 'ubah_pic_pelamar',
      targetTable: 'applications',
      targetId: app.id,
      detail: {
        nama: app.nama,
        dari: brief(previous, app.pic_source),
        ke: brief(target, PIC_SOURCE.MANUAL),
      },
    });

    return NextResponse.json({
      success: true,
      assignment: target ? toPublic(target, PIC_SOURCE.MANUAL, assignedAt) : null,
    });
  } catch (err) {
    console.error('Application PIC PATCH unexpected error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan pada server.' }, { status: 500 });
  }
}

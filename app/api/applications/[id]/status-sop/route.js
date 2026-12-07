import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { logActivity } from '@/lib/activityLog';
import { canAccessJob, checkApplicationScope, OUT_OF_SCOPE_ERROR, requireJobPortalAccess } from '@/lib/jobPortalServer';
import { normalizeReason } from '@/lib/applicationStatus';
import {
  STATUS_HISTORY_MIGRATION_HINT,
  isMissingTableError,
  recordStatusChange,
} from '@/lib/applicationStatusServer';
import {
  isValidSopStatus,
  sopMapsToPipeline,
  sopRequiresReason,
  sopStatusLabel,
} from '@/lib/applicationSopStatus';
import {
  SOP_HISTORY_COLUMNS,
  SOP_HISTORY_LIMIT,
  SOP_HISTORY_MIGRATION_HINT,
  recordSopStatusChange,
} from '@/lib/applicationSopStatusServer';

const MAX_STATUS_SOP_LENGTH = 64;

// GET /api/applications/[id]/status-sop
// Riwayat perubahan status SOP satu pelamar (terbaru di atas, maks. 100).
// Akses dan scope sama dengan route status lama.
export async function GET(request, { params }) {
  try {
    const { id } = await params;
    const admin = createAdminClient();

    const access = await requireJobPortalAccess(admin);
    if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

    const scopeCheck = await checkApplicationScope(admin, access.scope, id);
    if (scopeCheck.error) return NextResponse.json({ error: scopeCheck.error }, { status: scopeCheck.status });

    const { data, error } = await admin
      .from('application_sop_status_history')
      .select(SOP_HISTORY_COLUMNS)
      .eq('application_id', id)
      .order('created_at', { ascending: false })
      .limit(SOP_HISTORY_LIMIT);

    if (error) {
      console.error('Muat riwayat status SOP pelamar gagal:', error);
      return NextResponse.json(
        {
          error: isMissingTableError(error) ? SOP_HISTORY_MIGRATION_HINT : 'Terjadi kesalahan pada server.',
        },
        { status: 500 }
      );
    }

    return NextResponse.json({ history: data || [] });
  } catch (err) {
    console.error('Status SOP GET unexpected error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan pada server.' }, { status: 500 });
  }
}

// PATCH /api/applications/[id]/status-sop   body: { statusSop, reason?, expectedStatusSop? }
// Ubah status SOP pelamar; status pipeline (5 nilai) ikut diturunkan lewat
// pemetaan di lib/applicationSopStatus.js dan ditulis dalam UPDATE yang sama.
// Hanya Tim Internal dengan akses Job Portal (penuh, atau reviewer terbatas untuk
// lowongan yang di-assign) — Freelancer tidak punya jalur ke route ini.
// Perubahan hanya diterapkan kalau status SOP dan status pipeline di database
// masih sama dengan yang dibaca (dua orang yang mengubah bersamaan tidak saling
// menimpa diam-diam). Gagal mencatat riwayat TIDAK menggagalkan perubahan.
export async function PATCH(request, { params }) {
  try {
    const { id } = await params;
    const admin = createAdminClient();

    const access = await requireJobPortalAccess(admin);
    if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });
    const { emp, scope } = access;

    const body = await request.json().catch(() => ({}));
    const statusSop = typeof body.statusSop === 'string' ? body.statusSop : '';
    if (!isValidSopStatus(statusSop)) {
      return NextResponse.json({ error: 'Status SOP tidak valid.' }, { status: 400 });
    }

    const hasExpected = 'expectedStatusSop' in body;
    const expected = hasExpected ? body.expectedStatusSop : undefined;
    if (
      hasExpected &&
      expected !== null &&
      !(typeof expected === 'string' && expected.length > 0 && expected.length <= MAX_STATUS_SOP_LENGTH)
    ) {
      return NextResponse.json({ error: 'Permintaan tidak valid.' }, { status: 400 });
    }

    const { data: app, error: lookupError } = await admin
      .from('applications')
      .select('id, nama, job_id, status, status_sop, job_listings ( title )')
      .eq('id', id)
      .maybeSingle();
    if (lookupError) {
      // 22P02 = id bukan format yang valid untuk kolom id
      if (lookupError.code === '22P02') {
        return NextResponse.json({ error: 'Lamaran tidak ditemukan.' }, { status: 404 });
      }
      throw lookupError;
    }
    if (!app) return NextResponse.json({ error: 'Lamaran tidak ditemukan.' }, { status: 404 });
    if (!canAccessJob(scope, app.job_id)) {
      return NextResponse.json({ error: OUT_OF_SCOPE_ERROR }, { status: 403 });
    }

    const currentSop = app.status_sop || null;

    if (hasExpected && (expected || null) !== currentSop) {
      return NextResponse.json(
        { error: 'Status SOP pelamar baru saja diubah orang lain. Muat ulang halaman lalu coba lagi.' },
        { status: 409 }
      );
    }

    // Tidak ada perubahan: jangan tulis dan jangan catat apa pun.
    if (currentSop === statusSop) {
      return NextResponse.json({
        success: true,
        unchanged: true,
        statusSop,
        statusSopLabel: sopStatusLabel(statusSop),
        status: app.status,
      });
    }

    const mapped = sopMapsToPipeline(statusSop);
    const needsReason = sopRequiresReason(statusSop);
    const reason = needsReason || mapped === 'Ditolak' ? normalizeReason(body.reason) : '';
    if (needsReason && !reason) {
      return NextResponse.json({ error: 'Alasan wajib diisi untuk status SOP ini.' }, { status: 400 });
    }

    const pipelineChanges = Boolean(mapped) && mapped !== app.status;
    const nowIso = new Date().toISOString();
    const patch = {
      status_sop: statusSop,
      status_sop_updated_at: nowIso,
      ...(pipelineChanges ? { status: mapped } : {}),
    };

    // Satu UPDATE bersyarat: status SOP lama dan status pipeline harus masih sama.
    let query = admin.from('applications').update(patch).eq('id', id).eq('status', app.status);
    query = currentSop ? query.eq('status_sop', currentSop) : query.is('status_sop', null);
    const { data: updated, error: updateError } = await query
      .select('id, status, status_sop, status_sop_updated_at')
      .maybeSingle();
    if (updateError) throw updateError;
    if (!updated) {
      return NextResponse.json(
        { error: 'Status SOP pelamar baru saja diubah orang lain. Muat ulang halaman lalu coba lagi.' },
        { status: 409 }
      );
    }

    // Pencatatan: tidak melempar, tidak membatalkan perubahan di atas.
    const sopRecorded = await recordSopStatusChange(admin, {
      app,
      fromStatusSop: currentSop,
      toStatusSop: statusSop,
      toStatusPipeline: updated.status,
      reason,
      emp,
    });

    let pipelineRecorded = null;
    if (pipelineChanges) {
      pipelineRecorded = await recordStatusChange(admin, {
        app,
        fromStatus: app.status,
        toStatus: mapped,
        reason: mapped === 'Ditolak' ? reason : '',
        emp,
        skipActivityLog: true, // satu perubahan = satu activity log (di bawah)
      });
    }

    // Satu activity log per perubahan. Detail tanpa data sensitif.
    await logActivity(admin, {
      userId: emp.id,
      aksi: 'ubah_status_sop_pelamar',
      targetTable: 'applications',
      targetId: app.id,
      detail: {
        nama: app.nama,
        posisi: app.job_listings?.title || 'CV Umum',
        dari: currentSop ? sopStatusLabel(currentSop) || currentSop : null,
        ke: sopStatusLabel(statusSop),
        ...(reason ? { alasan: reason } : {}),
      },
    });

    let warning = null;
    if (sopRecorded.error) {
      warning = sopRecorded.missingTable
        ? SOP_HISTORY_MIGRATION_HINT
        : 'Status SOP berubah, tetapi riwayatnya gagal tersimpan.';
    } else if (pipelineRecorded?.error) {
      warning = pipelineRecorded.missingTable
        ? STATUS_HISTORY_MIGRATION_HINT
        : 'Status SOP berubah, tetapi riwayat status pipeline gagal tersimpan.';
    }

    return NextResponse.json({
      success: true,
      statusSop: updated.status_sop,
      statusSopLabel: sopStatusLabel(updated.status_sop),
      statusSopUpdatedAt: updated.status_sop_updated_at,
      status: updated.status,
      entry: sopRecorded.entry || null,
      warning,
    });
  } catch (err) {
    console.error('Status SOP PATCH unexpected error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan pada server.' }, { status: 500 });
  }
}

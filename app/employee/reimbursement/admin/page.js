'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { Check, X as XIcon, Paperclip, Wallet } from 'lucide-react';
import { createClient } from '@/lib/supabase-browser';
import { useModuleAccess } from '@/lib/useModuleAccess';
import LoadingState from '@/components/LoadingState';
import ErrorState from '@/components/ErrorState';
import EmptyState from '@/components/EmptyState';
import { formatRupiah } from '@/lib/format';
import { friendlyError } from '@/lib/errorMessage';
import { STATUS_REIMBURSEMENT_LABEL } from '@/lib/reimbursement';
import Toast from '@/components/employee-list/Toast';
import ConfirmDialog from '@/components/ConfirmDialog';
import PaginationBar from '@/components/PaginationBar';
import ExportCsvButton from '@/components/ExportCsvButton';
import { fetchAllRows } from '@/lib/fetchAllRows';
import { ADMIN_PAGE_SIZE_DEFAULT, totalPagesOf, isRangeNotSatisfiable } from '@/lib/pagination';
import { logActivity } from '@/lib/activityLogClient';
import { REIMBURSEMENT_CSV_HEADERS, buildReimbursementCsvRows, tanggalUntukNamaFile } from '@/lib/adminCsvExport';

function formatTanggal(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

// Total klaim berstatus 'approved' (belum dibayar) dari SELURUH data, bukan hanya
// halaman yang sedang tampil — dijumlah lewat fetchAllRows supaya tidak terpotong
// di batas 1.000 baris. Mengembalikan { total, error }.
async function hitungTotalSiapDibayar(supabase) {
  const { data, error } = await fetchAllRows(() =>
    supabase.from('reimbursement_requests').select('jumlah').eq('status', 'approved')
  );
  if (error) return { total: 0, error };
  return { total: (data || []).reduce((sum, r) => sum + (Number(r.jumlah) || 0), 0), error: null };
}

function StatusBadge({ status }) {
  const map = {
    pending: 'bg-amber-100 text-amber-800',
    approved: 'bg-green-100 text-green-700',
    rejected: 'bg-red-100 text-red-700',
    paid: 'bg-blue-100 text-blue-700',
    cancelled: 'bg-[#F4F4F4] text-[#6B6B6B]',
  };
  return (
    <span className={`text-[10px] font-medium tracking-[0.04em] px-2 py-1 ${map[status] || 'bg-[#F4F4F4] text-[#6B6B6B]'}`}>
      {STATUS_REIMBURSEMENT_LABEL[status] || status?.toUpperCase()}
    </span>
  );
}

export default function ReimbursementAdminPage() {
  const supabase = createClient();
  const { status, employee } = useModuleAccess('reimbursement_admin');

  const [statusFilter, setStatusFilter] = useState('pending');
  const [employees, setEmployees] = useState([]);
  const [requests, setRequests] = useState([]);
  // Paginasi server-side: filter status dan halaman diproses di query.
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(ADMIN_PAGE_SIZE_DEFAULT);
  const [totalCount, setTotalCount] = useState(0);
  const [totalSiapDibayar, setTotalSiapDibayar] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [actingId, setActingId] = useState(null);
  const [actionError, setActionError] = useState(null);
  // Notifikasi non-blocking (pengganti alert()) — { type: 'error'|'success', message }
  const [toast, setToast] = useState(null);
  const dismissToast = useCallback(() => setToast(null), []);
  // Dialog alasan penolakan / catatan "dibayar" (pengganti window.prompt()):
  // { kind: 'reject' | 'paid', row } atau null. Teks isian tetap opsional.
  const [dialog, setDialog] = useState(null);
  const [dialogText, setDialogText] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    let reqQuery = supabase.from('reimbursement_requests').select('*', { count: 'exact' });
    if (statusFilter !== 'all') reqQuery = reqQuery.eq('status', statusFilter);
    // `id` sebagai pemutus seri supaya urutan antar halaman deterministik.
    reqQuery = reqQuery
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, to);

    const [reqRes, siapRes] = await Promise.all([reqQuery, hitungTotalSiapDibayar(supabase)]);

    // Halaman melewati akhir data (mis. sisa baris habis diproses): kembali ke
    // halaman 1 — perubahan page memicu muat ulang otomatis.
    if (isRangeNotSatisfiable(reqRes.error) && page > 1) {
      setPage(1);
      return;
    }

    const firstError = reqRes.error || siapRes.error;
    if (firstError) {
      setLoadError(friendlyError(firstError, 'Gagal memuat data reimbursement.'));
      setLoading(false);
      return;
    }

    const rows = reqRes.data || [];
    const total = reqRes.count || 0;
    if (rows.length === 0 && total > 0 && page > 1) {
      setPage(totalPagesOf(total, pageSize));
      return;
    }

    // Nama karyawan hanya untuk baris di halaman ini.
    const empIds = Array.from(new Set(rows.map((r) => r.employee_id).filter(Boolean)));
    let emps = [];
    if (empIds.length > 0) {
      const empRes = await supabase.from('employees').select('id, nama').in('id', empIds);
      if (empRes.error) {
        setLoadError(friendlyError(empRes.error, 'Gagal memuat data reimbursement.'));
        setLoading(false);
        return;
      }
      emps = empRes.data || [];
    }

    setEmployees(emps);
    setRequests(rows);
    setTotalCount(total);
    setTotalSiapDibayar(siapRes.total);
    setLoading(false);
  }, [supabase, statusFilter, page, pageSize]);

  useEffect(() => {
    if (status === 'allowed') loadData();
  }, [status, loadData]);

  const empById = useMemo(() => {
    const map = {};
    employees.forEach((e) => { map[e.id] = e; });
    return map;
  }, [employees]);

  // Ekspor CSV: SELURUH klaim sesuai filter status aktif (bukan hanya halaman
  // yang tampil), lewat fetchAllRows supaya tidak terpotong di 1.000 baris.
  // Dibaca dari browser seperti daftar di halaman ini (RLS yang sama).
  const loadExportRows = useCallback(async () => {
    const [reqRes, empRes] = await Promise.all([
      fetchAllRows(() => {
        let query = supabase
          .from('reimbursement_requests')
          .select('id, employee_id, created_at, kategori, jumlah, deskripsi, status, rejection_reason, bukti_path');
        if (statusFilter !== 'all') query = query.eq('status', statusFilter);
        return query.order('created_at', { ascending: false });
      }),
      fetchAllRows(() => supabase.from('employees').select('id, nama')),
    ]);
    const firstError = reqRes.error || empRes.error;
    if (firstError) {
      return { rows: null, error: friendlyError(firstError, 'Gagal mengekspor data reimbursement.') };
    }
    const namaById = Object.fromEntries((empRes.data || []).map((e) => [e.id, e.nama]));
    const rows = buildReimbursementCsvRows(reqRes.data, namaById);
    logActivity({
      aksi: 'ekspor_reimbursement',
      targetTable: 'reimbursement_requests',
      detail: { status: statusFilter, jumlah_baris: rows.length },
    });
    return { rows, error: null };
  }, [supabase, statusFilter]);

  // Filter status sudah diterapkan di query (server), jadi baris tabel = halaman aktif.
  const rows = requests;

  // totalSiapDibayar: total klaim approved yang belum ditandai 'paid' dari
  // SELURUH data (bukan hanya halaman ini) — jumlah ini yang perlu dimasukkan
  // admin secara manual ke field Kompensasi saat generate/edit payroll run
  // karyawan terkait (lihat catatan di bawah tabel). Kita sengaja TIDAK
  // menyuntikkan angka ini otomatis ke logic payroll (lib/payroll/runSnapshot.js)
  // supaya perhitungan gaji tetap sepenuhnya under kontrol & review admin
  // sebelum payroll run diproses. Dimuat bersama daftar (hitungTotalSiapDibayar)
  // dan disegarkan setelah tiap perubahan status.
  const refreshTotalSiapDibayar = useCallback(async () => {
    const { total, error } = await hitungTotalSiapDibayar(supabase);
    if (!error) setTotalSiapDibayar(total);
  }, [supabase]);

  // Menyetujui langsung jalan; menolak lebih dulu membuka dialog alasan
  // (opsional) yang kemudian memanggil submitDecision.
  const handleDecision = (row, decision) => {
    if (decision === 'rejected') {
      setDialogText('');
      setDialog({ kind: 'reject', row });
      return;
    }
    submitDecision(row, decision, null);
  };

  // Semua perubahan status lewat rute server (validasi transisi, update
  // bersyarat, approved_by, notifikasi, activity log). Saat 409 (status sudah
  // berubah) daftar dimuat ulang supaya tombol sesuai status terbaru.
  const sendStatusAction = async (row, payload, fallbackMessage) => {
    setActionError(null);
    setActingId(row.id);
    try {
      const res = await fetch(`/api/reimbursement/${row.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(json.error || fallbackMessage);
        if (res.status === 409) loadData();
        return;
      }
      setRequests((prev) => prev.map((r) => (r.id === json.request.id ? json.request : r)));
      refreshTotalSiapDibayar();
    } catch (err) {
      setActionError(friendlyError(err, fallbackMessage, { context: 'Ubah status reimbursement' }));
    } finally {
      setActingId(null);
    }
  };

  const submitDecision = (row, decision, rejectionReason) =>
    sendStatusAction(
      row,
      decision === 'approved'
        ? { action: 'approve' }
        : { action: 'reject', reason: rejectionReason },
      'Gagal memperbarui status klaim.'
    );

  // Ditandai setelah admin secara manual memasukkan nominal klaim ke field
  // Kompensasi di payroll run karyawan terkait — lihat catatan totalSiapDibayar.
  const handleMarkPaid = (row) => {
    setDialogText('');
    setDialog({ kind: 'paid', row });
  };

  const submitMarkPaid = (row, note) =>
    sendStatusAction(row, { action: 'pay', note }, 'Gagal menandai klaim sebagai sudah dibayar.');

  const closeDialog = () => setDialog(null);

  // Dialog tetap terbuka (tombol busy) selama update berjalan, lalu menutup.
  // Kolom alasan/catatan tetap opsional seperti sebelumnya (kosong → null).
  const handleDialogConfirm = async () => {
    if (!dialog) return;
    const text = dialogText || null;
    try {
      if (dialog.kind === 'reject') {
        await submitDecision(dialog.row, 'rejected', text);
      } else {
        await submitMarkPaid(dialog.row, text);
      }
    } finally {
      setDialog(null);
    }
  };

  const handleViewBukti = async (row) => {
    if (!row.bukti_path) return;
    const res = await fetch(`/api/reimbursement/${row.id}/bukti`).catch(() => null);
    const body = await res?.json().catch(() => null);
    if (!res?.ok || !body?.url) {
      setToast({ type: 'error', message: 'Gagal membuka bukti: ' + (body?.error || 'terjadi kesalahan.') });
      return;
    }
    window.open(body.url, '_blank', 'noopener,noreferrer');
  };

  if (status === 'loading') {
    return (
      <section className="min-h-screen flex items-center justify-center bg-[#F4F4F4]">
        <LoadingState label="Memuat data..." />
      </section>
    );
  }

  if (status === 'denied') {
    return (
      <section className="min-h-screen flex items-center justify-center bg-[#F4F4F4] px-6">
        <div className="w-full max-w-[420px] border-t-4 border-madael-red bg-white p-8 text-center">
          <p className="text-sm text-black mb-6">Halaman ini khusus pemegang akses Kelola Reimbursement.</p>
          <Link
            href="/employee/dashboard"
            className="inline-block bg-madael-red text-white px-6 py-2.5 text-sm font-medium tracking-[0.04em] hover:bg-madael-dark transition-colors"
          >
            Kembali
          </Link>
        </div>
      </section>
    );
  }

  if (loadError) {
    return (
      <div className="max-w-[1000px] mx-auto px-6 py-10">
        <ErrorState message={loadError} onRetry={loadData} />
      </div>
    );
  }

  const selectClass =
    'border border-[#E0E0E0] px-3 py-2 text-sm text-black bg-white focus:outline-none focus:border-madael-red transition-colors';

  return (
    <div className="max-w-[1000px] mx-auto px-6 py-10">
      <Toast toast={toast} onDismiss={dismissToast} />
      <div className="mb-6">
        <h1 className="font-serif text-[28px] font-normal text-black tracking-[-0.02em]">Kelola Reimbursement</h1>
        <p className="text-sm text-[#6B6B6B] mt-1">Tinjau dan setujui/tolak klaim reimbursement karyawan.</p>
      </div>

      {totalSiapDibayar > 0 && (
        <div className="flex items-start gap-3 bg-white border-l-4 border-madael-red p-4 mb-6">
          <Wallet size={16} className="text-madael-red shrink-0 mt-0.5" />
          <p className="text-xs text-[#6B6B6B]">
            Total klaim <span className="font-medium text-black">disetujui, belum dibayar</span>: <span className="font-medium text-black">{formatRupiah(totalSiapDibayar)}</span>.
            Masukkan nominal per karyawan ke field <span className="font-medium">Kompensasi</span> saat generate/edit payroll run mereka,
            lalu klik &quot;Tandai Dibayar&quot; di baris terkait supaya tidak double-input bulan berikutnya.
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 mb-6">
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className={selectClass}
        >
          <option value="pending">Menunggu</option>
          <option value="approved">Disetujui (belum dibayar)</option>
          <option value="rejected">Ditolak</option>
          <option value="paid">Sudah Dibayar</option>
          <option value="cancelled">Dibatalkan</option>
          <option value="all">Semua</option>
        </select>
        <ExportCsvButton
          filename={`reimbursement-${statusFilter}-${tanggalUntukNamaFile()}`}
          headers={REIMBURSEMENT_CSV_HEADERS}
          loadRows={loadExportRows}
          disabled={loading || totalCount === 0}
          neutralizeFormulas
          label="Ekspor CSV"
        />
      </div>

      {actionError && <p className="text-xs text-red-600 mb-4">{actionError}</p>}

      {loading ? (
        <LoadingState label="Memuat klaim reimbursement..." />
      ) : (
        <div className="bg-white border border-[#E0E0E0] overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E0E0E0] text-left text-xs text-[#6B6B6B]">
                <th className="px-4 py-3 font-medium">Nama</th>
                <th className="px-4 py-3 font-medium">Tanggal</th>
                <th className="px-4 py-3 font-medium">Kategori</th>
                <th className="px-4 py-3 font-medium">Jumlah</th>
                <th className="px-4 py-3 font-medium">Deskripsi</th>
                <th className="px-4 py-3 font-medium">Bukti</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-0">
                    <EmptyState message="Tidak ada klaim yang cocok dengan filter ini." />
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="border-b border-[#E0E0E0] last:border-0">
                    <td className="px-4 py-3 text-black whitespace-nowrap">{empById[row.employee_id]?.nama || '—'}</td>
                    <td className="px-4 py-3 text-[#6B6B6B] whitespace-nowrap">{formatTanggal(row.created_at)}</td>
                    <td className="px-4 py-3 text-[#6B6B6B] capitalize">{row.kategori}</td>
                    <td className="px-4 py-3 text-black whitespace-nowrap">{formatRupiah(row.jumlah)}</td>
                    <td className="px-4 py-3 text-[#6B6B6B] max-w-[200px] truncate" title={row.deskripsi}>{row.deskripsi}</td>
                    <td className="px-4 py-3">
                      {row.bukti_path ? (
                        <button onClick={() => handleViewBukti(row)} className="inline-flex items-center gap-1 text-xs text-madael-red hover:text-madael-dark font-medium">
                          <Paperclip size={12} /> Lihat
                        </button>
                      ) : (
                        <span className="text-xs text-[#9A9A9A]">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={row.status} />
                      {row.status === 'rejected' && row.rejection_reason && (
                        <p className="text-[11px] text-[#9A9A9A] mt-1 max-w-[160px]" title={row.rejection_reason}>{row.rejection_reason}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {row.status === 'pending' && row.employee_id === employee?.id && (
                        // Hanya tampilan; penegakan sebenarnya ada di rute server
                        // (/api/reimbursement/[id]/status).
                        <span className="text-xs text-[#9A9A9A]" title="Tidak boleh memproses klaim milik sendiri.">
                          Klaim sendiri
                        </span>
                      )}
                      {row.status === 'pending' && row.employee_id !== employee?.id && (
                        <div className="flex items-center justify-end gap-3">
                          <button
                            onClick={() => handleDecision(row, 'approved')}
                            disabled={actingId === row.id}
                            className="inline-flex items-center gap-1 text-xs text-green-700 hover:text-green-900 font-medium disabled:opacity-50"
                          >
                            <Check size={12} /> Setujui
                          </button>
                          <button
                            onClick={() => handleDecision(row, 'rejected')}
                            disabled={actingId === row.id}
                            className="inline-flex items-center gap-1 text-xs text-madael-red hover:text-madael-dark font-medium disabled:opacity-50"
                          >
                            <XIcon size={12} /> Tolak
                          </button>
                        </div>
                      )}
                      {row.status === 'approved' && (
                        <button
                          onClick={() => handleMarkPaid(row)}
                          disabled={actingId === row.id}
                          className="inline-flex items-center gap-1 text-xs text-blue-700 hover:text-blue-900 font-medium disabled:opacity-50"
                        >
                          <Wallet size={12} /> Tandai Dibayar
                        </button>
                      )}
                      {(row.status === 'rejected' || row.status === 'paid' || row.status === 'cancelled') && (
                        <span className="text-xs text-[#9A9A9A]">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {!loading && (
        <PaginationBar
          page={page}
          pageSize={pageSize}
          totalCount={totalCount}
          onPageChange={setPage}
          onPageSizeChange={(n) => { setPageSize(n); setPage(1); }}
          satuan="klaim"
        />
      )}

      {/* Alasan penolakan / catatan "dibayar" — sebelumnya window.prompt().
          Isiannya tetap opsional. */}
      <ConfirmDialog
        open={Boolean(dialog)}
        title={dialog?.kind === 'reject' ? 'Tolak Klaim' : 'Tandai Dibayar'}
        message={
          dialog
            ? `${dialog.kind === 'reject' ? 'Tolak' : 'Tandai sudah dibayar:'} klaim ${empById[dialog.row.employee_id]?.nama || 'karyawan'} sebesar ${formatRupiah(dialog.row.jumlah)}${dialog.kind === 'reject' ? '?' : '.'}`
            : ''
        }
        inputLabel={
          dialog?.kind === 'reject'
            ? 'Alasan penolakan (opsional)'
            : 'Catatan (opsional) — mis. periode payroll run tempat klaim ini dimasukkan'
        }
        value={dialogText}
        onChange={setDialogText}
        confirmLabel={dialog?.kind === 'reject' ? 'Tolak' : 'Tandai Dibayar'}
        busy={Boolean(dialog) && actingId === dialog.row.id}
        onConfirm={handleDialogConfirm}
        onCancel={closeDialog}
      />
    </div>
  );
}
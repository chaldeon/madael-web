'use client';

import { useRef, useState } from 'react';
import { Clock, X } from 'lucide-react';
import ConfirmDialog from '@/components/ConfirmDialog';
import { useModalDismiss } from '@/lib/useModalDismiss';
import {
  SOP_STAGES,
  SOP_STATUSES,
  isValidSopStatus,
  sopMapsToPipeline,
  sopRequiresReason,
  sopStatusLabel,
} from '@/lib/applicationSopStatus';
import {
  MAX_REASON_LENGTH,
  REJECTION_REASON_OTHER,
  REJECTION_REASON_PRESETS,
  buildRejectionReason,
} from '@/lib/applicationStatus';

// Kontrol ubah status SOP satu pelamar (hanya Tim Internal; Freelancer tidak
// pernah memuat komponen ini). Perubahan lewat PATCH /api/applications/[id]/status-sop,
// yang menegakkan akses, alasan wajib, dan konflik (409).
//
// Props:
//  - app: baris pelamar ({ id, nama, status, status_sop, status_sop_updated_at, job_listings })
//  - onChanged({ status_sop, status_sop_updated_at, status }): perbarui baris lokal
//  - onNotify({ type, message }): tampilkan toast di halaman

const formatWaktu = (value) =>
  new Date(value).toLocaleString('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });

const OUT_OF_STAGE_LABEL = 'Di luar tahap';

const GROUPS = [
  ...SOP_STAGES.map((stage) => ({
    key: stage.key,
    label: stage.label,
    items: SOP_STATUSES.filter((s) => s.stage === stage.key),
  })),
  { key: 'none', label: OUT_OF_STAGE_LABEL, items: SOP_STATUSES.filter((s) => s.stage === null) },
].filter((g) => g.items.length > 0);

export default function StatusSopControl({ app, onChanged, onNotify }) {
  const current = app.status_sop || null;
  const currentKnown = isValidSopStatus(current);

  const [pending, setPending] = useState(null); // key status SOP tujuan
  const [preset, setPreset] = useState('');
  const [detail, setDetail] = useState('');
  const [reasonError, setReasonError] = useState(null);
  const [saving, setSaving] = useState(false);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyList, setHistoryList] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState(null);
  const historyReqRef = useRef(0); // buang respons basi kalau modal sudah ditutup/dibuka ulang

  const pendingLabel = pending ? sopStatusLabel(pending) : '';
  const pendingMapped = pending ? sopMapsToPipeline(pending) : null;
  const pendingNeedsReason = pending ? sopRequiresReason(pending) : false;

  const closeConfirm = () => {
    if (saving) return;
    setPending(null);
    setPreset('');
    setDetail('');
    setReasonError(null);
  };

  const handleSelect = (key) => {
    if (!isValidSopStatus(key) || key === current) return;
    setPreset('');
    setDetail('');
    setReasonError(null);
    setPending(key);
  };

  const handleConfirm = async () => {
    if (!pending || saving) return;
    let reason;
    if (pendingNeedsReason) {
      reason = buildRejectionReason(preset, detail);
      if (!reason) {
        setReasonError(preset === REJECTION_REASON_OTHER ? 'Isi keterangan alasan.' : 'Pilih alasan.');
        return;
      }
    }
    setSaving(true);
    let json = {};
    let ok = false;
    let networkError = false;
    try {
      const res = await fetch(`/api/applications/${app.id}/status-sop`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ statusSop: pending, reason, expectedStatusSop: current }),
      });
      json = await res.json().catch(() => ({}));
      ok = res.ok;
    } catch {
      networkError = true;
    }
    setSaving(false);

    if (networkError) {
      onNotify?.({ type: 'error', message: 'Gagal mengubah status SOP. Periksa koneksi Anda.' });
      return;
    }
    if (!ok) {
      // 409 (diubah orang lain) juga lewat sini; pesan servernya sudah menyuruh muat ulang.
      onNotify?.({ type: 'error', message: 'Gagal mengubah status SOP: ' + (json.error || 'terjadi kesalahan.') });
      closeConfirm();
      return;
    }

    onChanged?.({
      status_sop: json.statusSop ?? pending,
      status_sop_updated_at: json.statusSopUpdatedAt ?? new Date().toISOString(),
      status: json.status ?? app.status,
    });
    onNotify?.({
      type: 'success',
      message: json.warning
        ? `Status SOP menjadi ${json.statusSopLabel || pendingLabel}. ${json.warning}`
        : `Status SOP ${app.nama} menjadi ${json.statusSopLabel || pendingLabel}.`,
    });
    setPending(null);
    setPreset('');
    setDetail('');
    setReasonError(null);
  };

  const openHistory = async () => {
    const req = historyReqRef.current + 1;
    historyReqRef.current = req;
    setHistoryOpen(true);
    setHistoryList([]);
    setHistoryError(null);
    setHistoryLoading(true);
    let list = [];
    let errMsg = null;
    try {
      const res = await fetch(`/api/applications/${app.id}/status-sop`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) errMsg = json.error || 'Gagal memuat riwayat status SOP.';
      else list = json.history || [];
    } catch {
      errMsg = 'Gagal memuat riwayat status SOP. Periksa koneksi Anda.';
    }
    if (historyReqRef.current !== req) return;
    setHistoryList(list);
    setHistoryError(errMsg);
    setHistoryLoading(false);
  };

  const closeHistory = () => {
    historyReqRef.current += 1;
    setHistoryOpen(false);
  };
  const handleHistoryBackdrop = useModalDismiss(historyOpen, closeHistory, false);

  const labelOf = (key) => sopStatusLabel(key) || key || '—';

  return (
    <>
      <div className="flex flex-col items-start gap-1">
        <span className="text-[10px] font-medium text-[#9A9A9A]">Status SOP</span>
        <select
          value={current || ''}
          disabled={saving}
          onChange={(e) => handleSelect(e.target.value)}
          aria-label={`Status SOP ${app.nama}`}
          className="max-w-[170px] text-xs font-medium px-2.5 py-1.5 border border-[#E0E0E0] bg-white text-[#3D3D3D] focus:outline-none focus:border-madael-red cursor-pointer"
        >
          {!current && (
            <option value="" disabled>
              Belum diatur
            </option>
          )}
          {current && !currentKnown && (
            <option value={current} disabled>
              {current}
            </option>
          )}
          {GROUPS.map((g) => (
            <optgroup key={g.key} label={g.label}>
              {g.items.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        {app.status_sop_updated_at && (
          <span className="text-[10px] text-[#9A9A9A]">{formatWaktu(app.status_sop_updated_at)}</span>
        )}
        <button
          type="button"
          onClick={openHistory}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-madael-red hover:text-madael-dark"
        >
          <Clock size={12} /> Riwayat SOP
        </button>
      </div>

      <ConfirmDialog
        open={Boolean(pending)}
        title="Ubah Status SOP"
        message={
          pending ? (
            <>
              Ubah status SOP <strong>{app.nama}</strong> dari <strong>{current ? labelOf(current) : 'Belum diatur'}</strong>{' '}
              menjadi <strong>{pendingLabel}</strong>?
              {pendingMapped && pendingMapped !== app.status && (
                <>
                  {' '}
                  Status pelamar akan menjadi <strong>{pendingMapped}</strong>.
                </>
              )}
              {pendingNeedsReason && (
                <span className="block mt-3">
                  <span className="block text-xs font-medium text-[#3D3D3D] mb-1.5">Alasan</span>
                  <select
                    value={preset}
                    disabled={saving}
                    onChange={(e) => {
                      setPreset(e.target.value);
                      setReasonError(null);
                    }}
                    className="w-full border border-[#E0E0E0] px-3 py-2 text-sm text-black bg-white focus:outline-none focus:border-madael-red transition-colors"
                  >
                    <option value="">Pilih alasan...</option>
                    {REJECTION_REASON_PRESETS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  {reasonError && <span className="block text-xs text-red-600 mt-1.5">{reasonError}</span>}
                </span>
              )}
            </>
          ) : (
            ''
          )
        }
        confirmLabel="Ya, Ubah"
        busy={saving}
        onConfirm={handleConfirm}
        onCancel={closeConfirm}
        {...(pendingNeedsReason
          ? {
              inputLabel: preset === REJECTION_REASON_OTHER ? 'Keterangan (wajib)' : 'Keterangan tambahan (opsional)',
              inputPlaceholder: 'Alasan hanya terlihat oleh tim rekrutmen.',
              inputMaxLength: Math.min(200, MAX_REASON_LENGTH),
              value: detail,
              onChange: (v) => {
                setDetail(v);
                setReasonError(null);
              },
            }
          : {})}
      />

      {historyOpen && (
        <div
          className="fixed inset-0 bg-black/40 flex items-center justify-center z-[1000] px-6"
          onClick={handleHistoryBackdrop}
        >
          <div
            className="bg-white w-full max-w-[480px] p-6 relative max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <button onClick={closeHistory} aria-label="Tutup" className="absolute top-4 right-4 text-[#9A9A9A] hover:text-black">
              <X size={18} />
            </button>
            <h2 className="text-sm font-medium text-black mb-1">Riwayat Status SOP</h2>
            <p className="text-xs text-[#6B6B6B] mb-4">
              {app.nama} — {app.job_listings?.title || 'CV Umum'}
            </p>

            <div className="flex-1 overflow-y-auto space-y-3 min-h-[60px]">
              {historyLoading && <p className="text-xs text-[#9A9A9A]">Memuat riwayat...</p>}
              {historyError && <p className="text-xs text-red-600">{historyError}</p>}
              {!historyLoading && !historyError && historyList.length === 0 && (
                <p className="text-xs text-[#9A9A9A]">Belum ada perubahan status SOP yang tercatat.</p>
              )}
              {historyList.map((h) => (
                <div key={h.id} className="border border-[#F0F0F0] bg-[#FAFAFA] px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-medium">
                    {h.from_status_sop && (
                      <>
                        <span className="px-1.5 py-0.5 bg-[#F4F4F4] text-[#3D3D3D]">{labelOf(h.from_status_sop)}</span>
                        <span className="text-[#9A9A9A]">→</span>
                      </>
                    )}
                    <span className="px-1.5 py-0.5 bg-[#E8F0FE] text-[#1A56DB]">{labelOf(h.to_status_sop)}</span>
                    {h.to_status_pipeline && (
                      <span className="text-[#9A9A9A]">· Status pelamar: {h.to_status_pipeline}</span>
                    )}
                  </div>
                  {h.reason && <p className="text-xs text-black whitespace-pre-wrap mt-1.5">Alasan: {h.reason}</p>}
                  <p className="text-[11px] text-[#9A9A9A] mt-1">
                    {h.changed_by_nama || 'Tidak diketahui'} · {formatWaktu(h.created_at)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

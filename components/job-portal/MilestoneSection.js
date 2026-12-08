'use client';

import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import ConfirmDialog from '@/components/ConfirmDialog';
import { callJsonApi } from '@/lib/apiClient';
import {
  MILESTONE_LEVELS,
  MILESTONE_NOTE_MAX,
  MILESTONE_RESULT,
  milestoneResultLabel,
} from '@/lib/freelancerMilestones';

// Bagian "Verifikasi Milestone" pada baris pelamar (FRE-TOOL-17b).
// Komponen ini hanya dipasang saat barisnya dibuka, jadi datanya dimuat per
// lamaran (bukan untuk semua baris sekaligus).
//
// Kontrak API (dibuat 17a, route /api/applications/[id]/milestones):
//  - GET  -> { milestones: [{ level, hasil, catatan, verifiedByNama, verifiedAt,
//              verifiedDate }], pic: null | { kode, nama } }
//            `pic` null (atau { hasPic: false }) = lamaran belum punya PIC Freelancer.
//  - POST { level, hasil, catatan? } -> 201; galat memakai { error } dengan
//            403 (bukan akses penuh), 409 (sudah diverifikasi / tanpa PIC).
//  Setelah POST berhasil, daftar dimuat ulang dari GET (sumber kebenaran tunggal),
//  jadi bentuk body 201 tidak bergantung pada UI ini.
//
// Props:
//  - app: baris pelamar ({ id, nama, job_listings })
//  - canVerify: true hanya untuk akses penuh Job Portal (server tetap menegakkan)
//  - onNotify({ type, message }): tampilkan toast di halaman

// Satu-satunya tempat teks penjelasan cut-off.
const CUTOFF_WARNING =
  'Tanggal verifikasi menjadi dasar cut-off bulanan Freelancer. Setelah disimpan, hasil tidak dapat diubah dari aplikasi.';

const NO_PIC_NOTICE = 'Tetapkan PIC Freelancer terlebih dahulu';

const RESULT_BADGE = {
  [MILESTONE_RESULT.YA]: 'bg-[#DCFCE7] text-[#166534]',
  [MILESTONE_RESULT.TIDAK]: 'bg-[#F4F4F4] text-[#3D3D3D]',
};

// verifiedDate = tanggal WIB 'YYYY-MM-DD' dari server. Diformat sebagai tanggal
// kalender murni (UTC) supaya zona waktu browser tidak menggeser harinya.
function formatTanggalWib(verifiedDate, verifiedAt) {
  const match = typeof verifiedDate === 'string' ? verifiedDate.match(/^(\d{4})-(\d{2})-(\d{2})/) : null;
  if (match) {
    const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    return `${d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })} WIB`;
  }
  if (verifiedAt) {
    const d = new Date(verifiedAt);
    if (!Number.isNaN(d.getTime())) {
      return `${d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' })} WIB`;
    }
  }
  return '—';
}

export default function MilestoneSection({ app, canVerify, onNotify }) {
  const appId = app.id;

  // Dimulai dari 'loading' karena komponen baru dipasang saat baris dibuka.
  const [load, setLoad] = useState({ status: 'loading', milestones: [], pic: null, error: null });
  const [reloadKey, setReloadKey] = useState(0);

  const [pendingLevel, setPendingLevel] = useState(null); // key level yang sedang diverifikasi
  const [hasil, setHasil] = useState('');
  const [catatan, setCatatan] = useState('');
  const [choiceError, setChoiceError] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    callJsonApi(`/api/applications/${appId}/milestones`, 'GET').then((res) => {
      if (cancelled) return; // baris sudah ditutup / diganti
      if (!res.ok) {
        setLoad((prev) => ({ ...prev, status: 'error', error: res.error }));
        return;
      }
      const pic = res.data?.pic ?? null;
      setLoad({
        status: 'ready',
        milestones: Array.isArray(res.data?.milestones) ? res.data.milestones : [],
        pic: pic && pic.hasPic !== false ? pic : null,
        error: null,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [appId, reloadKey]);

  const retry = () => {
    setLoad((prev) => ({ ...prev, status: 'loading', error: null }));
    setReloadKey((k) => k + 1);
  };

  const byLevel = new Map(load.milestones.map((m) => [m.level, m]));
  const hasPic = !!load.pic;
  const pendingMeta = pendingLevel ? MILESTONE_LEVELS.find((l) => l.key === pendingLevel) : null;

  const openDialog = (levelKey) => {
    setHasil('');
    setCatatan('');
    setChoiceError(false);
    setPendingLevel(levelKey);
  };

  const closeDialog = () => {
    if (saving) return;
    setPendingLevel(null);
    setHasil('');
    setCatatan('');
    setChoiceError(false);
  };

  const handleConfirm = async () => {
    if (!pendingMeta || saving) return;
    if (hasil !== MILESTONE_RESULT.YA && hasil !== MILESTONE_RESULT.TIDAK) {
      setChoiceError(true);
      return;
    }
    setSaving(true);
    const res = await callJsonApi(`/api/applications/${appId}/milestones`, 'POST', {
      level: pendingMeta.key,
      hasil,
      catatan: catatan.trim() || undefined,
    });
    setSaving(false);

    if (!res.ok) {
      // 409 (sudah diverifikasi / PIC dilepas) dan 404: muat ulang supaya tampilan sesuai kondisi sebenarnya.
      if (res.status === 409 || res.status === 404) setReloadKey((k) => k + 1);
      onNotify?.({ type: 'error', message: 'Gagal memverifikasi milestone: ' + res.error });
      setPendingLevel(null);
      setHasil('');
      setCatatan('');
      setChoiceError(false);
      return;
    }

    onNotify?.({
      type: 'success',
      message: `Milestone ${pendingMeta.label} ${app.nama}: ${milestoneResultLabel(pendingMeta.key, hasil)}.`,
    });
    setReloadKey((k) => k + 1);
    setPendingLevel(null);
    setHasil('');
    setCatatan('');
    setChoiceError(false);
  };

  const dialogMessage = pendingMeta ? (
    <>
      <span className="block text-[#6B6B6B]">
        {app.nama} — {app.job_listings?.title || 'CV Umum'}
      </span>
      <span className="block font-medium mt-2">{pendingMeta.question}</span>
      <span role="radiogroup" aria-label={pendingMeta.question} className="block mt-1.5 space-y-1.5">
        {[MILESTONE_RESULT.YA, MILESTONE_RESULT.TIDAK].map((value) => (
          <label key={value} className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="radio"
              name={`milestone-hasil-${appId}`}
              value={value}
              checked={hasil === value}
              disabled={saving}
              onChange={() => {
                setHasil(value);
                setChoiceError(false);
              }}
              className="accent-[#B91C1C]"
            />
            {pendingMeta.resultLabel[value]}
          </label>
        ))}
      </span>
      {choiceError && (
        <span role="alert" className="block text-xs text-madael-red mt-1.5">
          Pilih hasil verifikasi terlebih dahulu.
        </span>
      )}
      <span className="block mt-3 text-xs bg-[#FEF3C7] text-[#92700C] px-3 py-2">{CUTOFF_WARNING}</span>
    </>
  ) : null;

  return (
    <div className="px-8 py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <h3 className="text-xs font-medium text-black tracking-[0.04em] uppercase">Verifikasi Milestone</h3>
        {hasPic && (
          <span className="text-xs text-[#6B6B6B]">
            PIC: <span className="text-black">{load.pic.nama || 'Freelancer'}</span>
            {load.pic.kode ? ` (${load.pic.kode})` : ''}
          </span>
        )}
      </div>

      {load.status === 'loading' && <p className="text-xs text-[#6B6B6B]">Memuat milestone...</p>}

      {load.status === 'error' && (
        <div className="text-xs">
          <p className="text-madael-red mb-1.5">Gagal memuat milestone: {load.error}</p>
          <button
            type="button"
            onClick={retry}
            className="font-medium text-madael-red hover:text-madael-dark"
          >
            Coba lagi
          </button>
        </div>
      )}

      {load.status === 'ready' && (
        <>
          {!hasPic && (
            <p className="inline-flex items-center gap-1.5 text-xs text-[#92700C] bg-[#FEF3C7] px-3 py-2 mb-3">
              <Lock size={12} /> {NO_PIC_NOTICE}
            </p>
          )}
          <ul className="divide-y divide-[#F0F0F0] border border-[#F0F0F0] bg-white">
            {MILESTONE_LEVELS.map((level) => {
              const m = byLevel.get(level.key);
              return (
                <li key={level.key} className="flex flex-wrap items-start gap-x-4 gap-y-1.5 px-4 py-3 text-xs">
                  <div className="w-12 shrink-0 font-medium text-black pt-0.5">{level.label}</div>
                  {m ? (
                    <div className="flex-1 min-w-[200px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-[11px] font-medium px-2 py-0.5 ${
                            RESULT_BADGE[m.hasil] || 'bg-[#F4F4F4] text-[#3D3D3D]'
                          }`}
                        >
                          {milestoneResultLabel(level.key, m.hasil)}
                        </span>
                        <span className="text-[#3D3D3D]">{formatTanggalWib(m.verifiedDate, m.verifiedAt)}</span>
                        <span className="text-[#6B6B6B]">oleh {m.verifiedByNama || '—'}</span>
                      </div>
                      {m.catatan && (
                        <p className="mt-1 text-[#3D3D3D] whitespace-pre-wrap break-words">{m.catatan}</p>
                      )}
                    </div>
                  ) : (
                    <div className="flex-1 min-w-[200px] flex flex-wrap items-center gap-3">
                      <span className="text-[#9A9A9A]">Belum diverifikasi</span>
                      {canVerify && hasPic && (
                        <button
                          type="button"
                          onClick={() => openDialog(level.key)}
                          className="font-medium text-madael-red hover:text-madael-dark"
                        >
                          Verifikasi
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}

      <ConfirmDialog
        open={!!pendingMeta}
        title={pendingMeta ? `Verifikasi Milestone ${pendingMeta.label}` : ''}
        message={dialogMessage}
        confirmLabel="Simpan Verifikasi"
        busyLabel="Menyimpan..."
        busy={saving}
        onConfirm={handleConfirm}
        onCancel={closeDialog}
        inputLabel="Catatan (opsional)"
        inputPlaceholder="Mis. alasan hasil verifikasi"
        inputMaxLength={MILESTONE_NOTE_MAX}
        value={catatan}
        onChange={setCatatan}
      />
    </div>
  );
}

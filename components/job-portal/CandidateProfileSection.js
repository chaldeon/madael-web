'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, Lock, Upload } from 'lucide-react';
import ConfirmDialog from '@/components/ConfirmDialog';
import { callJsonApi } from '@/lib/apiClient';
import { friendlyCaught } from '@/lib/errorMessage';
import { UPLOAD_MAX_LABEL } from '@/lib/uploadLimits';
import {
  CP_ACCEPT,
  CP_LABEL_JENIS,
  CP_LABEL_PENGUNGGAH,
  CP_PESAN_GANTI,
} from '@/lib/candidateProfileConfig';
import { formatTanggalCp, kirimBerkasCp, unduhBerkasCp, validasiFileCp } from '@/lib/candidateProfileClient';

// Bagian "Candidate Profile" pada baris pelamar internal (FRE-TOOL-16b). Hanya dipasang
// saat barisnya dibuka, jadi metadata dimuat per lamaran (bukan untuk semua baris).
//
// Kontrak API (16a, route /api/applications/[id]/cp dan .../cp/berkas):
//  - GET  -> { cp: { has_cp, file_name, uploaded_at, uploaded_by: 'freelancer' | 'tim' | null } }
//  - POST multipart `file` -> { success: true, cp }; 409 bila lamaran belum punya PIC
//    Freelancer; 403 bila lamaran di luar scope lowongan reviewer.
//  - GET .../berkas (inline) dan ?download=1 (unduhan).
// Tim boleh mengganti CP pada status lamaran apa pun (tidak ada kunci status di sisi Tim).
//
// Props:
//  - app: baris pelamar ({ id, nama })
//  - hasPic: true/false bila status PIC sudah diketahui, null bila belum (server tetap
//    menjawab 409 untuk lamaran tanpa PIC)
//  - onNotify({ type, message }): toast halaman

const NO_PIC_NOTICE = 'Tetapkan PIC Freelancer terlebih dahulu sebelum mengunggah Candidate Profile.';

const btnClass =
  'inline-flex items-center gap-1.5 text-xs px-3 py-1.5 border border-[#E0E0E0] bg-white text-[#3D3D3D] hover:border-madael-red hover:text-madael-red transition-colors whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:border-[#E0E0E0] disabled:hover:text-[#3D3D3D]';

export default function CandidateProfileSection({ app, hasPic, onNotify }) {
  const appId = app.id;
  const baseUrl = `/api/applications/${appId}/cp`;
  const inputRef = useRef(null);

  // Dimulai dari 'loading' karena komponen baru dipasang saat baris dibuka.
  const [load, setLoad] = useState({ status: 'loading', cp: null, error: null });
  const [reloadKey, setReloadKey] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [konfirmasiGanti, setKonfirmasiGanti] = useState(false);

  useEffect(() => {
    let cancelled = false;
    callJsonApi(baseUrl, 'GET').then((res) => {
      if (cancelled) return; // baris sudah ditutup / diganti
      if (!res.ok) {
        setLoad({ status: 'error', cp: null, error: res.error });
        return;
      }
      setLoad({ status: 'ready', cp: res.data?.cp ?? null, error: null });
    });
    return () => {
      cancelled = true;
    };
  }, [baseUrl, reloadKey]);

  const retry = () => {
    setLoad({ status: 'loading', cp: null, error: null });
    setReloadKey((k) => k + 1);
  };

  const cp = load.cp;
  const ada = Boolean(cp?.has_cp);
  const sibuk = uploading || downloading;
  const tanpaPic = hasPic === false;

  const tanganiGalat = (err, fallback) => {
    // 404/409: lamaran atau PIC-nya berubah sejak baris dibuka; muat ulang agar tampilan sesuai.
    if (err?.status === 404 || err?.status === 409) setReloadKey((k) => k + 1);
    onNotify?.({ type: 'error', message: friendlyCaught(err, fallback) });
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0] || null;
    // Dikosongkan supaya memilih file yang sama dua kali tetap memicu onChange.
    e.target.value = '';
    if (!file || uploading) return;

    const galatKlien = validasiFileCp(file);
    if (galatKlien) {
      onNotify?.({ type: 'error', message: galatKlien });
      return;
    }

    const mengganti = ada;
    setUploading(true);
    try {
      const meta = await kirimBerkasCp(baseUrl, file);
      if (meta?.has_cp) setLoad({ status: 'ready', cp: meta, error: null });
      else setReloadKey((k) => k + 1);
      onNotify?.({
        type: 'success',
        message: `Candidate Profile ${app.nama} berhasil ${mengganti ? 'diganti' : 'diunggah'}.`,
      });
    } catch (err) {
      tanganiGalat(err, 'Gagal mengunggah Candidate Profile.');
    } finally {
      setUploading(false);
    }
  };

  const handleUnduh = async () => {
    if (sibuk) return;
    setDownloading(true);
    try {
      await unduhBerkasCp(`${baseUrl}/berkas?download=1`, `CP_${app.nama || 'pelamar'}`);
    } catch (err) {
      tanganiGalat(err, 'Gagal mengunduh Candidate Profile.');
    } finally {
      setDownloading(false);
    }
  };

  // Dialog ditutup lebih dulu, lalu pemilih file dibuka dari klik yang sama.
  const handleLanjutGanti = () => {
    setKonfirmasiGanti(false);
    inputRef.current?.click();
  };

  return (
    <div className="px-8 py-5">
      <h3 className="text-xs font-medium text-black tracking-[0.04em] uppercase mb-3">Candidate Profile</h3>

      {load.status === 'loading' && <p className="text-xs text-[#6B6B6B]">Memuat Candidate Profile...</p>}

      {load.status === 'error' && (
        <div className="text-xs">
          <p className="text-madael-red mb-1.5">Gagal memuat Candidate Profile: {load.error}</p>
          <button type="button" onClick={retry} className="font-medium text-madael-red hover:text-madael-dark">
            Coba lagi
          </button>
        </div>
      )}

      {load.status === 'ready' && (
        <div className="space-y-3">
          {tanpaPic && (
            <p className="inline-flex items-center gap-1.5 text-xs text-[#92700C] bg-[#FEF3C7] px-3 py-2">
              <Lock size={12} /> {NO_PIC_NOTICE}
            </p>
          )}

          <div className="text-xs">
            {ada ? (
              <div className="text-[#3D3D3D]">
                <span className="font-medium text-black break-all">{cp.file_name || 'Candidate Profile'}</span>
                <span className="block text-[#6B6B6B] mt-0.5">
                  Diunggah {formatTanggalCp(cp.uploaded_at)} WIB
                  {cp.uploaded_by ? ` oleh ${CP_LABEL_PENGUNGGAH[cp.uploaded_by] || cp.uploaded_by}` : ''}
                </span>
              </div>
            ) : (
              <span className="text-[#9A9A9A]">Belum ada Candidate Profile</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {ada && (
              <>
                <a
                  href={`${baseUrl}/berkas`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Lihat Candidate Profile ${app.nama}`}
                  className={btnClass}
                >
                  Lihat
                </a>
                <button
                  type="button"
                  onClick={handleUnduh}
                  disabled={sibuk}
                  aria-label={`Unduh Candidate Profile ${app.nama}`}
                  className={btnClass}
                >
                  <Download size={12} />
                  {downloading ? 'Mengunduh...' : 'Unduh'}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => (ada ? setKonfirmasiGanti(true) : inputRef.current?.click())}
              disabled={sibuk || tanpaPic}
              aria-label={`${ada ? 'Ganti' : 'Unggah'} Candidate Profile ${app.nama}`}
              className={btnClass}
            >
              <Upload size={12} />
              {uploading ? 'Mengunggah...' : ada ? 'Ganti' : 'Unggah'}
            </button>
          </div>

          <p className="text-[11px] text-[#9A9A9A]">
            Format {CP_LABEL_JENIS}, maksimal {UPLOAD_MAX_LABEL}. Satu berkas per lamaran.
          </p>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={CP_ACCEPT}
        onChange={handleFile}
        aria-label={`Pilih file Candidate Profile ${app.nama}`}
        className="hidden"
      />

      <ConfirmDialog
        open={konfirmasiGanti}
        title="Ganti Candidate Profile"
        message={
          <>
            Ganti Candidate Profile <strong>{app.nama}</strong>? {CP_PESAN_GANTI}
          </>
        }
        confirmLabel="Pilih File Pengganti"
        onConfirm={handleLanjutGanti}
        onCancel={() => setKonfirmasiGanti(false)}
      />
    </div>
  );
}

'use client';

import { useRef, useState } from 'react';
import { Download, Lock, Upload } from 'lucide-react';
import ConfirmDialog from '@/components/ConfirmDialog';
import { friendlyCaught } from '@/lib/errorMessage';
import {
  CP_ACCEPT,
  CP_PESAN_GANTI,
  bolehUnggahCpFreelancer,
  pesanCpTerkunci,
} from '@/lib/candidateProfileConfig';
import { formatTanggalCp, kirimBerkasCp, unduhBerkasCp, validasiFileCp } from '@/lib/candidateProfileClient';

// Sel "Candidate Profile" pada Pelamar Saya (FRE-TOOL-16b). Satu sel = satu lamaran
// milik Freelancer yang login; semua aksi memanggil route Freelancer
//   /api/freelancer/applicants/[id]/cp        (POST unggah/ganti)
//   /api/freelancer/applicants/[id]/cp/berkas (GET lihat; ?download=1 unduh)
// yang menegakkan kepemilikan (404 untuk lamaran orang lain) dan kunci status (409).
// Pengecekan di komponen ini hanya kenyamanan.
//
// Props:
//  - app: { id, nama, status, cp } — `cp` dari daftar: { ada, uploaded_at } atau null
//    (status CP gagal dimuat server; tidak ada aksi sampai daftar dimuat ulang).
//  - onChanged({ ada, uploaded_at }): perbarui baris di daftar setelah unggah sukses.
//  - onNotify({ type, message }): toast halaman.
//  - onRefresh(): muat ulang daftar (dipakai saat server menjawab 404/409 sehingga
//    tampilan baris mungkin sudah usang).
//  - onUnauthorized(): sesi habis -> halaman pindah ke login.

const btnClass =
  'inline-flex items-center gap-1.5 text-xs px-3 py-1.5 border border-[#E0E0E0] text-[#3D3D3D] hover:border-madael-red hover:text-madael-red transition-colors whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:border-[#E0E0E0] disabled:hover:text-[#3D3D3D]';

export default function CandidateProfileCell({ app, onChanged, onNotify, onRefresh, onUnauthorized }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [konfirmasiGanti, setKonfirmasiGanti] = useState(false);

  const cp = app.cp;
  const sibuk = uploading || downloading;
  const bolehUbah = bolehUnggahCpFreelancer(app.status);
  const baseUrl = `/api/freelancer/applicants/${app.id}/cp`;

  const tanganiGalat = (err, fallback) => {
    if (err?.status === 401) {
      onUnauthorized?.();
      return;
    }
    // 404/409: kepemilikan atau status lamaran berubah sejak daftar dimuat.
    if (err?.status === 404 || err?.status === 409) onRefresh?.();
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

    const mengganti = Boolean(cp?.ada);
    setUploading(true);
    try {
      const meta = await kirimBerkasCp(baseUrl, file);
      if (meta?.has_cp) {
        onChanged?.({ ada: true, uploaded_at: meta.uploaded_at ?? null });
      } else {
        onRefresh?.();
      }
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

  // Dialog konfirmasi ditutup lebih dulu, lalu pemilih file dibuka dari klik yang sama
  // (masih dalam gerakan pengguna, jadi tidak diblokir browser).
  const handleLanjutGanti = () => {
    setKonfirmasiGanti(false);
    inputRef.current?.click();
  };

  if (cp === null || cp === undefined) {
    return <span className="text-xs text-[#9A9A9A]">Status belum bisa dimuat</span>;
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <span className={`text-xs ${cp.ada ? 'text-[#166534]' : 'text-[#9A9A9A]'}`}>
        {cp.ada ? `Ada (diunggah ${formatTanggalCp(cp.uploaded_at)})` : 'Belum ada'}
      </span>

      <div className="flex flex-wrap items-center gap-2">
        {cp.ada && (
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
          onClick={() => (cp.ada ? setKonfirmasiGanti(true) : inputRef.current?.click())}
          disabled={sibuk || !bolehUbah}
          aria-label={`${cp.ada ? 'Ganti' : 'Unggah'} Candidate Profile ${app.nama}`}
          className={btnClass}
        >
          <Upload size={12} />
          {uploading ? 'Mengunggah...' : cp.ada ? 'Ganti' : 'Unggah'}
        </button>
      </div>

      {!bolehUbah && (
        <p className="inline-flex items-start gap-1.5 text-[11px] text-[#92700C] max-w-[220px]" title={pesanCpTerkunci(app.status)}>
          <Lock size={11} className="shrink-0 mt-0.5" />
          Terkunci: lamaran sudah {app.status}.
        </p>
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

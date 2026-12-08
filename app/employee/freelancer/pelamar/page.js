'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, X, Users, Download } from 'lucide-react';
import { callJsonApi } from '@/lib/apiClient';
import { friendlyCaught } from '@/lib/errorMessage';
import {
  FREELANCER_APPLICANT_PAGE_SIZE_DEFAULT,
  FREELANCER_APPLICANT_DEFAULT_SORT,
  FREELANCER_APPLICANT_DEFAULT_DIR,
  FREELANCER_APPLICANT_STATUSES,
} from '@/lib/freelancerApplicants';
import SortableHeader from '@/components/SortableHeader';
import PaginationBar from '@/components/PaginationBar';
import LoadingState from '@/components/LoadingState';
import ErrorState from '@/components/ErrorState';
import CvPreviewModal from '@/components/CvPreviewModal';
import Toast from '@/components/employee-list/Toast';
import ApplicantStatusBadge from '@/components/freelancer/ApplicantStatusBadge';
import CandidateProfileCell from '@/components/freelancer/CandidateProfileCell';

const PAGE_SIZE = FREELANCER_APPLICANT_PAGE_SIZE_DEFAULT;

const selectClass =
  'border border-[#E0E0E0] px-3 py-2 text-sm text-black bg-white focus:outline-none focus:border-madael-red transition-colors';

// Tanggal melamar dalam WIB (Asia/Jakarta), format Indonesia. Dipaksa WIB supaya tidak
// bergeser mengikuti zona waktu perangkat.
function formatTanggalWib(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

// Pelamar Saya (FRE-TOOL-14a/14b): tabel lamaran yang PIC-nya Freelancer yang login.
// Read-only; data HANYA dari GET /api/freelancer/applicants (FRE-TOOL-13). Pencarian,
// filter, sortir, dan halaman semuanya menjadi parameter API; tidak ada pembacaan tabel
// `applications` dari browser dan tidak ada penyaringan di klien. Kepemilikan, gate, dan
// bentuk respons ditegakkan server.
//
// Aksi CV (14b): "Lihat CV" membuka CvPreviewModal dengan cvUrl route Freelancer
// (/api/freelancer/applicants/[id]/cv; 404 bila bukan milik Freelancer yang login);
// "Unduh" mengambil file lewat fetch supaya galat (CV hilang di Drive, 404/415) tampil
// sebagai pesan ramah, bukan JSON mentah di tab baru. Kedua aksi nonaktif bila has_cv
// false. Tab "Pelamar Saya" sudah live di FREELANCER_TABS.
//
// Candidate Profile (16b): kolom CP memakai CandidateProfileCell (unggah / ganti / lihat /
// unduh lewat route CP Freelancer). Status CP (`cp: { ada, uploaded_at }`) datang dari
// daftar yang sama; setelah unggah sukses hanya baris itu yang diperbarui di klien.

// Nama file unduhan: dari Content-Disposition route CV bila ada, selain itu dari nama
// pelamar. Dibersihkan supaya aman sebagai nama file.
function namaFileCv(res, nama) {
  const header = res.headers.get('Content-Disposition') || '';
  const cocok = header.match(/filename="([^"]+)"/);
  const mentah = cocok?.[1] || `CV_${nama || 'pelamar'}.pdf`;
  const bersih = mentah.replace(/[^a-zA-Z0-9._-]+/g, '_');
  return bersih.toLowerCase().endsWith('.pdf') ? bersih : `${bersih}.pdf`;
}

export default function FreelancerPelamarPage() {
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState('');
  // Pencarian di-debounce supaya tiap ketikan tidak langsung menembak server.
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filterJob, setFilterJob] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [sortField, setSortField] = useState(FREELANCER_APPLICANT_DEFAULT_SORT);
  const [sortDir, setSortDir] = useState(FREELANCER_APPLICANT_DEFAULT_DIR[FREELANCER_APPLICANT_DEFAULT_SORT]);
  const [page, setPage] = useState(1);
  const [reloadTick, setReloadTick] = useState(0);

  // Pratinjau CV (modal), unduhan yang sedang berjalan, dan toast hasil unduhan.
  const [cvApp, setCvApp] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);
  const [toast, setToast] = useState(null);

  // Opsi filter posisi dari respons terakhir yang berhasil; dipertahankan saat memuat
  // ulang supaya dropdown tidak berkedip.
  const [jobOptions, setJobOptions] = useState([]);

  // Hasil terakhir + kunci query yang menghasilkannya. `loading` diturunkan dari
  // perbedaan kunci (pola requestKey seperti Job Ad), tanpa setState sinkron di effect.
  const [result, setResult] = useState({ key: null, rows: [], totalCount: 0, error: null, status: null });

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const queryString = useMemo(() => {
    const sp = new URLSearchParams();
    sp.set('page', String(page));
    sp.set('pageSize', String(PAGE_SIZE));
    sp.set('sort', sortField);
    sp.set('dir', sortDir);
    if (filterStatus) sp.set('status', filterStatus);
    if (filterJob) sp.set('job', filterJob);
    if (debouncedSearch) sp.set('q', debouncedSearch);
    return sp.toString();
  }, [page, sortField, sortDir, filterStatus, filterJob, debouncedSearch]);

  const requestKey = `${queryString}|${reloadTick}`;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await callJsonApi(`/api/freelancer/applicants?${queryString}`, 'GET');
      if (cancelled) return;
      // Sesi habis: layar loading tetap tampil selama pindah ke login.
      if (res.status === 401) {
        router.replace('/employee/login');
        return;
      }
      // Halaman melewati akhir data (daftar menyusut): kembali ke halaman 1.
      if (res.ok && res.data?.outOfRange && page > 1) {
        setPage(1);
        return;
      }
      if (res.ok && Array.isArray(res.data?.jobOptions)) setJobOptions(res.data.jobOptions);
      setResult({
        key: requestKey,
        rows: res.ok ? res.data.applicants || [] : [],
        totalCount: res.ok ? res.data.totalCount || 0 : 0,
        error: res.ok ? null : res.error,
        status: res.ok ? null : res.status ?? null,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [queryString, requestKey, page, router]);

  const loading = result.key !== requestKey;
  const { rows, totalCount, error } = result;

  const filterAktif = Boolean(debouncedSearch || filterJob || filterStatus);
  const adaInputFilter = Boolean(searchQuery || filterJob || filterStatus);

  const handleSort = (colKey) => {
    if (sortField === colKey) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(colKey);
      setSortDir(FREELANCER_APPLICANT_DEFAULT_DIR[colKey] || 'asc');
    }
    setPage(1);
  };

  const handleFilterJob = (value) => {
    setFilterJob(value);
    setPage(1);
  };

  const handleFilterStatus = (value) => {
    setFilterStatus(value);
    setPage(1);
  };

  const handleReset = () => {
    setSearchQuery('');
    setDebouncedSearch('');
    setFilterJob('');
    setFilterStatus('');
    setPage(1);
  };

  const handlePageChange = (next) => {
    setPage(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDownloadCv = async (a) => {
    if (downloadingId) return;
    setDownloadingId(a.id);
    try {
      const res = await fetch(`/api/freelancer/applicants/${a.id}/cv?download=1`);
      if (res.status === 401) {
        router.replace('/employee/login');
        return;
      }
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setToast({ type: 'error', message: body?.error || 'Gagal mengunduh CV.' });
        return;
      }
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = namaFileCv(res, a.nama);
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
    } catch (err) {
      setToast({ type: 'error', message: friendlyCaught(err, 'Gagal mengunduh CV.') });
    } finally {
      setDownloadingId(null);
    }
  };

  const handleCpChanged = (appId, cp) => {
    setResult((prev) => ({ ...prev, rows: prev.rows.map((r) => (r.id === appId ? { ...r, cp } : r)) }));
  };

  const sortProps = { sortField, sortDir, onSort: handleSort };

  return (
    <div className="max-w-[1100px] mx-auto px-6 py-10">
      <div className="mb-8">
        <h1 className="font-serif text-[28px] font-normal text-black tracking-[-0.02em]">Pelamar Saya</h1>
        <p className="text-sm text-[#6B6B6B] mt-1">
          {result.key === null ? 'Memuat...' : error ? 'Daftar pelamar belum bisa dimuat.' : `${totalCount} pelamar`}
        </p>
      </div>

      <div className="flex flex-wrap gap-3 mb-6">
        <div className="relative flex-1 min-w-[240px] max-w-[360px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9A9A9A] pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama, email, atau telepon..."
            aria-label="Cari pelamar"
            className="w-full border border-[#E0E0E0] pl-8 pr-8 py-2 text-sm text-black bg-white focus:outline-none focus:border-madael-red transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Hapus pencarian"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#9A9A9A] hover:text-black"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <select
          value={filterJob}
          onChange={(e) => handleFilterJob(e.target.value)}
          className={`${selectClass} max-w-[240px]`}
          aria-label="Filter posisi"
        >
          <option value="">Semua posisi</option>
          {jobOptions.map((j) => (
            <option key={j.id} value={j.id}>
              {j.title}
            </option>
          ))}
        </select>

        <select
          value={filterStatus}
          onChange={(e) => handleFilterStatus(e.target.value)}
          className={selectClass}
          aria-label="Filter status"
        >
          <option value="">Semua status</option>
          {FREELANCER_APPLICANT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        {adaInputFilter && (
          <button
            type="button"
            onClick={handleReset}
            className="border border-[#E0E0E0] bg-white px-3 py-2 text-sm text-[#6B6B6B] hover:border-madael-red hover:text-madael-red transition-colors"
          >
            Reset filter
          </button>
        )}
      </div>

      <div className="bg-white border border-[#E0E0E0] overflow-x-auto">
        {loading ? (
          <LoadingState label="Memuat pelamar..." />
        ) : error ? (
          // 403 (gate) = pesan dari server apa adanya; mencoba lagi tidak mengubah hasilnya.
          <ErrorState message={error} onRetry={result.status === 403 ? undefined : () => setReloadTick((t) => t + 1)} />
        ) : rows.length === 0 ? (
          filterAktif ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 px-6 text-center">
              <Users size={20} className="text-[#C9C9C9]" />
              <p className="text-xs text-[#9A9A9A]">Tidak ada pelamar yang cocok dengan pencarian atau filter.</p>
              <button
                type="button"
                onClick={handleReset}
                className="border border-[#E0E0E0] bg-white px-3 py-2 text-xs text-[#6B6B6B] hover:border-madael-red hover:text-madael-red transition-colors"
              >
                Reset filter
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 py-12 px-6 text-center">
              <Users size={20} className="text-[#C9C9C9]" />
              <p className="text-sm font-medium text-black">Belum ada pelamar yang tercatat atas namamu</p>
              <p className="text-xs text-[#6B6B6B] max-w-[420px]">
                Bagikan link referral dari tab Job Ad kepada kandidat. Setelah kandidat melamar lewat link itu,
                lamarannya akan muncul di sini.
              </p>
              <Link
                href="/employee/freelancer/job-ad"
                className="bg-madael-red text-white px-5 py-2 text-xs font-medium tracking-[0.04em] hover:bg-madael-dark transition-colors"
              >
                Buka Job Ad
              </Link>
            </div>
          )
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E0E0E0] text-left text-xs text-[#6B6B6B] tracking-[0.04em]">
                <SortableHeader colKey="nama" label="Nama" {...sortProps} />
                <th className="px-5 py-3 font-medium whitespace-nowrap">Posisi</th>
                <SortableHeader colKey="created_at" label="Tanggal melamar" {...sortProps} />
                <SortableHeader colKey="status" label="Status" {...sortProps} />
                <th className="px-5 py-3 font-medium whitespace-nowrap">Kontak</th>
                <th className="px-5 py-3 font-medium whitespace-nowrap">CV</th>
                <th className="px-5 py-3 font-medium whitespace-nowrap">Candidate Profile</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id} className="border-b border-[#F0F0F0] last:border-0 align-top">
                  <td className="px-5 py-3.5 text-black">{a.nama}</td>
                  <td className="px-5 py-3.5 text-[#3D3D3D]">{a.posisi}</td>
                  <td className="px-5 py-3.5 text-[#6B6B6B] whitespace-nowrap">{formatTanggalWib(a.created_at)}</td>
                  <td className="px-5 py-3.5">
                    <ApplicantStatusBadge status={a.status} sopLabel={a.status_sop_label} />
                  </td>
                  <td className="px-5 py-3.5 text-[#6B6B6B]">
                    <div className="break-all">{a.email || '—'}</div>
                    {a.telepon && <div className="whitespace-nowrap">{a.telepon}</div>}
                  </td>
                  <td className="px-5 py-3.5">
                    {a.has_cv ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setCvApp(a)}
                          className="text-xs px-3 py-1.5 border border-[#E0E0E0] text-[#3D3D3D] hover:border-madael-red hover:text-madael-red transition-colors whitespace-nowrap"
                        >
                          Lihat CV
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadCv(a)}
                          disabled={downloadingId === a.id}
                          aria-label={`Unduh CV ${a.nama}`}
                          className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 border border-[#E0E0E0] text-[#3D3D3D] hover:border-madael-red hover:text-madael-red transition-colors whitespace-nowrap disabled:opacity-50 disabled:cursor-wait"
                        >
                          <Download size={12} />
                          {downloadingId === a.id ? 'Mengunduh...' : 'Unduh'}
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-[#9A9A9A] whitespace-nowrap">Tidak ada CV</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 min-w-[200px]">
                    <CandidateProfileCell
                      app={a}
                      onChanged={(cp) => handleCpChanged(a.id, cp)}
                      onNotify={setToast}
                      onRefresh={() => setReloadTick((t) => t + 1)}
                      onUnauthorized={() => router.replace('/employee/login')}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {!loading && !error && (
        <PaginationBar
          page={page}
          pageSize={PAGE_SIZE}
          totalCount={totalCount}
          onPageChange={handlePageChange}
          satuan="pelamar"
        />
      )}

      {cvApp && (
        <CvPreviewModal
          cvUrl={`/api/freelancer/applicants/${cvApp.id}/cv`}
          title={cvApp.nama}
          subtitle={cvApp.posisi}
          onClose={() => setCvApp(null)}
        />
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

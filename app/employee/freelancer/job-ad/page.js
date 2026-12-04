'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Briefcase } from 'lucide-react';
import { callJsonApi } from '@/lib/apiClient';
import LoadingState from '@/components/LoadingState';
import ErrorState from '@/components/ErrorState';
import EmptyState from '@/components/EmptyState';
import PaginationBar from '@/components/PaginationBar';
import Toast from '@/components/employee-list/Toast';
import JobAdCard from '@/components/freelancer/JobAdCard';
import { buildReferralLink } from '@/lib/freelancerReferral';

const PAGE_SIZE = 25;

// Tab Job Ad Freelancer (FRE-TOOL-10): daftar lowongan terbuka, read-only, dengan
// tombol "Salin link referral" per lowongan. Tidak ada form lamar di sini.
//
// Data dari GET /api/freelancer/job-ads (gate Freelancer + kolom publik saja + kode
// referral milik sendiri, semuanya ditegakkan server). Layout shell sudah menutup
// halaman ini dengan penjelasan bila syarat akses belum terpenuhi; respons 403 dari
// API tetap ditampilkan sebagai pesan bila halaman terbuka lewat jalur lain.
export default function FreelancerJobAdPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [reloadTick, setReloadTick] = useState(0);
  // key = permintaan terakhir yang selesai; loading diturunkan dari key (tanpa setState
  // sinkron di effect), pola yang sama dengan halaman Profil Saya.
  const [loaded, setLoaded] = useState({
    key: null,
    jobs: [],
    totalCount: 0,
    referralCode: null,
    error: null,
    status: null,
  });
  const [toast, setToast] = useState(null);
  const [manual, setManual] = useState({ jobId: null, link: '' });

  const requestKey = `${reloadTick}:${page}`;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await callJsonApi(`/api/freelancer/job-ads?page=${page}&pageSize=${PAGE_SIZE}`, 'GET');
      if (cancelled) return;
      // Sesi habis: layar loading tetap tampil selama pindah ke login.
      if (res.status === 401) {
        router.replace('/employee/login');
        return;
      }
      // Halaman melewati akhir data (lowongan baru ditutup): kembali ke halaman 1.
      if (res.ok && res.data?.outOfRange && page > 1) {
        setPage(1);
        return;
      }
      setLoaded({
        key: requestKey,
        jobs: res.ok ? res.data.jobs || [] : [],
        totalCount: res.ok ? res.data.totalCount || 0 : 0,
        referralCode: res.ok ? res.data.referral_code || null : null,
        error: res.ok ? null : res.error,
        status: res.ok ? null : res.status ?? null,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [page, requestKey, router]);

  const loading = loaded.key !== requestKey;
  const { jobs, totalCount, referralCode, error } = loaded;

  const linkFor = useCallback(
    (job) =>
      buildReferralLink({
        slug: job.slug,
        code: referralCode,
        // Situs publik dan halaman admin satu domain (usulan D6).
        origin: typeof window !== 'undefined' ? window.location.origin : '',
      }),
    [referralCode]
  );

  const handleCopy = async (job) => {
    const link = linkFor(job);
    if (!link) {
      setToast({ type: 'error', message: 'Kode referral kamu belum tersedia. Hubungi tim Madael.' });
      return;
    }
    try {
      await navigator.clipboard.writeText(link);
      setManual({ jobId: null, link: '' });
      setToast({ type: 'success', message: 'Link referral disalin.' });
    } catch {
      // Clipboard dapat ditolak (izin browser, koneksi non-HTTPS): tampilkan link
      // supaya bisa disalin manual, bukan error mentah.
      setManual({ jobId: job.id, link });
      setToast({
        type: 'error',
        message: 'Link belum bisa disalin otomatis. Salin manual dari kolom yang muncul di lowongan ini.',
      });
    }
  };

  const handlePageChange = (next) => {
    setManual({ jobId: null, link: '' });
    setPage(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const retry = () => setReloadTick((t) => t + 1);

  return (
    <>
      <Toast toast={toast} onDismiss={() => setToast(null)} />

      <div className="max-w-[820px] mx-auto px-6 py-10">
        <h1 className="font-serif text-[28px] font-normal text-black tracking-[-0.02em] mb-1">Job Ad</h1>
        <p className="text-sm text-[#6B6B6B] mb-6">
          Lowongan yang sedang dibuka. Bagikan link referral kamu supaya lamaran dari kandidat tercatat atas namamu.
        </p>

        {loading ? (
          <LoadingState label="Memuat Job Ad..." />
        ) : error ? (
          <ErrorState message={error} onRetry={loaded.status === 403 ? undefined : retry} />
        ) : (
          <>
            {!referralCode && (
              <div className="border-l-4 border-madael-red bg-white p-4 mb-6">
                <p className="text-sm text-black">
                  Kode referral kamu belum tersedia, jadi link referral belum bisa disalin. Hubungi tim Madael.
                </p>
              </div>
            )}

            {jobs.length === 0 ? (
              <div className="bg-white border border-[#E0E0E0]">
                <EmptyState icon={Briefcase} message="Belum ada lowongan yang dibuka saat ini. Cek lagi nanti." />
              </div>
            ) : (
              <div className="space-y-4">
                {jobs.map((job) => (
                  <JobAdCard
                    key={job.id}
                    job={job}
                    referralLink={linkFor(job)}
                    onCopy={handleCopy}
                    manualLink={manual.jobId === job.id ? manual.link : ''}
                  />
                ))}
              </div>
            )}

            <PaginationBar
              page={page}
              pageSize={PAGE_SIZE}
              totalCount={totalCount}
              onPageChange={handlePageChange}
              satuan="lowongan"
            />
          </>
        )}
      </div>
    </>
  );
}

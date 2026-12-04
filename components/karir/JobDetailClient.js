'use client';

import { useEffect, useState, Fragment } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useLanguage } from '@/context/LanguageContext';
import JobApplyForm from '@/components/JobApplyForm';
import {
  PUBLIC_JOB_COLUMNS,
  getWorkModeLabel,
  getExperienceLevelLabel,
  formatPositions,
  formatSalaryRange,
} from '@/lib/jobListingOptions';
import { isPastDeadline } from '@/lib/jobStatus';
import { REFERRAL_QUERY_PARAM } from '@/lib/freelancerReferral';

const translations = {
  id: {
    back: '← Kembali ke daftar lowongan',
    loading: 'Memuat lowongan...',
    errorLoad: 'Gagal memuat data. Silakan coba lagi.',
    notFound: 'Lowongan tidak ditemukan atau sudah tidak aktif.',
    closed: 'Lowongan ini sudah ditutup karena melewati batas waktu pendaftaran.',
    closes: 'Deadline: ',
    description: 'Deskripsi Pekerjaan',
    requirements: 'Kualifikasi',
    applyButton: 'Apply Sekarang',
    shareButton: 'Bagikan Lowongan',
    copied: 'Link disalin!',
  },
  en: {
    back: '← Back to job listings',
    loading: 'Loading job...',
    errorLoad: 'Failed to load data. Please try again.',
    notFound: 'Job not found or no longer active.',
    closed: 'This job is closed because the application deadline has passed.',
    closes: 'Closes: ',
    description: 'Job Description',
    requirements: 'Requirements',
    applyButton: 'Apply Now',
    shareButton: 'Share Job',
    copied: 'Link copied!',
  },
};

// `initialJob` diisi server (app/karir/[slug]/page.js). Kalau null (tidak ada /
// query server gagal), alur lama jalan apa adanya: fetch di client lalu tampilkan
// pesan "tidak ditemukan" / "gagal memuat".
export default function JobDetailClient({ initialJob = null }) {
  const { lang } = useLanguage();
  const t = translations[lang];
  const params = useParams();
  const { slug } = params;

  const [job, setJob] = useState(initialJob);
  const [loading, setLoading] = useState(!initialJob);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    async function fetchJob() {
      setLoading(true);
      const { data, error } = await supabase
        .from('job_listings')
        .select(PUBLIC_JOB_COLUMNS)
        .eq('slug', slug)
        .eq('is_active', true)
        .single();

      if (error) {
        console.error('Muat lowongan publik:', error);
        setError(true);
      } else {
        setJob(data);
      }
      setLoading(false);
    }

    if (slug && !initialJob) fetchJob();
  }, [slug, initialJob]);

  const handleShare = async () => {
    // Buang ?ref= supaya kode referral milik orang lain tidak ikut tersebar
    // lewat link yang dibagikan kandidat.
    const shareUrl = new URL(window.location.href);
    shareUrl.searchParams.delete(REFERRAL_QUERY_PARAM);
    const url = shareUrl.toString();
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Clipboard error:', err);
    }
  };

  if (loading) {
    return (
      <section className="px-10 py-16 bg-white">
        <div className="max-w-[900px] mx-auto">
          <p className="text-sm text-[#6B6B6B]">{t.loading}</p>
        </div>
      </section>
    );
  }

  // Link lama tetap bisa dibuka, tapi lowongan yang lewat deadline tidak lagi
  // menampilkan detail/form apply — hanya pemberitahuan bahwa sudah ditutup.
  const closed = !!job && isPastDeadline(job);

  if (error || !job || closed) {
    return (
      <section className="px-10 py-16 bg-white">
        <div className="max-w-[900px] mx-auto">
          <p className="text-sm text-madael-red mb-4">
            {error ? t.errorLoad : closed ? t.closed : t.notFound}
          </p>
          <Link href="/karir" className="text-sm text-madael-red hover:text-madael-dark no-underline">
            {t.back}
          </Link>
        </div>
      </section>
    );
  }

  const facts = [
    getWorkModeLabel(job.work_mode, lang),
    getExperienceLevelLabel(job.experience_level, lang),
    formatPositions(job.num_positions, lang),
    formatSalaryRange(job.public_salary_min, job.public_salary_max, lang),
  ].filter(Boolean);

  return (
    <>
      {/* ============ HERO ============ */}
      <section className="bg-black px-10 py-16 border-b-4 border-madael-red">
        <div className="max-w-[900px] mx-auto">
          <Link
            href="/karir"
            className="inline-block text-xs text-[#AAA] hover:text-white mb-6 no-underline transition-colors"
          >
            {t.back}
          </Link>
          <h1 className="font-serif text-[36px] font-normal text-white tracking-[-0.02em] leading-[1.2] mb-4">
            {job.title}
          </h1>
          <div className="flex flex-wrap gap-2 text-sm text-[#AAA]">
            {job.department && <span>{job.department}</span>}
            {job.department && job.location && <span>·</span>}
            {job.location && <span>{job.location}</span>}
            {job.location && job.type && <span>·</span>}
            {job.type && <span>{job.type}</span>}
          </div>
          {facts.length > 0 && (
            <div className="flex flex-wrap gap-2 text-sm text-[#AAA] mt-2">
              {facts.map((fact, i) => (
                <Fragment key={fact}>
                  {i > 0 && <span>·</span>}
                  <span>{fact}</span>
                </Fragment>
              ))}
            </div>
          )}
          {job.closes_at && (
            <p className="text-xs text-madael-red mt-4">
              {t.closes}
              {new Date(job.closes_at).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </p>
          )}
        </div>
      </section>

      {/* ============ CONTENT ============ */}
      <section className="px-10 py-10 bg-white">
        <div className="max-w-[900px] mx-auto">
          {/* Action buttons */}
          <div className="flex flex-wrap gap-3 mb-10">
            <a
              href="#apply"
              className="bg-madael-red text-white px-8 py-3 text-sm font-medium tracking-[0.04em] hover:bg-madael-dark transition-colors"
            >
              {t.applyButton}
            </a>
            <button
              onClick={handleShare}
              className="border border-[#E0E0E0] text-[#6B6B6B] px-8 py-3 text-sm font-medium tracking-[0.04em] hover:border-madael-red hover:text-madael-red transition-colors"
            >
              {copied ? t.copied : t.shareButton}
            </button>
          </div>

          {/* Description */}
          {job.description && (
            <div className="mb-10">
              <h2 className="font-serif text-[22px] font-normal text-black tracking-[-0.02em] mb-4 border-l-[3px] border-madael-red pl-4">
                {t.description}
              </h2>
              <div className="text-sm text-[#3D3D3D] leading-relaxed whitespace-pre-line">
                {job.description}
              </div>
            </div>
          )}

          {/* Requirements */}
          {job.requirements && (
            <div className="mb-10">
              <h2 className="font-serif text-[22px] font-normal text-black tracking-[-0.02em] mb-4 border-l-[3px] border-madael-red pl-4">
                {t.requirements}
              </h2>
              <div className="text-sm text-[#3D3D3D] leading-relaxed whitespace-pre-line">
                {job.requirements}
              </div>
            </div>
          )}

          {/* ============ APPLY FORM (shared component) ============ */}
          <JobApplyForm mode="job" jobId={job.id} jobTitle={job.title} questions={job.questions || []} anchorId="apply" />
        </div>
      </section>
    </>
  );
}
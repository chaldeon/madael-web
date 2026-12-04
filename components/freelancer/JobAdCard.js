'use client';

import { useState } from 'react';
import { ChevronDown, ChevronUp, Link2, MapPin, Calendar } from 'lucide-react';
import {
  getWorkModeLabel,
  getExperienceLevelLabel,
  formatPositions,
  formatSalaryRange,
} from '@/lib/jobListingOptions';

// Satu lowongan di tab Job Ad Freelancer (FRE-TOOL-10). Read-only: tidak ada form
// lamar. Komponen publik (components/karir/*) sengaja tidak dipakai langsung karena
// terikat ke form lamar, bahasa publik, dan data ISR; yang dipakai ulang adalah
// formatter di lib/jobListingOptions.js supaya isi rincian sama dengan /karir.

function formatDeadline(value) {
  if (!value) return null;
  const s = String(value).slice(0, 10);
  const d = new Date(`${s}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

const sectionTitle = 'text-xs font-medium text-[#6B6B6B] mb-1.5';
const bodyText = 'text-sm text-[#3D3D3D] leading-relaxed whitespace-pre-line break-words';

// referralLink  : link lengkap, '' bila kode referral belum tersedia (tombol nonaktif)
// onCopy(job)   : dipanggil saat tombol ditekan; mengembalikan true bila berhasil disalin
// manualLink    : bila diisi, kolom link ditampilkan supaya bisa disalin manual
//                 (dipakai saat penyalinan otomatis gagal)
export default function JobAdCard({ job, referralLink, onCopy, manualLink }) {
  const [open, setOpen] = useState(false);

  const facts = [
    getWorkModeLabel(job.work_mode, 'id'),
    getExperienceLevelLabel(job.experience_level, 'id'),
    formatPositions(job.num_positions, 'id'),
    formatSalaryRange(job.public_salary_min, job.public_salary_max, 'id'),
  ].filter(Boolean);
  const deadline = formatDeadline(job.closes_at);
  const meta = [job.department, job.type].filter(Boolean);
  const rincianId = `job-ad-rincian-${job.id}`;

  return (
    <article className="bg-white border border-[#E0E0E0] p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="font-serif text-[20px] font-normal text-black tracking-[-0.02em] leading-snug break-words">
            {job.title}
          </h2>
          {(meta.length > 0 || job.location) && (
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#6B6B6B]">
              {meta.length > 0 && <span>{meta.join(' · ')}</span>}
              {job.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin size={13} className="shrink-0" />
                  {job.location}
                </span>
              )}
            </p>
          )}
          {facts.length > 0 && <p className="mt-1 text-sm text-[#6B6B6B]">{facts.join(' · ')}</p>}
          {deadline && (
            <p className="mt-2 inline-flex items-center gap-1 text-xs text-madael-red">
              <Calendar size={13} className="shrink-0" />
              Deadline: {deadline}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => onCopy(job)}
          disabled={!referralLink}
          title={referralLink ? undefined : 'Kode referral kamu belum tersedia'}
          className="shrink-0 inline-flex items-center justify-center gap-2 bg-madael-red text-white px-4 py-2.5 text-xs font-medium tracking-[0.04em] hover:bg-madael-dark transition-colors disabled:bg-[#C9C9C9] disabled:cursor-not-allowed"
        >
          <Link2 size={14} />
          Salin link referral
        </button>
      </div>

      {manualLink && (
        <div className="mt-3">
          <label htmlFor={`job-ad-link-${job.id}`} className="block text-xs text-[#6B6B6B] mb-1">
            Salin link ini secara manual:
          </label>
          <input
            id={`job-ad-link-${job.id}`}
            type="text"
            readOnly
            value={manualLink}
            onFocus={(e) => e.target.select()}
            className="w-full border border-[#E0E0E0] bg-[#F4F4F4] px-3 py-2 text-xs text-black"
          />
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={rincianId}
        className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-madael-red hover:text-madael-dark transition-colors"
      >
        {open ? 'Tutup rincian' : 'Lihat rincian'}
        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>

      {open && (
        <div id={rincianId} className="mt-4 space-y-5 border-t border-[#E0E0E0] pt-4">
          {job.description ? (
            <div>
              <h3 className={sectionTitle}>Deskripsi Pekerjaan</h3>
              <div className={bodyText}>{job.description}</div>
            </div>
          ) : null}
          {job.requirements ? (
            <div>
              <h3 className={sectionTitle}>Kualifikasi</h3>
              <div className={bodyText}>{job.requirements}</div>
            </div>
          ) : null}
          {!job.description && !job.requirements && (
            <p className="text-sm text-[#6B6B6B]">Belum ada rincian untuk lowongan ini.</p>
          )}
        </div>
      )}
    </article>
  );
}

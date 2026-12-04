'use client';

import { useState, useSyncExternalStore } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { HONEYPOT_FIELD } from '@/lib/antiSpam';
import { REFERRAL_QUERY_PARAM, normalizeReferralCodeInput } from '@/lib/freelancerReferral';
import { UPLOAD_MAX_BYTES, UPLOAD_MAX_LABEL } from '@/lib/uploadLimits';

// Query string halaman dibaca lewat useSyncExternalStore: snapshot server selalu ''
// (HTML ISR sama untuk semua pengunjung), snapshot browser dipakai setelah hidrasi
// tanpa mismatch dan tanpa setState di dalam effect.
const subscribeNoop = () => () => {};
const getBrowserSearch = () => window.location.search;
const getServerSearch = () => '';

const translations = {
  id: {
    applyTitleJob: 'Lamar Posisi Ini',
    applySubtitleJob: `Isi data di bawah dan lampirkan CV Anda (PDF, maks. ${UPLOAD_MAX_LABEL}).`,
    fieldName: 'Nama Lengkap',
    fieldEmail: 'Email',
    fieldPhone: 'Nomor Telepon',
    fieldReferral: 'Kode Referral (opsional)',
    fieldPosition: 'Posisi yang Diminati',
    fieldPositionPlaceholder: 'Contoh: HR Business Partner, Legal Officer',
    fieldCV: `Upload CV (PDF, maks. ${UPLOAD_MAX_LABEL})`,
    submitButton: 'Kirim Lamaran',
    submitButtonGeneral: 'Kirim CV',
    submitting: 'Mengirim...',
    successTitle: 'Lamaran berhasil dikirim!',
    successBody:
      'Terima kasih sudah melamar. Tim kami akan meninjau CV Anda dan menghubungi jika ada kecocokan.',
    successTitleGeneral: 'CV berhasil dikirim!',
    successBodyGeneral:
      'Terima kasih sudah menghubungi kami. Tim kami akan meninjau CV Anda dan menghubungi jika ada posisi yang cocok.',
    errFileType: 'File harus berformat PDF.',
    errFileSize: `Ukuran file maksimal ${UPLOAD_MAX_LABEL}. Perkecil atau kompres PDF Anda lalu coba lagi.`,
    errRequiredJob: 'Nama, email, dan CV wajib diisi.',
    errRequiredGeneral: 'Nama, email, posisi yang diminati, dan CV wajib diisi.',
    errRequiredQuestions: 'Mohon jawab semua pertanyaan yang wajib diisi.',
    errGeneric: 'Terjadi kesalahan. Silakan coba lagi.',
    selectPlaceholder: 'Pilih...',
    yesLabel: 'Ya',
    noLabel: 'Tidak',
  },
  en: {
    applyTitleJob: 'Apply for This Position',
    applySubtitleJob: `Fill in your details below and attach your CV (PDF, max ${UPLOAD_MAX_LABEL}).`,
    fieldName: 'Full Name',
    fieldEmail: 'Email',
    fieldPhone: 'Phone Number',
    fieldReferral: 'Referral Code (optional)',
    fieldPosition: 'Position of Interest',
    fieldPositionPlaceholder: 'e.g. HR Business Partner, Legal Officer',
    fieldCV: `Upload CV (PDF, max ${UPLOAD_MAX_LABEL})`,
    submitButton: 'Submit Application',
    submitButtonGeneral: 'Send CV',
    submitting: 'Submitting...',
    successTitle: 'Application submitted!',
    successBody:
      "Thank you for applying. Our team will review your CV and reach out if there's a match.",
    successTitleGeneral: 'CV sent successfully!',
    successBodyGeneral:
      "Thank you for reaching out. Our team will review your CV and contact you if there's a matching role.",
    errFileType: 'File must be a PDF.',
    errFileSize: `File size must be ${UPLOAD_MAX_LABEL} or less. Please shrink or compress your PDF and try again.`,
    errRequiredJob: 'Name, email, and CV are required.',
    errRequiredGeneral: 'Name, email, position of interest, and CV are required.',
    errRequiredQuestions: 'Please answer all required questions.',
    errGeneric: 'Something went wrong. Please try again.',
    selectPlaceholder: 'Select...',
    yesLabel: 'Yes',
    noLabel: 'No',
  },
};

/**
 * Shared apply form.
 * mode="job"     -> apply ke satu lowongan spesifik (butuh jobId + jobTitle)
 * mode="general" -> lamaran umum, tanpa job_id, dengan field "posisi yang diminati"
 */
export default function JobApplyForm({
  mode = 'job',
  jobId,
  jobTitle,
  questions = [],
  anchorId = 'apply',
  showHeading = true,
}) {
  const { lang } = useLanguage();
  const t = translations[lang];
  const isGeneral = mode === 'general';

  const [form, setForm] = useState({ nama: '', email: '', telepon: '', posisi_minat: '' });
  const [cvFile, setCvFile] = useState(null);
  const [honeypot, setHoneypot] = useState(''); // jebakan bot, lihat HONEYPOT_FIELD
  const [answers, setAnswers] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Kode referral dari link (?ref=) dibaca di browser setelah halaman tampil,
  // BUKAN lewat searchParams server / useSearchParams, supaya halaman publik
  // tetap ISR (di-cache). Nilai dari link hanya default: begitu kandidat mengetik
  // atau mengosongkan kolom, nilai ketikannya yang dipakai (null = belum diubah).
  const search = useSyncExternalStore(subscribeNoop, getBrowserSearch, getServerSearch);
  const referralFromLink = normalizeReferralCodeInput(
    new URLSearchParams(search).get(REFERRAL_QUERY_PARAM)
  );
  const [referralEdit, setReferralEdit] = useState(null);
  const referralValue = referralEdit ?? referralFromLink;

  const handleAnswerChange = (index, value) => {
    setAnswers((prev) => ({ ...prev, [index]: value }));
  };

  const handleFieldChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    setFormError(null);
    if (!file) {
      setCvFile(null);
      return;
    }
    if (file.type !== 'application/pdf') {
      setFormError(t.errFileType);
      setCvFile(null);
      e.target.value = '';
      return;
    }
    if (file.size > UPLOAD_MAX_BYTES) {
      setFormError(t.errFileSize);
      setCvFile(null);
      e.target.value = '';
      return;
    }
    setCvFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);

    const missingRequiredAnswer =
      !isGeneral && questions.some((q, i) => q.required && !String(answers[i] ?? '').trim());

    if (!form.nama || !form.email || !cvFile || (isGeneral && !form.posisi_minat)) {
      setFormError(isGeneral ? t.errRequiredGeneral : t.errRequiredJob);
      return;
    }

    if (missingRequiredAnswer) {
      setFormError(t.errRequiredQuestions);
      return;
    }

    setSubmitting(true);
    try {
      const payload = new FormData();
      payload.append('nama', form.nama);
      payload.append('email', form.email);
      payload.append('telepon', form.telepon);
      payload.append(HONEYPOT_FIELD, honeypot);

      const referralCode = normalizeReferralCodeInput(referralValue);
      if (referralCode) payload.append('referral_code', referralCode);

      if (isGeneral) {
        // Tidak mengirim job_id -> API memperlakukan ini sebagai lamaran umum
        // (folder Google Drive "Umum", job_id null di Supabase)
        payload.append('posisi_minat', form.posisi_minat);
      } else {
        payload.append('job_id', jobId);
        payload.append('posisi', jobTitle);

        if (questions.length > 0) {
          const answersPayload = questions.map((q, i) => ({
            question: q.text,
            type: q.type,
            answer: answers[i] ?? '',
          }));
          payload.append('answers', JSON.stringify(answersPayload));
        }
      }
      payload.append('cv', cvFile);

      const res = await fetch('/api/apply', {
        method: 'POST',
        body: payload,
      });

      // 413 / respons non-JSON datang dari platform (body melebihi batas fungsi
      // serverless) sebelum sampai ke route, jadi res.json() akan gagal.
      if (res.status === 413) {
        setFormError(t.errFileSize);
        return;
      }
      const result = await res.json().catch(() => null);

      if (!res.ok) {
        setFormError(result?.error || t.errGeneric);
      } else {
        setSubmitted(true);
        setForm({ nama: '', email: '', telepon: '', posisi_minat: '' });
        setReferralEdit('');
        setCvFile(null);
        setAnswers({});
      }
    } catch (err) {
      console.error('Submit error:', err);
      setFormError(t.errGeneric);
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full border border-[#E0E0E0] px-4 py-2.5 text-sm text-black bg-white focus:outline-none focus:border-madael-red transition-colors';
  const labelClass = 'block text-xs font-medium text-[#3D3D3D] mb-1.5';

  return (
    <div id={anchorId} className="border border-[#E0E0E0] bg-white p-8">
      {showHeading && !isGeneral && (
        <h2 className="font-serif text-[22px] font-normal text-black tracking-[-0.02em] mb-2">
          {t.applyTitleJob}
        </h2>
      )}

      {submitted ? (
        <div className="border border-[#C9E7CF] bg-[#F2FAF3] p-6 mt-4">
          <p className="text-sm font-medium text-[#1E7A34] mb-1">
            {isGeneral ? t.successTitleGeneral : t.successTitle}
          </p>
          <p className="text-sm text-[#3D3D3D]">
            {isGeneral ? t.successBodyGeneral : t.successBody}
          </p>
        </div>
      ) : (
        <>
          {showHeading && !isGeneral && (
            <p className="text-sm text-[#6B6B6B] mb-6">{t.applySubtitleJob}</p>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Honeypot anti-spam: disembunyikan dari manusia (di luar layar, tidak bisa
                di-tab, tidak diisi otomatis). Bot yang mengisi semua field akan terjebak. */}
            <div
              aria-hidden="true"
              style={{ position: 'absolute', left: '-10000px', width: '1px', height: '1px', overflow: 'hidden' }}
            >
              <label htmlFor={`${anchorId}-${HONEYPOT_FIELD}`}>Leave this field empty</label>
              <input
                id={`${anchorId}-${HONEYPOT_FIELD}`}
                name={HONEYPOT_FIELD}
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor={`${anchorId}-nama`} className={labelClass}>
                {t.fieldName}
              </label>
              <input
                id={`${anchorId}-nama`}
                name="nama"
                type="text"
                required
                value={form.nama}
                onChange={handleFieldChange}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor={`${anchorId}-email`} className={labelClass}>
                {t.fieldEmail}
              </label>
              <input
                id={`${anchorId}-email`}
                name="email"
                type="email"
                required
                value={form.email}
                onChange={handleFieldChange}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor={`${anchorId}-telepon`} className={labelClass}>
                {t.fieldPhone}
              </label>
              <input
                id={`${anchorId}-telepon`}
                name="telepon"
                type="tel"
                value={form.telepon}
                onChange={handleFieldChange}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor={`${anchorId}-referral`} className={labelClass}>
                {t.fieldReferral}
              </label>
              <input
                id={`${anchorId}-referral`}
                name="referral_code"
                type="text"
                maxLength={32}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                value={referralValue}
                onChange={(e) => setReferralEdit(e.target.value)}
                className={`${inputClass} uppercase`}
              />
            </div>

            {isGeneral && (
              <div>
                <label htmlFor={`${anchorId}-posisi`} className={labelClass}>
                  {t.fieldPosition}
                </label>
                <input
                  id={`${anchorId}-posisi`}
                  name="posisi_minat"
                  type="text"
                  required
                  placeholder={t.fieldPositionPlaceholder}
                  value={form.posisi_minat}
                  onChange={handleFieldChange}
                  className={inputClass}
                />
              </div>
            )}

            {!isGeneral && questions.length > 0 && (
              <div className="space-y-5 border-t border-[#E0E0E0] pt-5">
                {questions.map((q, i) => (
                  <div key={i}>
                    <label htmlFor={`${anchorId}-q${i}`} className={labelClass}>
                      {q.text}
                      {q.required && <span className="text-madael-red"> *</span>}
                    </label>
                    {q.type === 'yesno' ? (
                      <select
                        id={`${anchorId}-q${i}`}
                        required={q.required}
                        value={answers[i] ?? ''}
                        onChange={(e) => handleAnswerChange(i, e.target.value)}
                        className={inputClass}
                      >
                        <option value="">{t.selectPlaceholder}</option>
                        <option value={t.yesLabel}>{t.yesLabel}</option>
                        <option value={t.noLabel}>{t.noLabel}</option>
                      </select>
                    ) : q.type === 'scale' ? (
                      <select
                        id={`${anchorId}-q${i}`}
                        required={q.required}
                        value={answers[i] ?? ''}
                        onChange={(e) => handleAnswerChange(i, e.target.value)}
                        className={inputClass}
                      >
                        <option value="">{t.selectPlaceholder}</option>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <option key={n} value={n}>{n}</option>
                        ))}
                      </select>
                    ) : q.type === 'number' ? (
                      <input
                        id={`${anchorId}-q${i}`}
                        type="number"
                        required={q.required}
                        value={answers[i] ?? ''}
                        onChange={(e) => handleAnswerChange(i, e.target.value)}
                        className={inputClass}
                      />
                    ) : (
                      <input
                        id={`${anchorId}-q${i}`}
                        type="text"
                        required={q.required}
                        value={answers[i] ?? ''}
                        onChange={(e) => handleAnswerChange(i, e.target.value)}
                        className={inputClass}
                      />
                    )}
                  </div>
                ))}
              </div>
            )}

            <div>
              <label htmlFor={`${anchorId}-cv`} className={labelClass}>
                {t.fieldCV}
              </label>
              <input
                id={`${anchorId}-cv`}
                name="cv"
                type="file"
                accept="application/pdf"
                required
                onChange={handleFileChange}
                className="w-full text-sm text-[#3D3D3D] file:mr-4 file:py-2 file:px-4 file:border-0 file:text-sm file:font-medium file:bg-[#F4F4F4] file:text-[#3D3D3D] hover:file:bg-[#E8E8E8] file:cursor-pointer cursor-pointer"
              />
            </div>

            {formError && <p className="text-sm text-madael-red">{formError}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-madael-red text-white px-8 py-3 text-sm font-medium tracking-[0.04em] hover:bg-madael-dark transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {submitting ? t.submitting : isGeneral ? t.submitButtonGeneral : t.submitButton}
            </button>
          </form>
        </>
      )}
    </div>
  );
}
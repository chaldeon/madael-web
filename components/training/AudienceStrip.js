'use client';

import { useLanguage } from '@/context/LanguageContext';

const audiences = [
  {
    label: { id: 'Perusahaan', en: 'Companies' },
    text: {
      id: 'Kantor di Jakarta hingga site tambang di Sulawesi & Kalimantan.',
      en: 'From offices in Jakarta to mining sites in Sulawesi & Kalimantan.',
    },
  },
  {
    label: { id: 'Sekolah', en: 'Schools' },
    text: {
      id: 'Sesi pembekalan untuk siswa di sekolah-sekolah di Jakarta.',
      en: 'Preparation sessions for students at schools in Jakarta.',
    },
  },
  {
    label: { id: 'Kampus', en: 'Universities' },
    text: {
      id: 'Workshop dan webinar pembekalan karier untuk mahasiswa.',
      en: 'Career-readiness workshops and webinars for university students.',
    },
  },
  {
    label: { id: 'Individu', en: 'Individuals' },
    text: {
      id: 'Peserta perorangan yang ingin memperdalam pengetahuan HR.',
      en: 'Individual participants looking to deepen their HR knowledge.',
    },
  },
];

export default function AudienceStrip() {
  const { lang } = useLanguage();

  return (
    <section className="bg-white border-b border-[#E0E0E0]">
      {/* gap-px di atas latar abu = garis pemisah antar sel, tanpa border ganda */}
      <div className="max-w-[1200px] mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[#E0E0E0]">
        {audiences.map((a) => (
          <div key={a.label.en} className="bg-white px-6 py-8 sm:px-8 sm:py-9 flex flex-col gap-2">
            <div className="text-[11px] tracking-[0.12em] uppercase text-madael-red font-semibold">
              {a.label[lang]}
            </div>
            <div className="text-sm leading-[1.65] text-[#3D3D3D]">{a.text[lang]}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

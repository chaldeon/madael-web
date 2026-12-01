'use client';

import { ArrowRight } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { programs, waLink } from '@/lib/training-data';
import { WA_MESSAGE_CUSTOM } from './waMessages';

// Nilai bisa { id, en } atau string biasa (mis. topik yang sama di kedua bahasa).
const pick = (value, lang) => (value && typeof value === 'object' ? value[lang] : value);

const custom = {
  title: { id: 'Program sesuai kebutuhan Anda', en: 'A program built around your needs' },
  desc: {
    id: 'Tidak menemukan topik yang pas? Kami susun materi, durasi, dan format khusus berdasarkan kondisi dan tantangan di organisasi Anda — termasuk menggabungkan beberapa topik di atas.',
    en: 'Can’t find the right topic? We design custom content, duration and format based on your organisation’s situation and challenges — including combining several of the topics above.',
  },
  chips: [
    { id: 'Tatap muka / online', en: 'In person / online' },
    { id: 'Di lokasi Anda', en: 'At your location' },
    { id: 'Durasi fleksibel', en: 'Flexible duration' },
  ],
  button: { id: 'Diskusikan kebutuhan Anda', en: 'Discuss your needs' },
};

export default function ProgramSection() {
  const { lang } = useLanguage();
  const id = lang === 'id';
  const topicCount = programs.reduce((sum, p) => sum + p.topics.length, 0);

  return (
    <section id="program" className="scroll-mt-[68px] bg-[#F4F4F4] border-b border-[#E0E0E0]">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-10 py-16 md:py-24 flex flex-col gap-12">
        <div className="flex flex-wrap justify-between items-end gap-6">
          <div className="flex flex-col gap-4 max-w-[620px]">
            <h2 className="font-serif text-[34px] font-normal text-black tracking-[-0.02em] leading-[1.2] border-l-[3px] border-madael-red pl-4">
              {id ? 'Program training' : 'Training programs'}
            </h2>
            <p className="text-[15px] leading-[1.7] text-[#6B6B6B]">
              {id
                ? 'Setiap program bisa disesuaikan dengan kebutuhan organisasi — durasi, kedalaman materi, dan format (tatap muka atau online).'
                : 'Every program can be tailored to your organisation — duration, depth and format (in person or online).'}
            </p>
          </div>
          <div className="text-[13px] text-[#6B6B6B]">
            {id
              ? `${programs.length} bidang · ${topicCount} topik · bisa custom`
              : `${programs.length} areas · ${topicCount} topics · customisable`}
          </div>
        </div>

        {/* gap-px di atas latar abu = garis tipis antar kartu */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-[#E0E0E0] border border-[#E0E0E0]">
          {programs.map((p) => (
            <article
              key={p.no}
              className="bg-white px-6 py-8 sm:px-9 sm:py-10 flex flex-col gap-[18px]"
            >
              <div className="font-serif text-[15px] text-madael-red">{p.no}</div>
              <h3 className="font-serif text-2xl font-normal tracking-[-0.01em] text-black">
                {pick(p.title, lang)}
              </h3>
              <p className="text-sm leading-[1.7] text-[#3D3D3D]">{pick(p.desc, lang)}</p>
              <div className="text-xs text-[#6B6B6B]">
                <span className="uppercase tracking-[0.1em] font-semibold text-[#3D3D3D]">
                  {id ? 'Untuk' : 'For'}
                </span>{' '}
                · {pick(p.audience, lang)}
              </div>
              <div className="flex flex-wrap gap-2 pt-[18px] border-t border-[#E0E0E0]">
                {p.topics.map((topic) => {
                  const label = pick(topic, lang);
                  return (
                    <span
                      key={label}
                      className="text-xs px-2.5 py-1.5 border border-[#E0E0E0] text-[#3D3D3D]"
                    >
                      {label}
                    </span>
                  );
                })}
              </div>
            </article>
          ))}

          {/* Kartu 06 — Custom */}
          <article className="relative bg-[#111] px-6 py-8 sm:px-9 sm:py-10 flex flex-col gap-[18px]">
            <div className="absolute top-0 left-0 w-full h-[3px] bg-madael-red" />
            <div className="font-serif text-[15px] text-[#E2585D]">06 · Custom</div>
            <h3 className="font-serif text-2xl font-normal tracking-[-0.01em] text-white">
              {custom.title[lang]}
            </h3>
            <p className="text-sm leading-[1.7] text-[#C9C9C9]">{custom.desc[lang]}</p>
            <div className="flex flex-wrap gap-2">
              {custom.chips.map((c) => (
                <span
                  key={c.en}
                  className="text-xs px-2.5 py-1.5 border border-[#3A3A3A] text-[#D6D6D6]"
                >
                  {c[lang]}
                </span>
              ))}
            </div>
            <a
              href={waLink(WA_MESSAGE_CUSTOM)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-auto inline-flex items-center justify-center gap-2.5 min-h-12 px-[22px] bg-madael-red text-white text-sm font-semibold no-underline hover:bg-madael-dark transition-colors"
            >
              {custom.button[lang]}
              <ArrowRight size={16} aria-hidden="true" />
            </a>
          </article>
        </div>
      </div>
    </section>
  );
}

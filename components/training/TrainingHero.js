'use client';

import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { waLink } from '@/lib/training-data';
import { WA_MESSAGE_IN_HOUSE } from './waMessages';

export default function TrainingHero() {
  const { lang } = useLanguage();
  const id = lang === 'id';

  return (
    <header className="relative overflow-hidden bg-[#111]">
      {/* Latar foto: dekoratif, jadi alt kosong */}
      <Image
        src="/training/sekolah.jpg"
        alt=""
        fill
        preload
        sizes="100vw"
        className="object-cover"
        style={{ objectPosition: 'center 35%' }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(100deg, rgba(17,10,11,0.92) 0%, rgba(17,17,17,0.80) 48%, rgba(13,26,46,0.45) 100%)',
        }}
      />
      <div className="absolute top-0 left-0 w-1 h-full bg-madael-red z-[1]" />

      <div className="relative z-[1] max-w-[1200px] mx-auto px-5 sm:px-10 pt-20 pb-16 md:pt-[120px] md:pb-24 flex flex-col gap-7">
        <div className="flex items-center gap-3 text-[11px] tracking-[0.18em] uppercase text-[#E2585D] font-semibold">
          <span className="block w-6 h-px bg-[#E2585D] shrink-0" />
          {id ? 'Training & Workshop — Sejak 2018' : 'Training & Workshops — Since 2018'}
        </div>

        <h1 className="font-serif text-[clamp(38px,5vw,60px)] font-normal leading-[1.1] tracking-[-0.02em] text-white max-w-[760px]">
          {id
            ? 'Pembelajaran HR yang berangkat dari praktik di lapangan'
            : 'HR learning built on real-world practice'}
        </h1>

        <p className="text-[17px] leading-[1.7] text-[#D6D6D6] max-w-[620px]">
          {id
            ? 'Sejak 2018, Madael Consult telah menyelenggarakan training, workshop, seminar, dan webinar untuk perusahaan, sekolah, kampus, dan individu — dari kantor di Jakarta hingga lokasi tambang di Sulawesi dan Kalimantan.'
            : 'Since 2018, Madael Consult has delivered training, workshops, seminars and webinars for companies, schools, universities and individuals — from offices in Jakarta to mining sites in Sulawesi and Kalimantan.'}
        </p>

        <div className="flex flex-wrap gap-3.5 mt-2">
          <a
            href={waLink(WA_MESSAGE_IN_HOUSE)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2.5 min-h-12 px-[26px] bg-madael-red text-white text-sm font-semibold tracking-[0.02em] no-underline hover:bg-madael-dark transition-colors"
          >
            {id ? 'Ajukan Training In-House' : 'Request In-House Training'}
            <ArrowRight size={16} aria-hidden="true" />
          </a>
          <a
            href="#program"
            className="inline-flex items-center min-h-12 px-[26px] border border-white/50 text-white text-sm font-medium tracking-[0.02em] no-underline hover:bg-white/10 transition-colors"
          >
            {id ? 'Lihat Program' : 'View Programs'}
          </a>
        </div>
      </div>
    </header>
  );
}

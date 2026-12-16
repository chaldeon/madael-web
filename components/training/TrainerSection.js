'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Users } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

export default function TrainerSection() {
  const { lang } = useLanguage();
  const id = lang === 'id';

  return (
    <section className="bg-white border-b border-[#E0E0E0]">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-10 py-16 md:py-24 flex flex-wrap items-center gap-10 lg:gap-16">
        <div className="flex-[1_1_280px] flex flex-col gap-4">
          <h2 className="font-serif text-[34px] font-normal text-black tracking-[-0.02em] leading-[1.2] border-l-[3px] border-madael-red pl-4">
            {id ? 'Trainer' : 'Trainers'}
          </h2>
          <p className="text-[15px] leading-[1.7] text-[#6B6B6B]">
            {id
              ? 'Materi dibawakan langsung oleh praktisi yang menangani kasus HR dan hubungan industrial setiap hari.'
              : 'Sessions are delivered by practitioners who handle HR and industrial relations cases every day.'}
          </p>
        </div>

        <div className="flex-[2_1_520px] min-w-0 flex flex-col">
          <div className="border border-[#E0E0E0] p-6 sm:p-9 flex flex-wrap items-center gap-8">
            <Image
              src="/logos/founder.jpg"
              alt="Mangara Tua Sidabutar"
              width={128}
              height={128}
              draggable={false}
              className="w-32 h-32 shrink-0 rounded-full object-cover bg-[#F4F4F4] border border-[#E0E0E0]"
            />
            <div className="flex-[1_1_260px] flex flex-col gap-2">
              <div className="font-serif text-2xl text-black tracking-[-0.01em]">
                Mangara Tua Sidabutar, SH., MM., CPHR
              </div>
              <div className="text-xs tracking-[0.1em] uppercase text-madael-red font-semibold">
                Lead Trainer · Founder &amp; Senior Consultant
              </div>
              <p className="mt-2 text-sm leading-[1.7] text-[#3D3D3D]">
                {id
                  ? 'Lebih dari 30 tahun di bidang HR, dengan keahlian Industrial Relations, HR Strategy, dan Corporate Legal Compliance.'
                  : 'Over 30 years in HR, with expertise in Industrial Relations, HR Strategy and Corporate Legal Compliance.'}
              </p>
              <Link
                href="/about"
                className="mt-1.5 inline-flex items-center gap-2 text-sm font-medium text-black no-underline hover:text-madael-red transition-colors"
              >
                {id ? 'Profil lengkap di Tentang Kami' : 'Full profile on About Us'}
                <ArrowRight size={14} className="text-madael-red" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Menempel di bawah kartu trainer */}
          <div className="border border-t-0 border-[#E0E0E0] bg-[#F4F4F4] px-6 py-6 sm:px-9 flex items-start gap-[18px]">
            <Users
              size={22}
              strokeWidth={1.75}
              className="shrink-0 mt-0.5 text-madael-red"
              aria-hidden="true"
            />
            <div className="flex flex-col gap-1">
              <div className="text-sm font-semibold text-black">
                {id ? 'Didukung tim trainer & praktisi' : 'Backed by a team of trainers & practitioners'}
              </div>
              <div className="text-sm leading-[1.65] text-[#3D3D3D]">
                {id
                  ? 'Selain lead trainer, kami memiliki trainer dan praktisi lain yang ditugaskan sesuai topik, industri, dan kebutuhan klien.'
                  : 'Beyond our lead trainer, we have other trainers and practitioners assigned according to topic, industry and client needs.'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

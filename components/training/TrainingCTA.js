'use client';

import { MessageCircle } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { waLink } from '@/lib/training-data';
import { WA_MESSAGE_IN_HOUSE } from './waMessages';

export default function TrainingCTA() {
  const { lang } = useLanguage();
  const id = lang === 'id';

  return (
    <section id="kontak" className="relative scroll-mt-[68px] bg-[#111]">
      <div className="absolute top-0 left-0 w-1 h-full bg-madael-red" />
      <div className="max-w-[1200px] mx-auto px-5 sm:px-10 py-16 md:py-24 flex flex-wrap items-center justify-between gap-12">
        <div className="flex-[1_1_480px] flex flex-col gap-4">
          <h2 className="font-serif text-[clamp(30px,3.4vw,42px)] font-normal leading-[1.15] tracking-[-0.02em] text-white">
            {id ? 'Rencanakan training untuk tim Anda' : 'Plan a training for your team'}
          </h2>
          <p className="text-[15px] leading-[1.7] text-[#BDBDBD] max-w-[520px]">
            {id
              ? 'Ceritakan kebutuhan, jumlah peserta, dan lokasi. Kami bantu susun materi dan format yang paling pas.'
              : 'Tell us your needs, number of participants and location. We’ll help design the right content and format.'}
          </p>
        </div>

        <div className="flex-[0_1_auto] w-full sm:w-auto sm:min-w-[280px] flex flex-col gap-3.5">
          <a
            href={waLink(WA_MESSAGE_IN_HOUSE)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2.5 min-h-[52px] px-7 bg-madael-red text-white text-[15px] font-semibold no-underline hover:bg-madael-dark transition-colors"
          >
            <MessageCircle size={18} aria-hidden="true" />
            WhatsApp 0895-4032-32173
          </a>
          <a
            href="mailto:client.care@madaelconsult.com"
            className="inline-flex items-center justify-center min-h-12 px-7 border border-white/35 text-white text-sm no-underline hover:bg-white/10 transition-colors break-all"
          >
            client.care@madaelconsult.com
          </a>
        </div>
      </div>
    </section>
  );
}

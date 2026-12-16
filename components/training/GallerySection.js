'use client';

import Image from 'next/image';
import { useLanguage } from '@/context/LanguageContext';
import { gallery } from '@/lib/training-data';
import GalleryVideo from './GalleryVideo';

const pick = (value, lang) => (value && typeof value === 'object' ? value[lang] : value);

// Ukuran kotak di grid desktop (3 kolom). HP: semua 1 kolom.
// Kelas ditulis utuh (bukan dirangkai) supaya terbaca oleh Tailwind.
const SPAN = {
  big: 'md:col-span-2 md:row-span-2',
  wide: 'md:col-span-2',
  normal: '',
};

export default function GallerySection() {
  const { lang } = useLanguage();
  const id = lang === 'id';

  return (
    <section id="galeri" className="bg-white border-b border-[#E0E0E0]">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-10 py-16 md:py-24 flex flex-col gap-12">
        <div className="flex flex-col gap-4 max-w-[620px]">
          <h2 className="font-serif text-[34px] font-normal text-black tracking-[-0.02em] leading-[1.2] border-l-[3px] border-madael-red pl-4">
            {id ? 'Dokumentasi' : 'Documentation'}
          </h2>
          <p className="text-[15px] leading-[1.7] text-[#6B6B6B]">
            {id
              ? 'Sebagian momen dari training, workshop, dan webinar yang telah kami selenggarakan — termasuk cuplikan video sesi online.'
              : 'A few moments from the training, workshops and webinars we have delivered — including clips from our online sessions.'}
          </p>
        </div>

        {/* Bento: HP 1 kolom (240px/baris); md+ 3 kolom (270px/baris), gap 20px.
            size big = 2×2, wide = 2×1, normal = 1×1. Urutan item di
            lib/training-data.js sudah diatur supaya 5 baris penuh tanpa kotak kosong.
            Belum ada lightbox: foto & video tampil di tempat (video diputar di kotaknya). */}
        <div className="grid grid-cols-1 auto-rows-[240px] md:grid-cols-3 md:auto-rows-[270px] gap-5">
          {gallery.map((item) => {
            const span = SPAN[item.size] ?? '';
            const kind = pick(item.kind, lang);
            const detail = pick(item.detail, lang);

            if (item.type === 'video') {
              return (
                <GalleryVideo
                  key={item.src}
                  src={item.src}
                  poster={item.poster}
                  duration={item.duration}
                  caption={{ kind, detail }}
                  className={span}
                />
              );
            }

            return (
              <figure
                key={item.src}
                className={`relative m-0 overflow-hidden bg-[#F4F4F4] ${span}`}
              >
                <Image
                  src={item.src}
                  alt={pick(item.alt, lang)}
                  fill
                  draggable={false}
                  sizes={
                    item.size === 'big'
                      ? '(min-width: 768px) 740px, 100vw'
                      : '(min-width: 768px) 360px, 100vw'
                  }
                  className="object-cover"
                  style={{ objectPosition: item.position || 'center' }}
                />
                <figcaption
                  className="absolute left-0 right-0 bottom-0 px-[18px] pt-10 pb-3.5 text-white text-[13px] leading-[1.4]"
                  style={{
                    background: 'linear-gradient(to top, rgba(0,0,0,0.78), rgba(0,0,0,0))',
                  }}
                >
                  <strong className="font-semibold">{kind}</strong>
                  {detail ? ` · ${detail}` : ''}
                </figcaption>
              </figure>
            );
          })}
        </div>
      </div>
    </section>
  );
}

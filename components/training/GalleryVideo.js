'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Play } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

// Kotak video di galeri /training. Dua keadaan:
//  1. Sebelum diklik: seluruh kotak = <button> berisi poster + tombol play.
//     TIDAK ada elemen <video> di DOM, jadi file .mp4 tidak terunduh saat
//     halaman dibuka.
//  2. Setelah diklik: diganti <video controls autoPlay playsInline
//     preload="none"> yang mengisi kotak penuh (playsInline wajib supaya iPhone
//     tidak langsung fullscreen).
//
// Props:
//  - src, poster : path file di /public
//  - duration    : label durasi, mis. '1:11'
//  - caption     : { kind, detail } — string yang SUDAH dipilih sesuai bahasa
//                  (sama seperti caption foto di GallerySection)
//  - className   : kelas tambahan untuk root (mis. col-span di grid, Task 4)
export default function GalleryVideo({ src, poster, duration, caption, className = '' }) {
  const { lang } = useLanguage();
  const id = lang === 'id';
  const [playing, setPlaying] = useState(false);
  const videoRef = useRef(null);

  // Tombol hilang saat diklik — pindahkan fokus keyboard ke video agar tidak hilang.
  useEffect(() => {
    if (playing) videoRef.current?.focus({ preventScroll: true });
  }, [playing]);

  const kind = caption?.kind;
  const detail = caption?.detail;
  const captionText = [kind, detail].filter(Boolean).join(' · ');
  const ariaLabel = `${id ? 'Putar video' : 'Play video'}: ${captionText}`;

  return (
    <figure className={`relative m-0 overflow-hidden bg-black ${className}`}>
      {playing ? (
        <video
          ref={videoRef}
          src={src}
          poster={poster}
          controls
          autoPlay
          playsInline
          preload="none"
          controlsList="nodownload"
          disablePictureInPicture
          tabIndex={0}
          className="absolute inset-0 h-full w-full object-contain bg-black"
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          aria-label={ariaLabel}
          className="group absolute inset-0 block h-full w-full cursor-pointer border-0 bg-transparent p-0 text-left focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
        >
          {/* Poster dekoratif: nama aksesibel sudah ada di aria-label tombol */}
          <Image
            src={poster}
            alt=""
            fill
            sizes="(min-width: 768px) 740px, 100vw"
            className="object-cover"
          />
          <span className="absolute inset-0 bg-[rgba(0,0,0,0.28)]" aria-hidden="true" />

          <span
            className="absolute left-3.5 top-3.5 bg-[rgba(0,0,0,0.65)] px-2.5 py-1 text-[11px] font-semibold uppercase leading-none tracking-[0.08em] text-white"
            aria-hidden="true"
          >
            Video · {duration}
          </span>

          <span
            className="absolute left-1/2 top-1/2 flex h-[68px] w-[68px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-madael-red transition-colors group-hover:bg-madael-dark"
            aria-hidden="true"
          >
            {/* ml-1: kompensasi optik ikon segitiga agar tampak di tengah lingkaran */}
            <Play size={28} fill="white" color="white" className="ml-1" />
          </span>

          <span
            className="absolute bottom-0 left-0 right-0 px-[18px] pb-3.5 pt-10 text-[13px] leading-[1.4] text-white"
            style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.78), rgba(0,0,0,0))' }}
            aria-hidden="true"
          >
            <strong className="font-semibold">{kind}</strong>
            {detail ? ` · ${detail}` : ''}
          </span>
        </button>
      )}
    </figure>
  );
}

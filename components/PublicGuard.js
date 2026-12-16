'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

// Pembatasan interaksi untuk halaman publik. HANYA penghalang ringan terhadap
// pengambilan iseng: DevTools, view source, dan print masih bisa dibuka lewat
// menu browser, dan apa pun yang tampil tetap bisa disimpan. Keamanan data ada
// di pemeriksaan server, bukan di sini.
//
// Semua route di bawah /employee dikecualikan penuh. Atribut data-guard di
// <html> mengaktifkan aturan CSS di app/globals.css (seleksi teks & print).

const EDITABLE = 'input, textarea, [contenteditable]:not([contenteditable="false"])';

// Isian form tetap bisa diseleksi, copy, paste, dan klik kanan.
function isEditable(target) {
  // Target event bisa berupa text node (mis. saat teks diseret).
  const el = target instanceof Element ? target : target?.parentElement;
  return Boolean(el?.closest(EDITABLE));
}

function isBlockedShortcut(e) {
  if (e.key === 'F12') return true;

  // AltGr di Windows terbaca sebagai Ctrl+Alt; dipakai mengetik karakter.
  if (e.ctrlKey && e.altKey && !e.metaKey) return false;

  const mod = e.ctrlKey || e.metaKey;
  if (!mod) return false;

  // e.key mengikuti layout keyboard; e.code jadi cadangan untuk layout non-Latin
  // dan Cmd+Option di Mac (e.key berubah menjadi simbol).
  const key = /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : e.code.replace('Key', '').toLowerCase();

  const devTools = (e.shiftKey && e.ctrlKey) || (e.metaKey && e.altKey);
  if (devTools && ['i', 'j', 'c'].includes(key)) return true;

  if (['s', 'u', 'p'].includes(key)) return true; // simpan, view source, print
  return key === 'c' && !isEditable(e.target); // copy
}

export default function PublicGuard() {
  const pathname = usePathname();
  const active = pathname !== '/employee' && !pathname.startsWith('/employee/');

  useEffect(() => {
    if (!active) return undefined;

    const block = (e) => e.preventDefault();
    const blockOutsideForm = (e) => {
      if (!isEditable(e.target)) e.preventDefault();
    };
    const onKeyDown = (e) => {
      if (isBlockedShortcut(e)) e.preventDefault();
    };

    const listeners = [
      ['contextmenu', blockOutsideForm],
      ['copy', blockOutsideForm],
      ['cut', blockOutsideForm],
      ['dragstart', block],
      ['keydown', onKeyDown],
    ];

    const root = document.documentElement;
    root.setAttribute('data-guard', '');
    // Fase capture supaya tetap jalan walau ada komponen yang stopPropagation.
    listeners.forEach(([type, fn]) => document.addEventListener(type, fn, true));

    return () => {
      root.removeAttribute('data-guard');
      listeners.forEach(([type, fn]) => document.removeEventListener(type, fn, true));
    };
  }, [active]);

  return null;
}

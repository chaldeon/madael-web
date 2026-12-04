'use client';

import { createContext, useContext } from 'react';

// Data bersama dari layout shell Freelancer (app/employee/freelancer/layout.js) ke
// halaman di bawahnya, supaya halaman tidak memuat ulang identitas/gate sendiri.
//   freelancer     : { id, freelancer_code, nama_lengkap, status }
//   moduleKeys     : key modul Freelancer yang di-grant
//   gate           : hasil evaluasiGate dari /api/freelancer/me/gate (tertutup bila gagal dimuat)
//   segarkanGate() : muat ulang gate; panggil setelah data yang memengaruhinya berubah
//                    (mis. profil disimpan) agar tab gated ikut terbuka/tertutup tanpa pindah halaman
const FreelancerShellContext = createContext(null);

export const FreelancerShellProvider = FreelancerShellContext.Provider;

const NILAI_DEFAULT = { freelancer: null, moduleKeys: [], gate: null, segarkanGate: () => {} };

export function useFreelancerShell() {
  return useContext(FreelancerShellContext) || NILAI_DEFAULT;
}

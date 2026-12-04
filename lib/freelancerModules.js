import { UserCircle, Briefcase } from 'lucide-react';

// Registry modul untuk akun FREELANCER. Sengaja terpisah dari MODULE_REGISTRY
// (lib/employeeModules.js): Freelancer bukan baris di `employees`, jadi tidak ikut
// sistem employee_modules, dan modul karyawan tidak pernah bisa tampil/terbuka
// untuk Freelancer. Hak akses disimpan di tabel `freelancer_modules`
// (freelancer_id -> freelancers.id, module_name).
//
// status : 'live' (halaman sudah ada) | 'coming_soon' (belum dibangun). Status per TAB
//          (rute yang bisa diklik) ada di FREELANCER_TABS di bawah; ubah ke 'live'
//          di sana saat rutenya hadir (label "Segera" otomatis hilang).
// gated  : true = baru terbuka setelah profil lengkap DAN Agreement terverifikasi
//          (FRE-TOOL-07; aturannya di lib/freelancerGate.js, ditegakkan server di
//          requireFreelancerModule). Profil Saya dan halaman Agreement sengaja tidak
//          gated: keduanya harus bisa dibuka untuk memenuhi syarat itu.
export const FREELANCER_MODULE_REGISTRY = [
  {
    key: 'freelancer_profile',
    name: 'Profil Saya',
    desc: 'Lengkapi data rekening, NPWP/NIK, dan lihat data akun Freelancer kamu',
    href: '/employee/freelancer/profil',
    status: 'live',
    icon: UserCircle,
    gated: false,
  },
  {
    key: 'freelancer_job_portal',
    name: 'Job Ad',
    desc: 'Lihat Job Ad aktif dan prioritas, lalu bagikan link referral kamu',
    href: '/employee/freelancer/job-ad',
    status: 'coming_soon',
    icon: Briefcase,
    gated: true,
  },
];

export const FREELANCER_MODULE_KEYS = FREELANCER_MODULE_REGISTRY.map((m) => m.key);

// Tab navigasi Freelancer (FRE-TOOL-08, keputusan D2): Profil Saya · Job Ad · Pelamar
// Saya. Tidak ada tab/halaman "Dashboard". Tiga tab memakai dua key modul: Profil Saya
// -> freelancer_profile (tidak gated), Job Ad dan Pelamar Saya -> freelancer_job_portal
// (gated; satu key untuk dua tab, lihat registry). Gate-nya tetap dari registry
// (isFreelancerModuleGated), bukan diulang di sini.
//
// status : 'live' = rute sudah ada; 'coming_soon' = tab tampil berlabel "Segera" dan
//          tidak bisa diklik. Ubah ke 'live' saat rutenya dibuat (Job Ad: FRE-TOOL-10;
//          Pelamar Saya: FRE-TOOL-14). href tab yang belum ada rutenya adalah rencana.
export const FREELANCER_TABS = [
  { key: 'profil', label: 'Profil Saya', href: '/employee/freelancer/profil', moduleKey: 'freelancer_profile', status: 'live' },
  { key: 'job-ad', label: 'Job Ad', href: '/employee/freelancer/job-ad', moduleKey: 'freelancer_job_portal', status: 'coming_soon' },
  { key: 'pelamar', label: 'Pelamar Saya', href: '/employee/freelancer/pelamar', moduleKey: 'freelancer_job_portal', status: 'coming_soon' },
];

// Modul yang otomatis di-grant ke Freelancer baru (dipakai route pembuatan akun
// di A2). Awalnya hanya dua modul ini, sesuai keputusan Tahap A.
export const DEFAULT_FREELANCER_MODULE_ACCESS = ['freelancer_profile', 'freelancer_job_portal'];

// Key modul KARYAWAN untuk tim yang mengelola Freelancer (A2). Ini key biasa di
// employee_modules (sudah ditambahkan ke CHECK constraint lewat a1_01_freelancers.sql),
// bukan modul Freelancer. Registry/halamannya ditambahkan di A2.
export const FREELANCER_ADMIN_MODULE = 'freelancer_admin';

// Status akun Freelancer. Nilai = isi kolom `status` (huruf kecil, sama dengan
// CHECK constraint); label = teks tampilan.
export const FREELANCER_STATUS = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
  SUSPENDED: 'suspended',
};

export const FREELANCER_STATUS_OPTIONS = [
  { value: FREELANCER_STATUS.ACTIVE, label: 'Active' },
  { value: FREELANCER_STATUS.INACTIVE, label: 'Inactive' },
  { value: FREELANCER_STATUS.SUSPENDED, label: 'Suspended' },
];

export function freelancerStatusLabel(status) {
  return FREELANCER_STATUS_OPTIONS.find((o) => o.value === status)?.label || status || '-';
}

export function isFreelancerActive(freelancer) {
  return freelancer?.status === FREELANCER_STATUS.ACTIVE;
}

// Satu-satunya tempat aturan "modul Freelancer X di-grant?". Akun harus `active` DAN
// punya baris modulnya. Ini BELUM termasuk gate syarat akses: untuk modul gated,
// lihat isFreelancerModuleGated() dan evaluasiGate() (lib/freelancerGate.js).
export function isFreelancerModuleGranted({ status, moduleKeys, key }) {
  if (status !== FREELANCER_STATUS.ACTIVE) return false;
  return (moduleKeys || []).includes(key);
}

// Apakah modul ini dikenai gate syarat akses (profil lengkap + Agreement
// terverifikasi)? Key yang tidak dikenal registry dianggap gated (gagal aman).
export function isFreelancerModuleGated(key) {
  const mod = FREELANCER_MODULE_REGISTRY.find((m) => m.key === key);
  return mod ? mod.gated === true : true;
}

// Keadaan satu tab untuk akun ini. `tampil`:
//   'tersembunyi' : modul tab tidak di-grant (atau akun tidak active) -> tab tidak ditampilkan
//   'segera'      : rute belum ada -> label "Segera", tidak bisa diklik
//   'tertutup'    : rute ada tapi syarat gate belum terpenuhi -> tidak bisa diklik
//   'terbuka'     : bisa dibuka
// `diberi` dan `terkunciGate` dikembalikan terpisah supaya penjaga rute di layout tetap
// menutup halaman gated yang dibuka lewat URL langsung, walau tab-nya masih "Segera".
// Hanya tampilan: penegakan sebenarnya ada di server (requireFreelancerModule).
export function statusTabFreelancer(tab, { status, moduleKeys, gateTerpenuhi }) {
  const diberi = isFreelancerModuleGranted({ status, moduleKeys, key: tab.moduleKey });
  const terkunciGate = isFreelancerModuleGated(tab.moduleKey) && gateTerpenuhi !== true;
  let tampil = 'terbuka';
  if (!diberi) tampil = 'tersembunyi';
  else if (tab.status !== 'live') tampil = 'segera';
  else if (terkunciGate) tampil = 'tertutup';
  return { tampil, diberi, terkunciGate };
}

// Halaman awal setelah login (FRE-Q-17): Profil Saya selama gate belum terpenuhi; selain
// itu Job Ad bila rutenya ada dan terbuka, bila tidak Profil Saya. null = tidak ada tab
// yang bisa dibuka.
export function halamanAwalFreelancer({ status, moduleKeys, gateTerpenuhi }) {
  const urutan = gateTerpenuhi === true ? ['job-ad', 'profil'] : ['profil'];
  for (const key of urutan) {
    const tab = FREELANCER_TABS.find((t) => t.key === key);
    if (tab && statusTabFreelancer(tab, { status, moduleKeys, gateTerpenuhi }).tampil === 'terbuka') {
      return tab.href;
    }
  }
  return null;
}

// Header keamanan untuk semua route (halaman, API, dan file di public/).
// CSP di sini hanya membatasi siapa yang boleh mem-frame situs ini; CSP penuh
// belum dipasang. X-Frame-Options untuk browser yang belum kenal frame-ancestors.
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
];

// Anti-hotlink: browser menolak memuat file ini jika dipasang di situs lain.
// URL-nya tetap bisa dibuka langsung, dan crawler preview link (WhatsApp,
// LinkedIn) tidak terpengaruh karena mengambil gambar dari server mereka.
// Pakai :path+ (bukan :path*) supaya halaman /training tidak ikut kena.
const antiHotlinkSources = ['/logos/:path+', '/training/:path+', '/job-ad/:path+'];

/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      ...antiHotlinkSources.map((source) => ({
        source,
        headers: [{ key: 'Cross-Origin-Resource-Policy', value: 'same-site' }],
      })),
    ];
  },
  // Halaman admin Job Portal lama (/admin, /admin/lowongan, /login) sudah
  // dihapus karena tidak mengikuti model akses modul. Redirect sementara
  // (permanent: false) supaya bookmark lama tetap jalan ke halaman penggantinya.
  // redirects() di config dijalankan SEBELUM middleware, jadi pengunjung yang
  // belum login tetap diarahkan ke /employee/login oleh middleware di tujuan.
  // Urutan penting: aturan spesifik harus di atas /admin/:path*.
  async redirects() {
    return [
      { source: '/admin', destination: '/employee/job-portal/pelamar', permanent: false },
      { source: '/admin/lowongan', destination: '/employee/job-portal', permanent: false },
      { source: '/admin/:path*', destination: '/employee/job-portal', permanent: false },
      { source: '/login', destination: '/employee/login', permanent: false },
    ];
  },
};

export default nextConfig;

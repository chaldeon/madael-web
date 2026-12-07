// Data halaman /training (madael.id/training).
// Semua isi program dan galeri dibaca dari sini — menambah program/foto cukup
// tambah entri, tanpa mengubah komponen. Teks disalin dari Lampiran A brief.

// Helper link WhatsApp resmi Madael (0895-4032-32173).
export function waLink(text) {
  return `https://wa.me/62895403232173?text=${encodeURIComponent(text)}`;
}

export const programs = [
  {
    no: '01',
    title: {
      id: 'Hubungan Industrial & Kepatuhan',
      en: 'Industrial Relations & Compliance',
    },
    desc: {
      id: 'Mengelola hubungan dengan karyawan dan serikat pekerja sesuai regulasi ketenagakerjaan Indonesia — mencegah sengketa sebelum terjadi.',
      en: 'Managing relations with employees and unions in line with Indonesian labour regulations — preventing disputes before they start.',
    },
    audience: {
      id: 'HR, manajer, pengurus serikat',
      en: 'HR, managers, union officials',
    },
    topics: [
      { id: 'Penyelesaian Perselisihan (Bipartit, Mediasi, PHI)', en: 'Dispute Resolution (Bipartite, Mediation, Industrial Court)' },
      { id: 'PHK, Pesangon & Hak Karyawan', en: 'Termination, Severance & Employee Rights' },
      { id: 'Negosiasi dengan Serikat Pekerja', en: 'Negotiating with Trade Unions' },
      { id: 'Disiplin Kerja & Surat Peringatan', en: 'Work Discipline & Warning Letters' },
    ],
  },
  {
    no: '02',
    title: {
      id: 'Fondasi Manajemen SDM',
      en: 'HR Management Fundamentals',
    },
    desc: {
      id: 'Memahami peran dan strategi SDM dalam organisasi — bagi tim HR maupun manajer di luar fungsi HR.',
      en: 'Understanding the role and strategy of HR in an organisation — for HR teams and managers outside HR.',
    },
    audience: {
      id: 'Tim HR, manajer non-HR, pemilik usaha',
      en: 'HR teams, non-HR managers, business owners',
    },
    topics: [
      { id: 'Introduction to Human Resources', en: 'Introduction to Human Resources' },
      { id: 'HR for Non-HR Managers', en: 'HR for Non-HR Managers' },
      { id: 'Strategic HR / HR Business Partner', en: 'Strategic HR / HR Business Partner' },
    ],
  },
  {
    no: '03',
    title: {
      id: 'Rekrutmen, Kinerja & Remunerasi',
      en: 'Recruitment, Performance & Rewards',
    },
    desc: {
      id: 'Sistem SDM inti: mendapatkan orang yang tepat, mengukur kinerja, dan memberi imbalan yang adil serta patuh aturan.',
      en: 'Core HR systems: hiring the right people, measuring performance and rewarding fairly and compliantly.',
    },
    audience: {
      id: 'Tim HR, rekruter, manajer lini',
      en: 'HR teams, recruiters, line managers',
    },
    topics: [
      { id: 'Rekrutmen, Seleksi & Teknik Wawancara', en: 'Recruitment, Selection & Interviewing' },
      { id: 'Manajemen Kinerja & KPI', en: 'Performance Management & KPIs' },
      { id: 'Struktur & Skala Upah, Kompensasi & Benefit', en: 'Pay Structure & Scale, Compensation & Benefits' },
    ],
  },
  {
    no: '04',
    title: {
      id: 'Kepemimpinan',
      en: 'Leadership',
    },
    desc: {
      id: 'Membekali atasan langsung untuk memimpin, membina, dan menyelesaikan konflik dalam tim sehari-hari.',
      en: 'Equipping frontline leaders to lead, develop people and resolve team conflict day to day.',
    },
    audience: {
      id: 'Supervisor, team leader, manajer baru',
      en: 'Supervisors, team leaders, new managers',
    },
    topics: [
      { id: 'Leadership & Supervisory Skills', en: 'Leadership & Supervisory Skills' },
      { id: 'Coaching & Counseling Karyawan', en: 'Employee Coaching & Counselling' },
      { id: 'Manajemen Konflik di Tempat Kerja', en: 'Workplace Conflict Management' },
    ],
  },
  {
    no: '05',
    title: {
      id: 'Komunikasi & Budaya Kerja',
      en: 'Communication & Work Culture',
    },
    desc: {
      id: 'Membangun cara kerja bersama yang sehat — komunikasi yang jelas, kerja sama tim, dan integritas.',
      en: 'Building healthy ways of working together — clear communication, teamwork and integrity.',
    },
    audience: {
      id: 'Seluruh karyawan, siswa & mahasiswa',
      en: 'All employees, students',
    },
    topics: [
      { id: 'Communication in the Workplace', en: 'Communication in the Workplace' },
      { id: 'Teamwork & Budaya Kerja', en: 'Teamwork & Work Culture' },
      { id: 'Etika Kerja & Integritas', en: 'Work Ethics & Integrity' },
    ],
  },
];

// Galeri = foto DAN video. Urutan HARUS persis Lampiran A brief susulan supaya
// grid 3 kolom penuh 5 baris tanpa kotak kosong (komponen tidak mengurutkan ulang).
// type : 'photo' | 'video'
// size : 'big' (2×2) | 'wide' (2×1) | 'normal' (1×1) — ukuran di grid desktop
// video: poster = gambar sampul, duration = label "Video · m:ss".
// Caption tanpa tahun dan tanpa nama klien (keputusan Daniel).
// `position` (opsional) = object-position untuk crop foto/poster.
export const gallery = [
  // Baris 1–2: foto besar + dua foto normal
  {
    type: 'photo',
    size: 'big',
    src: '/training/perusahaan-komunikasi.jpg',
    kind: { id: 'Perusahaan', en: 'Company' },
    detail: { id: 'Effective Communication in the Workplace', en: 'Effective Communication in the Workplace' },
    alt: { id: 'Sesi Effective Communication in the Workplace untuk peserta dari perusahaan', en: 'Effective Communication in the Workplace session for company participants' },
  },
  {
    type: 'photo',
    size: 'normal',
    src: '/training/tambang-sesi.jpg',
    kind: { id: 'Perusahaan tambang', en: 'Mining company' },
    detail: { id: 'Sulawesi & Kalimantan · Sesi di site', en: 'Sulawesi & Kalimantan · On-site session' },
    alt: { id: 'Peserta training di area site tambang', en: 'Training participants at a mining site' },
  },
  {
    type: 'photo',
    size: 'normal',
    src: '/training/perusahaan-hr-planning.jpg',
    kind: { id: 'Perusahaan', en: 'Company' },
    detail: { id: 'Jakarta · Human Resources Planning', en: 'Jakarta · Human Resources Planning' },
    alt: { id: 'Sesi Human Resources Planning', en: 'Human Resources Planning session' },
  },
  // Baris 3: video lebar + foto normal
  {
    type: 'video',
    size: 'wide',
    src: '/training/webinar-1.mp4',
    poster: '/training/poster-webinar-1.jpg',
    duration: '1:11',
    kind: { id: 'Webinar', en: 'Webinar' },
    detail: { id: 'Manajemen SDM & Hubungan Industrial', en: 'HR Management & Industrial Relations' },
    alt: { id: 'Cuplikan webinar Manajemen SDM & Hubungan Industrial', en: 'Clip from the HR Management & Industrial Relations webinar' },
  },
  {
    type: 'photo',
    size: 'normal',
    src: '/training/sekolah.jpg',
    position: 'center 45%',
    kind: { id: 'Sekolah', en: 'School' },
    detail: { id: 'Jakarta', en: 'Jakarta' },
    alt: { id: 'Sesi pembekalan siswa di sebuah sekolah di Jakarta', en: 'Student preparation session at a school in Jakarta' },
  },
  // Baris 4: foto normal + video lebar
  {
    type: 'photo',
    size: 'normal',
    src: '/training/perusahaan-tim.jpg',
    position: 'center 30%',
    kind: { id: 'Perusahaan', en: 'Company' },
    detail: { id: 'Jakarta', en: 'Jakarta' },
    alt: { id: 'Foto bersama peserta setelah sesi', en: 'Group photo with participants after the session' },
  },
  {
    type: 'video',
    size: 'wide',
    src: '/training/webinar-2.mp4',
    poster: '/training/poster-webinar-2.jpg',
    duration: '1:05',
    kind: { id: 'Webinar', en: 'Webinar' },
    detail: { id: 'Hubungan Industrial', en: 'Industrial Relations' },
    alt: { id: 'Cuplikan webinar Hubungan Industrial', en: 'Clip from the Industrial Relations webinar' },
  },
  // Baris 5: tiga foto normal
  {
    type: 'photo',
    size: 'normal',
    src: '/training/tambang-sertifikat.jpg',
    kind: { id: 'Perusahaan tambang', en: 'Mining company' },
    detail: { id: 'Sulawesi & Kalimantan · Penyerahan sertifikat', en: 'Sulawesi & Kalimantan · Certificate handover' },
    alt: { id: 'Penyerahan sertifikat kepada peserta training di perusahaan tambang', en: 'Certificate handover to training participants at a mining company' },
  },
  {
    type: 'photo',
    size: 'normal',
    src: '/training/perusahaan-foto-bersama.jpg',
    kind: { id: 'Perusahaan', en: 'Company' },
    detail: { id: 'Foto bersama peserta', en: 'Group photo with participants' },
    alt: { id: 'Foto bersama peserta training di perusahaan', en: 'Group photo of training participants at a company' },
  },
  {
    type: 'photo',
    size: 'normal',
    src: '/training/kampus-webinar.jpg',
    kind: { id: 'Kampus', en: 'University' },
    detail: { id: 'Webinar', en: 'Webinar' },
    alt: { id: 'Slide penutup webinar untuk mahasiswa', en: 'Closing slide of a webinar for university students' },
  },
];

export const testimonials = []; // diisi nanti

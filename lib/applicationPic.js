// PIC Freelancer pada lamaran (FRE-TOOL-12).
// Kolom applications.pic_freelancer_id / pic_source / pic_assigned_at hanya boleh
// ditulis server (service role); trigger database mengosongkannya bila datang dari
// browser. Aman dipakai di browser maupun server (hanya konstanta).

export const PIC_SOURCE = { REFERRAL: 'referral', MANUAL: 'manual' };

export const PIC_SOURCE_LABEL = {
  [PIC_SOURCE.REFERRAL]: 'Referral',
  [PIC_SOURCE.MANUAL]: 'Manual',
};

// Nilai filter "tanpa PIC" di halaman Pelamar. Bukan UUID, jadi tidak bisa
// bentrok dengan id Freelancer.
export const PIC_FILTER_NONE = 'none';

export const PIC_FORBIDDEN_ERROR = 'Hanya akses penuh Job Portal yang dapat mengubah PIC Freelancer.';

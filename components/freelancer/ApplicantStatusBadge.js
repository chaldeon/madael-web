// Lencana status lamaran (read-only) untuk Pelamar Saya (Freelancer). Satu-satunya
// tempat tampilan status di sisi Freelancer; dipakai lagi di FRE-TOOL-15b.
// Status = 5 status pipeline apa adanya (lib/applicationStatus.js); nilai tak dikenal
// tetap tampil dengan gaya netral, bukan disembunyikan.
const STYLE = {
  Baru: 'bg-[#E8F0FE] text-[#1A56DB]',
  Review: 'bg-[#FEF3C7] text-[#92700C]',
  Interview: 'bg-[#DCFCE7] text-[#166534]',
  Ditolak: 'bg-[#FEE2E2] text-[#B91C1C]',
  Diterima: 'bg-[#166534] text-white',
};

export default function ApplicantStatusBadge({ status }) {
  return (
    <span
      className={`inline-block text-xs font-medium px-2.5 py-1 whitespace-nowrap ${
        STYLE[status] || 'bg-[#F4F4F4] text-[#3D3D3D]'
      }`}
    >
      {status || '—'}
    </span>
  );
}

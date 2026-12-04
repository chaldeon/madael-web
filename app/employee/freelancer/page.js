'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import LoadingState from '@/components/LoadingState';
import { useFreelancerShell } from '@/components/freelancer/FreelancerShellContext';
import { halamanAwalFreelancer } from '@/lib/freelancerModules';

// /employee/freelancer bukan halaman: hanya pengalihan ke halaman awal (FRE-TOOL-08,
// FRE-Q-17). Header dan tab ada di layout.js; /employee/dashboard tetap mengarahkan akun
// Freelancer ke sini. Tujuannya ditentukan halamanAwalFreelancer (lib/freelancerModules.js):
// Profil Saya selama syarat akses belum terpenuhi, selain itu Job Ad bila rutenya ada.
export default function FreelancerIndexPage() {
  const router = useRouter();
  const { freelancer, moduleKeys, gate } = useFreelancerShell();

  const tujuan = freelancer
    ? halamanAwalFreelancer({
        status: freelancer.status,
        moduleKeys,
        gateTerpenuhi: gate?.terpenuhi === true,
      })
    : null;

  useEffect(() => {
    if (tujuan) router.replace(tujuan);
  }, [tujuan, router]);

  if (!tujuan) {
    return (
      <div className="max-w-[820px] mx-auto px-6 py-10">
        <div className="border-l-4 border-[#C9C9C9] bg-white p-4">
          <p className="text-sm text-[#6B6B6B]">
            Belum ada fitur yang tersedia untuk akun kamu. Hubungi tim Madael bila ini tidak sesuai.
          </p>
        </div>
      </div>
    );
  }

  return <LoadingState label="Memuat..." />;
}

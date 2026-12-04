'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase-browser';
import { callJsonApi } from '@/lib/apiClient';
import { friendlyError } from '@/lib/errorMessage';
import EmployeeHeader from '@/components/EmployeeHeader';
import LoadingState from '@/components/LoadingState';
import GateTertutupNotice from '@/components/freelancer/GateTertutupNotice';
import { FreelancerShellProvider } from '@/components/freelancer/FreelancerShellContext';
import { PESAN_GATE_GAGAL } from '@/lib/freelancerGate';
import { FREELANCER_TABS, statusTabFreelancer } from '@/lib/freelancerModules';

const tabDasar =
  'shrink-0 h-full inline-flex items-center gap-2 border-b-2 text-sm tracking-[0.02em] transition-colors';
const badgeClass = 'text-[10px] font-medium tracking-[0.04em] px-1.5 py-0.5 bg-[#E0E0E0] text-[#6B6B6B]';

function LayarTengah({ children }) {
  return (
    <section className="min-h-screen flex items-center justify-center bg-[#F4F4F4] px-6">{children}</section>
  );
}

// Shell navigasi akun Freelancer (FRE-TOOL-08): header dengan identitas (nama + FL-ID)
// dan bilah tab Profil Saya · Job Ad · Pelamar Saya. Tidak ada halaman "Dashboard".
//
// Login-nya sama dengan karyawan (/employee/login); akun yang tidak punya baris di
// `employees` tapi punya baris di `freelancers` diarahkan ke /employee/freelancer oleh
// /employee/dashboard (tidak diubah). Layout ini hanya TAMPILAN: penegakan akses dan
// gate ada di server (requireFreelancerModule pada tiap route API modul).
//
// Hanya kolom non-sensitif yang dibaca dari browser (izin SELECT kolom rekening/NPWP/NIK
// memang tidak diberikan ke role authenticated), dan RLS membatasi hasilnya ke baris
// milik akun yang login. Layout tidak dirender ulang saat pindah halaman, jadi gate
// dimuat ulang setiap pathname berubah (dan lewat segarkanGate) supaya tab tidak usang.
export default function FreelancerLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();

  const [reloadTick, setReloadTick] = useState(0);
  // key null = belum pernah dimuat; loading diturunkan dari key (bukan setState
  // sinkron di effect), pola yang sama dengan halaman Profil Saya.
  const [identity, setIdentity] = useState({ key: null, freelancer: null, moduleKeys: [], error: null });
  // Null = belum/tidak dimuat: diperlakukan TERTUTUP (gagal aman).
  const [gateState, setGateState] = useState({ dimuat: false, gate: null });
  const [gateTick, setGateTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (cancelled) return;
      if (!user) {
        router.replace('/employee/login');
        return;
      }

      const { data: fl, error: flError } = await supabase
        .from('freelancers')
        .select('id, freelancer_code, nama_lengkap, status')
        .eq('auth_user_id', user.id)
        .maybeSingle();
      if (cancelled) return;
      if (flError) {
        setIdentity({
          key: reloadTick,
          freelancer: null,
          moduleKeys: [],
          error: friendlyError(flError, 'Data akun gagal dimuat.', { context: 'Muat akun Freelancer' }),
        });
        return;
      }

      // Bukan akun Freelancer (mis. karyawan yang membuka URL ini): kembali ke
      // dashboard karyawan, yang menampilkan pesan bila akunnya juga tidak dikenal.
      if (!fl) {
        router.replace('/employee/dashboard');
        return;
      }

      let keys = [];
      if (fl.status === 'active') {
        const { data: mods, error: modsError } = await supabase
          .from('freelancer_modules')
          .select('module_name')
          .eq('freelancer_id', fl.id);
        if (cancelled) return;
        if (modsError) {
          setIdentity({
            key: reloadTick,
            freelancer: null,
            moduleKeys: [],
            error: friendlyError(modsError, 'Daftar modul gagal dimuat.', { context: 'Muat modul Freelancer' }),
          });
          return;
        }
        keys = (mods || []).map((m) => m.module_name);
      }

      setIdentity({ key: reloadTick, freelancer: fl, moduleKeys: keys, error: null });
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadTick, router]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await callJsonApi('/api/freelancer/me/gate', 'GET');
      if (cancelled) return;
      if (res.status === 401) {
        router.replace('/employee/login');
        return;
      }
      setGateState({
        dimuat: true,
        gate: res.ok && res.data?.gate ? res.data.gate : { terpenuhi: false, pesan: res.error || PESAN_GATE_GAGAL },
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [pathname, gateTick, router]);

  const segarkanGate = useCallback(() => setGateTick((t) => t + 1), []);

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/employee/login');
    router.refresh();
  };

  const { freelancer, moduleKeys, error } = identity;
  const gate = gateState.gate;

  const shellValue = useMemo(
    () => ({ freelancer, moduleKeys, gate, segarkanGate }),
    [freelancer, moduleKeys, gate, segarkanGate]
  );

  if (error) {
    return (
      <LayarTengah>
        <div className="w-full max-w-[420px] border-t-4 border-madael-red bg-white p-8 text-center">
          <p className="text-sm text-black mb-6">{error}</p>
          <div className="flex justify-center gap-3">
            <button
              onClick={() => {
                setIdentity((prev) => ({ ...prev, key: null, error: null }));
                setReloadTick((t) => t + 1);
              }}
              className="border border-madael-red text-madael-red px-6 py-2.5 text-sm font-medium hover:bg-madael-red hover:text-white transition-colors"
            >
              Coba Lagi
            </button>
            <button
              onClick={handleLogout}
              className="bg-madael-red text-white px-6 py-2.5 text-sm font-medium tracking-[0.04em] hover:bg-madael-dark transition-colors"
            >
              Logout
            </button>
          </div>
        </div>
      </LayarTengah>
    );
  }

  if (identity.key !== reloadTick || !freelancer || !gateState.dimuat) {
    return (
      <LayarTengah>
        <LoadingState label="Memuat..." />
      </LayarTengah>
    );
  }

  const konteksTab = { status: freelancer.status, moduleKeys, gateTerpenuhi: gate?.terpenuhi === true };
  const tabs = FREELANCER_TABS.map((tab) => ({ tab, ...statusTabFreelancer(tab, konteksTab) })).filter(
    (t) => t.tampil !== 'tersembunyi'
  );
  const tabAktif = FREELANCER_TABS.find((t) => pathname === t.href || pathname.startsWith(`${t.href}/`));
  const statusAktif = tabAktif ? statusTabFreelancer(tabAktif, konteksTab) : null;
  const isActive = freelancer.status === 'active';
  const pesanGate = gate?.pesan || PESAN_GATE_GAGAL;

  // Halaman (children) tampil apa adanya; pesan penjaga dibungkus kontainer seperti halaman.
  let isi = children;
  let dibungkus = false;
  if (!isActive) {
    dibungkus = true;
    isi = (
      <div className="border-l-4 border-madael-red bg-white p-4">
        <p className="text-sm text-black">
          Akun Freelancer kamu sedang tidak aktif, jadi fitur Freelancer belum bisa dipakai. Hubungi tim Madael
          untuk informasi lebih lanjut.
        </p>
      </div>
    );
  } else if (statusAktif && !statusAktif.diberi) {
    dibungkus = true;
    isi = (
      <div className="border-l-4 border-[#C9C9C9] bg-white p-4">
        <p className="text-sm text-[#6B6B6B]">
          Fitur ini belum tersedia untuk akun kamu. Hubungi tim Madael bila ini tidak sesuai.
        </p>
      </div>
    );
  } else if (statusAktif?.terkunciGate) {
    // Penjaga tampilan untuk halaman gated yang dibuka lewat URL langsung.
    dibungkus = true;
    isi = <GateTertutupNotice pesan={pesanGate} />;
  }

  return (
    <section className="min-h-screen bg-[#F4F4F4]">
      <EmployeeHeader
        onLogout={handleLogout}
        left={
          <div>
            <p className="text-sm font-semibold text-black">{freelancer.nama_lengkap}</p>
            <p className="text-xs text-[#6B6B6B]">Freelancer · {freelancer.freelancer_code}</p>
          </div>
        }
        subnav={
          isActive ? (
            <nav aria-label="Menu Freelancer" className="flex items-stretch gap-6 h-full">
              {tabs.map(({ tab, tampil }) => {
                if (tampil === 'terbuka') {
                  const aktif = tabAktif?.key === tab.key;
                  return (
                    <Link
                      key={tab.key}
                      href={tab.href}
                      aria-current={aktif ? 'page' : undefined}
                      className={`${tabDasar} ${
                        aktif
                          ? 'border-madael-red text-madael-red font-medium'
                          : 'border-transparent text-[#6B6B6B] hover:text-black'
                      }`}
                    >
                      {tab.label}
                    </Link>
                  );
                }
                return (
                  <span
                    key={tab.key}
                    aria-disabled="true"
                    title={tampil === 'tertutup' ? pesanGate : 'Segera hadir'}
                    className={`${tabDasar} border-transparent text-[#9A9A9A] cursor-not-allowed`}
                  >
                    {tab.label}
                    <span className={badgeClass}>{tampil === 'tertutup' ? 'Tertutup' : 'Segera'}</span>
                  </span>
                );
              })}
            </nav>
          ) : null
        }
      />

      <FreelancerShellProvider value={shellValue}>
        {dibungkus ? <div className="max-w-[820px] mx-auto px-6 py-10">{isi}</div> : isi}
      </FreelancerShellProvider>
    </section>
  );
}

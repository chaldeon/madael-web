import { notFound } from 'next/navigation';

export const metadata = {
  title: 'Regional payroll demo',
  robots: { index: false, follow: false },
};

// Halaman demo hanya hidup di komputer lokal, preview Vercel, atau deployment
// yang sengaja menyalakan PAYROLL_DEMO_ENABLED=1. Di madael.id hasilnya 404.
const enabled =
  process.env.NODE_ENV === 'development' ||
  process.env.VERCEL_ENV === 'preview' ||
  process.env.PAYROLL_DEMO_ENABLED === '1';

export default function PayrollDemoLayout({ children }) {
  if (!enabled) notFound();
  return children;
}

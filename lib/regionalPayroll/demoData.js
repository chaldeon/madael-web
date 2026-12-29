// DATA CONTOH. Semua karyawan, gaji, nomor pajak, dan rekening di file ini
// dibuat-buat. Repo ini publik: jangan pernah mengisi data karyawan asli.
import { COUNTRIES, COUNTRY_CODES } from './countries/index.js';

export const DEMO_PERIOD = '2027-01';

// Kurs ilustrasi untuk laporan (unit lokal per 1 USD), bukan kurs pasar.
export const DEMO_RATES = {
  IDR: 16500, SGD: 1.3, MYR: 4.2, VND: 26000, PHP: 58, THB: 33, JPY: 150, KRW: 1400, CNY: 7.1, HKD: 7.8,
};

const ROLES = [
  ['Sales Manager', 'Sales', 1.9], ['Field Service Engineer', 'Service', 1], ['Finance Analyst', 'Finance', 1.1],
  ['Application Engineer', 'Engineering', 1.25], ['Customer Service Officer', 'Service', 0.75], ['Supply Chain Specialist', 'Operations', 1.05],
  ['Project Engineer', 'Engineering', 1.3], ['Office Administrator', 'Operations', 0.7], ['Account Manager', 'Sales', 1.45],
  ['Service Technician', 'Service', 0.8], ['HR Specialist', 'Operations', 1], ['Technical Lead', 'Engineering', 1.7],
];
// [jumlah karyawan, gaji pokok acuan, kelipatan pembulatan]
const SCALE = {
  ID: [12, 13000000, 100000], SG: [5, 5600, 50], MY: [8, 5800, 50], VN: [8, 32000000, 500000], PH: [8, 48000, 500],
  TH: [6, 45000, 500], JP: [5, 420000, 5000], KR: [5, 4300000, 50000], CN: [8, 17500, 100], HK: [3, 29000, 500],
};
const PTKP = ['TK0', 'K1', 'K0', 'K2', 'TK0', 'K3'];

function profileFor(code, i) {
  const age = 27 + ((i * 7) % 34);
  switch (code) {
    case 'ID': return { ptkp: PTKP[i % PTKP.length], jkkRate: 0.0054 };
    case 'SG': return { age, cpf: i !== 3 };
    case 'MY': return { foreign: i === 5 };
    case 'JP': return { age, residentTax: 14000 + i * 2500 };
    case 'VN': case 'KR': return { dependants: i % 3 };
    case 'CN': return { specialDeduction: (i % 3) * 1500 };
    default: return {};
  }
}

export const DEMO_EMPLOYEES = COUNTRY_CODES.flatMap((code) => {
  const [count, base, step] = SCALE[code];
  return Array.from({ length: count }, (_, i) => {
    const [position, department, factor] = ROLES[i];
    const no = String(i + 1).padStart(2, '0');
    const basic = Math.round((base * factor) / step) * step;
    return {
      id: `${code}-${no}`,
      name: `${COUNTRIES[code].name.replace(' (Shanghai)', '')} Employee ${i + 1}`,
      country: code,
      position,
      department,
      basic,
      allowance: Math.round((basic * 0.1) / step) * step,
      taxId: code === 'MY' && i === 6 ? '' : `SAMPLE-${code}-${no}`,
      bank: { name: 'Sample Bank', account: `00000${String(COUNTRY_CODES.indexOf(code)).padStart(2, '0')}${no}` },
      profile: profileFor(code, i),
    };
  });
});

// Satu karyawan Indonesia yang kontraknya selesai di periode ini, untuk
// memperlihatkan kompensasi PKWT dan PPh 21 masa pajak terakhir.
const leaver = DEMO_EMPLOYEES.find((e) => e.id === 'ID-10');
leaver.finalPay = leaver.basic + leaver.allowance; // PKWT 12 bulan
leaver.profile.finalPeriod = { months: 1, priorTaxable: 0, priorPension: 0, priorTax: 0 };

const pct = (id, p, step) => Math.round((DEMO_EMPLOYEES.find((e) => e.id === id).basic * p) / step) * step;
export const DEMO_VARIABLES = {
  'ID-02': { overtime: pct('ID-02', 0.12, 1000) },
  'ID-05': { overtime: pct('ID-05', 0.08, 1000), reimbursement: 350000 },
  'ID-09': { bonus: pct('ID-09', 0.6, 100000) },
  'SG-01': { bonus: 4000 },
  'SG-02': { overtime: 320 },
  'MY-02': { overtime: 410, reimbursement: 180 },
  'VN-04': { unpaidDays: 2 },
  'PH-02': { overtime: 3500 },
  'TH-05': { overtime: 1800 },
  'JP-02': { overtime: 38000 },
  'KR-04': { bonus: 1500000 },
  'CN-01': { bonus: 12000 },
  'CN-06': { unpaidDays: 1 },
  'HK-02': { reimbursement: 640 },
};

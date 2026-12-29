// Indonesia. PPh 21 TER dan tarif BPJS memakai modul yang sama dengan Payroll
// Manager (lib/payroll/calculations.js) supaya tidak ada tabel pajak ganda.
import { hitungBPJS, hitungPPh21TER, PTKP_DATA } from '../../payroll/calculations.js';
import { line, progressive, floorTo, roundTo } from '../math.js';

// Batas upah JP berubah tiap Maret, jadi dipilih menurut periode ('YYYY-MM').
export const JP_CAPS = [
  ['2025-03', 10547400],
  ['2026-03', 11086300],
];
export function jpCapFor(period) {
  const row = JP_CAPS.filter(([from]) => from <= period).at(-1);
  if (!row) throw new Error(`No JP wage ceiling configured for ${period}.`);
  return row[1];
}

const PASAL_17 = [[60e6, 0.05], [250e6, 0.15], [500e6, 0.25], [5e9, 0.3], [Infinity, 0.35]];

// PPh 21 setahun (masa pajak terakhir), pegawai tetap yang bekerja `months`
// bulan pada tahun itu. PKP dibulatkan ke bawah ke ribuan.
export function annualPph21({ taxableGross, employeePension, months, ptkp }) {
  const occupational = Math.min(taxableGross * 0.05, 500000 * months);
  const pkp = Math.max(0, floorTo(taxableGross - occupational - employeePension - PTKP_DATA[ptkp].amount, 1000));
  return Math.floor(progressive(pkp, PASAL_17));
}

const id = {
  code: 'ID', name: 'Indonesia', currency: 'IDR', decimals: 0, payDay: 28, cutoff: 20,
  status: 'parallel-run',
  scope: ['Income tax (PPh 21) monthly TER and final-period reconciliation', 'BPJS Kesehatan', 'BPJS Ketenagakerjaan: JHT, JP, JKK, JKM', 'Religious holiday allowance (THR) and contract-end compensation'],
  notes: ['BPJS base is basic salary plus fixed allowances. Confirm against each contract.', 'JP wage ceiling IDR 11,086,300 applies from March 2026 and is reviewed every March.'],
  sources: [
    ['BPJS Ketenagakerjaan: 2026 JP wage ceiling', 'https://x.com/BPJSTKinfo/status/2028716698040193046'],
    ['BPJS Ketenagakerjaan: contribution rates', 'https://www.bpjsketenagakerjaan.go.id/artikel/18913/artikel-berapa-besaran-iuran-jht,-jkk,-jkm,-jp-dan-jkp'],
  ],
  statutory({ period, contractBase, taxable, profile }) {
    const b = hitungBPJS(contractBase, profile.jkkRate);
    const jpBase = Math.min(contractBase, jpCapFor(period));
    const jpEe = roundTo(jpBase * 0.01);
    const jpEr = roundTo(jpBase * 0.02);
    const jhtEe = roundTo(b.jhtEmployee);
    const kesEr = roundTo(b.kesehatanEmployer);
    const jkk = roundTo(b.jkk);
    const jkm = roundTo(b.jkm);
    // Premi Kesehatan, JKK, dan JKM dari pemberi kerja menambah bruto PPh 21.
    const taxGross = taxable + kesEr + jkk + jkm;
    const f = profile.finalPeriod; // { months, priorTaxable, priorPension, priorTax }
    const tax = f
      ? annualPph21({
        taxableGross: f.priorTaxable + taxGross,
        employeePension: f.priorPension + jhtEe + jpEe,
        months: f.months,
        ptkp: profile.ptkp,
      }) - f.priorTax
      : Math.floor(hitungPPh21TER(taxGross, profile.ptkp).pph);
    return {
      employee: [
        line('tax', f ? 'Income tax (PPh 21, final period)' : 'Income tax (PPh 21)', tax),
        line('social', 'BPJS Kesehatan 1%', roundTo(b.kesehatanEmployee)),
        line('social', 'BPJS JHT 2%', jhtEe),
        line('social', 'BPJS JP 1%', jpEe),
      ],
      employer: [
        line('social', 'BPJS Kesehatan 4%', kesEr),
        line('social', 'BPJS JHT 3.7%', roundTo(b.jhtEmployer)),
        line('social', 'BPJS JP 2%', jpEr),
        line('social', 'BPJS JKK', jkk),
        line('social', 'BPJS JKM 0.3%', jkm),
      ],
    };
  },
};

export default id;

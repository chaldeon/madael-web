import { line, roundTo, floorTo, clamp } from '../math.js';

// [usia maksimum, pemberi kerja, karyawan] mulai 1 Januari 2027.
const CPF = [[55, 0.17, 0.2], [60, 0.165, 0.19], [65, 0.13, 0.13], [70, 0.09, 0.075], [Infinity, 0.075, 0.05]];
const OW_CEILING = 8000;
const ANNUAL_CEILING = 102000;

const sg = {
  code: 'SG', name: 'Singapore', currency: 'SGD', decimals: 2, payDay: 27, cutoff: 20,
  status: 'preliminary',
  scope: ['CPF by age band, Ordinary and Additional Wages', 'Skills Development Levy'],
  notes: ['No monthly income tax withholding. Employees file their own tax return.', 'Rates cover wages above SGD 750. Permanent residents in years 1 and 2 and foreign worker levy are not modelled.'],
  sources: [
    ['CPF Board: rates from 1 January 2027', 'https://www.cpf.gov.sg/content/dam/web/employer/employer-obligations/documents/jan2027cpfallocationrates.pdf'],
    ['Vistra: CPF rates 2027', 'https://www.vistra.com/insights/singapore-cpf-contribution-rates-2027-what-employers-need-prepare'],
  ],
  statutory({ taxable, bonus, profile }) {
    const employee = [];
    const employer = [];
    if (profile.cpf) {
      const [, er, ee] = CPF.find(([max]) => profile.age <= max);
      const ow = Math.min(taxable - bonus, OW_CEILING);
      const aw = Math.min(bonus, Math.max(0, ANNUAL_CEILING - ow * 12));
      const total = roundTo((ow + aw) * (er + ee));
      const eeAmount = floorTo((ow + aw) * ee);
      employee.push(line('social', 'CPF (employee)', eeAmount));
      employer.push(line('social', 'CPF (employer)', total - eeAmount));
    }
    employer.push(line('social', 'Skills Development Levy', floorTo(clamp(taxable * 0.0025, 2, 11.25), 0.01)));
    return { employee, employer };
  },
};

export default sg;

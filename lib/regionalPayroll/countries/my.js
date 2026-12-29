import { line, progressive, annualisedWithholding, roundTo, ceilTo } from '../math.js';

const BRACKETS = [[5000, 0], [20000, 0.01], [35000, 0.03], [50000, 0.06], [70000, 0.11], [100000, 0.19], [400000, 0.25], [600000, 0.26], [2000000, 0.28], [Infinity, 0.3]];

const my = {
  code: 'MY', name: 'Malaysia', currency: 'MYR', decimals: 2, payDay: 26, cutoff: 18,
  status: 'preliminary',
  scope: ['Monthly tax deduction (PCB) estimate', 'EPF', 'SOCSO', 'EIS'],
  notes: ['EPF, SOCSO and EIS use percentages, not the official band tables, so amounts can differ by a few ringgit.', 'PCB is an annualised estimate with individual and EPF relief only.', 'LINDUNG 24 Jam (0.75%, employee-paid) is mandatory for foreign workers and optional for local employees. Not included.'],
  sources: [
    ['PwC: Malaysia contributions', 'https://taxsummaries.pwc.com/Malaysia/Individual/Other-taxes'],
    ['PwC: Malaysia income tax', 'https://taxsummaries.pwc.com/Malaysia/Individual/Taxes-on-personal-income'],
    ['PERKESO: LINDUNG 24 Jam FAQ', 'https://www.perkeso.gov.my/images/lindung/lindung-24-jam/130826-FAQ%20_LINDUNG24Jam_EN_version.pdf'],
  ],
  statutory({ taxable, bonus, overtime, profile }) {
    const local = !profile.foreign;
    const epfBase = taxable - overtime; // lembur bukan upah EPF
    const eeRate = local ? 0.11 : 0.02;
    const erRate = local ? (epfBase <= 5000 ? 0.13 : 0.12) : 0.02;
    const insured = Math.min(taxable - bonus, 6000);
    const annualTax = (income) => {
      const chargeable = Math.max(0, income - 9000 - Math.min(4000, income * eeRate));
      return Math.max(0, progressive(chargeable, BRACKETS) - (chargeable <= 35000 ? 400 : 0));
    };
    const employee = [
      line('tax', 'Income tax (PCB, estimate)', roundTo(annualisedWithholding(taxable - bonus, bonus, annualTax), 0.05)),
      line('social', 'EPF (employee)', ceilTo(epfBase * eeRate)),
      line('social', 'SOCSO 0.5%', roundTo(insured * 0.005, 0.05)),
    ];
    const employer = [
      line('social', 'EPF (employer)', ceilTo(epfBase * erRate)),
      line('social', 'SOCSO 1.75%', roundTo(insured * 0.0175, 0.05)),
    ];
    if (local) {
      employee.push(line('social', 'EIS 0.2%', roundTo(insured * 0.002, 0.05)));
      employer.push(line('social', 'EIS 0.2%', roundTo(insured * 0.002, 0.05)));
    }
    return { employee, employer };
  },
};

export default my;

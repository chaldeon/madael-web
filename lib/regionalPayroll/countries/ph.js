import { line, progressive, annualisedWithholding, roundTo, clamp } from '../math.js';

const BRACKETS = [[250000, 0], [400000, 0.15], [800000, 0.2], [2000000, 0.25], [8000000, 0.3], [Infinity, 0.35]];

const ph = {
  code: 'PH', name: 'Philippines', currency: 'PHP', decimals: 2, payDay: 29, cutoff: 20,
  status: 'preliminary',
  scope: ['Withholding tax', 'SSS including MPF and EC', 'PhilHealth', 'Pag-IBIG'],
  notes: ['Withholding uses the annual schedule divided by 12. The official monthly table can differ slightly.', '13th month pay is not accrued in this run.'],
  sources: [['Sweldo PH: 2026 payroll rates', 'https://sweldoph.com/payroll-rates-2026']],
  statutory({ contractBase, basic, taxable, bonus }) {
    const msc = clamp(roundTo(contractBase, 500), 5000, 35000);
    const sss = roundTo(msc * 0.05, 0.01);
    const phic = roundTo(clamp(basic, 10000, 100000) * 0.025, 0.01);
    const hdmf = roundTo(Math.min(contractBase, 10000) * 0.02, 0.01);
    const contributions = sss + phic + hdmf;
    const tax = annualisedWithholding(taxable - bonus - contributions, bonus, (i) => progressive(i, BRACKETS));
    return {
      employee: [
        line('tax', 'Withholding tax', roundTo(tax, 0.01)),
        line('social', 'SSS 5%', sss),
        line('social', 'PhilHealth 2.5%', phic),
        line('social', 'Pag-IBIG', hdmf),
      ],
      employer: [
        line('social', 'SSS 10%', roundTo(msc * 0.1, 0.01)),
        line('social', "SSS Employees' Compensation", msc >= 15000 ? 30 : 10),
        line('social', 'PhilHealth 2.5%', phic),
        line('social', 'Pag-IBIG', hdmf),
      ],
    };
  },
};

export default ph;

import { line, roundTo } from '../math.js';

const hk = {
  code: 'HK', name: 'Hong Kong', currency: 'HKD', decimals: 2, payDay: 28, cutoff: 20,
  status: 'preliminary',
  scope: ['Mandatory Provident Fund (MPF)'],
  notes: ['No monthly income tax withholding. The employer reports annually.', 'A proposal to raise the MPF income levels was under review in 2026. Confirm the current levels before use.', 'The contribution holiday for new employees is not modelled.'],
  sources: [['MPFA: employee contributions', 'https://www.mpfa.org.hk/en/mpf-system/mandatory-contributions/employees']],
  statutory({ taxable }) {
    const mpf = roundTo(Math.min(taxable, 30000) * 0.05, 0.01);
    return {
      employee: taxable < 7100 ? [] : [line('social', 'MPF 5%', mpf)],
      employer: [line('social', 'MPF 5%', mpf)],
    };
  },
};

export default hk;

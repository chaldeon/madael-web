import { line, progressive, annualisedWithholding, roundTo, clamp } from '../math.js';

const BRACKETS = [[150000, 0], [300000, 0.05], [500000, 0.1], [750000, 0.15], [1000000, 0.2], [2000000, 0.25], [5000000, 0.3], [Infinity, 0.35]];

const th = {
  code: 'TH', name: 'Thailand', currency: 'THB', decimals: 2, payDay: 28, cutoff: 20,
  status: 'preliminary',
  scope: ['Withholding tax (PND 1) estimate', 'Social Security Fund'],
  notes: ['Tax uses the standard expense deduction and personal allowance only.', "Workmen's Compensation Fund is not included."],
  sources: [
    ['KPMG: wage ceiling from January 2026', 'https://kpmg.com/th/en/insights/2026/01/th-tax-news-flash-issue-157.html'],
    ['PwC: Thailand income tax', 'https://taxsummaries.pwc.com/thailand/individual/taxes-on-personal-income'],
  ],
  statutory({ contractBase, taxable, bonus }) {
    const ssf = roundTo(clamp(contractBase, 1650, 17500) * 0.05);
    const annualTax = (g) => progressive(Math.max(0, g - Math.min(g * 0.5, 100000) - 60000 - ssf * 12), BRACKETS);
    return {
      employee: [
        line('tax', 'Withholding tax (estimate)', roundTo(annualisedWithholding(taxable - bonus, bonus, annualTax), 0.01)),
        line('social', 'Social Security Fund 5%', ssf),
      ],
      employer: [line('social', 'Social Security Fund 5%', ssf)],
    };
  },
};

export default th;

import { line, progressive, annualisedWithholding, floorTo, clamp } from '../math.js';

const BRACKETS = [[14e6, 0.06], [50e6, 0.15], [88e6, 0.24], [150e6, 0.35], [300e6, 0.38], [500e6, 0.4], [1e9, 0.42], [Infinity, 0.45]];

function earnedIncomeDeduction(g) {
  if (g <= 5e6) return g * 0.7;
  if (g <= 15e6) return 3.5e6 + (g - 5e6) * 0.4;
  if (g <= 45e6) return 7.5e6 + (g - 15e6) * 0.15;
  if (g <= 100e6) return 12e6 + (g - 45e6) * 0.05;
  return Math.min(20e6, 14.75e6 + (g - 100e6) * 0.02);
}

const kr = {
  code: 'KR', name: 'South Korea', currency: 'KRW', decimals: 0, payDay: 25, cutoff: 15,
  status: 'preliminary',
  scope: ['Income tax and local income tax estimate', 'National Pension', 'Health and long-term care insurance', 'Employment and industrial accident insurance'],
  notes: ['Employment insurance uses 0.9%. A draft decree would raise it to 1.0% from January 2027. Confirm before use.', 'Industrial accident rate of 1.47% is the draft 2027 average and varies by industry.', 'Income tax is an annualised estimate without the wage tax credit, so it is higher than the official simplified table.'],
  sources: [
    ['2027 insurance rates (24 December 2026)', 'https://tilnote.io/pages/6b2c45f07f628ca6a130591e.md'],
    ['PwC: Korea income tax', 'https://taxsummaries.pwc.com/republic-of-korea/individual/taxes-on-personal-income'],
    ['PwC: Korea deductions', 'https://taxsummaries.pwc.com/republic-of-korea/individual/deductions'],
  ],
  statutory({ contractBase, taxable, bonus, profile }) {
    const pension = floorTo(clamp(contractBase, 410000, 6590000) * 0.05, 10);
    const health = floorTo(taxable * 0.03595, 10);
    const care = floorTo(taxable * 0.004997, 10);
    const employment = floorTo(taxable * 0.009, 10);
    const annualTax = (g) => progressive(
      Math.max(0, g - earnedIncomeDeduction(g) - 1.5e6 * (1 + (profile.dependants || 0)) - pension * 12),
      BRACKETS,
    );
    const tax = floorTo(annualisedWithholding(taxable - bonus, bonus, annualTax), 10);
    const social = [
      line('social', 'National Pension 5%', pension),
      line('social', 'Health insurance 3.595%', health),
      line('social', 'Long-term care insurance', care),
      line('social', 'Employment insurance 0.9%', employment),
    ];
    return {
      employee: [line('tax', 'Income tax (estimate)', tax), line('tax', 'Local income tax', floorTo(tax * 0.1, 10)), ...social],
      employer: [
        ...social.map((l) => ({ ...l })),
        line('social', 'Job stability and skills 0.25%', floorTo(taxable * 0.0025, 10)),
        line('social', 'Industrial accident insurance', floorTo(taxable * 0.0147, 10)),
      ],
    };
  },
};

export default kr;

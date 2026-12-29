import { line, progressive, annualisedWithholding, roundTo, floorTo } from '../math.js';

const BRACKETS = [[1950000, 0.05], [3300000, 0.1], [6950000, 0.2], [9000000, 0.23], [18000000, 0.33], [40000000, 0.4], [Infinity, 0.45]];

function employmentDeduction(gross) {
  if (gross <= 2200000) return Math.min(gross, 740000);
  if (gross <= 3600000) return gross * 0.3 + 80000;
  if (gross <= 6600000) return gross * 0.2 + 440000;
  return Math.min(gross * 0.1 + 1100000, 1950000);
}
function basicDeduction(income) {
  if (income <= 4890000) return 1040000;
  if (income <= 6550000) return 670000;
  if (income <= 23500000) return 620000;
  if (income <= 24000000) return 480000;
  if (income <= 24500000) return 320000;
  return income <= 25000000 ? 160000 : 0;
}

const jp = {
  code: 'JP', name: 'Japan', currency: 'JPY', decimals: 0, payDay: 25, cutoff: 15,
  status: 'preliminary',
  scope: ['Income tax withholding estimate', 'Health, nursing care and child support contributions (Tokyo)', 'Welfare pension', 'Employment insurance', 'Resident tax pass-through'],
  notes: ['Contributions use actual pay, not the official standard remuneration grades.', 'Income tax is an annualised estimate, not the official withholding table.', 'Resident tax comes from each municipality notice.', 'Employer child-rearing levy and work accident insurance are not included.'],
  sources: [
    ['Kyokai Kenpo Tokyo: 2026 rates', 'https://www.kyoukaikenpo.or.jp/shibu/tokyo/cat130/20260216022/'],
    ['PwC: Japan contributions', 'https://taxsummaries.pwc.com/japan/individual/other-taxes'],
    ['PwC: Japan deductions', 'https://taxsummaries.pwc.com/japan/individual/deductions'],
  ],
  statutory({ taxable, bonus, profile }) {
    const regular = taxable - bonus;
    const care = profile.age >= 40 && profile.age < 65;
    const healthBase = Math.min(regular, 1390000) + bonus;
    const pensionBase = Math.min(regular, 650000) + Math.min(bonus, 1500000);
    const shared = [
      line('social', 'Health insurance', roundTo(healthBase * 0.04925)),
      ...(care ? [line('social', 'Nursing care insurance', roundTo(healthBase * 0.0081))] : []),
      line('social', 'Child support contribution', roundTo(healthBase * 0.00115)),
      line('social', 'Welfare pension', roundTo(pensionBase * 0.0915)),
    ];
    const employment = line('social', 'Employment insurance 0.5%', roundTo(taxable * 0.005));
    const rate = [...shared, employment].reduce((s, l) => s + l.amount, 0) / (taxable || 1);
    const annualTax = (gross) => {
      const income = gross - employmentDeduction(gross);
      const base = floorTo(Math.max(0, income - gross * rate - basicDeduction(income)), 1000);
      return progressive(base, BRACKETS) * 1.021;
    };
    return {
      employee: [
        line('tax', 'Income tax (estimate)', floorTo(annualisedWithholding(regular, bonus, annualTax))),
        ...(profile.residentTax ? [line('tax', 'Resident tax', profile.residentTax)] : []),
        ...shared,
        employment,
      ],
      employer: [...shared.map((l) => ({ ...l })), line('social', 'Employment insurance 0.85%', roundTo(taxable * 0.0085))],
    };
  },
};

export default jp;

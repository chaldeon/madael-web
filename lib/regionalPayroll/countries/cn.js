import { line, progressive, roundTo, clamp } from '../math.js';

const BRACKETS = [[36000, 0.03], [144000, 0.1], [300000, 0.2], [420000, 0.25], [660000, 0.3], [960000, 0.35], [Infinity, 0.45]];
const cents = (v) => roundTo(v, 0.01);

const cn = {
  code: 'CN', name: 'China (Shanghai)', currency: 'CNY', decimals: 2, payDay: 28, cutoff: 20,
  status: 'preliminary',
  scope: ['Individual income tax, cumulative withholding', 'Pension, medical, unemployment and work injury insurance', 'Housing provident fund'],
  notes: ['Rates and bases are for Shanghai, July 2026 to June 2027. Each city sets its own.', 'Housing fund assumed at 7% and work injury at 0.2%.', 'Contribution bases normally use the prior-year average wage. This run uses contract pay.'],
  sources: [['Kaizen: Shanghai 2026 contribution bases', 'https://www.kaizencpa.com/knowledge/info/id/2287.html']],
  statutory({ contractBase, taxable, profile }) {
    const base = clamp(contractBase, 7546, 37731);
    const fund = roundTo(clamp(contractBase, 2740, 37731) * 0.07);
    const social = [
      line('social', 'Pension 8%', cents(base * 0.08)),
      line('social', 'Medical 2%', cents(base * 0.02)),
      line('social', 'Unemployment 0.5%', cents(base * 0.005)),
      line('social', 'Housing fund 7%', fund),
    ];
    const deductible = social.reduce((s, l) => s + l.amount, 0) + 5000 + (profile.specialDeduction || 0);
    // Metode kumulatif: pajak s.d. bulan ini dikurangi yang sudah dipotong.
    const ytd = profile.ytd || { taxableIncome: 0, tax: 0 };
    const cumulative = progressive(Math.max(0, ytd.taxableIncome + taxable - deductible), BRACKETS);
    return {
      employee: [line('tax', 'Individual income tax', cents(Math.max(0, cumulative - ytd.tax))), ...social],
      employer: [
        line('social', 'Pension 16%', cents(base * 0.16)),
        line('social', 'Medical and maternity 9%', cents(base * 0.09)),
        line('social', 'Unemployment 0.5%', cents(base * 0.005)),
        line('social', 'Work injury 0.2%', cents(base * 0.002)),
        line('social', 'Housing fund 7%', fund),
      ],
    };
  },
};

export default cn;

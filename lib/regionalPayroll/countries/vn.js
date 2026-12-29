import { line, progressive, roundTo } from '../math.js';

const BRACKETS = [[10e6, 0.05], [30e6, 0.1], [60e6, 0.2], [100e6, 0.3], [Infinity, 0.35]];
const SI_CAP = 50600000; // 20 x 2.530.000, sejak 1 Juli 2026
const UI_CAP = 106200000; // 20 x upah minimum Region I 2026

const vn = {
  code: 'VN', name: 'Vietnam', currency: 'VND', decimals: 0, payDay: 28, cutoff: 20,
  status: 'preliminary',
  scope: ['Personal income tax, 2026 five-band schedule', 'Social, health and unemployment insurance', 'Trade union fee'],
  notes: ['Unemployment insurance ceiling uses the 2026 Region I minimum wage. Confirm whether it changes for 2027.', 'Overtime is treated as tax-exempt for residents under the 2026 rules.'],
  sources: [
    ['Crowe Vietnam: PIT changes 2026', 'https://www.crowe.com/vn/news/key-changes-to-pit-relating-to-salaries-and-wages-2026'],
    ['Insurance ceilings from July 2026', 'https://est.haro-inc.com/en/payroll-en/vietnam-minimum-wage-social-insurance-2026/'],
  ],
  statutory({ contractBase, taxable, overtime, profile }) {
    const si = Math.min(contractBase, SI_CAP);
    const ui = Math.min(contractBase, UI_CAP);
    const social = [
      line('social', 'Social insurance 8%', roundTo(si * 0.08)),
      line('social', 'Health insurance 1.5%', roundTo(si * 0.015)),
      line('social', 'Unemployment insurance 1%', roundTo(ui * 0.01)),
    ];
    const insurance = social.reduce((s, l) => s + l.amount, 0);
    const assessable = Math.max(0, taxable - overtime - insurance - 15500000 - 6200000 * (profile.dependants || 0));
    return {
      employee: [line('tax', 'Personal income tax', roundTo(progressive(assessable, BRACKETS))), ...social],
      employer: [
        line('social', 'Social insurance 17.5%', roundTo(si * 0.175)),
        line('social', 'Health insurance 3%', roundTo(si * 0.03)),
        line('social', 'Unemployment insurance 1%', roundTo(ui * 0.01)),
        line('social', 'Trade union fee 2%', roundTo(si * 0.02)),
      ],
    };
  },
};

export default vn;

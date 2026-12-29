// Helper hitungan murni untuk payroll multi-negara (tanpa akses DB/browser).

export const line = (code, label, amount) => ({ code, label, amount });
export const sum = (lines) => lines.reduce((s, l) => s + l.amount, 0);
export const clamp = (v, min, max) => Math.min(Math.max(v, min), max);

// Pembulatan ke kelipatan `unit`. Epsilon menahan galat floating point
// (mis. 1.005 * 100 = 100.49999999999999).
const snap = (v) => Number(v.toPrecision(12));
export const roundTo = (v, unit = 1) => snap(Math.round(snap(v / unit)) * unit);
export const floorTo = (v, unit = 1) => snap(Math.floor(snap(v / unit)) * unit);
export const ceilTo = (v, unit = 1) => snap(Math.ceil(snap(v / unit)) * unit);

// Pajak progresif. brackets: [[batas atas lapisan, tarif], ...] terurut naik;
// lapisan terakhir memakai Infinity.
export function progressive(income, brackets) {
  let tax = 0;
  let lower = 0;
  for (const [upper, rate] of brackets) {
    if (income <= lower) break;
    tax += (Math.min(income, upper) - lower) * rate;
    lower = upper;
  }
  return tax;
}

// Pajak bulanan dengan metode disetahunkan: gaji rutin dikali 12, sedangkan
// bonus dihitung sebagai tambahan pajak setahun lalu dipotong sekaligus.
// annualTax: (penghasilanSetahun) => pajakSetahun.
export function annualisedWithholding(regular, oneOff, annualTax) {
  const base = annualTax(regular * 12);
  return base / 12 + (oneOff > 0 ? annualTax(regular * 12 + oneOff) - base : 0);
}

// Mesin payroll multi-negara. Murni: tanpa DB, tanpa browser, bisa diuji.
import { COUNTRIES } from './countries/index.js';
import { line, sum, roundTo } from './math.js';

// Input variabel per karyawan per periode. Semua dalam mata uang lokal,
// kecuali unpaidDays (hari).
export const VARIABLE_FIELDS = [
  { key: 'overtime', label: 'Overtime' },
  { key: 'bonus', label: 'Bonus' },
  { key: 'unpaidDays', label: 'Unpaid days' },
  { key: 'reimbursement', label: 'Reimbursement' },
];
const MAX_AMOUNT = 10_000_000_000;

export function parseVariable(raw, key) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return { value: 0 };
  const n = Number(String(raw).trim());
  if (!Number.isFinite(n)) return { error: 'must be a number' };
  if (n < 0) return { error: 'cannot be negative' };
  if (key === 'unpaidDays' && n > 31) return { error: 'cannot exceed 31 days' };
  if (n > MAX_AMOUNT) return { error: 'is too large' };
  return { value: n };
}

// Hari kerja Senin-Jumat pada periode 'YYYY-MM' (belum mengurangi hari libur).
export function workingDays(period) {
  const [y, m] = period.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  let n = 0;
  for (let d = 1; d <= last; d += 1) {
    const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    if (day !== 0 && day !== 6) n += 1;
  }
  return n;
}

export function calculateEmployee(employee, variables, period) {
  const country = COUNTRIES[employee.country];
  if (!country) throw new Error(`Country ${employee.country} is not configured.`);
  const unit = 10 ** -country.decimals;
  const money = (v) => roundTo(v, unit);
  const v = Object.fromEntries(VARIABLE_FIELDS.map(({ key }) => [key, Number(variables?.[key]) || 0]));

  const allowance = employee.allowance || 0;
  const contractBase = employee.basic + allowance;
  const unpaid = money(Math.min(contractBase, (contractBase / workingDays(period)) * v.unpaidDays));
  const finalPay = employee.finalPay || 0;

  const earnings = [
    line('basic', 'Basic salary', employee.basic),
    line('allowance', 'Fixed allowance', allowance),
    line('overtime', 'Overtime', v.overtime),
    line('bonus', 'Bonus', v.bonus),
    line('final', 'Contract-end compensation', finalPay),
    line('unpaid', 'Unpaid leave', -unpaid),
  ].filter((l) => l.amount !== 0);
  const gross = money(sum(earnings));

  const { employee: rawDeductions, employer } = country.statutory({
    period,
    basic: employee.basic,
    contractBase,
    taxable: gross,
    overtime: v.overtime,
    bonus: v.bonus,
    profile: employee.profile || {},
  });
  const deductions = rawDeductions.filter((l) => l.amount !== 0);

  const net = money(gross - sum(deductions) + v.reimbursement);
  const employerContributions = money(sum(employer));
  return {
    employeeId: employee.id,
    country: employee.country,
    currency: country.currency,
    earnings,
    deductions,
    employer,
    reimbursement: v.reimbursement,
    gross,
    tax: money(sum(deductions.filter((l) => l.code === 'tax'))),
    employeeSocial: money(sum(deductions.filter((l) => l.code === 'social'))),
    employerContributions,
    net,
    totalCost: money(gross + employerContributions + v.reimbursement),
    regularGross: contractBase,
  };
}

// Pemeriksaan sebelum run dikirim ke klien. level 'block' menahan pengiriman.
export function findExceptions(employee, result) {
  const out = [];
  const add = (level, message) => out.push({ employeeId: employee.id, level, message });
  if (!/^\d{5,25}$/.test(String(employee.bank?.account || '').replace(/[\s-]/g, ''))) {
    add('block', 'Bank account is missing or invalid');
  }
  if (result.net <= 0) add('block', 'Net pay is zero or negative');
  if (!employee.taxId) add('warn', 'Tax ID is missing');
  if (employee.finalPay) add('warn', 'Leaver: final pay included, check last working day');
  const variance = (result.gross - (employee.finalPay || 0)) / result.regularGross - 1;
  if (Math.abs(variance) > 0.25) {
    add('warn', `Gross pay is ${Math.abs(Math.round(variance * 100))}% ${variance > 0 ? 'above' : 'below'} regular pay`);
  }
  return out;
}

const TOTAL_KEYS = ['gross', 'tax', 'employeeSocial', 'employerContributions', 'reimbursement', 'net', 'totalCost'];

export function calculateRun(employees, variables, period, countryCode) {
  const staff = employees.filter((e) => e.country === countryCode);
  const { decimals } = COUNTRIES[countryCode];
  const rows = staff.map((employee) => ({ employee, result: calculateEmployee(employee, variables[employee.id], period) }));
  const totals = Object.fromEntries(
    TOTAL_KEYS.map((k) => [k, roundTo(rows.reduce((s, r) => s + r.result[k], 0), 10 ** -decimals)]),
  );
  return {
    country: countryCode,
    period,
    rows,
    totals,
    headcount: rows.length,
    exceptions: rows.flatMap((r) => findExceptions(r.employee, r.result)),
  };
}

// rates: berapa unit mata uang lokal untuk 1 USD.
export function toUsd(amount, currency, rates) {
  const rate = rates[currency];
  if (!(rate > 0)) throw new Error(`Exchange rate for ${currency} is missing.`);
  return amount / rate;
}

// Jurnal ringkas per departemen; total debit selalu sama dengan total kredit.
export function buildJournal(run) {
  const { decimals } = COUNTRIES[run.country];
  const unit = 10 ** -decimals;
  const debit = new Map();
  const add = (dept, account, amount) => {
    const key = `${dept}|${account}`;
    debit.set(key, roundTo((debit.get(key) || 0) + amount, unit));
  };
  run.rows.forEach(({ employee, result }) => {
    add(employee.department, 'Salaries and wages', result.gross);
    add(employee.department, 'Employer statutory contributions', result.employerContributions);
    add(employee.department, 'Employee reimbursements', result.reimbursement);
  });
  const lines = [...debit].filter(([, amount]) => amount !== 0).map(([key, amount]) => {
    const [department, account] = key.split('|');
    return { department, account, debit: amount, credit: 0 };
  });
  const credit = (account, amount) => {
    if (amount !== 0) lines.push({ department: '', account, debit: 0, credit: roundTo(amount, unit) });
  };
  credit('Net pay payable', run.totals.net);
  credit('Income tax payable', run.totals.tax);
  credit('Statutory contributions payable', run.totals.employeeSocial + run.totals.employerContributions);
  return lines;
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COUNTRIES, COUNTRY_CODES } from '../lib/regionalPayroll/countries/index.js';
import { jpCapFor, annualPph21 } from '../lib/regionalPayroll/countries/id.js';
import { calculateEmployee, calculateRun, buildJournal, findExceptions, workingDays, toUsd } from '../lib/regionalPayroll/engine.js';
import { submitRun, approveRun, returnRun, newRunState, canEdit } from '../lib/regionalPayroll/workflow.js';
import { importVariables, variablesTemplate, csvCell, bankFile } from '../lib/regionalPayroll/csv.js';
import { DEMO_EMPLOYEES, DEMO_VARIABLES, DEMO_PERIOD, DEMO_RATES } from '../lib/regionalPayroll/demoData.js';

const P = '2027-01';
const calc = (country, basic, profile = {}, vars = {}, extra = {}) =>
  calculateEmployee({ id: 'X', country, basic, allowance: 0, profile, ...extra }, vars, P);
const amount = (lines, label) => lines.find((l) => l.label.startsWith(label))?.amount;

// Angka acuan di bawah dihitung tangan dari tarif, bukan disalin dari output.
test('Indonesia: TER, BPJS, and the 2026 JP ceiling', () => {
  const r = calc('ID', 20_000_000, { ptkp: 'TK0', jkkRate: 0.0054 });
  // Bruto pajak 20jt + Kes 480rb + JKK 108rb + JKM 60rb = 20.648.000, TER A 9%
  assert.equal(amount(r.deductions, 'Income tax'), 1_858_320);
  assert.equal(amount(r.deductions, 'BPJS Kesehatan'), 120_000);
  assert.equal(amount(r.deductions, 'BPJS JHT'), 400_000);
  assert.equal(amount(r.deductions, 'BPJS JP'), 110_863);
  assert.equal(r.net, 17_510_817);
  assert.equal(jpCapFor('2026-02'), 10_547_400);
  assert.equal(jpCapFor('2026-03'), 11_086_300);
  assert.throws(() => jpCapFor('2024-01'));
});

test('Indonesia: annual tax for a full year', () => {
  // 240jt - biaya jabatan 6jt - pensiun 7,2jt - PTKP 54jt = PKP 172,8jt
  // 60jt x 5% + 112,8jt x 15% = 19.920.000
  assert.equal(annualPph21({ taxableGross: 240e6, employeePension: 7.2e6, months: 12, ptkp: 'TK0' }), 19_920_000);
});

test('Indonesia: a final period can refund tax already withheld', () => {
  const r = calc('ID', 10_000_000, { ptkp: 'TK0', jkkRate: 0.0054, finalPeriod: { months: 2, priorTaxable: 10_300_000, priorPension: 300_000, priorTax: 231_000 } });
  assert.equal(amount(r.deductions, 'Income tax'), -231_000);
});

test('Singapore: CPF ceiling, rounding, age band, and foreigners', () => {
  const r = calc('SG', 9000, { age: 40, cpf: true });
  assert.equal(amount(r.deductions, 'CPF'), 1600);
  assert.equal(amount(r.employer, 'CPF'), 1360);
  assert.equal(amount(r.employer, 'Skills'), 11.25);
  const senior = calc('SG', 5000, { age: 58, cpf: true });
  assert.equal(amount(senior.deductions, 'CPF'), 950);
  assert.equal(amount(senior.employer, 'CPF'), 825);
  assert.equal(calc('SG', 5000, { age: 30, cpf: false }).net, 5000);
});

test('Malaysia: EPF threshold, insured ceiling, and foreign workers', () => {
  const r = calc('MY', 8000);
  assert.equal(amount(r.deductions, 'EPF'), 880);
  assert.equal(amount(r.employer, 'EPF'), 960);
  assert.equal(amount(r.deductions, 'SOCSO'), 30);
  // 96.000 - 9.000 - 4.000 = 83.000 -> 3.700 + 13.000 x 19% = 6.170 / 12
  assert.equal(amount(r.deductions, 'Income tax'), 514.15);
  assert.equal(amount(calc('MY', 5000).employer, 'EPF'), 650);
  const foreign = calc('MY', 5000, { foreign: true });
  assert.equal(amount(foreign.deductions, 'EPF'), 100);
  assert.equal(amount(foreign.deductions, 'EIS'), undefined);
});

test('Vietnam: insurance ceilings and five-band tax', () => {
  const r = calc('VN', 60_000_000, { dependants: 1 });
  assert.equal(amount(r.deductions, 'Social'), 4_048_000);
  assert.equal(amount(r.deductions, 'Unemployment'), 600_000);
  // 60jt - 5.407.000 - 15,5jt - 6,2jt = 32.893.000 -> 0,5 + 2 + 0,5786 jt
  assert.equal(amount(r.deductions, 'Personal'), 3_078_600);
});

test('Philippines: SSS credit cap and annualised withholding', () => {
  const r = calc('PH', 50_000);
  assert.equal(amount(r.deductions, 'SSS'), 1750);
  assert.equal(amount(r.deductions, 'PhilHealth'), 1250);
  assert.equal(amount(r.deductions, 'Pag-IBIG'), 200);
  // 46.800 x 12 = 561.600 -> 22.500 + 161.600 x 20% = 54.820 / 12
  assert.equal(amount(r.deductions, 'Withholding'), 4568.33);
});

test('Thailand, Hong Kong, Korea, China: ceilings and thresholds', () => {
  assert.equal(amount(calc('TH', 50_000).deductions, 'Social'), 875);
  // 600.000 - 100.000 - 60.000 - 10.500 = 429.500 -> 7.500 + 12.950 = 20.450 / 12
  assert.equal(amount(calc('TH', 50_000).deductions, 'Withholding'), 1704.17);
  assert.equal(calc('HK', 40_000).net, 38_500);
  assert.equal(calc('HK', 7000).net, 7000);
  assert.equal(amount(calc('KR', 8_000_000).deductions, 'National'), 329_500);
  const cn = calc('CN', 20_000);
  // Iuran 1.600 + 400 + 100 + 1.400 = 3.500; (20.000 - 3.500 - 5.000) x 3%
  assert.equal(amount(cn.deductions, 'Individual'), 345);
  assert.equal(cn.net, 16_155);
});

test('Japan: pension ceiling and nursing care only from age 40', () => {
  const young = calc('JP', 700_000, { age: 30 });
  assert.equal(amount(young.deductions, 'Welfare'), 59_475);
  assert.equal(amount(young.deductions, 'Nursing'), undefined);
  assert.equal(amount(calc('JP', 700_000, { age: 45 }).deductions, 'Nursing'), 5670);
});

test('unpaid leave uses weekdays in the period', () => {
  assert.equal(workingDays('2027-01'), 21);
  assert.equal(calc('HK', 21_000, {}, { unpaidDays: 2 }).gross, 19_000);
});

test('every demo run adds up and its journal balances', () => {
  for (const code of COUNTRY_CODES) {
    const run = calculateRun(DEMO_EMPLOYEES, DEMO_VARIABLES, DEMO_PERIOD, code);
    assert.ok(run.headcount > 0);
    for (const { employee, result } of run.rows) {
      const values = [...result.earnings, ...result.deductions, ...result.employer].map((l) => l.amount);
      assert.ok(values.every(Number.isFinite), employee.id);
      assert.ok(result.net > 0 && result.net <= result.gross + result.reimbursement, employee.id);
    }
    const journal = buildJournal(run);
    const diff = journal.reduce((s, l) => s + l.debit - l.credit, 0);
    assert.ok(Math.abs(diff) < 0.005, `${code} journal off by ${diff}`);
    assert.ok(toUsd(run.totals.totalCost, COUNTRIES[code].currency, DEMO_RATES) > 0);
    assert.equal(run.exceptions.filter((e) => e.level === 'block').length, 0);
  }
});

test('approval needs the right role at each step', () => {
  let s = newRunState();
  assert.ok(canEdit(s, 'admin'));
  assert.ok(submitRun(s, 'clientHr', [], 't').error);
  assert.ok(submitRun(s, 'admin', [{ level: 'block' }], 't').error);
  s = submitRun(s, 'admin', [{ level: 'warn' }], 't').state;
  assert.ok(!canEdit(s, 'admin'));
  assert.ok(approveRun(s, 'admin', 't').error);
  assert.ok(approveRun(s, 'clientFinance', 't').error);
  assert.ok(returnRun(s, 'clientHr', ' ', 't').error);
  assert.equal(returnRun(s, 'clientHr', 'Check overtime', 't').state.stage, 'draft');
  s = approveRun(s, 'clientHr', 't').state;
  s = approveRun(s, 'clientFinance', 't').state;
  assert.equal(s.stage, 'approved');
  assert.equal(s.history.length, 3);
  assert.ok(approveRun(s, 'clientFinance', 't').error);
});

test('exceptions catch missing bank data and unusual pay', () => {
  const e = { id: 'X', country: 'HK', basic: 20_000, profile: {}, taxId: '', bank: { account: '12' } };
  const found = findExceptions(e, calculateEmployee(e, { bonus: 10_000 }, P));
  assert.deepEqual(found.map((x) => x.level), ['block', 'warn', 'warn']);
});

test('CSV import round-trips and rejects the whole file on any error', () => {
  const staff = DEMO_EMPLOYEES.filter((e) => e.country === 'ID');
  const csv = variablesTemplate(staff, DEMO_VARIABLES);
  assert.equal(importVariables(csv, staff).variables['ID-02'].overtime, DEMO_VARIABLES['ID-02'].overtime);
  const bad = importVariables(`${csv}\r\nXX-99,Nobody,0,0,0,0\r\nID-01,Twice,-5,0,0,0`, staff);
  assert.equal(bad.errors.length, 2);
  assert.ok(!bad.variables);
  assert.equal(importVariables(csv.replace('ID-01', 'ID-01').replace(/,0,/, ',-5,'), staff).errors.length, 1);
  assert.ok(importVariables('a,b', staff).errors);
});

test('exports are safe to open in a spreadsheet', () => {
  assert.equal(csvCell('=1+1'), "'=1+1");
  assert.equal(csvCell(-5), '-5');
  const run = calculateRun(DEMO_EMPLOYEES, DEMO_VARIABLES, DEMO_PERIOD, 'HK');
  assert.equal(bankFile(run, '2027-01-28').split('\r\n').length, 4);
});

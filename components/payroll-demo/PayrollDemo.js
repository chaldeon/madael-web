'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import { COUNTRIES, COUNTRY_CODES } from '@/lib/regionalPayroll/countries';
import { calculateRun } from '@/lib/regionalPayroll/engine';
import { ROLES, approveRun, canEdit, isReleased, returnRun, submitRun } from '@/lib/regionalPayroll/workflow';
import { DEMO_EMPLOYEES, DEMO_PERIOD } from '@/lib/regionalPayroll/demoData';
import { useDemoStore } from './store';
import { Notice, periodLabel } from './ui';
import Overview from './Overview';
import PayData from './PayData';
import PayrollRun from './PayrollRun';
import Payslip from './Payslip';
import Payments from './Payments';
import Reports from './Reports';
import CountryRules from './CountryRules';

const TABS = [
  ['overview', 'Overview'], ['data', 'Pay data'], ['payroll', 'Payroll and approval'],
  ['payments', 'Payments'], ['reports', 'Reports'], ['rules', 'Country rules'],
];

export default function PayrollDemo() {
  const { role, variables, runs: states, rates, update, reset } = useDemoStore();
  const [tab, setTab] = useState('overview');
  const [code, setCode] = useState('ID');
  const [payslipId, setPayslipId] = useState(null);

  const allRuns = useMemo(
    () => COUNTRY_CODES.map((c) => calculateRun(DEMO_EMPLOYEES, variables, DEMO_PERIOD, c)),
    [variables],
  );
  // Klien baru melihat angka setelah run dikirim tim payroll.
  const visible = (c) => role === 'admin' || states[c].stage !== 'draft';
  const runs = allRuns.filter((r) => visible(r.country));
  const run = allRuns.find((r) => r.country === code);
  const state = states[code];

  const go = (next) => { setTab(next); setPayslipId(null); window.scrollTo(0, 0); };
  const apply = (result) => {
    if (result.error) return result.error;
    update({ runs: { ...states, [code]: result.state } });
    return null;
  };
  const now = () => new Date().toISOString();
  const needsCountry = tab !== 'overview';
  const hidden = needsCountry && tab !== 'rules' && tab !== 'reports' && !visible(code);
  const payslipRow = payslipId && run.rows.find((r) => r.employee.id === payslipId);

  return (
    <div className="min-h-screen bg-[#F7F7F7] text-black print:bg-white">
      <header className="border-b border-[#E0E0E0] bg-white print:hidden">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Image src="/logos/madael_logo_transparent.png" alt="" width={36} height={36} className="object-contain" />
            <div>
              <h1 className="text-lg font-semibold leading-tight">Regional payroll</h1>
              <p className="text-sm text-[#5B5B5B]">{periodLabel(DEMO_PERIOD)}, sample data</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <label className="flex items-center gap-2 text-[#4B4B4B]">
              View as
              <select value={role} onChange={(e) => { update({ role: e.target.value }); setPayslipId(null); }} className="border border-[#D0D0D0] bg-white px-3 py-2 text-black">
                {Object.entries(ROLES).map(([k, r]) => <option key={k} value={k}>{r.label}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => { reset(); setCode('ID'); go('overview'); }} className="cursor-pointer text-[#4B4B4B] underline underline-offset-4 hover:text-madael-red">Reset sample data</button>
          </div>
        </div>
        <nav aria-label="Payroll sections" className="mx-auto flex max-w-[1280px] gap-6 overflow-x-auto px-4 sm:px-6">
          {TABS.map(([key, label]) => (
            <button key={key} type="button" aria-current={tab === key ? 'page' : undefined} onClick={() => go(key)} className={`cursor-pointer whitespace-nowrap border-b-2 py-3 text-sm ${tab === key ? 'border-madael-red font-medium text-black' : 'border-transparent text-[#4B4B4B] hover:text-black'}`}>{label}</button>
          ))}
        </nav>
      </header>

      <div className="mx-auto flex max-w-[1280px] flex-col gap-6 px-4 py-6 sm:px-6 print:p-0">
        {needsCountry && !payslipRow && (
          <label className="flex w-fit items-center gap-2 text-sm text-[#4B4B4B]">
            Country
            <select value={code} onChange={(e) => setCode(e.target.value)} className="border border-[#D0D0D0] bg-white px-3 py-2 text-black">
              {COUNTRY_CODES.map((c) => <option key={c} value={c}>{COUNTRIES[c].name}</option>)}
            </select>
          </label>
        )}
        {role !== 'admin' && runs.length === 0 && (tab === 'overview' || tab === 'reports') && <Notice>No payroll has been submitted for approval yet.</Notice>}
        {hidden && <Notice>The payroll team has not submitted {COUNTRIES[code].name} yet.</Notice>}

        {tab === 'overview' && runs.length > 0 && <Overview runs={runs} states={states} rates={rates} period={DEMO_PERIOD} role={role} openCountry={(c) => { setCode(c); go('payroll'); }} />}
        {tab === 'data' && !hidden && <PayData key={code} code={code} run={run} variables={variables} editable={canEdit(state, role)} period={DEMO_PERIOD} onChange={(v) => update({ variables: v })} />}
        {tab === 'payroll' && !hidden && (payslipRow
          ? <Payslip row={payslipRow} period={DEMO_PERIOD} released={isReleased(state)} onBack={() => setPayslipId(null)} />
          : (
            <PayrollRun
              code={code}
              run={run}
              state={state}
              role={role}
              openPayslip={(id) => { setPayslipId(id); window.scrollTo(0, 0); }}
              onSubmit={() => apply(submitRun(state, role, run.exceptions, now()))}
              onApprove={() => apply(approveRun(state, role, now()))}
              onReturn={(comment) => apply(returnRun(state, role, comment, now()))}
            />
          ))}
        {tab === 'payments' && !hidden && <Payments code={code} run={run} released={isReleased(state)} period={DEMO_PERIOD} />}
        {tab === 'reports' && runs.length > 0 && <Reports code={code} runs={runs} rates={rates} setRates={(r) => update({ rates: r })} canEditRates={role === 'admin'} period={DEMO_PERIOD} />}
        {tab === 'rules' && <CountryRules code={code} />}
      </div>
    </div>
  );
}

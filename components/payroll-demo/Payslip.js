'use client';

import Image from 'next/image';
import { COUNTRIES } from '@/lib/regionalPayroll/countries';
import { Button, dateLabel, money, number, payDate, periodLabel } from './ui';

function Lines({ title, lines, total, fmt }) {
  return (
    <div>
      <h3 className="border-b border-black pb-2 text-sm font-semibold text-black">{title}</h3>
      <dl className="text-sm tabular-nums">
        {lines.map((l) => (
          <div key={l.label} className="flex justify-between gap-4 border-b border-[#EFEFEF] py-2">
            <dt className="text-[#4B4B4B]">{l.label}</dt><dd className="whitespace-nowrap text-black">{fmt(l.amount)}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-4 py-2 font-semibold text-black"><dt>Total</dt><dd className="whitespace-nowrap">{fmt(total)}</dd></div>
      </dl>
    </div>
  );
}

export default function Payslip({ row, period, released, onBack }) {
  const { employee, result } = row;
  const c = COUNTRIES[employee.country];
  const fmt = (v) => number(v, c.decimals);
  const details = [
    ['Employee', employee.name], ['Employee ID', employee.id], ['Position', employee.position], ['Department', employee.department],
    ['Pay date', dateLabel(payDate(c.code, period))], ['Bank account', `${employee.bank.name} ••••${employee.bank.account.slice(-4)}`],
  ];
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4">
      <div className="flex justify-between gap-3 print:hidden">
        <Button onClick={onBack}>Back to payroll</Button>
        <Button variant="primary" disabled={!released} onClick={() => window.print()}>Print or save PDF</Button>
      </div>
      <article className="border border-[#E0E0E0] bg-white p-6 sm:p-10 print:border-0 print:p-0">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold text-black">Payslip</h2>
            <p className="text-sm text-[#4B4B4B]">{periodLabel(period)}, {c.name}</p>
            {!released && <p className="mt-2 text-sm font-medium text-madael-red">Draft. Released to the employee after final approval.</p>}
          </div>
          <Image src="/logos/madael_logo_transparent.png" alt="Madael Consult" width={48} height={48} className="object-contain" />
        </header>
        <dl className="mt-6 grid grid-cols-2 gap-x-8 gap-y-3 text-sm sm:grid-cols-3">
          {details.map(([k, v]) => <div key={k}><dt className="text-[#6B6B6B]">{k}</dt><dd className="text-black">{v}</dd></div>)}
        </dl>
        <div className="mt-8 grid gap-8 sm:grid-cols-2">
          <Lines title={`Earnings (${c.currency})`} lines={result.earnings} total={result.gross} fmt={fmt} />
          <Lines title={`Deductions (${c.currency})`} lines={result.deductions} total={result.tax + result.employeeSocial} fmt={fmt} />
        </div>
        {result.reimbursement > 0 && <p className="mt-4 flex justify-between text-sm text-black"><span>Reimbursement (not taxed)</span><span>{fmt(result.reimbursement)}</span></p>}
        <p className="mt-6 flex flex-wrap items-baseline justify-between gap-2 bg-[#F4F4F4] px-4 py-4 text-black">
          <span className="font-medium">Net pay</span><span className="text-xl font-semibold tabular-nums">{money(result.net, c.currency, c.decimals)}</span>
        </p>
        <div className="mt-8"><Lines title={`Paid by the employer on top of gross pay (${c.currency})`} lines={result.employer} total={result.employerContributions} fmt={fmt} /></div>
      </article>
    </div>
  );
}

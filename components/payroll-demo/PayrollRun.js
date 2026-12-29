'use client';

import { useState } from 'react';
import { COUNTRIES } from '@/lib/regionalPayroll/countries';
import { ROLES, STAGES } from '@/lib/regionalPayroll/workflow';
import { Button, Notice, Panel, StageBadge, Table, Td, number } from './ui';

function ApprovalPanel({ state, role, onSubmit, onApprove, onReturn }) {
  const [comment, setComment] = useState('');
  const [error, setError] = useState(null);
  const run = (fn) => { const e = fn(); setError(e || null); if (!e) setComment(''); };
  const isApprover = role !== 'admin' && STAGES[state.stage].actor === role;

  return (
    <Panel title="Approval" actions={<StageBadge stage={state.stage} />}>
      <div className="flex flex-col gap-4 px-5 py-4">
        {error && <Notice tone="error">{error}</Notice>}
        {state.stage === 'draft' && role === 'admin' && (
          <div className="flex flex-wrap items-center gap-4">
            <Button variant="primary" onClick={() => run(onSubmit)}>Submit for approval</Button>
            <p className="text-sm text-[#4B4B4B]">Pay data locks once you submit.</p>
          </div>
        )}
        {isApprover && (
          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-sm text-[#4B4B4B]">
              Comment (required to return the run)
              <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={2} className="max-w-xl border border-[#D0D0D0] px-3 py-2 text-black focus:border-madael-red focus:outline-none" />
            </label>
            <div className="flex gap-2">
              <Button variant="primary" onClick={() => run(onApprove)}>Approve payroll</Button>
              <Button onClick={() => run(() => onReturn(comment))}>Return for changes</Button>
            </div>
          </div>
        )}
        {!isApprover && state.stage !== 'draft' && state.stage !== 'approved' && (
          <p className="text-sm text-[#4B4B4B]">Waiting for {ROLES[STAGES[state.stage].actor].name}.</p>
        )}
        {state.stage === 'approved' && <p className="text-sm text-[#4B4B4B]">Payslips and the bank file are now released.</p>}
        {state.history.length > 0 && (
          <ol className="flex flex-col gap-2 border-t border-[#EFEFEF] pt-4 text-sm">
            {state.history.map((h, i) => (
              <li key={`${h.at}-${i}`} className="text-[#4B4B4B]">
                <span className="font-medium text-black">{ROLES[h.role].name}</span>: {h.action}
                <span className="text-[#6B6B6B]"> on {new Date(h.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                {h.comment && <p className="mt-0.5 text-black">“{h.comment}”</p>}
              </li>
            ))}
          </ol>
        )}
      </div>
    </Panel>
  );
}

export default function PayrollRun({ code, run, state, role, openPayslip, ...actions }) {
  const c = COUNTRIES[code];
  const n = (v) => number(v, c.decimals);
  const names = Object.fromEntries(run.rows.map((r) => [r.employee.id, r.employee.name]));
  const cols = ['gross', 'tax', 'employeeSocial', 'reimbursement', 'net', 'employerContributions', 'totalCost'];

  return (
    <div className="flex flex-col gap-6">
      {run.exceptions.length > 0 && (
        <Notice tone="warn">
          <p className="font-medium">{run.exceptions.length} to check before approval</p>
          <ul className="mt-1 list-disc pl-5">
            {run.exceptions.map((e) => <li key={e.employeeId + e.message}>{names[e.employeeId]}: {e.message}{e.level === 'block' ? ' (blocks submission)' : ''}</li>)}
          </ul>
        </Notice>
      )}
      <Panel title={`${c.name}: payroll result (${c.currency})`}>
        <Table
          columns={[{ label: 'Employee' }, { label: 'Gross pay', right: true }, { label: 'Tax', right: true }, { label: 'Employee contributions', right: true }, { label: 'Reimbursement', right: true }, { label: 'Net pay', right: true }, { label: 'Employer contributions', right: true }, { label: 'Total cost', right: true }]}
          foot={<tr><td className="px-4 py-3">Total ({run.headcount})</td>{cols.map((k) => <td key={k} className="whitespace-nowrap px-4 py-3 text-right">{n(run.totals[k])}</td>)}</tr>}
        >
          {run.rows.map(({ employee, result }) => (
            <tr key={employee.id}>
              <Td>
                <button type="button" onClick={() => openPayslip(employee.id)} className="cursor-pointer whitespace-nowrap font-medium text-black underline decoration-[#C8C8C8] underline-offset-4 hover:decoration-madael-red">{employee.name}</button>
                <span className="block text-xs text-[#6B6B6B]">{employee.position}</span>
              </Td>
              {cols.map((k) => <Td key={k} right strong={k === 'net'}>{n(result[k])}</Td>)}
            </tr>
          ))}
        </Table>
      </Panel>
      <ApprovalPanel key={code + role} state={state} role={role} {...actions} />
    </div>
  );
}

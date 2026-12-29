import { COUNTRIES } from '@/lib/regionalPayroll/countries';
import { toUsd } from '@/lib/regionalPayroll/engine';
import { STAGES } from '@/lib/regionalPayroll/workflow';
import { Panel, Table, Td, StageBadge, RuleBadge, usd, money, payDate, dateLabel, number } from './ui';

export default function Overview({ runs, states, rates, period, role, openCountry }) {
  const inUsd = (run, key) => toUsd(run.totals[key], COUNTRIES[run.country].currency, rates);
  const total = (key) => runs.reduce((s, r) => s + inUsd(r, key), 0);
  const headcount = runs.reduce((s, r) => s + r.headcount, 0);
  const waiting = runs.filter((r) => STAGES[states[r.country].stage].actor === role).length;
  const stats = [
    ['Employees', number(headcount)],
    ['Total employer cost', usd(total('totalCost'))],
    ['Net pay', usd(total('net'))],
    ['Waiting for you', `${waiting} of ${runs.length}`],
  ];

  return (
    <div className="flex flex-col gap-6">
      <dl className="grid grid-cols-2 border border-[#E0E0E0] bg-white lg:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label} className="border-[#E0E0E0] px-5 py-4 [&:not(:first-child)]:lg:border-l">
            <dt className="text-sm text-[#5B5B5B]">{label}</dt>
            <dd className="mt-1 text-2xl font-semibold text-black">{value}</dd>
          </div>
        ))}
      </dl>
      <Panel title="Payroll by country">
        <Table
          columns={[{ label: 'Country' }, { label: 'Employees', right: true }, { label: 'Net pay (local)', right: true }, { label: 'Employer cost (USD)', right: true }, { label: 'Pay date' }, { label: 'Status' }, { label: 'Country rules' }]}
          foot={(
            <tr>
              <td className="px-4 py-3">Total</td>
              <td className="px-4 py-3 text-right">{headcount}</td>
              <td />
              <td className="px-4 py-3 text-right">{usd(total('totalCost'))}</td>
              <td colSpan={3} />
            </tr>
          )}
        >
          {runs.map((run) => {
            const c = COUNTRIES[run.country];
            return (
              <tr key={c.code}>
                <Td>
                  <button type="button" onClick={() => openCountry(c.code)} className="cursor-pointer whitespace-nowrap font-medium text-black underline decoration-[#C8C8C8] underline-offset-4 hover:decoration-madael-red">{c.name}</button>
                </Td>
                <Td right>{run.headcount}</Td>
                <Td right>{money(run.totals.net, c.currency, c.decimals)}</Td>
                <Td right strong>{usd(inUsd(run, 'totalCost'))}</Td>
                <Td className="whitespace-nowrap">{dateLabel(payDate(c.code, period))}</Td>
                <Td><StageBadge stage={states[c.code].stage} /></Td>
                <Td><RuleBadge status={c.status} /></Td>
              </tr>
            );
          })}
        </Table>
      </Panel>
      <p className="text-sm text-[#5B5B5B]">USD figures use illustrative exchange rates. You can change them under Reports.</p>
    </div>
  );
}

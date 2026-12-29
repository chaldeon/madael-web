import { COUNTRIES } from '@/lib/regionalPayroll/countries';
import { buildJournal, toUsd } from '@/lib/regionalPayroll/engine';
import { toCsv } from '@/lib/regionalPayroll/csv';
import { Button, Panel, Table, Td, download, number, usd } from './ui';

const KEYS = [['gross', 'Gross pay'], ['employerContributions', 'Employer contributions'], ['reimbursement', 'Reimbursement'], ['totalCost', 'Total cost']];

export default function Reports({ code, runs, rates, setRates, canEditRates, period }) {
  const inUsd = (amount, country) => toUsd(amount, COUNTRIES[country].currency, rates);
  const departments = {};
  runs.forEach((run) => run.rows.forEach(({ employee, result }) => {
    const d = (departments[employee.department] ||= { headcount: 0, cost: 0 });
    d.headcount += 1;
    d.cost += inUsd(result.totalCost, run.country);
  }));
  const run = runs.find((r) => r.country === code) || runs[0];
  const c = run && COUNTRIES[run.country];
  const journal = run ? buildJournal(run) : [];
  const totalCost = runs.reduce((s, r) => s + inUsd(r.totals.totalCost, r.country), 0);

  const exportCost = () => download(`regional-cost-${period}.csv`, toCsv([
    ['Country', 'Currency', 'Employees', ...KEYS.map(([, l]) => `${l} (local)`), 'Local per USD', 'Total cost (USD)'],
    ...runs.map((r) => {
      const { name, currency } = COUNTRIES[r.country];
      return [name, currency, r.headcount, ...KEYS.map(([k]) => r.totals[k]), rates[currency], Number(inUsd(r.totals.totalCost, r.country).toFixed(2))];
    }),
  ]));

  return (
    <div className="flex flex-col gap-6">
      <Panel title="Regional cost (USD)" actions={<Button onClick={exportCost}>Export CSV</Button>}>
        <Table
          columns={[{ label: 'Country' }, ...KEYS.map(([, label]) => ({ label, right: true })), { label: 'Share', right: true }, { label: 'Local per USD', right: true }]}
          foot={<tr><td className="px-4 py-3">Total</td>{KEYS.map(([k]) => <td key={k} className="px-4 py-3 text-right">{usd(runs.reduce((s, r) => s + inUsd(r.totals[k], r.country), 0))}</td>)}<td className="px-4 py-3 text-right">100%</td><td /></tr>}
        >
          {runs.map((r) => {
            const { name, currency } = COUNTRIES[r.country];
            return (
              <tr key={r.country}>
                <Td strong className="whitespace-nowrap">{name}</Td>
                {KEYS.map(([k]) => <Td key={k} right strong={k === 'totalCost'}>{usd(inUsd(r.totals[k], r.country))}</Td>)}
                <Td right>{number((inUsd(r.totals.totalCost, r.country) / totalCost) * 100, 1)}%</Td>
                <Td right className="py-1.5">
                  <input
                    key={rates[currency]}
                    defaultValue={rates[currency]}
                    disabled={!canEditRates}
                    inputMode="decimal"
                    aria-label={`${currency} per USD`}
                    onBlur={(e) => {
                      const v = Number(e.target.value);
                      if (v > 0 && Number.isFinite(v)) { if (v !== rates[currency]) setRates({ ...rates, [currency]: v }); } else e.target.value = rates[currency];
                    }}
                    className="w-24 border border-[#D0D0D0] px-2 py-1 text-right text-black focus:border-madael-red focus:outline-none disabled:border-transparent disabled:bg-transparent"
                  />
                </Td>
              </tr>
            );
          })}
        </Table>
      </Panel>
      <Panel title="Cost by department (USD)">
        <Table columns={[{ label: 'Department' }, { label: 'Employees', right: true }, { label: 'Total cost', right: true }]}>
          {Object.entries(departments).sort((a, b) => b[1].cost - a[1].cost).map(([name, d]) => (
            <tr key={name}><Td strong>{name}</Td><Td right>{d.headcount}</Td><Td right strong>{usd(d.cost)}</Td></tr>
          ))}
        </Table>
      </Panel>
      {run && (
        <Panel
          title={`${c.name}: payroll journal (${c.currency})`}
          actions={<Button onClick={() => download(`journal-${run.country}-${period}.csv`, toCsv([['Department', 'Account', 'Debit', 'Credit'], ...journal.map((l) => [l.department, l.account, l.debit, l.credit])]))}>Export CSV</Button>}
        >
          <Table
            columns={[{ label: 'Department' }, { label: 'Account' }, { label: 'Debit', right: true }, { label: 'Credit', right: true }]}
            foot={<tr><td className="px-4 py-3" colSpan={2}>Total</td>{['debit', 'credit'].map((k) => <td key={k} className="px-4 py-3 text-right">{number(journal.reduce((s, l) => s + l[k], 0), c.decimals)}</td>)}</tr>}
          >
            {journal.map((l) => (
              <tr key={l.department + l.account}><Td>{l.department || 'Company'}</Td><Td strong>{l.account}</Td><Td right>{l.debit ? number(l.debit, c.decimals) : ''}</Td><Td right>{l.credit ? number(l.credit, c.decimals) : ''}</Td></tr>
            ))}
          </Table>
        </Panel>
      )}
    </div>
  );
}

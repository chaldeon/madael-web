import { COUNTRIES } from '@/lib/regionalPayroll/countries';
import { bankFile } from '@/lib/regionalPayroll/csv';
import { Button, Notice, Panel, Table, Td, dateLabel, download, money, number, payDate } from './ui';

export default function Payments({ code, run, released, period }) {
  const c = COUNTRIES[code];
  const date = payDate(code, period);
  return (
    <div className="flex flex-col gap-4">
      {!released && <Notice>The bank file unlocks after the final client approval.</Notice>}
      <Panel
        title={`${c.name}: ${money(run.totals.net, c.currency, c.decimals)} due ${dateLabel(date)}`}
        actions={<Button variant="primary" disabled={!released} onClick={() => download(`bank-file-${code}-${period}.csv`, bankFile(run, date))}>Download bank file</Button>}
      >
        <Table columns={[{ label: 'Beneficiary' }, { label: 'Bank' }, { label: 'Account' }, { label: `Amount (${c.currency})`, right: true }]}>
          {run.rows.map(({ employee, result }) => (
            <tr key={employee.id}>
              <Td strong>{employee.name}</Td><Td>{employee.bank.name}</Td><Td>••••{employee.bank.account.slice(-4)}</Td><Td right strong>{number(result.net, c.decimals)}</Td>
            </tr>
          ))}
        </Table>
      </Panel>
      <p className="text-sm text-[#5B5B5B]">The file uses a general CSV layout. We match it to your bank&apos;s template during onboarding.</p>
    </div>
  );
}

'use client';

import { useRef, useState } from 'react';
import { COUNTRIES } from '@/lib/regionalPayroll/countries';
import { VARIABLE_FIELDS, parseVariable } from '@/lib/regionalPayroll/engine';
import { importVariables, variablesTemplate } from '@/lib/regionalPayroll/csv';
import { Button, Notice, Panel, Table, Td, download, number } from './ui';

export default function PayData({ code, run, variables, editable, period, onChange }) {
  const country = COUNTRIES[code];
  const staff = run.rows.map((r) => r.employee);
  const fileRef = useRef(null);
  const [message, setMessage] = useState(null);

  const setCell = (id, key, raw) => {
    const { value, error } = parseVariable(raw, key);
    if (error) {
      setMessage({ tone: 'error', items: [`${id}: ${VARIABLE_FIELDS.find((f) => f.key === key).label} ${error}. The previous value was kept.`] });
      return false;
    }
    setMessage(null);
    onChange({ ...variables, [id]: { ...variables[id], [key]: value } });
    return true;
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const result = importVariables(await file.text(), staff);
    if (result.errors) {
      setMessage({ tone: 'error', items: ['Nothing was imported. Fix these rows and upload again:', ...result.errors.slice(0, 8)] });
      return;
    }
    onChange({ ...variables, ...result.variables });
    setMessage({ tone: 'info', items: [`Imported pay data for ${Object.keys(result.variables).length} employees.`] });
  };

  return (
    <div className="flex flex-col gap-4">
      {!editable && <Notice>Pay data is read-only. Only the payroll team can edit it, and only while the run is a draft.</Notice>}
      {message && <Notice tone={message.tone}>{message.items.map((m) => <p key={m}>{m}</p>)}</Notice>}
      <Panel
        title={`${country.name}: monthly pay data (${country.currency})`}
        actions={(
          <>
            <Button onClick={() => download(`pay-data-${code}-${period}.csv`, variablesTemplate(staff, variables))}>Download CSV</Button>
            <Button disabled={!editable} onClick={() => fileRef.current?.click()}>Upload CSV</Button>
            <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleFile} aria-label="Upload pay data CSV" />
          </>
        )}
      >
        <Table columns={[{ label: 'Employee' }, { label: 'Position' }, { label: 'Basic salary', right: true }, { label: 'Allowance', right: true }, ...VARIABLE_FIELDS.map((f) => ({ label: f.label, right: true }))]}>
          {staff.map((e) => (
            <tr key={e.id}>
              <Td strong className="whitespace-nowrap">{e.name}<span className="ml-2 text-xs font-normal text-[#6B6B6B]">{e.id}</span></Td>
              <Td className="whitespace-nowrap">{e.position}</Td>
              <Td right>{number(e.basic)}</Td>
              <Td right>{number(e.allowance)}</Td>
              {VARIABLE_FIELDS.map((f) => {
                const value = variables[e.id]?.[f.key] || 0;
                return (
                  <Td key={f.key} right className="py-1.5">
                    <input
                      key={value}
                      type="text"
                      inputMode="decimal"
                      aria-label={`${f.label} for ${e.name}`}
                      defaultValue={value || ''}
                      placeholder="0"
                      disabled={!editable}
                      onBlur={(ev) => {
                        if (ev.target.value === String(value || '')) return;
                        if (!setCell(e.id, f.key, ev.target.value.replace(/,/g, ''))) ev.target.value = value || '';
                      }}
                      onKeyDown={(ev) => { if (ev.key === 'Enter') ev.currentTarget.blur(); }}
                      className={`${f.key === 'unpaidDays' ? 'w-16' : 'w-28'} border border-[#D0D0D0] px-2 py-1 text-right text-black focus:border-madael-red focus:outline-none disabled:border-transparent disabled:bg-transparent`}
                    />
                  </Td>
                );
              })}
            </tr>
          ))}
        </Table>
      </Panel>
    </div>
  );
}

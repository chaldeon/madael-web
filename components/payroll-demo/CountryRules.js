import { COUNTRIES } from '@/lib/regionalPayroll/countries';
import { Notice, Panel, RuleBadge } from './ui';

export default function CountryRules({ code }) {
  const c = COUNTRIES[code];
  return (
    <div className="flex flex-col gap-4">
      {c.status === 'preliminary' && (
        <Notice tone="warn">These rules are preliminary. A local payroll specialist reviews them, and we run in parallel with your current vendor, before anyone is paid from this calculation.</Notice>
      )}
      <Panel title={`${c.name}: country rules`} actions={<RuleBadge status={c.status} />}>
        <div className="grid gap-8 px-5 py-5 text-sm text-[#3D3D3D] md:grid-cols-2">
          <div><h3 className="mb-2 font-semibold text-black">Calculated</h3><ul className="list-disc space-y-1.5 pl-5">{c.scope.map((s) => <li key={s}>{s}</li>)}</ul></div>
          <div><h3 className="mb-2 font-semibold text-black">Assumptions and limits</h3><ul className="list-disc space-y-1.5 pl-5">{c.notes.map((s) => <li key={s}>{s}</li>)}</ul></div>
          <div><h3 className="mb-2 font-semibold text-black">Calendar</h3><p>Cut-off on day {c.cutoff}, pay on day {c.payDay}, paid in {c.currency}. Sample dates, set per client.</p></div>
          <div><h3 className="mb-2 font-semibold text-black">Sources</h3><ul className="space-y-1.5">{c.sources.map(([label, url]) => <li key={url}><a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-madael-red">{label}</a></li>)}</ul></div>
        </div>
      </Panel>
    </div>
  );
}

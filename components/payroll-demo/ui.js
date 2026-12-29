import { COUNTRIES } from '@/lib/regionalPayroll/countries';
import { STAGES } from '@/lib/regionalPayroll/workflow';

export function money(amount, currency, decimals) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency', currency, currencyDisplay: 'code', minimumFractionDigits: decimals, maximumFractionDigits: decimals,
  }).format(amount);
}
export const number = (amount, decimals = 0) =>
  new Intl.NumberFormat('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(amount);
export const usd = (amount) => money(amount, 'USD', 0);

export function periodLabel(period) {
  return new Date(`${period}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}
export const payDate = (code, period) => `${period}-${String(COUNTRIES[code].payDay).padStart(2, '0')}`;
export function dateLabel(iso) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function download(filename, csv) {
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const STAGE_STYLE = {
  draft: 'bg-[#F3F4F6] text-[#4B5563]',
  hrReview: 'bg-amber-100 text-amber-800',
  financeReview: 'bg-amber-100 text-amber-800',
  approved: 'bg-[#DCFCE7] text-[#166534]',
};
export function StageBadge({ stage }) {
  return <span className={`inline-block whitespace-nowrap px-2.5 py-1 text-xs font-medium ${STAGE_STYLE[stage]}`}>{STAGES[stage].label}</span>;
}
export function RuleBadge({ status }) {
  const ready = status === 'parallel-run';
  return (
    <span className={`inline-block whitespace-nowrap border px-2 py-0.5 text-xs ${ready ? 'border-[#166534] text-[#166534]' : 'border-[#9A9A9A] text-[#4B5563]'}`}>
      {ready ? 'Ready for parallel run' : 'Preliminary'}
    </span>
  );
}

export function Button({ variant = 'secondary', className = '', ...props }) {
  const style = variant === 'primary'
    ? 'bg-madael-red text-white hover:bg-madael-dark'
    : 'border border-[#D0D0D0] bg-white text-black hover:border-madael-red';
  return <button type="button" className={`cursor-pointer px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${style} ${className}`} {...props} />;
}

export function Notice({ tone = 'info', children }) {
  const style = {
    info: 'bg-[#F4F4F4] border-[#E0E0E0] text-[#3D3D3D]',
    warn: 'bg-amber-50 border-amber-200 text-amber-900',
    error: 'bg-red-50 border-red-200 text-red-800',
  }[tone];
  return <div role={tone === 'error' ? 'alert' : undefined} className={`border px-4 py-3 text-sm ${style}`}>{children}</div>;
}

export function Panel({ title, actions, children }) {
  return (
    <section className="border border-[#E0E0E0] bg-white">
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E0E0E0] px-5 py-3">
          <h2 className="text-base font-semibold text-black">{title}</h2>
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

// columns: [{ label, right }]
export function Table({ columns, children, foot }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr className="border-b border-[#E0E0E0] text-left text-xs text-[#5B5B5B]">
            {columns.map((c, i) => <th key={c.label || i} scope="col" className={`whitespace-nowrap px-4 py-3 font-medium ${c.right ? 'text-right' : ''}`}>{c.label}</th>)}
          </tr>
        </thead>
        <tbody className="[&>tr]:border-b [&>tr]:border-[#EFEFEF] [&>tr:last-child]:border-0">{children}</tbody>
        {foot && <tfoot className="border-t border-[#C8C8C8] font-semibold text-black">{foot}</tfoot>}
      </table>
    </div>
  );
}
export function Td({ right, strong, className = '', ...props }) {
  return <td className={`px-4 py-2.5 ${right ? 'whitespace-nowrap text-right' : ''} ${strong ? 'font-medium text-black' : 'text-[#4B4B4B]'} ${className}`} {...props} />;
}

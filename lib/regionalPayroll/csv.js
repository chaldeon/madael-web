import { VARIABLE_FIELDS, parseVariable } from './engine.js';

// Sel yang diawali = + - @ bisa dijalankan sebagai rumus oleh Excel, jadi teks
// seperti itu diberi awalan apostrof. Angka dibiarkan apa adanya.
export function csvCell(value) {
  let s = String(value ?? '');
  if (typeof value !== 'number' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export const toCsv = (rows) => rows.map((r) => r.map(csvCell).join(',')).join('\r\n');

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i += 1) {
    const c = src[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (src[i + 1] === '"') { cell += '"'; i += 1; } else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n') {
      row.push(cell); rows.push(row); row = []; cell = '';
    } else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

const HEADER = ['Employee ID', 'Employee', ...VARIABLE_FIELDS.map((f) => f.label)];

export function variablesTemplate(employees, variables) {
  return toCsv([
    HEADER,
    ...employees.map((e) => [e.id, e.name, ...VARIABLE_FIELDS.map((f) => variables[e.id]?.[f.key] || 0)]),
  ]);
}

// Semua baris harus benar sebelum ada yang disimpan: { variables } atau { errors }.
export function importVariables(text, employees) {
  const [header, ...rows] = parseCsv(text);
  if (!header || HEADER.some((h, i) => (header[i] || '').trim().toLowerCase() !== h.toLowerCase())) {
    return { errors: [`Column headers must be: ${HEADER.join(', ')}.`] };
  }
  const known = new Set(employees.map((e) => e.id));
  const variables = {};
  const errors = [];
  rows.forEach((r, i) => {
    const id = (r[0] || '').trim();
    const where = `Row ${i + 2}`;
    if (!known.has(id)) { errors.push(`${where}: employee ID "${id}" is not in this country.`); return; }
    if (variables[id]) { errors.push(`${where}: employee ID "${id}" appears twice.`); return; }
    variables[id] = {};
    VARIABLE_FIELDS.forEach((f, j) => {
      const { value, error } = parseVariable(r[j + 2], f.key);
      if (error) errors.push(`${where}: ${f.label} ${error}.`);
      else variables[id][f.key] = value;
    });
  });
  if (!rows.length) errors.push('The file has no employee rows.');
  return errors.length ? { errors } : { variables };
}

export function bankFile(run, payDate) {
  return toCsv([
    ['No', 'Beneficiary name', 'Bank', 'Account number', 'Currency', 'Amount', 'Value date', 'Reference'],
    ...run.rows.map(({ employee, result }, i) => [
      i + 1, employee.name, employee.bank.name, employee.bank.account, result.currency, result.net, payDate, `Salary ${run.period} ${employee.id}`,
    ]),
  ]);
}

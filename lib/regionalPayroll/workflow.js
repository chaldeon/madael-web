// Alur persetujuan payroll per negara. Murni: menerima state, mengembalikan
// state baru atau { error }. Pembuat tidak pernah bisa menyetujui sendiri.

export const ROLES = {
  admin: { label: 'Payroll team', name: 'Madael payroll', side: 'provider' },
  clientHr: { label: 'Client HR approver', name: 'Client HR', side: 'client' },
  clientFinance: { label: 'Client Finance approver', name: 'Client Finance', side: 'client' },
};

export const STAGES = {
  draft: { label: 'Draft', actor: 'admin' },
  hrReview: { label: 'Awaiting HR approval', actor: 'clientHr' },
  financeReview: { label: 'Awaiting Finance approval', actor: 'clientFinance' },
  approved: { label: 'Approved', actor: null },
};

const NEXT = { hrReview: 'financeReview', financeReview: 'approved' };

export const newRunState = () => ({ stage: 'draft', history: [] });

const step = (state, stage, role, action, at, comment = '') => ({
  stage,
  history: [...state.history, { role, action, comment, at }],
});

export function submitRun(state, role, exceptions, at) {
  if (state.stage !== 'draft') return { error: 'Only a draft run can be submitted.' };
  if (role !== 'admin') return { error: 'Only the payroll team can submit a run.' };
  const blocking = exceptions.filter((e) => e.level === 'block').length;
  if (blocking) return { error: `Resolve ${blocking} blocking exception${blocking > 1 ? 's' : ''} before submitting.` };
  return { state: step(state, 'hrReview', role, 'Submitted for approval', at) };
}

export function approveRun(state, role, at) {
  const next = NEXT[state.stage];
  if (!next) return { error: 'This run is not waiting for approval.' };
  if (STAGES[state.stage].actor !== role) return { error: 'Another approver is responsible for this step.' };
  return { state: step(state, next, role, 'Approved', at) };
}

export function returnRun(state, role, comment, at) {
  if (!NEXT[state.stage]) return { error: 'This run is not waiting for approval.' };
  if (STAGES[state.stage].actor !== role) return { error: 'Another approver is responsible for this step.' };
  if (!comment?.trim()) return { error: 'Add a comment so the payroll team knows what to change.' };
  return { state: step(state, 'draft', role, 'Returned for changes', at, comment.trim()) };
}

export const canEdit = (state, role) => state.stage === 'draft' && role === 'admin';
export const isReleased = (state) => state.stage === 'approved';

'use client';

import { useSyncExternalStore } from 'react';
import { COUNTRY_CODES } from '@/lib/regionalPayroll/countries';
import { newRunState } from '@/lib/regionalPayroll/workflow';
import { DEMO_VARIABLES, DEMO_RATES } from '@/lib/regionalPayroll/demoData';

// State demo disimpan di browser ini saja (localStorage), tidak ke database.
const KEY = 'madael-payroll-demo-v1';

const initial = () => ({
  role: 'admin',
  variables: structuredClone(DEMO_VARIABLES),
  runs: Object.fromEntries(COUNTRY_CODES.map((c) => [c, newRunState()])),
  rates: { ...DEMO_RATES },
});

const serverState = initial();
let state = null;
const listeners = new Set();

function read() {
  if (!state) {
    try {
      state = { ...initial(), ...JSON.parse(localStorage.getItem(KEY) || '{}') };
    } catch {
      state = initial();
    }
  }
  return state;
}
function write(next) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* penyimpanan penuh/diblokir: tetap jalan di memori */ }
  listeners.forEach((l) => l());
}
function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useDemoStore() {
  const current = useSyncExternalStore(subscribe, read, () => serverState);
  return {
    ...current,
    update: (patch) => write({ ...read(), ...patch }),
    reset: () => write(initial()),
  };
}

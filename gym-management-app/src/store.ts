import type { GymPlan, GymSettings, GymState } from './types';
import { addMonthsISO, todayISO } from './utils';

const STORAGE_KEY = 'gympulse_state_v1';

export const DEFAULT_PLANS: GymPlan[] = [
  { id: 'plan_1m', name: '1 Month', months: 1, price: 1000 },
  { id: 'plan_3m', name: '3 Months', months: 3, price: 2500 },
  { id: 'plan_6m', name: '6 Months', months: 6, price: 4500 },
  { id: 'plan_12m', name: '1 Year', months: 12, price: 8000 },
];

export const DEFAULT_SETTINGS: GymSettings = {
  gymName: 'IronCore Fitness',
  ownerName: 'Coach',
  currencySymbol: '₹',
  countryCode: '91',
  expiringSoonDays: 7,
  welcomeTemplate:
    'Hi {name}! Welcome to {gym} 💪\nYour {plan} membership is active until {endDate}.\nPaid: {paid} | Balance Due: {due}\nSee you at the gym! — {owner}',
  renewalTemplate:
    'Hi {name}, your {plan} membership at {gym} is {expiryText} ({endDate}).\nRenew now to keep your streak going! 💪 — {owner}',
  dueTemplate:
    'Hi {name}, friendly reminder from {gym}: you have a pending membership balance of {due} for your {plan} plan.\nPlease clear it at your convenience via UPI/Cash. Thanks! — {owner}',
};

export function createInitialState(): GymState {
  return {
    members: [],
    payments: [],
    plans: DEFAULT_PLANS,
    settings: DEFAULT_SETTINGS,
  };
}

export function loadGymState(): GymState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<GymState>;
    return {
      members: Array.isArray(parsed.members) ? parsed.members : [],
      payments: Array.isArray(parsed.payments) ? parsed.payments : [],
      plans: Array.isArray(parsed.plans) && parsed.plans.length > 0 ? parsed.plans : DEFAULT_PLANS,
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
    };
  } catch {
    return createInitialState();
  }
}

export function saveGymState(state: GymState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function createDemoState(): GymState {
  const today = todayISO();
  const shiftDate = (days: number): string => {
    const [y, m, d] = today.split('-').map(Number);
    const dt = new Date(y, m - 1, d + days);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  };

  return {
    plans: DEFAULT_PLANS,
    settings: DEFAULT_SETTINGS,
    members: [
      {
        id: '9876543210',
        name: 'Aarav Sharma',
        phone: '9876543210',
        planId: 'plan_3m',
        planName: '3 Months',
        startDate: shiftDate(-88),
        endDate: shiftDate(2),
        planFee: 2500,
        paidAmount: 2500,
        lastCheckIn: shiftDate(-1),
        checkInCount: 18,
        createdAt: shiftDate(-88),
      },
      {
        id: '9822011223',
        name: 'Priya Patel',
        phone: '9822011223',
        planId: 'plan_1m',
        planName: '1 Month',
        startDate: shiftDate(-10),
        endDate: addMonthsISO(shiftDate(-10), 1),
        planFee: 1000,
        paidAmount: 500,
        lastCheckIn: today,
        checkInCount: 6,
        notes: 'Will pay remaining 500 on Friday',
        createdAt: shiftDate(-10),
      },
      {
        id: '9811223344',
        name: 'Rohan Verma',
        phone: '9811223344',
        planId: 'plan_1m',
        planName: '1 Month',
        startDate: shiftDate(-33),
        endDate: shiftDate(-3),
        planFee: 1000,
        paidAmount: 1000,
        createdAt: shiftDate(-33),
      },
      {
        id: '9765432109',
        name: 'Sneha Nair',
        phone: '9765432109',
        planId: 'plan_6m',
        planName: '6 Months',
        startDate: today,
        endDate: addMonthsISO(today, 6),
        planFee: 4500,
        paidAmount: 4500,
        createdAt: today,
      },
    ],
    payments: [
      {
        id: 'PAY-1',
        memberId: '9765432109',
        memberName: 'Sneha Nair',
        amount: 4500,
        mode: 'UPI',
        date: today,
        note: '6 Months registration',
      },
      {
        id: 'PAY-2',
        memberId: '9822011223',
        memberName: 'Priya Patel',
        amount: 500,
        mode: 'Cash',
        date: shiftDate(-10),
        note: 'Partial payment',
      },
      {
        id: 'PAY-3',
        memberId: '9876543210',
        memberName: 'Aarav Sharma',
        amount: 2500,
        mode: 'UPI',
        date: shiftDate(-88),
        note: '3 Months registration',
      },
    ],
  };
}


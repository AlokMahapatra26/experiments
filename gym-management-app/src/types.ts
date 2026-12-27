export type PaymentMode = 'UPI' | 'Cash' | 'Card' | 'Bank' | 'Unpaid';

export type MemberStatus = 'active' | 'expiring' | 'expired';

export interface GymPlan {
  id: string;
  name: string;
  months: number;
  price: number;
}

export interface GymMember {
  id: string;
  name: string;
  phone: string;
  planId: string;
  planName: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  planFee: number;
  paidAmount: number;
  lastCheckIn?: string; // YYYY-MM-DD
  checkInCount?: number;
  notes?: string;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  memberId: string;
  memberName: string;
  amount: number;
  mode: PaymentMode;
  date: string; // YYYY-MM-DD
  note?: string;
  transactionId?: string;
}

export interface GymSettings {
  gymName: string;
  ownerName: string;
  currencySymbol: string;
  countryCode: string; // e.g. "91"
  expiringSoonDays: number; // default 7
  welcomeTemplate: string;
  renewalTemplate: string;
  dueTemplate: string;
}

export interface GymState {
  members: GymMember[];
  payments: PaymentRecord[];
  plans: GymPlan[];
  settings: GymSettings;
}


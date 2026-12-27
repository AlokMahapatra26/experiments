import type { GymMember, GymSettings, MemberStatus, PaymentRecord } from './types';

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addMonthsISO(startISO: string, months: number): string {
  const [y, m, d] = startISO.split('-').map(Number);
  const dt = new Date(y, m - 1 + months, d);
  // Handle month-end overflow (e.g. Jan 31 + 1 month -> Feb 28)
  if (dt.getDate() !== d) {
    dt.setDate(0);
  }
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function daysBetween(fromISO: string, toISO: string): number {
  const [fy, fm, fd] = fromISO.split('-').map(Number);
  const [ty, tm, td] = toISO.split('-').map(Number);
  const a = new Date(fy, fm - 1, fd).getTime();
  const b = new Date(ty, tm - 1, td).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export function getMemberStatus(member: GymMember, expiringSoonDays = 7): MemberStatus {
  const diff = daysBetween(todayISO(), member.endDate);
  if (diff < 0) return 'expired';
  if (diff <= expiringSoonDays) return 'expiring';
  return 'active';
}

export function getMemberPendingDue(member: GymMember): number {
  return Math.max(0, member.planFee - member.paidAmount);
}

export function formatDateShort(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' });
}

export function formatCurrency(amount: number, symbol = '₹'): string {
  return `${symbol}${amount.toLocaleString('en-IN')}`;
}

export function normalizeTenDigitPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return digits;
  if (digits.length > 10) return digits.slice(-10);
  return digits;
}

export function sanitizePhone(phone: string, countryCode = '91'): string {
  const ten = normalizeTenDigitPhone(phone);
  if (ten.length === 10) return `${countryCode}${ten}`;
  return phone.replace(/\D/g, '');
}

export function renderTemplate(
  template: string,
  member: GymMember,
  settings: GymSettings
): string {
  const due = getMemberPendingDue(member);
  const daysLeft = daysBetween(todayISO(), member.endDate);
  const expiryText =
    daysLeft < 0
      ? `expired ${Math.abs(daysLeft)} day(s) ago`
      : daysLeft === 0
        ? 'expiring today'
        : `expiring in ${daysLeft} day(s)`;

  return template
    .replace(/\{name\}/g, member.name)
    .replace(/\{gym\}/g, settings.gymName)
    .replace(/\{owner\}/g, settings.ownerName)
    .replace(/\{plan\}/g, member.planName)
    .replace(/\{endDate\}/g, formatDateShort(member.endDate))
    .replace(/\{expiryText\}/g, expiryText)
    .replace(/\{due\}/g, formatCurrency(due, settings.currencySymbol))
    .replace(/\{paid\}/g, formatCurrency(member.paidAmount, settings.currencySymbol))
    .replace(/\{fee\}/g, formatCurrency(member.planFee, settings.currencySymbol));
}

export function openWhatsApp(phone: string, message: string, countryCode = '91'): void {
  const clean = sanitizePhone(phone, countryCode);
  const url = `https://wa.me/${clean}?text=${encodeURIComponent(message)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function buildReceiptMessage(
  payment: PaymentRecord,
  member: GymMember | undefined,
  settings: GymSettings
): string {
  const sym = settings.currencySymbol;
  const due = member ? getMemberPendingDue(member) : 0;
  const lines = [
    `*Payment Receipt — ${settings.gymName}*`,
    `Member: ${payment.memberName} (${payment.memberId})`,
    `Amount Paid: ${formatCurrency(payment.amount, sym)} via ${payment.mode}`,
    `Date: ${formatDateShort(payment.date)}`,
  ];
  if (payment.note) lines.push(`For: ${payment.note}`);
  if (member) {
    lines.push(`Plan Valid Until: ${formatDateShort(member.endDate)}`);
    lines.push(`Balance Due: ${formatCurrency(due, sym)}`);
  }
  lines.push(`Thank you! — ${settings.ownerName}`);
  return lines.join('\n');
}

export function callPhone(phone: string): void {
  const digits = phone.replace(/[^\d+]/g, '');
  window.location.href = `tel:${digits}`;
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}


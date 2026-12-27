import React, { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Edit3,
  IndianRupee,
  MessageCircle,
  Phone,
  Receipt,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import type { GymMember, GymPlan, GymSettings, PaymentMode, PaymentRecord } from '../types';
import {
  buildReceiptMessage,
  callPhone,
  daysBetween,
  formatCurrency,
  formatDateShort,
  getMemberPendingDue,
  getMemberStatus,
  openWhatsApp,
  renderTemplate,
  todayISO,
} from '../utils';

interface MemberDetailSheetProps {
  member: GymMember;
  plans: GymPlan[];
  settings: GymSettings;
  onClose: () => void;
  onEdit: (member: GymMember) => void;
  onDelete: (memberId: string) => void;
  onCheckIn: (memberId: string) => void;
  onCollectDue: (memberId: string, amount: number, mode: PaymentMode, note?: string) => PaymentRecord | null;
  onRenew: (memberId: string, plan: GymPlan, paidNow: number, mode: PaymentMode) => PaymentRecord | null;
}

export const MemberDetailSheet: React.FC<MemberDetailSheetProps> = ({
  member,
  plans,
  settings,
  onClose,
  onEdit,
  onDelete,
  onCheckIn,
  onCollectDue,
  onRenew,
}) => {
  const today = todayISO();
  const status = getMemberStatus(member, settings.expiringSoonDays);
  const due = getMemberPendingDue(member);
  const daysLeft = daysBetween(today, member.endDate);
  const checkedInToday = member.lastCheckIn === today;
  const lastVisitDays = member.lastCheckIn ? daysBetween(member.lastCheckIn, today) : null;

  const [modePanel, setModePanel] = useState<'none' | 'collect' | 'renew'>('none');
  const [recentPayment, setRecentPayment] = useState<PaymentRecord | null>(null);
  const [collectAmt, setCollectAmt] = useState(String(due));
  const [payMode, setPayMode] = useState<PaymentMode>('UPI');

  const defaultPlan = plans.find((p) => p.id === member.planId) || plans[0];
  const [renewPlanId, setRenewPlanId] = useState(defaultPlan?.id ?? '');
  const selectedRenewPlan = plans.find((p) => p.id === renewPlanId) || plans[0];
  const [renewPaid, setRenewPaid] = useState(String(selectedRenewPlan?.price ?? 1000));

  const sendWA = (template: string) => {
    const msg = renderTemplate(template, member, settings);
    openWhatsApp(member.phone, msg, settings.countryCode);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="row">
          <div>
            <h3 style={{ margin: 0, fontSize: 17 }}>{member.name}</h3>
            <span className="muted tabular">
              +{settings.countryCode} {member.phone}
            </span>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="row-wrap">
          <span className={`badge badge-${status}`}>
            {status === 'active' ? 'Active' : status === 'expiring' ? 'Expiring Soon' : 'Expired'}
          </span>
          <span className="badge badge-mode">{member.planName}</span>
          {due > 0 && (
            <span className="badge badge-due">
              Due: {formatCurrency(due, settings.currencySymbol)}
            </span>
          )}
        </div>

        <div className="recessed-well stack" style={{ gap: 8 }}>
          <div className="row">
            <span className="muted">
              <Calendar size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              Validity
            </span>
            <strong className="tabular">
              {formatDateShort(member.startDate)} → {formatDateShort(member.endDate)}
            </strong>
          </div>
          <div className="row">
            <span className="muted">Days Remaining</span>
            <strong
              className="tabular"
              style={{
                color:
                  daysLeft < 0 ? 'var(--crimson)' : daysLeft <= 7 ? 'var(--amber)' : 'var(--emerald)',
              }}
            >
              {daysLeft < 0
                ? `Expired ${Math.abs(daysLeft)}d ago`
                : daysLeft === 0
                  ? 'Expires today'
                  : `${daysLeft} days left`}
            </strong>
          </div>
          <div className="row">
            <span className="muted">Fee / Paid / Due</span>
            <strong className="tabular">
              {formatCurrency(member.planFee, settings.currencySymbol)} /{' '}
              {formatCurrency(member.paidAmount, settings.currencySymbol)} /{' '}
              <span style={{ color: due > 0 ? 'var(--crimson)' : 'var(--emerald)' }}>
                {formatCurrency(due, settings.currencySymbol)}
              </span>
            </strong>
          </div>
          <div className="row">
            <span className="muted">Last Visit</span>
            <strong className="tabular">
              {lastVisitDays === null
                ? 'No visits yet'
                : lastVisitDays === 0
                  ? 'Today'
                  : lastVisitDays === 1
                    ? 'Yesterday'
                    : `${lastVisitDays}d ago`}
              {member.checkInCount ? ` (${member.checkInCount} total)` : ''}
            </strong>
          </div>
          {member.notes && <div className="muted">Note: {member.notes}</div>}
        </div>

        {recentPayment && (
          <div className="recessed-well row panel-reveal">
            <div>
              <strong style={{ fontSize: 13, color: 'var(--emerald)' }}>Payment Recorded</strong>
              <div className="muted tabular">
                {formatCurrency(recentPayment.amount, settings.currencySymbol)} via {recentPayment.mode}
              </div>
            </div>
            <button
              className="btn btn-whatsapp btn-sm"
              onClick={() =>
                openWhatsApp(
                  member.phone,
                  buildReceiptMessage(recentPayment, member, settings),
                  settings.countryCode
                )
              }
            >
              <Receipt size={14} /> Send Receipt
            </button>
          </div>
        )}

        {/* Quick Actions */}
        {status !== 'expired' && (
          <button
            className={checkedInToday ? 'btn btn-whatsapp' : 'btn btn-primary'}
            disabled={checkedInToday}
            onClick={() => onCheckIn(member.id)}
          >
            <CheckCircle2 size={16} />
            {checkedInToday ? 'Checked In Today' : 'Check In Today'}
          </button>
        )}

        <div className="grid-2">
          <button className="btn btn-secondary" onClick={() => callPhone(member.phone)}>
            <Phone size={15} /> Call Member
          </button>
          <button className="btn btn-whatsapp" onClick={() => sendWA(settings.renewalTemplate)}>
            <MessageCircle size={15} /> WhatsApp Renewal
          </button>
        </div>

        {due > 0 && (
          <div className="grid-2">
            <button
              className="btn btn-primary"
              onClick={() => {
                setCollectAmt(String(due));
                setModePanel(modePanel === 'collect' ? 'none' : 'collect');
              }}
            >
              <IndianRupee size={15} /> Collect Due
            </button>
            <button className="btn btn-warning" onClick={() => sendWA(settings.dueTemplate)}>
              <MessageCircle size={15} /> WhatsApp Due
            </button>
          </div>
        )}

        <button
          className="btn btn-secondary"
          onClick={() => {
            if (selectedRenewPlan) setRenewPaid(String(selectedRenewPlan.price));
            setModePanel(modePanel === 'renew' ? 'none' : 'renew');
          }}
        >
          <RefreshCw size={15} /> Renew Membership
        </button>

        {modePanel === 'collect' && (
          <div className="recessed-well stack panel-reveal">
            <strong style={{ fontSize: 13 }}>Record Due Payment</strong>
            <div className="grid-2">
              <div className="field">
                <label>Amount ({settings.currencySymbol})</label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={collectAmt}
                  onChange={(e) => setCollectAmt(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Mode</label>
                <select value={payMode} onChange={(e) => setPayMode(e.target.value as PaymentMode)}>
                  <option value="UPI">UPI</option>
                  <option value="Cash">Cash</option>
                  <option value="Card">Card</option>
                  <option value="Bank">Bank</option>
                </select>
              </div>
            </div>
            <button
              className="btn btn-primary"
              onClick={() => {
                const amt = Math.max(0, Number(collectAmt) || 0);
                if (amt > 0) {
                  const rec = onCollectDue(member.id, amt, payMode, 'Due payment');
                  if (rec) setRecentPayment(rec);
                  setModePanel('none');
                }
              }}
            >
              Confirm Payment
            </button>
          </div>
        )}

        {modePanel === 'renew' && selectedRenewPlan && (
          <div className="recessed-well stack panel-reveal">
            <strong style={{ fontSize: 13 }}>Renew Plan (starts today or after expiry)</strong>
            <div className="field">
              <label>Select Plan</label>
              <select
                value={renewPlanId}
                onChange={(e) => {
                  setRenewPlanId(e.target.value);
                  const next = plans.find((p) => p.id === e.target.value);
                  if (next) setRenewPaid(String(next.price));
                }}
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatCurrency(p.price, settings.currencySymbol)})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid-2">
              <div className="field">
                <label>Paid Now ({settings.currencySymbol})</label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={renewPaid}
                  onChange={(e) => setRenewPaid(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Mode</label>
                <select value={payMode} onChange={(e) => setPayMode(e.target.value as PaymentMode)}>
                  <option value="UPI">UPI</option>
                  <option value="Cash">Cash</option>
                  <option value="Card">Card</option>
                  <option value="Bank">Bank</option>
                  <option value="Unpaid">Unpaid</option>
                </select>
              </div>
            </div>
            <button
              className="btn btn-primary"
              onClick={() => {
                const paid = payMode === 'Unpaid' ? 0 : Math.max(0, Number(renewPaid) || 0);
                const rec = onRenew(member.id, selectedRenewPlan, paid, payMode);
                if (rec) setRecentPayment(rec);
                setModePanel('none');
              }}
            >
              Confirm Renewal
            </button>
          </div>
        )}

        <div className="grid-2" style={{ marginTop: 4 }}>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => {
              onClose();
              onEdit(member);
            }}
          >
            <Edit3 size={14} /> Edit Details
          </button>
          <button
            className="btn btn-danger btn-sm"
            onClick={() => {
              if (window.confirm(`Delete ${member.name}?`)) {
                onDelete(member.id);
                onClose();
              }
            }}
          >
            <Trash2 size={14} /> Delete
          </button>
        </div>
      </div>
    </div>
  );
};


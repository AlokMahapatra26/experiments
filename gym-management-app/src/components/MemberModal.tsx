import React, { useMemo, useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import type { GymMember, GymPlan, GymSettings, PaymentMode } from '../types';
import { addMonthsISO, formatCurrency, formatDateShort, normalizeTenDigitPhone, openWhatsApp, renderTemplate, todayISO } from '../utils';

interface MemberModalProps {
  plans: GymPlan[];
  settings: GymSettings;
  existingMembers: GymMember[];
  editingMember?: GymMember | null;
  onClose: () => void;
  onSave: (data: {
    id?: string;
    name: string;
    phone: string;
    plan: GymPlan;
    startDate: string;
    endDate: string;
    planFee: number;
    paidNow: number;
    paymentMode: PaymentMode;
    transactionId: string;
    notes: string;
  }) => GymMember;
}

export const MemberModal: React.FC<MemberModalProps> = ({
  plans,
  settings,
  existingMembers,
  editingMember,
  onClose,
  onSave,
}) => {
  const defaultPlan = plans.find((p) => p.id === editingMember?.planId) || plans[0];

  const [name, setName] = useState(editingMember?.name ?? '');
  const [phone, setPhone] = useState(editingMember?.phone ?? '');
  const [planId, setPlanId] = useState(defaultPlan?.id ?? '');
  const [startDate, setStartDate] = useState(editingMember?.startDate ?? todayISO());
  const [planFee, setPlanFee] = useState(String(editingMember?.planFee ?? defaultPlan?.price ?? 1000));
  const [paidNow, setPaidNow] = useState(
    editingMember ? String(editingMember.paidAmount) : String(defaultPlan?.price ?? 1000)
  );
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('UPI');
  const [transactionId, setTransactionId] = useState('');
  const [notes, setNotes] = useState(editingMember?.notes ?? '');
  const [error, setError] = useState('');

  const selectedPlan = useMemo(
    () => plans.find((p) => p.id === planId) || plans[0],
    [plans, planId]
  );

  const endDate = useMemo(() => {
    if (!selectedPlan) return startDate;
    return addMonthsISO(startDate, selectedPlan.months);
  }, [startDate, selectedPlan]);

  const numericFee = Math.max(0, Number(planFee) || 0);
  const numericPaid = Math.max(0, Number(paidNow) || 0);
  const dueAmount = Math.max(0, numericFee - numericPaid);

  const handlePlanChange = (nextPlanId: string) => {
    setPlanId(nextPlanId);
    const p = plans.find((item) => item.id === nextPlanId);
    if (p && !editingMember) {
      setPlanFee(String(p.price));
      setPaidNow(paymentMode === 'Unpaid' ? '0' : String(p.price));
    }
  };

  const handleModeChange = (mode: PaymentMode) => {
    setPaymentMode(mode);
    if (mode === 'Unpaid' && !editingMember) {
      setPaidNow('0');
    } else if (mode !== 'Unpaid' && !editingMember && Number(paidNow) === 0) {
      setPaidNow(planFee);
    }
  };

  const submit = (sendWhatsAppAfter: boolean) => {
    if (!name.trim()) {
      setError('Please enter member name.');
      return;
    }
    const cleanPhone = normalizeTenDigitPhone(phone);
    if (cleanPhone.length !== 10) {
      setError('Please enter a valid 10-digit phone number.');
      return;
    }
    const duplicate = existingMembers.find(
      (m) => m.id === cleanPhone && m.id !== editingMember?.id
    );
    if (duplicate) {
      setError(`Phone ${cleanPhone} is already registered to ${duplicate.name}.`);
      return;
    }
    if (!selectedPlan) return;

    const saved = onSave({
      id: editingMember?.id,
      name: name.trim(),
      phone: cleanPhone,
      plan: selectedPlan,
      startDate,
      endDate,
      planFee: numericFee,
      paidNow: paymentMode === 'Unpaid' && !editingMember ? 0 : numericPaid,
      paymentMode,
      transactionId: transactionId.trim(),
      notes: notes.trim(),
    });

    if (sendWhatsAppAfter) {
      const msg = renderTemplate(settings.welcomeTemplate, saved, settings);
      openWhatsApp(saved.phone, msg, settings.countryCode);
    }
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="row">
          <h3 style={{ margin: 0, fontSize: 17 }}>{editingMember ? 'Edit Member' : 'Add New Member'}</h3>
          <button className="btn btn-secondary btn-sm" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {error && (
          <div className="badge badge-expired" style={{ padding: '8px 10px', borderRadius: 8 }}>
            {error}
          </div>
        )}

        <div className="field">
          <label>Full Name *</label>
          <input
            placeholder="e.g. Rahul Verma"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </div>

        <div className="field">
          <label>WhatsApp / Phone Number *</label>
          <input
            type="tel"
            inputMode="numeric"
            placeholder="10-digit mobile number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>

        <div className="grid-2">
          <div className="field">
            <label>Membership Plan</label>
            <select value={planId} onChange={(e) => handlePlanChange(e.target.value)}>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({formatCurrency(p.price, settings.currencySymbol)})
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Start Date</label>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
        </div>

        <div className="recessed-well">
          <div className="row">
            <span className="muted">Plan Valid Until</span>
            <strong className="tabular">{formatDateShort(endDate)}</strong>
          </div>
        </div>

        <div className="grid-2">
          <div className="field">
            <label>Plan Fee ({settings.currencySymbol})</label>
            <input
              type="number"
              inputMode="numeric"
              value={planFee}
              onChange={(e) => setPlanFee(e.target.value)}
            />
          </div>
          <div className="field">
            <label>{editingMember ? 'Total Paid' : 'Paid Now'} ({settings.currencySymbol})</label>
            <input
              type="number"
              inputMode="numeric"
              value={paidNow}
              onChange={(e) => setPaidNow(e.target.value)}
            />
          </div>
        </div>

        {!editingMember && (
          <div className="grid-2">
            <div className="field">
              <label>Payment Mode</label>
              <select
                value={paymentMode}
                onChange={(e) => handleModeChange(e.target.value as PaymentMode)}
              >
                <option value="UPI">UPI (GPay / PhonePe)</option>
                <option value="Cash">Cash</option>
                <option value="Card">Card</option>
                <option value="Bank">Bank Transfer</option>
                <option value="Unpaid">Unpaid (Pay Later)</option>
              </select>
            </div>
            <div className="field">
              <label>Txn ID (Optional)</label>
              <input
                placeholder="UPI ref #"
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value)}
              />
            </div>
          </div>
        )}

        <div className="field">
          <label>Notes (Optional)</label>
          <input
            placeholder="e.g. Morning batch, pending ₹500 on Friday"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className="row" style={{ padding: '4px 2px' }}>
          <span className="muted">Pending Balance</span>
          <strong className="tabular" style={{ color: dueAmount > 0 ? 'var(--crimson)' : 'var(--emerald)' }}>
            {formatCurrency(dueAmount, settings.currencySymbol)}
          </strong>
        </div>

        <div className="stack">
          <button className="btn btn-primary" onClick={() => submit(false)}>
            {editingMember ? 'Save Changes' : 'Save Member'}
          </button>
          {!editingMember && (
            <button className="btn btn-whatsapp" onClick={() => submit(true)}>
              <MessageCircle size={16} />
              Save &amp; Send Welcome on WhatsApp
            </button>
          )}
        </div>
      </div>
    </div>
  );
};


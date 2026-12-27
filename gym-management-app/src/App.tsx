import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Database,
  Download,
  Dumbbell,
  FileText,
  Home,
  Layers,
  MessageCircle,
  Phone,
  Plus,
  Receipt,
  Search,
  Settings as SettingsIcon,
  Store,
  Trash2,
  Upload,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { MemberDetailSheet } from './components/MemberDetailSheet';
import { MemberModal } from './components/MemberModal';
import { createDemoState, createInitialState, loadGymState, saveGymState } from './store';
import type { GymMember, GymPlan, GymState, PaymentMode, PaymentRecord } from './types';
import {
  addMonthsISO,
  buildReceiptMessage,
  callPhone,
  daysBetween,
  downloadTextFile,
  formatCurrency,
  formatDateShort,
  getMemberPendingDue,
  getMemberStatus,
  openWhatsApp,
  renderTemplate,
  todayISO,
} from './utils';

type Tab = 'home' | 'members' | 'payments' | 'settings';
type MemberFilter = 'all' | 'active' | 'expiring' | 'expired' | 'due';

export function App() {
  const [state, setState] = useState<GymState>(() => loadGymState());
  const [tab, setTab] = useState<Tab>('home');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<MemberFilter>('all');

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingMember, setEditingMember] = useState<GymMember | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [settingsSheet, setSettingsSheet] = useState<
    null | 'profile' | 'plans' | 'templates' | 'backup'
  >(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    saveGymState(state);
  }, [state]);

  const today = todayISO();
  const thisMonthPrefix = today.slice(0, 7);

  const stats = useMemo(() => {
    let active = 0;
    let expiring = 0;
    let expired = 0;
    let totalDue = 0;
    let checkedInToday = 0;

    for (const m of state.members) {
      const st = getMemberStatus(m, state.settings.expiringSoonDays);
      if (st === 'active' || st === 'expiring') active++;
      if (st === 'expiring') expiring++;
      if (st === 'expired') expired++;
      if (m.lastCheckIn === today) checkedInToday++;
      totalDue += getMemberPendingDue(m);
    }

    const todayCollection = state.payments
      .filter((p) => p.date === today)
      .reduce((sum, p) => sum + p.amount, 0);

    const monthCollection = state.payments
      .filter((p) => p.date.startsWith(thisMonthPrefix))
      .reduce((sum, p) => sum + p.amount, 0);

    return { active, expiring, expired, totalDue, checkedInToday, todayCollection, monthCollection };
  }, [state.members, state.payments, state.settings.expiringSoonDays, today, thisMonthPrefix]);

  const attentionList = useMemo(() => {
    return state.members
      .filter((m) => {
        const st = getMemberStatus(m, state.settings.expiringSoonDays);
        const due = getMemberPendingDue(m);
        return st === 'expiring' || st === 'expired' || due > 0;
      })
      .sort((a, b) => a.endDate.localeCompare(b.endDate));
  }, [state.members, state.settings.expiringSoonDays]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.members
      .filter((m) => {
        if (q && !m.name.toLowerCase().includes(q) && !m.phone.includes(q)) {
          return false;
        }
        const st = getMemberStatus(m, state.settings.expiringSoonDays);
        if (filter === 'active') return st === 'active' || st === 'expiring';
        if (filter === 'expiring') return st === 'expiring';
        if (filter === 'expired') return st === 'expired';
        if (filter === 'due') return getMemberPendingDue(m) > 0;
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [state.members, search, filter, state.settings.expiringSoonDays]);

  const selectedMember = useMemo(
    () => state.members.find((m) => m.id === selectedMemberId) || null,
    [state.members, selectedMemberId]
  );

  const handleSaveMember = (data: {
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
  }): GymMember => {
    if (data.id) {
      let updatedMember!: GymMember;
      setState((prev) => ({
        ...prev,
        members: prev.members.map((m) => {
          if (m.id !== data.id) return m;
          updatedMember = {
            ...m,
            id: data.phone,
            name: data.name,
            phone: data.phone,
            planId: data.plan.id,
            planName: data.plan.name,
            startDate: data.startDate,
            endDate: data.endDate,
            planFee: data.planFee,
            paidAmount: data.paidNow,
            notes: data.notes,
          };
          return updatedMember;
        }),
        payments: prev.payments.map((p) =>
          p.memberId === data.id
            ? { ...p, memberId: data.phone, memberName: data.name }
            : p
        ),
      }));
      if (selectedMemberId === data.id) {
        setSelectedMemberId(data.phone);
      }
      return updatedMember!;
    }

    const newMember: GymMember = {
      id: data.phone,
      name: data.name,
      phone: data.phone,
      planId: data.plan.id,
      planName: data.plan.name,
      startDate: data.startDate,
      endDate: data.endDate,
      planFee: data.planFee,
      paidAmount: data.paidNow,
      notes: data.notes,
      createdAt: todayISO(),
    };

    const newPayments: PaymentRecord[] = [];
    if (data.paidNow > 0 && data.paymentMode !== 'Unpaid') {
      newPayments.push({
        id: `PAY-${Date.now()}`,
        memberId: newMember.id,
        memberName: newMember.name,
        amount: data.paidNow,
        mode: data.paymentMode,
        date: todayISO(),
        note: `${data.plan.name} registration`,
        transactionId: data.transactionId || undefined,
      });
    }

    setState((prev) => ({
      ...prev,
      members: [newMember, ...prev.members],
      payments: [...newPayments, ...prev.payments],
    }));
    return newMember;
  };

  const handleCheckIn = (memberId: string) => {
    const todayStr = todayISO();
    setState((prev) => ({
      ...prev,
      members: prev.members.map((m) =>
        m.id === memberId && m.lastCheckIn !== todayStr
          ? { ...m, lastCheckIn: todayStr, checkInCount: (m.checkInCount || 0) + 1 }
          : m
      ),
    }));
  };

  const handleCollectDue = (
    memberId: string,
    amount: number,
    mode: PaymentMode,
    note?: string
  ): PaymentRecord | null => {
    const target = state.members.find((m) => m.id === memberId);
    if (!target) return null;
    const payment: PaymentRecord = {
      id: `PAY-${Date.now()}`,
      memberId: target.id,
      memberName: target.name,
      amount,
      mode,
      date: todayISO(),
      note: note || 'Due collected',
    };
    setState((prev) => ({
      ...prev,
      members: prev.members.map((m) =>
        m.id === memberId ? { ...m, paidAmount: m.paidAmount + amount } : m
      ),
      payments: [payment, ...prev.payments],
    }));
    return payment;
  };

  const handleRenew = (
    memberId: string,
    plan: GymPlan,
    paidNow: number,
    mode: PaymentMode
  ): PaymentRecord | null => {
    const target = state.members.find((m) => m.id === memberId);
    if (!target) return null;

    const baseStart = target.endDate >= todayISO() ? target.endDate : todayISO();
    const nextEnd = addMonthsISO(baseStart, plan.months);
    const existingDue = getMemberPendingDue(target);
    const totalFee = existingDue + plan.price;

    const payment: PaymentRecord | null =
      paidNow > 0 && mode !== 'Unpaid'
        ? {
            id: `PAY-${Date.now()}`,
            memberId: target.id,
            memberName: target.name,
            amount: paidNow,
            mode,
            date: todayISO(),
            note: `Renewed: ${plan.name}`,
          }
        : null;

    setState((prev) => ({
      ...prev,
      members: prev.members.map((m) =>
        m.id === memberId
          ? {
              ...m,
              planId: plan.id,
              planName: plan.name,
              startDate: baseStart,
              endDate: nextEnd,
              planFee: totalFee,
              paidAmount: paidNow,
            }
          : m
      ),
      payments: payment ? [payment, ...prev.payments] : prev.payments,
    }));
    return payment;
  };

  const handleDeleteMember = (memberId: string) => {
    setState((prev) => ({
      ...prev,
      members: prev.members.filter((m) => m.id !== memberId),
    }));
  };

  const exportPaymentsCSV = () => {
    const header = 'Date,Member ID,Member Name,Amount,Mode,Note,Transaction ID\n';
    const rows = state.payments
      .map((p) =>
        [
          p.date,
          p.memberId,
          `"${p.memberName.replace(/"/g, '""')}"`,
          p.amount,
          p.mode,
          `"${(p.note || '').replace(/"/g, '""')}"`,
          p.transactionId || '',
        ].join(',')
      )
      .join('\n');
    downloadTextFile(`gym-payments-${today}.csv`, header + rows, 'text/csv');
  };

  const exportBackupJSON = () => {
    downloadTextFile(
      `gympulse-backup-${today}.json`,
      JSON.stringify(state, null, 2),
      'application/json'
    );
  };

  const importBackupJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as GymState;
        if (Array.isArray(parsed.members) && Array.isArray(parsed.payments)) {
          setState(parsed);
          alert('Backup restored successfully!');
        } else {
          alert('Invalid backup file.');
        }
      } catch {
        alert('Could not parse backup JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const sym = state.settings.currencySymbol;

  return (
    <div className="app-shell">
      {/* Top Header */}
      <header className="top-bar">
        <div className="row" style={{ gap: 11 }}>
          <div className="brand-mark">
            <Dumbbell size={18} />
          </div>
          <div>
            <h1 className="top-bar-title">{state.settings.gymName}</h1>
            <div className="top-bar-sub tabular">
              {state.members.length} members · {formatDateShort(today)}
            </div>
          </div>
        </div>
        <button
          className="btn btn-primary btn-sm"
          onClick={() => {
            setEditingMember(null);
            setShowAddModal(true);
          }}
        >
          <Plus size={15} /> Add Member
        </button>
      </header>

      {/* HOME TAB */}
      {tab === 'home' && (
        <main key="home" className="content">
          {state.members.length === 0 ? (
            <div className="empty-state stack">
              <div className="brand-mark" style={{ margin: '0 auto', width: 48, height: 48 }}>
                <Dumbbell size={22} />
              </div>
              <strong style={{ color: 'var(--text)', fontSize: 16 }}>
                Welcome to GymPulse
              </strong>
              <span>
                Add your first gym member in 10 seconds, or load sample data to explore
                renewals, dues, and WhatsApp reminders.
              </span>
              <div className="stack" style={{ marginTop: 6 }}>
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    setEditingMember(null);
                    setShowAddModal(true);
                  }}
                >
                  <Plus size={16} /> Add First Member
                </button>
                <button
                  className="btn btn-secondary"
                  onClick={() => setState(createDemoState())}
                >
                  Load Demo Gym Data
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="kpi-grid">
                <div className="kpi-card" onClick={() => { setFilter('active'); setTab('members'); }}>
                  <div className="kpi-label">Active Members</div>
                  <div className="kpi-value" style={{ color: 'var(--emerald)' }}>{stats.active}</div>
                  <div className="kpi-sub tabular">{stats.checkedInToday} checked in today</div>
                </div>
                <div className="kpi-card" onClick={() => { setFilter('expiring'); setTab('members'); }}>
                  <div className="kpi-label">Expiring (≤{state.settings.expiringSoonDays}d)</div>
                  <div className="kpi-value" style={{ color: 'var(--amber)' }}>{stats.expiring}</div>
                  <div className="kpi-sub">{stats.expired} already expired</div>
                </div>
                <div className="kpi-card" onClick={() => setTab('payments')}>
                  <div className="kpi-label">This Month</div>
                  <div className="kpi-value">{formatCurrency(stats.monthCollection, sym)}</div>
                  <div className="kpi-sub tabular">Today: {formatCurrency(stats.todayCollection, sym)}</div>
                </div>
                <div className="kpi-card" onClick={() => { setFilter('due'); setTab('members'); }}>
                  <div className="kpi-label">Pending Dues</div>
                  <div className="kpi-value" style={{ color: stats.totalDue > 0 ? 'var(--crimson)' : 'var(--emerald)' }}>
                    {formatCurrency(stats.totalDue, sym)}
                  </div>
                  <div className="kpi-sub">Tap to collect</div>
                </div>
              </div>

              <div className="section-header">
                <h2 className="section-title">
                  <AlertTriangle size={13} style={{ verticalAlign: 'middle', marginRight: 5, color: 'var(--amber)' }} />
                  Needs Attention ({attentionList.length})
                </h2>
              </div>

              {attentionList.length === 0 ? (
                <div className="empty-state">
                  All caught up! No expiring plans or pending dues right now.
                </div>
              ) : (
                <div className="stack">
                  {attentionList.map((m) => {
                    const st = getMemberStatus(m, state.settings.expiringSoonDays);
                    const due = getMemberPendingDue(m);
                    const dLeft = daysBetween(today, m.endDate);
                    const template = due > 0 && st === 'active'
                      ? state.settings.dueTemplate
                      : state.settings.renewalTemplate;

                    return (
                      <div
                        key={m.id}
                        className="card card-interactive stack"
                        style={{ gap: 10 }}
                        onClick={() => setSelectedMemberId(m.id)}
                      >
                        <div className="row">
                          <div>
                            <strong>{m.name}</strong>
                            <div className="muted">
                              {m.planName} ·{' '}
                              {dLeft < 0
                                ? `Expired ${Math.abs(dLeft)}d ago`
                                : dLeft === 0
                                  ? 'Expires today'
                                  : `Expires in ${dLeft}d`}
                            </div>
                          </div>
                          <div className="row-wrap">
                            {due > 0 && (
                              <span className="badge badge-due">
                                Due {formatCurrency(due, sym)}
                              </span>
                            )}
                            <span className={`badge badge-${st}`}>
                              {st === 'expired' ? 'Expired' : st === 'expiring' ? 'Expiring' : 'Active'}
                            </span>
                          </div>
                        </div>
                        <div
                          className="row-wrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            className="btn btn-whatsapp btn-sm"
                            style={{ flex: 1 }}
                            onClick={() =>
                              openWhatsApp(
                                m.phone,
                                renderTemplate(template, m, state.settings),
                                state.settings.countryCode
                              )
                            }
                          >
                            <MessageCircle size={14} />
                            {due > 0 && st === 'active' ? 'WhatsApp Due' : 'WhatsApp Remind'}
                          </button>
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => callPhone(m.phone)}
                          >
                            <Phone size={14} /> Call
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </main>
      )}

      {/* MEMBERS TAB */}
      {tab === 'members' && (
        <main key="members" className="content">
          <div className="search-box">
            <Search size={16} color="var(--muted)" />
            <input
              placeholder="Search name or phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="chips">
            {(
              [
                ['all', `All (${state.members.length})`],
                ['active', `Active (${stats.active})`],
                ['expiring', `Expiring (${stats.expiring})`],
                ['expired', `Expired (${stats.expired})`],
                ['due', 'Pending Due'],
              ] as [MemberFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                className={`chip ${filter === key ? 'active' : ''}`}
                onClick={() => setFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>

          {filteredMembers.length === 0 ? (
            <div className="empty-state">No matching members found.</div>
          ) : (
            <div className="stack">
              {filteredMembers.map((m) => {
                const st = getMemberStatus(m, state.settings.expiringSoonDays);
                const due = getMemberPendingDue(m);
                const isInToday = m.lastCheckIn === today;
                return (
                  <div
                    key={m.id}
                    className="card card-interactive stack"
                    style={{ gap: 8 }}
                    onClick={() => setSelectedMemberId(m.id)}
                  >
                    <div className="row">
                      <div>
                        <strong>{m.name}</strong>
                        <div className="muted tabular">
                          {m.phone} · {m.planName} · Ends {formatDateShort(m.endDate)}
                        </div>
                      </div>
                      <span className={`badge badge-${st}`}>
                        {st === 'active' ? 'Active' : st === 'expiring' ? 'Expiring' : 'Expired'}
                      </span>
                    </div>
                    <div className="row" onClick={(e) => e.stopPropagation()}>
                      <div>
                        {due > 0 && (
                          <span className="badge badge-due">
                            Due: {formatCurrency(due, sym)}
                          </span>
                        )}
                      </div>
                      {st !== 'expired' && (
                        <button
                          className={`btn btn-sm ${isInToday ? 'btn-whatsapp' : 'btn-secondary'}`}
                          disabled={isInToday}
                          onClick={() => handleCheckIn(m.id)}
                        >
                          <CheckCircle2 size={13} />
                          {isInToday ? 'In Today' : 'Check In'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      )}

      {/* PAYMENTS TAB */}
      {tab === 'payments' && (
        <main key="payments" className="content">
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-label">Today</div>
              <div className="kpi-value" style={{ color: 'var(--emerald)' }}>
                {formatCurrency(stats.todayCollection, sym)}
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">This Month</div>
              <div className="kpi-value">{formatCurrency(stats.monthCollection, sym)}</div>
            </div>
          </div>

          <div className="section-header">
            <h2 className="section-title">Payment History ({state.payments.length})</h2>
            <button
              className="btn btn-secondary btn-sm"
              onClick={exportPaymentsCSV}
              disabled={state.payments.length === 0}
            >
              <Download size={14} /> Export CSV
            </button>
          </div>

          {state.payments.length === 0 ? (
            <div className="empty-state">No payments recorded yet.</div>
          ) : (
            <div className="stack">
              {state.payments.map((p) => {
                const member = state.members.find((m) => m.id === p.memberId);
                return (
                  <div key={p.id} className="card row">
                    <div>
                      <strong>{p.memberName}</strong>
                      <div className="muted tabular">
                        {formatDateShort(p.date)} · {p.note || 'Payment'}
                      </div>
                    </div>
                    <div className="row" style={{ gap: 10 }}>
                      <div style={{ textAlign: 'right' }}>
                        <strong className="tabular" style={{ color: 'var(--emerald)' }}>
                          +{formatCurrency(p.amount, sym)}
                        </strong>
                        <div>
                          <span className="badge badge-mode">{p.mode}</span>
                        </div>
                      </div>
                      <button
                        className="btn btn-whatsapp btn-sm"
                        title="Send Receipt on WhatsApp"
                        aria-label="Send Receipt on WhatsApp"
                        onClick={() =>
                          openWhatsApp(
                            member?.phone || p.memberId,
                            buildReceiptMessage(p, member, state.settings),
                            state.settings.countryCode
                          )
                        }
                      >
                        <Receipt size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      )}

      {/* SETTINGS TAB */}
      {tab === 'settings' && (
        <main key="settings" className="content">
          <div className="section-header">
            <h2 className="section-title">Configuration</h2>
          </div>

          <div className="settings-group">
            <button className="settings-row" onClick={() => setSettingsSheet('profile')}>
              <div className="row" style={{ gap: 12 }}>
                <div className="settings-icon">
                  <Store size={16} />
                </div>
                <div>
                  <div style={{ fontWeight: 600 }}>Gym Profile</div>
                  <div className="muted">
                    {state.settings.gymName} · {state.settings.ownerName} · {state.settings.expiringSoonDays}d alert
                  </div>
                </div>
              </div>
              <ChevronRight size={17} color="var(--muted)" />
            </button>

            <button className="settings-row" onClick={() => setSettingsSheet('plans')}>
              <div className="row" style={{ gap: 12 }}>
                <div className="settings-icon">
                  <Layers size={16} />
                </div>
                <div>
                  <div style={{ fontWeight: 600 }}>Membership Plans</div>
                  <div className="muted tabular">
                    {state.plans.length} plans configured
                  </div>
                </div>
              </div>
              <ChevronRight size={17} color="var(--muted)" />
            </button>

            <button className="settings-row" onClick={() => setSettingsSheet('templates')}>
              <div className="row" style={{ gap: 12 }}>
                <div className="settings-icon">
                  <FileText size={16} />
                </div>
                <div>
                  <div style={{ fontWeight: 600 }}>WhatsApp Templates</div>
                  <div className="muted">Welcome, Renewal &amp; Due messages</div>
                </div>
              </div>
              <ChevronRight size={17} color="var(--muted)" />
            </button>
          </div>

          <div className="section-header">
            <h2 className="section-title">Data &amp; Backup</h2>
          </div>

          <div className="settings-group">
            <button className="settings-row" onClick={() => setSettingsSheet('backup')}>
              <div className="row" style={{ gap: 12 }}>
                <div className="settings-icon">
                  <Database size={16} />
                </div>
                <div>
                  <div style={{ fontWeight: 600 }}>Backup, Restore &amp; Demo</div>
                  <div className="muted tabular">
                    {state.members.length} members · {state.payments.length} payments stored locally
                  </div>
                </div>
              </div>
              <ChevronRight size={17} color="var(--muted)" />
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={importBackupJSON}
          />
        </main>
      )}

      {/* Bottom Navigation */}
      <nav className="bottom-nav">
        <button className={`nav-btn ${tab === 'home' ? 'active' : ''}`} onClick={() => setTab('home')}>
          <Home size={20} />
          Home
        </button>
        <button
          className={`nav-btn ${tab === 'members' ? 'active' : ''}`}
          onClick={() => setTab('members')}
        >
          <Users size={20} />
          Members
        </button>
        <button
          className={`nav-btn ${tab === 'payments' ? 'active' : ''}`}
          onClick={() => setTab('payments')}
        >
          <Wallet size={20} />
          Payments
        </button>
        <button
          className={`nav-btn ${tab === 'settings' ? 'active' : ''}`}
          onClick={() => setTab('settings')}
        >
          <SettingsIcon size={20} />
          Settings
        </button>
      </nav>

      {/* Add / Edit Member Modal */}
      {showAddModal && (
        <MemberModal
          plans={state.plans}
          settings={state.settings}
          existingMembers={state.members}
          editingMember={editingMember}
          onClose={() => {
            setShowAddModal(false);
            setEditingMember(null);
          }}
          onSave={handleSaveMember}
        />
      )}

      {/* Member Detail Sheet */}
      {selectedMember && (
        <MemberDetailSheet
          member={selectedMember}
          plans={state.plans}
          settings={state.settings}
          onClose={() => setSelectedMemberId(null)}
          onEdit={(m) => {
            setEditingMember(m);
            setShowAddModal(true);
          }}
          onDelete={handleDeleteMember}
          onCheckIn={handleCheckIn}
          onCollectDue={handleCollectDue}
          onRenew={handleRenew}
        />
      )}

      {/* Settings Sub-Sheets */}
      {settingsSheet && (
        <div className="modal-backdrop" onClick={() => setSettingsSheet(null)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="row">
              <h3 style={{ margin: 0, fontSize: 17 }}>
                {settingsSheet === 'profile'
                  ? 'Gym Profile'
                  : settingsSheet === 'plans'
                    ? 'Membership Plans'
                    : settingsSheet === 'templates'
                      ? 'WhatsApp Templates'
                      : 'Backup & Data'}
              </h3>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setSettingsSheet(null)}
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            {settingsSheet === 'profile' && (
              <div className="stack">
                <div className="field">
                  <label>Gym Name</label>
                  <input
                    value={state.settings.gymName}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        settings: { ...prev.settings, gymName: e.target.value },
                      }))
                    }
                  />
                </div>
                <div className="grid-2">
                  <div className="field">
                    <label>Owner / Coach Name</label>
                    <input
                      value={state.settings.ownerName}
                      onChange={(e) =>
                        setState((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, ownerName: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="field">
                    <label>Expiring Alert (Days)</label>
                    <input
                      type="number"
                      value={state.settings.expiringSoonDays}
                      onChange={(e) =>
                        setState((prev) => ({
                          ...prev,
                          settings: {
                            ...prev.settings,
                            expiringSoonDays: Math.max(1, Number(e.target.value) || 7),
                          },
                        }))
                      }
                    />
                  </div>
                </div>
                <button className="btn btn-primary" onClick={() => setSettingsSheet(null)}>
                  Done
                </button>
              </div>
            )}

            {settingsSheet === 'plans' && (
              <div className="stack">
                {state.plans.map((p, idx) => (
                  <div key={p.id} className="recessed-well stack" style={{ gap: 8 }}>
                    <div className="row">
                      <span className="muted" style={{ fontWeight: 600 }}>
                        Plan {idx + 1}
                      </span>
                      {state.plans.length > 1 && (
                        <button
                          className="btn btn-danger btn-sm"
                          style={{ minHeight: 28, padding: '4px 8px' }}
                          onClick={() =>
                            setState((prev) => ({
                              ...prev,
                              plans: prev.plans.filter((_, i) => i !== idx),
                            }))
                          }
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                    <div className="grid-2">
                      <div className="field">
                        <label>Plan Name</label>
                        <input
                          value={p.name}
                          onChange={(e) =>
                            setState((prev) => ({
                              ...prev,
                              plans: prev.plans.map((item, i) =>
                                i === idx ? { ...item, name: e.target.value } : item
                              ),
                            }))
                          }
                        />
                      </div>
                      <div className="grid-2" style={{ gap: 8 }}>
                        <div className="field">
                          <label>Price ({sym})</label>
                          <input
                            type="number"
                            value={p.price}
                            onChange={(e) =>
                              setState((prev) => ({
                                ...prev,
                                plans: prev.plans.map((item, i) =>
                                  i === idx ? { ...item, price: Number(e.target.value) || 0 } : item
                                ),
                              }))
                            }
                          />
                        </div>
                        <div className="field">
                          <label>Months</label>
                          <input
                            type="number"
                            value={p.months}
                            onChange={(e) =>
                              setState((prev) => ({
                                ...prev,
                                plans: prev.plans.map((item, i) =>
                                  i === idx
                                    ? { ...item, months: Math.max(1, Number(e.target.value) || 1) }
                                    : item
                                ),
                              }))
                            }
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
                <button
                  className="btn btn-secondary"
                  onClick={() =>
                    setState((prev) => ({
                      ...prev,
                      plans: [
                        ...prev.plans,
                        { id: `plan_${Date.now()}`, name: 'New Plan', months: 1, price: 1000 },
                      ],
                    }))
                  }
                >
                  <Plus size={15} /> Add New Plan
                </button>
                <button className="btn btn-primary" onClick={() => setSettingsSheet(null)}>
                  Done
                </button>
              </div>
            )}

            {settingsSheet === 'templates' && (
              <div className="stack">
                <span className="muted">
                  Tags: {'{name}'}, {'{gym}'}, {'{owner}'}, {'{plan}'}, {'{endDate}'},{' '}
                  {'{expiryText}'}, {'{due}'}, {'{paid}'}
                </span>
                <div className="field">
                  <label>Welcome Message</label>
                  <textarea
                    rows={3}
                    value={state.settings.welcomeTemplate}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        settings: { ...prev.settings, welcomeTemplate: e.target.value },
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Renewal Reminder</label>
                  <textarea
                    rows={3}
                    value={state.settings.renewalTemplate}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        settings: { ...prev.settings, renewalTemplate: e.target.value },
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Pending Due Reminder</label>
                  <textarea
                    rows={3}
                    value={state.settings.dueTemplate}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        settings: { ...prev.settings, dueTemplate: e.target.value },
                      }))
                    }
                  />
                </div>
                <button className="btn btn-primary" onClick={() => setSettingsSheet(null)}>
                  Done
                </button>
              </div>
            )}

            {settingsSheet === 'backup' && (
              <div className="stack">
                <div className="grid-2">
                  <button className="btn btn-secondary" onClick={exportBackupJSON}>
                    <Download size={15} /> Backup JSON
                  </button>
                  <button
                    className="btn btn-secondary"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={15} /> Restore JSON
                  </button>
                </div>
                <button
                  className="btn btn-secondary"
                  onClick={() => {
                    if (window.confirm('Replace current data with sample demo members?')) {
                      setState(createDemoState());
                      setSettingsSheet(null);
                    }
                  }}
                >
                  Load Demo Data
                </button>
                <button
                  className="btn btn-danger"
                  onClick={() => {
                    if (window.confirm('Clear all members and payments?')) {
                      setState(createInitialState());
                      setSettingsSheet(null);
                    }
                  }}
                >
                  Reset All Data
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;

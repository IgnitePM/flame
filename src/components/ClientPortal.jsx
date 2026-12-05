import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { orderTodosForDisplay } from '../utils/todoListOrder.js';
import {
  clientHasEnabledRetainers,
  clientHasActiveAnalyticsRetainer,
  getEnabledRetainerCategoryEntries,
  getEnabledRetainerCategoryNames,
} from '../utils/retainerCategories.js';
import { computeRetainerDaysLeft } from '../utils/retainerCategoryStats.js';
import { resolveExpenseEquivalentHours } from '../utils/billingEngine.js';
import {
  db,
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  doc,
  setDoc,
} from '../firebase.js';
import RetainerCategoryStats from './RetainerCategoryStats.jsx';
import ClientMessagesPanel from './ClientMessagesPanel.jsx';
import ClientReviewsPanel from './ClientReviewsPanel.jsx';
import PortalTaskApprovalsPanel from './PortalTaskApprovalsPanel.jsx';
import ClientPortalFilesPanel from './ClientPortalFilesPanel.jsx';
import PortalTaskRequestForm from './PortalTaskRequestForm.jsx';
import PortalCompanyProfilePanel from './PortalCompanyProfilePanel.jsx';
import ClientPortalToolsPanel from './ClientPortalToolsPanel.jsx';
import CompanyWorkspace from '../brand/CompanyWorkspace.jsx';
import IgniteWordmark from './IgniteWordmark.jsx';
import ClientPortalAnalyticsPanel from './ClientPortalAnalyticsPanel.jsx';
import ClientPortalFeedbackModal from './ClientPortalFeedbackModal.jsx';
import PortalClientTodoItem from './PortalClientTodoItem.jsx';
import PortalAccountMenu from './PortalAccountMenu.jsx';
import PortalMyProfileModal from './PortalMyProfileModal.jsx';
import ClientPortalAnnouncements from './ClientPortalAnnouncements.jsx';
import PortalQuickBooksPanel from './PortalQuickBooksPanel.jsx';
import MobileNavDrawer, { MobileNavItem } from './mobile/MobileNavDrawer.jsx';
import { DEFAULT_STRATEGY_BOOKING_URL } from '../utils/strategySessionBooking.js';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  ListChecks,
  Plus,
  FolderGit2,
  LogOut,
  MessageSquare,
  ClipboardCheck,
  LayoutDashboard,
  FolderOpen,
  Receipt,
  Building2,
  Calendar,
  ExternalLink,
  Wrench,
  BarChart3,
  MessageSquareWarning,
  MoreHorizontal,
} from 'lucide-react';

const STRATEGY_BOOKING_URL = DEFAULT_STRATEGY_BOOKING_URL;

/** Portal sections reachable via `?tab=` (email CTAs + shareable links). */
const PORTAL_TAB_IDS = new Set([
  'dashboard',
  'messages',
  'approvals',
  'files',
  'billing',
  'company',
  'analytics',
  'tools',
]);

function normalizePortalTab(raw) {
  const tab = String(raw || '')
    .trim()
    .toLowerCase();
  if (!tab) return null;
  // Tasks live on Home; accept legacy / email aliases.
  if (tab === 'tasks' || tab === 'home' || tab === 'task') return 'dashboard';
  if (tab === 'message') return 'messages';
  if (tab === 'approval' || tab === 'reviews') return 'approvals';
  if (!PORTAL_TAB_IDS.has(tab)) return null;
  return tab;
}

function portalMessageReadDocId(clientId, email) {
  const c = String(clientId || '').trim();
  const e = String(email || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9@._+-]+/g, '_')
    .slice(0, 120);
  return `${c}__${e || 'unknown'}`;
}

function isStaffAuthoredMessage(m) {
  if (!m) return false;
  if (m.authorType === 'staff') return true;
  if (m.authorType === 'client') return false;
  const email = String(m.authorEmail || '').toLowerCase();
  return email.endsWith('@ignitepm.com');
}

const IDLE_NOTE_MARKERS = [
  '[Clock stopped automatically: session was idle — Ignite PM]',
  '[Clock stopped automatically: session was idle — Ignite PM server]',
];

/** Strip idle auto-stop boilerplate from portal-facing task notes. */
function portalSafeTaskNotes(task) {
  let raw = String(task?.notes || '');
  for (const marker of IDLE_NOTE_MARKERS) {
    raw = raw.split(marker).join('');
  }
  // Catch older / paraphrased idle wording.
  raw = raw
    .replace(/\[?\s*Clock(?:ed)?\s+stopped[^\]]*idle[^\]]*\]?/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (task?.autoStoppedReason === 'idle_timeout' && !raw) return '';
  return raw;
}

const ClientPortal = ({
  clientProfile,
  portalOffset,
  setPortalOffset,
  taskLogs,
  expenses,
  projects,
  addons,
  getBillingPeriod,
  getGlobalRetainerStats,
  formatTime,
  getTaskDuration,
  getTodoStateForCycle,
  todoCategoryKey,
  setAddonModal,
  setProjectModal,
  updateProject,
  logAudit,
  logClientActivity,
  setUser,
  signOut,
  auth,
  user,
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [portalSection, setPortalSection] = useState(
    () => normalizePortalTab(searchParams.get('tab')) || 'dashboard',
  );
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [portalUserProfile, setPortalUserProfile] = useState(null);
  const [portalProfileReady, setPortalProfileReady] = useState(false);
  const profilePromptedRef = useRef(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [latestStaffMessageAt, setLatestStaffMessageAt] = useState(0);
  const [messagesQueryReady, setMessagesQueryReady] = useState(false);
  const [messagesLastReadAt, setMessagesLastReadAt] = useState(0);
  const [messagesReadReady, setMessagesReadReady] = useState(false);
  const [needsReadSeed, setNeedsReadSeed] = useState(false);
  const [focusTodoItemId, setFocusTodoItemId] = useState('');
  const [focusTodoCategoryKey, setFocusTodoCategoryKey] = useState('');

  const portalEmail = String(
    user?.email || auth?.currentUser?.email || '',
  )
    .trim()
    .toLowerCase();

  useEffect(() => {
    if (!portalEmail) {
      setPortalUserProfile(null);
      setPortalProfileReady(false);
      return undefined;
    }
    setPortalProfileReady(false);
    const unsub = onSnapshot(
      doc(db, 'portalInvites', portalEmail),
      (snap) => {
        setPortalUserProfile(snap.exists() ? { id: snap.id, ...snap.data() } : null);
        setPortalProfileReady(true);
      },
      () => {
        setPortalUserProfile(null);
        setPortalProfileReady(true);
      },
    );
    return () => unsub();
  }, [portalEmail]);

  useEffect(() => {
    if (!portalEmail || !portalProfileReady || profilePromptedRef.current) return;
    const named = String(
      portalUserProfile?.displayName ||
        portalUserProfile?.name ||
        user?.displayName ||
        '',
    ).trim();
    if (named) return;
    profilePromptedRef.current = true;
    setProfileOpen(true);
  }, [
    portalEmail,
    portalProfileReady,
    portalUserProfile,
    user?.displayName,
  ]);

  const portalDisplayName =
    String(
      portalUserProfile?.displayName ||
        portalUserProfile?.name ||
        user?.displayName ||
        '',
    ).trim() || portalEmail;

  const hasNewMessages =
    messagesReadReady &&
    !needsReadSeed &&
    latestStaffMessageAt > 0 &&
    latestStaffMessageAt > (Number(messagesLastReadAt) || 0);

  useEffect(() => {
    const clientId = clientProfile?.id;
    if (!clientId || clientId === 'demo') {
      setLatestStaffMessageAt(0);
      setMessagesQueryReady(true);
      return undefined;
    }
    setMessagesQueryReady(false);
    const q = query(
      collection(db, 'clientMessages'),
      where('clientId', '==', clientId),
      orderBy('createdAt', 'desc'),
      limit(40),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        let latest = 0;
        snap.docs.forEach((d) => {
          const row = d.data() || {};
          if (!isStaffAuthoredMessage(row)) return;
          const t = Number(row.createdAt || 0);
          if (t > latest) latest = t;
        });
        setLatestStaffMessageAt(latest);
        setMessagesQueryReady(true);
      },
      () => {
        setLatestStaffMessageAt(0);
        setMessagesQueryReady(true);
      },
    );
    return () => unsub();
  }, [clientProfile?.id]);

  useEffect(() => {
    const clientId = clientProfile?.id;
    if (!clientId || clientId === 'demo' || !portalEmail) {
      setMessagesLastReadAt(0);
      setNeedsReadSeed(false);
      setMessagesReadReady(true);
      return undefined;
    }
    setMessagesReadReady(false);
    const readId = portalMessageReadDocId(clientId, portalEmail);
    const unsub = onSnapshot(
      doc(db, 'clientPortalMessageReads', readId),
      (snap) => {
        if (!snap.exists()) {
          setMessagesLastReadAt(0);
          setNeedsReadSeed(true);
          setMessagesReadReady(true);
          return;
        }
        const t = Number(snap.data()?.lastReadAt || 0);
        setMessagesLastReadAt(t);
        setNeedsReadSeed(false);
        setMessagesReadReady(true);
      },
      () => {
        setMessagesLastReadAt(0);
        setNeedsReadSeed(false);
        setMessagesReadReady(true);
      },
    );
    return () => unsub();
  }, [clientProfile?.id, portalEmail]);

  // First visit: catch up silently so the existing thread doesn't flash "New".
  useEffect(() => {
    const clientId = clientProfile?.id;
    if (!needsReadSeed || !messagesQueryReady || !clientId || !portalEmail) return;
    const seed = Math.max(Number(latestStaffMessageAt) || 0, 1);
    setMessagesLastReadAt(seed);
    setNeedsReadSeed(false);
    setDoc(
      doc(db, 'clientPortalMessageReads', portalMessageReadDocId(clientId, portalEmail)),
      {
        clientId,
        email: portalEmail,
        lastReadAt: seed,
        updatedAt: Date.now(),
      },
      { merge: true },
    ).catch((err) => console.warn('[ClientPortal] seed messages read failed', err));
  }, [
    needsReadSeed,
    messagesQueryReady,
    latestStaffMessageAt,
    clientProfile?.id,
    portalEmail,
  ]);

  const markMessagesRead = async () => {
    const clientId = clientProfile?.id;
    if (!clientId || clientId === 'demo' || !portalEmail) return;
    const now = Date.now();
    // Optimistic clear so the badge disappears immediately on click.
    setMessagesLastReadAt((prev) => Math.max(prev, now, latestStaffMessageAt));
    setNeedsReadSeed(false);
    try {
      await setDoc(
        doc(db, 'clientPortalMessageReads', portalMessageReadDocId(clientId, portalEmail)),
        {
          clientId,
          email: portalEmail,
          lastReadAt: Math.max(now, latestStaffMessageAt),
          updatedAt: now,
        },
        { merge: true },
      );
    } catch (err) {
      console.warn('[ClientPortal] mark messages read failed', err);
    }
  };

  useEffect(() => {
    if (portalSection !== 'messages') return undefined;
    if (!latestStaffMessageAt) return undefined;
    if (latestStaffMessageAt <= (Number(messagesLastReadAt) || 0)) return undefined;
    markMessagesRead();
    return undefined;
    // Intentionally depend on section + latest message so viewing clears new arrivals.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portalSection, latestStaffMessageAt]);

  useEffect(() => {
    if (portalSection === 'analytics' && !clientHasActiveAnalyticsRetainer(clientProfile)) {
      setPortalSection('dashboard');
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete('tab');
          return next;
        },
        { replace: true },
      );
    }
  }, [portalSection, clientProfile, setSearchParams]);

  // Honor `?tab=` from email CTAs and in-app links.
  useEffect(() => {
    const fromUrl = normalizePortalTab(searchParams.get('tab'));
    if (!fromUrl || fromUrl === portalSection) return;
    if (fromUrl === 'analytics' && !clientHasActiveAnalyticsRetainer(clientProfile)) {
      return;
    }
    setPortalSection(fromUrl);
  }, [searchParams, clientProfile, portalSection]);

  // Deep-link task Notes from mention emails: ?tab=dashboard&itemId=&categoryKey=
  useEffect(() => {
    const itemId = String(searchParams.get('itemId') || '').trim();
    const categoryKey = String(searchParams.get('categoryKey') || '').trim();
    const cycleStartRaw = searchParams.get('cycleStart');
    if (!itemId || !clientProfile?.id) return;

    setFocusTodoItemId(itemId);
    setFocusTodoCategoryKey(categoryKey);
    setPortalSection('dashboard');

    const billingDay = clientProfile.billingDay || 1;
    const cycles = clientProfile.todoCycles || {};
    let matchedOffset = null;

    if (cycleStartRaw != null && cycleStartRaw !== '') {
      const targetStart = Number(cycleStartRaw);
      if (Number.isFinite(targetStart)) {
        for (let o = 0; o >= -36; o -= 1) {
          const p = getBillingPeriod(billingDay, o);
          if (p.start === targetStart) {
            matchedOffset = o;
            break;
          }
        }
      }
    }

    if (matchedOffset == null) {
      for (let o = 0; o >= -36; o -= 1) {
        const p = getBillingPeriod(billingDay, o);
        const cycleData = cycles[String(p.start)] || {};
        const keys = categoryKey
          ? [categoryKey]
          : Object.keys(cycleData);
        const found = keys.some((k) =>
          (Array.isArray(cycleData[k]?.items) ? cycleData[k].items : []).some(
            (it) => it?.id === itemId,
          ),
        );
        if (found) {
          matchedOffset = o;
          break;
        }
      }
    }

    if (matchedOffset != null && typeof setPortalOffset === 'function') {
      setPortalOffset(matchedOffset);
    }

    // Clear deep-link params so refresh doesn't keep re-jumping.
    const next = new URLSearchParams(searchParams);
    next.delete('itemId');
    next.delete('categoryKey');
    next.delete('cycleStart');
    if (!next.get('tab')) next.set('tab', 'dashboard');
    setSearchParams(next, { replace: true });
  }, [
    searchParams,
    clientProfile,
    getBillingPeriod,
    setPortalOffset,
    setSearchParams,
  ]);

  const minPortalOffset = (() => {
    if (!clientProfile.clientStartDate) return -1e9;
    let o = 0;
    for (let i = 0; i < 1200; i++) {
      const p = getBillingPeriod(clientProfile.billingDay || 1, o - 1);
      if (p.end < clientProfile.clientStartDate) return o;
      o--;
    }
    return o;
  })();
  const effectivePortalOffset = Math.max(portalOffset, minPortalOffset);
  const period = getBillingPeriod(clientProfile.billingDay || 1, effectivePortalOffset);
  const mStart = period.start;
  const mEnd = period.end;

  // Match by clientId when stamped (rename-safe); legacy rows by name.
  const belongsToClient = (row) =>
    row.clientId ? row.clientId === clientProfile.id : row.clientName === clientProfile.name;
  const cTasks = taskLogs.filter(
    (t) =>
      belongsToClient(t) &&
      t.clockInTime >= mStart &&
      t.clockInTime <= mEnd,
  );
  const cExps = expenses.filter(
    (e) =>
      belongsToClient(e) &&
      e.date >= mStart &&
      e.date <= mEnd,
  );
  const retainerTasksThisCycle = cTasks.filter((t) => !t.projectId);
  const projectTasksThisCycle = cTasks.filter((t) => t.projectId);
  const retainerExpsThisCycle = cExps.filter((e) => !e.projectId);
  const projectExpsThisCycle = cExps.filter((e) => e.projectId);
  const cProjects = projects.filter((p) => p.clientId === clientProfile.id);

  const todoState =
    getTodoStateForCycle && todoCategoryKey
      ? getTodoStateForCycle(clientProfile, mStart) || {}
      : {};
  const labelForTodoCategoryKey = (key) => {
    const hit = getEnabledRetainerCategoryNames(clientProfile).find(
      (cat) => todoCategoryKey(cat) === key,
    );
    if (hit) return hit;
    if (key === todoCategoryKey('General / Unclassified')) {
      return 'General / Unclassified (legacy)';
    }
    return key;
  };
  const hasTodosForCycle = Object.values(todoState).some(
    (cat) => (cat?.items || []).length > 0,
  );

  // Requests still in flight; once active they live in Custom Projects below
  // (previously 'active' projects showed in both sections).
  const pendingRequests = cProjects.filter((p) =>
    ['requested', 'estimate_sent', 'approved'].includes(p.status),
  );
  const projectDisplayTitle = (p) =>
    String(p?.title || '').trim() ||
    String(p?.category || '').trim() ||
    'Custom project';
  // Include completed (closed) projects across retainer cycles — they stay on the client.
  const visibleProjects = cProjects
    .filter((p) => !['requested', 'estimate_sent'].includes(p.status))
    .slice()
    .sort((a, b) => {
      const rank = (p) => (p.status === 'closed' ? 2 : p.status === 'active' ? 0 : 1);
      const d = rank(a) - rank(b);
      if (d !== 0) return d;
      return Number(b.createdAt || 0) - Number(a.createdAt || 0);
    });

  const stats = getGlobalRetainerStats(clientProfile, mStart, mEnd, {
    taskLogs,
    expenses,
    addons,
    getTaskDuration,
  });

  const analyticsEnabled = clientHasActiveAnalyticsRetainer(clientProfile);
  const primaryTabs = [
    { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
    { id: 'approvals', label: 'Approvals', icon: ClipboardCheck },
    { id: 'files', label: 'Files', icon: FolderOpen },
  ];
  const moreTabs = [
    { id: 'billing', label: 'Billing', icon: Receipt },
    { id: 'company', label: 'Company', icon: Building2 },
    {
      id: 'analytics',
      label: 'Analytics',
      icon: BarChart3,
      disabled: !analyticsEnabled,
      disabledTitle: 'Available with an active SEO, Email, Social, or Ads retainer',
    },
    { id: 'tools', label: 'Tools', icon: Wrench },
  ];
  const allPortalTabs = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    ...moreTabs,
    { id: 'messages', label: 'Messages', icon: MessageSquare },
    { id: 'approvals', label: 'Approvals', icon: ClipboardCheck },
    { id: 'files', label: 'Files', icon: FolderOpen },
  ];
  const moreSectionActive = moreTabs.some((t) => t.id === portalSection);

  const goPortalSection = (id) => {
    const tab = allPortalTabs.find((t) => t.id === id);
    if (tab?.disabled) return;
    setPortalSection(id);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (id === 'dashboard') next.delete('tab');
        else next.set('tab', id);
        return next;
      },
      { replace: true },
    );
    if (id === 'messages') markMessagesRead();
    setMoreOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <nav className="bg-[#0b0d12] border-b border-white/5 sticky top-0 z-40 shadow-sm flex justify-between items-center px-4 sm:px-8 py-3 safe-pt">
        <a href="?" className="flex items-center gap-3 min-w-0" aria-label="Ignite client portal home">
          <IgniteWordmark tone="light" size="md" suffix="Client Portal" />
        </a>
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <PortalAccountMenu
            client={clientProfile}
            userEmail={portalEmail}
            userName={portalDisplayName}
            onOpenFeedback={() => setFeedbackOpen(true)}
            onOpenProfile={() => setProfileOpen(true)}
            onOpenCompany={() => {
              setPortalSection('company');
              setMoreOpen(false);
            }}
            onSignOut={() => {
              setUser(null);
              signOut(auth);
            }}
          />
        </div>
      </nav>

      {/* Desktop / tablet section chips */}
      <div className="hidden md:block bg-white border-b border-slate-100 px-4 sm:px-8">
        <div className="max-w-5xl mx-auto flex gap-2 overflow-x-auto py-2">
          {allPortalTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              disabled={!!tab.disabled}
              title={tab.disabled ? tab.disabledTitle : undefined}
              onClick={() => goPortalSection(tab.id)}
              className={`relative shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                tab.disabled
                  ? 'bg-slate-50 text-slate-300 cursor-not-allowed opacity-60'
                  : portalSection === tab.id
                    ? 'bg-[#fd7414] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
              }`}
            >
              <tab.icon className="w-3.5 h-3.5" />
              {tab.label}
              {tab.id === 'messages' && hasNewMessages ? (
                <span className="absolute -top-1.5 -right-1.5 z-10 rounded-full bg-rose-500 text-white text-[8px] font-black uppercase tracking-wider px-1.5 py-0.5 shadow-sm ring-2 ring-white leading-none">
                  New
                </span>
              ) : null}
            </button>
          ))}
        </div>
      </div>

      <main className="max-w-5xl mx-auto p-4 sm:p-6 pb-28 md:pb-24 space-y-6 sm:space-y-8 animate-in fade-in duration-500">
        {portalSection === 'messages' ? (
          <ClientMessagesPanel
            client={clientProfile}
            mode="portal"
            userEmail={user?.email || auth?.currentUser?.email || ''}
            userName={portalDisplayName}
            onOpenTaskNotes={(ctx) => {
              const itemId = String(ctx?.itemId || '').trim();
              const categoryKey = String(ctx?.categoryKey || '').trim();
              if (!itemId) return;
              const params = new URLSearchParams();
              params.set('tab', 'dashboard');
              params.set('itemId', itemId);
              if (categoryKey) params.set('categoryKey', categoryKey);
              if (
                ctx?.cycleStart != null &&
                Number.isFinite(Number(ctx.cycleStart))
              ) {
                params.set('cycleStart', String(ctx.cycleStart));
              }
              setSearchParams(params);
            }}
          />
        ) : null}

        {portalSection === 'approvals' ? (
          <div className="space-y-8">
            <PortalTaskApprovalsPanel
              client={clientProfile}
              todoState={todoState}
              cycleStart={mStart}
              labelForCategoryKey={labelForTodoCategoryKey}
            />
            <ClientReviewsPanel client={clientProfile} mode="portal" />
          </div>
        ) : null}

        {portalSection === 'files' ? (
          <ClientPortalFilesPanel client={clientProfile} />
        ) : null}

        {portalSection === 'billing' ? (
          <PortalQuickBooksPanel client={clientProfile} />
        ) : null}

        {portalSection === 'company' ? (
          <CompanyWorkspace
            client={clientProfile}
            user={user || auth?.currentUser || null}
            mode="portal"
            profile={<PortalCompanyProfilePanel client={clientProfile} />}
          />
        ) : null}

        {portalSection === 'tools' ? (
          <ClientPortalToolsPanel
            client={clientProfile}
            user={user || auth?.currentUser || null}
          />
        ) : null}

        {portalSection === 'analytics' &&
        clientHasActiveAnalyticsRetainer(clientProfile) ? (
          <ClientPortalAnalyticsPanel
            client={clientProfile}
            dateFromMs={mStart}
            dateToMs={mEnd}
          />
        ) : null}

        {portalSection === 'dashboard' ? (
        <>
        <ClientPortalAnnouncements
          clientId={clientProfile?.id}
          portalEmail={portalEmail}
        />

        <div className="ignite-glow text-white p-6 sm:p-8 rounded-[32px] shadow-sm flex flex-col sm:flex-row sm:items-end justify-between gap-5 overflow-hidden">
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-widest text-[#fd7414] mb-2">
              {clientProfile?.name || 'Your workspace'}
            </p>
            <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
              {(() => {
                const first = String(portalDisplayName || '').trim().split(/\s+/)[0];
                return first && !first.includes('@') ? `Welcome back, ${first}.` : 'Welcome back.';
              })()}
            </h2>
            <p className="text-slate-300 text-sm font-medium mt-2 max-w-xl">
              Here&apos;s what&apos;s happening this month. Want to talk strategy? Book a review with
              Ignite and pick a time that works for you.
            </p>
          </div>
          <a
            href={STRATEGY_BOOKING_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 inline-flex items-center justify-center gap-2 bg-[#fd7414] hover:bg-[#e8680f] text-white px-6 py-4 rounded-2xl text-xs font-black uppercase tracking-widest transition-colors"
          >
            <Calendar className="w-3.5 h-3.5" />
            Book a strategy review
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h2 className="text-3xl font-black text-slate-900">Dashboard</h2>
            <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] mt-1">
              Retainer & Activity Tracking
            </p>
          </div>

          <div className="flex items-center gap-2 sm:gap-4 bg-white border border-slate-200 p-2 rounded-2xl shadow-sm w-full sm:w-auto">
            <button
              onClick={() => {
                setPortalOffset((prev) => {
                  const next = prev - 1;
                  if (clientProfile.clientStartDate) {
                    const p = getBillingPeriod(clientProfile.billingDay || 1, next);
                    if (p.end < clientProfile.clientStartDate) return prev;
                  }
                  return next;
                });
              }}
              disabled={effectivePortalOffset <= minPortalOffset}
              className={`touch-target p-2 rounded-xl transition-colors shrink-0 ${
                effectivePortalOffset <= minPortalOffset
                  ? 'opacity-30 cursor-not-allowed'
                  : 'hover:bg-slate-100'
              }`}
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="text-sm font-bold text-slate-700 flex-1 min-w-0 text-center px-1">
              {new Date(mStart).toLocaleDateString()} -{' '}
              {new Date(mEnd).toLocaleDateString()}
              {portalOffset === 0 && computeRetainerDaysLeft(mEnd) != null && (
                <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 mt-0.5">
                  {computeRetainerDaysLeft(mEnd)} day
                  {computeRetainerDaysLeft(mEnd) === 1 ? '' : 's'} left
                </div>
              )}
            </div>
            <button
              onClick={() => setPortalOffset((prev) => prev + 1)}
              disabled={portalOffset >= 0}
              className={`p-2 rounded-xl transition-colors ${
                portalOffset >= 0
                  ? 'opacity-30'
                  : 'hover:bg-slate-100'
              }`}
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="bg-white p-4 sm:p-8 rounded-2xl sm:rounded-[40px] shadow-sm border border-slate-100 space-y-8">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <h3 className="font-black text-xl text-slate-900">
              Retainer usage (hour lines)
            </h3>
            <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
              <button
                onClick={() => setAddonModal(clientProfile)}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2"
              >
                <Plus className="w-3 h-3 shrink-0" /> Purchase Additional Hours
              </button>
              <button
                onClick={() => setProjectModal(clientProfile)}
                className="bg-black hover:bg-slate-800 text-white px-4 py-2 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2"
              >
                <FolderGit2 className="w-3 h-3 shrink-0" /> Request Custom Project Quote
              </button>
            </div>
          </div>

          {!stats ? (
            <p className="text-slate-400 italic">
              No retainers configured for your account.
            </p>
          ) : (
            <>
              {clientHasEnabledRetainers(clientProfile) && (
                  <div>
                    <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4">
                      Retainer Categories
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                      {getEnabledRetainerCategoryEntries(clientProfile).map(
                        ([cat, base]) => (
                          <div
                            key={cat}
                            className="rounded-2xl border border-slate-200 bg-slate-50 p-4 h-full flex flex-col"
                          >
                            <div className="text-sm font-black text-slate-800 mb-2">
                              {cat}
                            </div>
                            <RetainerCategoryStats
                              client={clientProfile}
                              categoryName={cat}
                              catStats={stats?.perCategory?.[cat]}
                              baseFallback={Number(base) || 0}
                              cycleStart={mStart}
                              cycleEnd={mEnd}
                              variant="detailed"
                              showDaysLeft={portalOffset === 0}
                            />
                          </div>
                        ),
                      )}
                    </div>
                  </div>
                )}
            </>
          )}
        </div>

        {pendingRequests.length > 0 && (
          <div className="bg-white p-4 sm:p-8 rounded-2xl sm:rounded-[40px] shadow-sm border border-slate-100 space-y-6">
            <h3 className="font-black text-xl text-slate-900 mb-2">
              Project Requests
            </h3>
            <div className="space-y-4">
              {pendingRequests.map((p) => (
                <div
                  key={p.id}
                  className="p-6 rounded-3xl border border-slate-100 bg-slate-50"
                >
                  <div className="flex flex-col sm:flex-row justify-between gap-3">
                    <div>
                      <div className="font-black text-slate-800 text-lg">
                        {p.category || p.title || 'Project'}
                      </div>
                      {(p.requestDescription || p.description) && (
                        <div className="text-sm text-slate-500 font-medium italic mt-1">
                          &quot;{p.requestDescription || p.description}&quot;
                        </div>
                      )}
                      <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-3">
                        Status: {p.status}
                      </div>
                      <div className="text-[10px] text-slate-400 font-bold mt-2 space-y-1">
                        <div>
                          Requested:{' '}
                          {p.createdAt
                            ? new Date(p.createdAt).toLocaleDateString()
                            : '—'}
                        </div>
                        <div>
                          Estimate:{' '}
                          {p.estimate?.sentAt
                            ? new Date(p.estimate.sentAt).toLocaleDateString()
                            : '—'}
                        </div>
                        <div>
                          Started:{' '}
                          {p.startedAt
                            ? new Date(p.startedAt).toLocaleDateString()
                            : '—'}
                        </div>
                      </div>
                    </div>

                    {p.status === 'estimate_sent' && p.estimate && (
                      <div className="bg-white border border-slate-200 rounded-2xl p-4 w-full sm:w-auto sm:min-w-[200px]">
                        <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                          Estimate
                        </div>
                        <div className="text-sm font-black text-slate-800">
                          {Number(p.estimate.hours || 0).toFixed(1)} hours
                        </div>
                        <div className="text-sm font-black text-[#fd7414]">
                          ${Number(p.estimate.cost || 0).toFixed(2)}
                        </div>
                        {p.estimate.notes && (
                          <div className="text-xs text-slate-500 font-medium mt-2 italic">
                            &quot;{p.estimate.notes}&quot;
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {p.status === 'estimate_sent' && (
                    <div className="flex flex-col sm:flex-row gap-3 mt-5">
                      <button
                        onClick={() =>
                          updateProject(p.id, {
                            status: 'approved',
                            clientDecision: {
                              approved: true,
                              decidedAt: Date.now(),
                            },
                            notificationState: {
                              ...(p.notificationState || {}),
                              clientNeedsDecision: false,
                              adminNeedsReview: false,
                              adminApproved: true,
                            },
                          }).then(() => {
                            logAudit?.({
                              type: 'estimate_approved',
                              entityType: 'project',
                              entityId: p.id,
                              clientId: clientProfile.id,
                              cycleStart: mStart,
                            });
                            logClientActivity?.({
                              clientId: clientProfile.id,
                              clientName: clientProfile.name || '',
                              type: 'estimate_decision',
                              title: `Estimate approved: ${p.title || 'Untitled'}`,
                              body: `${Number(p.estimate?.hours || 0).toFixed(1)}h / $${Number(p.estimate?.cost || 0).toFixed(2)}`,
                              source: 'system',
                              meta: {
                                projectId: p.id,
                                decision: 'approved',
                              },
                            });
                          })
                        }
                        className="flex-1 bg-black hover:bg-slate-800 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all"
                      >
                        Approve Estimate
                      </button>
                      <button
                        onClick={() =>
                          updateProject(p.id, {
                            status: 'rejected',
                            clientDecision: {
                              approved: false,
                              decidedAt: Date.now(),
                            },
                            notificationState: {
                              ...(p.notificationState || {}),
                              clientNeedsDecision: false,
                            },
                          }).then(() => {
                            logAudit?.({
                              type: 'estimate_rejected',
                              entityType: 'project',
                              entityId: p.id,
                              clientId: clientProfile.id,
                              cycleStart: mStart,
                            });
                            logClientActivity?.({
                              clientId: clientProfile.id,
                              clientName: clientProfile.name || '',
                              type: 'estimate_decision',
                              title: `Estimate rejected: ${p.title || 'Untitled'}`,
                              body: `${Number(p.estimate?.hours || 0).toFixed(1)}h / $${Number(p.estimate?.cost || 0).toFixed(2)}`,
                              source: 'system',
                              meta: {
                                projectId: p.id,
                                decision: 'rejected',
                              },
                            });
                          })
                        }
                        className="flex-1 bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {visibleProjects.length > 0 && (
          <div className="bg-white p-4 sm:p-8 rounded-2xl sm:rounded-[40px] shadow-sm border border-slate-100 space-y-6">
            <h3 className="font-black text-xl text-slate-900 mb-2">
              Custom Projects
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visibleProjects.map((p) => {
                const pTasks = taskLogs.filter((t) => t.projectId === p.id);
                const pHours =
                  pTasks.reduce(
                    (a, b) => a + getTaskDuration(b),
                    0,
                  ) / 3600000;
                return (
                  <div
                    key={p.id}
                    className="bg-slate-50 p-6 rounded-3xl border border-slate-100"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <h4 className="font-black text-slate-800 text-lg">
                        {projectDisplayTitle(p)}
                      </h4>
                      <span
                        className={`text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-full ${
                          p.status === 'active'
                            ? 'bg-emerald-100 text-emerald-600'
                            : p.status === 'closed'
                            ? 'bg-slate-800 text-white'
                            : 'bg-orange-100 text-orange-600'
                        }`}
                      >
                        {p.status === 'closed' ? 'Completed' : p.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 font-medium mb-4 italic line-clamp-2">
                      &quot;{String(p.description || '')}&quot;
                    </p>
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                      <Clock className="w-3 h-3" />{' '}
                      {pHours.toFixed(2)}h tracked
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {getTodoStateForCycle && todoCategoryKey && (
          <div className="bg-white p-4 sm:p-8 rounded-2xl sm:rounded-[40px] shadow-sm border border-slate-100 space-y-6">
            <div className="flex items-center gap-3">
              <ListChecks className="w-6 h-6 text-[#fd7414]" />
              <div>
                <h3 className="font-black text-xl text-slate-900">
                  Tasks this billing cycle
                </h3>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                  Request work or track shared tasks · Ignite sets hour estimates for planning
                </p>
              </div>
            </div>
            {(() => {
              const openEstimateSum = Object.values(todoState).reduce((sum, cat) => {
                for (const item of cat?.items || []) {
                  if (item?.done) continue;
                  if (item?.requestStatus === 'rejected') continue;
                  if (item?.requestStatus === 'pending') continue;
                  sum += Number(item?.estimatedHours || 0);
                  for (const sub of item?.subtasks || []) {
                    if (sub?.done) continue;
                    sum += Number(sub?.estimatedHours || 0);
                  }
                }
                return sum;
              }, 0);
              const remaining = Math.max(
                0,
                Number(stats?.adjustedAllotted || 0) - Number(stats?.currentUsed || 0),
              );
              return openEstimateSum > 0 || remaining ? (
                <div className="rounded-2xl bg-slate-50 border border-slate-100 px-4 py-3 text-xs font-bold text-slate-600 flex flex-wrap gap-4">
                  <span>
                    Open task estimates:{' '}
                    <span className="text-slate-900 font-black">
                      {openEstimateSum.toFixed(1)}h
                    </span>
                  </span>
                  {Number.isFinite(remaining) ? (
                    <span>
                      Retainer remaining:{' '}
                      <span className="text-slate-900 font-black">
                        {remaining.toFixed(1)}h
                      </span>
                    </span>
                  ) : null}
                </div>
              ) : null;
            })()}
            <PortalTaskRequestForm
              client={clientProfile}
              categories={getEnabledRetainerCategoryNames(clientProfile)}
              todoCategoryKey={todoCategoryKey}
            />
            {!hasTodosForCycle ? (
              <p className="text-slate-400 italic text-sm">
                No tasks listed for this cycle yet.
              </p>
            ) : (
              <div className="space-y-6">
                {Object.entries(todoState).map(([catKey, catTodo]) => {
                  const items = orderTodosForDisplay(catTodo?.items || []).filter(
                    (item) => item.requestStatus !== 'rejected',
                  );
                  if (!items.length) return null;
                  const closed = !!catTodo?.closed;
                  return (
                    <div
                      key={catKey}
                      className="rounded-2xl border border-slate-100 bg-slate-50/80 p-5 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <h4 className="text-xs font-black text-slate-500 uppercase tracking-widest">
                          {labelForTodoCategoryKey(catKey)}
                        </h4>
                        {closed && (
                          <span className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                            Closed for cycle
                          </span>
                        )}
                      </div>
                      <ul className="space-y-3">
                        {items.map((item) => (
                          <PortalClientTodoItem
                            key={item.id}
                            item={item}
                            client={clientProfile}
                            cycleStart={mStart}
                            categoryKey={catKey}
                            user={user}
                            highlighted={
                              !!focusTodoItemId &&
                              focusTodoItemId === item.id &&
                              (!focusTodoCategoryKey ||
                                focusTodoCategoryKey === catKey)
                            }
                            forceNotesOpen={
                              !!focusTodoItemId &&
                              focusTodoItemId === item.id &&
                              (!focusTodoCategoryKey ||
                                focusTodoCategoryKey === catKey)
                            }
                          />
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="bg-white p-4 sm:p-8 rounded-2xl sm:rounded-[40px] shadow-sm border border-slate-100 space-y-6">
          <h3 className="font-black text-xl text-slate-900 mb-2">
            Activity — retainer (this cycle)
          </h3>
          {retainerTasksThisCycle.length === 0 &&
          retainerExpsThisCycle.length === 0 ? (
            <p className="text-slate-400 italic text-sm">
              No retainer time or expenses in this period.
            </p>
          ) : (
            <div className="space-y-4">
              {retainerTasksThisCycle.map((t) => (
                <div
                  key={t.id}
                  className="p-5 bg-slate-50 rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-l-4 border-[#fd7414]/40"
                >
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-black text-slate-800">
                        {t.projectName || 'Retainer'}
                      </span>
                      <span className="text-[10px] text-slate-400 font-bold">
                        {new Date(t.clockInTime).toLocaleDateString()}
                      </span>
                    </div>
                    {portalSafeTaskNotes(t) ? (
                      <p className="text-sm text-slate-500 font-medium">
                        &quot;{portalSafeTaskNotes(t)}&quot;
                      </p>
                    ) : null}
                  </div>
                  <div className="font-black text-[#fd7414] shrink-0 font-mono">
                    {formatTime(getTaskDuration(t))}
                  </div>
                </div>
              ))}
              {retainerExpsThisCycle.map((e) => (
                <div
                  key={e.id}
                  className="p-5 bg-slate-50 rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-l-4 border-blue-400"
                >
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-black text-slate-800">
                        {e.category || 'Expense'}
                      </span>
                      <span className="text-[10px] text-slate-400 font-bold">
                        {new Date(e.date).toLocaleDateString()}
                      </span>
                    </div>
                    {e.description && (
                      <p className="text-sm text-slate-500 font-medium">
                        &quot;{e.description}&quot;
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <div className="font-black text-blue-500">
                      ${Number(e.finalCost || 0).toFixed(2)}
                    </div>
                    <div className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">
                      {resolveExpenseEquivalentHours(clientProfile, e).toFixed(2)} hrs deducted
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white p-4 sm:p-8 rounded-2xl sm:rounded-[40px] shadow-sm border border-slate-100 space-y-6">
          <h3 className="font-black text-xl text-slate-900 mb-2">
            Activity — custom projects (this cycle)
          </h3>
          {projectTasksThisCycle.length === 0 &&
          projectExpsThisCycle.length === 0 ? (
            <p className="text-slate-400 italic text-sm">
              No project time or expenses logged in this period.
            </p>
          ) : (
            <div className="space-y-4">
              {projectTasksThisCycle.map((t) => {
                const pTitle =
                  cProjects.find((p) => p.id === t.projectId)?.title ||
                  'Project';
                return (
                  <div
                    key={t.id}
                    className="p-5 bg-slate-50 rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-l-4 border-violet-400"
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-black text-slate-800">
                          {pTitle}
                        </span>
                        <span className="text-[10px] text-slate-400 font-bold">
                          {new Date(t.clockInTime).toLocaleDateString()}
                        </span>
                      </div>
                      {portalSafeTaskNotes(t) ? (
                        <p className="text-sm text-slate-500 font-medium">
                          &quot;{portalSafeTaskNotes(t)}&quot;
                        </p>
                      ) : null}
                    </div>
                    <div className="font-black text-[#fd7414] shrink-0 font-mono">
                      {formatTime(getTaskDuration(t))}
                    </div>
                  </div>
                );
              })}
              {projectExpsThisCycle.map((e) => {
                const pTitle =
                  cProjects.find((p) => p.id === e.projectId)?.title ||
                  'Project';
                return (
                  <div
                    key={e.id}
                    className="p-5 bg-slate-50 rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-l-4 border-violet-500"
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-black text-slate-800">
                          {pTitle}
                        </span>
                        <span className="text-[10px] text-slate-400 font-bold">
                          {new Date(e.date).toLocaleDateString()}
                        </span>
                      </div>
                      {e.description && (
                        <p className="text-sm text-slate-500 font-medium">
                          &quot;{e.description}&quot;
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="font-black text-blue-500">
                        ${Number(e.finalCost || 0).toFixed(2)}
                      </div>
                      <div className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">
                        {resolveExpenseEquivalentHours(clientProfile, e).toFixed(2)} hrs deducted
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        </>
        ) : null}
      </main>

      {/* Mobile bottom tabs */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md portal-bottom-tabs safe-px">
        <div className="mx-auto max-w-5xl grid grid-cols-5 gap-0.5 px-1 pt-1">
          {primaryTabs.map((tab) => {
            const active = portalSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => goPortalSection(tab.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[52px] rounded-xl text-[9px] font-black uppercase tracking-wider ${
                  active ? 'text-[#fd7414]' : 'text-slate-400'
                }`}
              >
                <tab.icon className={`w-5 h-5 ${active ? 'text-[#fd7414]' : ''}`} />
                <span>{tab.label}</span>
                {tab.id === 'messages' && hasNewMessages ? (
                  <span className="absolute top-1 right-[18%] h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
                ) : null}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[52px] rounded-xl text-[9px] font-black uppercase tracking-wider ${
              moreSectionActive || moreOpen ? 'text-[#fd7414]' : 'text-slate-400'
            }`}
          >
            <MoreHorizontal className="w-5 h-5" />
            <span>More</span>
          </button>
        </div>
      </nav>

      <MobileNavDrawer
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="More"
        side="bottom"
      >
        {moreTabs.map((tab) => (
          <MobileNavItem
            key={tab.id}
            label={tab.label}
            icon={tab.icon}
            active={portalSection === tab.id}
            disabled={!!tab.disabled}
            onClick={() => goPortalSection(tab.id)}
          />
        ))}
        <MobileNavItem
          label="Feedback"
          icon={MessageSquareWarning}
          onClick={() => {
            setMoreOpen(false);
            setFeedbackOpen(true);
          }}
        />
        <MobileNavItem
          label="Sign out"
          icon={LogOut}
          danger
          onClick={() => {
            setMoreOpen(false);
            setUser(null);
            signOut(auth);
          }}
        />
      </MobileNavDrawer>

      {feedbackOpen ? (
        <ClientPortalFeedbackModal
          client={clientProfile}
          userEmail={portalEmail}
          userName={portalDisplayName}
          portalSection={portalSection}
          onClose={() => setFeedbackOpen(false)}
        />
      ) : null}
      <PortalMyProfileModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        initialProfile={portalUserProfile || { displayName: user?.displayName }}
        onSaved={() => setProfileOpen(false)}
      />
    </div>
  );
};

export default ClientPortal;


import IgniteWordmark from './components/IgniteWordmark.jsx';
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  Clock,
  User,
  Download,
  Mail,
  Play,
  Square,
  History,
  Shield,
  CheckCircle2,
  Briefcase,
  Plus,
  Trash2,
  List,
  Lock,
  FileText,
  RotateCw,
  Edit3,
  AlertCircle,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  Calendar,
  Filter,
  LogOut,
  Save,
  X,
  Search,
  FileDown,
  ArrowRight,
  Activity,
  Coffee,
  Pause,
  Users,
  Settings,
  DollarSign,
  FolderGit2,
  ShoppingCart,
  CheckSquare,
  MessageSquare,
  Sparkles,
  Menu,
  Monitor,
  ListChecks,
  Building2,
  Inbox,
} from 'lucide-react';
import MobileNavDrawer, { MobileNavItem } from './components/mobile/MobileNavDrawer.jsx';
import MobileSafeModal from './components/mobile/MobileSafeModal.jsx';
import {
  auth,
  db,
  storage,
  storageRef,
  uploadBytes,
  getDownloadURL,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  collection,
  query,
  where,
  writeBatch,
  onSnapshot,
  addDoc,
  setDoc,
  updateDoc,
  doc,
  getDoc,
  deleteDoc,
  deleteField,
  runTransaction,
} from './firebase';
import {
  computeGlobalRetainerStats,
  getBillingPeriod,
  getTaskDuration,
  getLiveShiftIdSet,
  formatTime,
} from './utils/billingEngine.js';
import {
  getTasksForShift,
  getUnassignedTasks,
} from './utils/shiftTaskAssociation.js';
import {
  buildNotificationDoc,
  collectMentionNotificationsFromText,
  collectTodoChangeNotifications,
  NOTIFICATION_TYPES,
} from './utils/notifications.js';
import { buildAiSummaryPayload } from './utils/aiSummaryPayload.js';
import { buildSalesAiPayload } from './utils/salesAiPayload.js';
import { escapeHtml as esc } from './utils/escapeHtml.js';
import { authedFetch } from './utils/authedFetch.js';
import { collectStaffEmails, staffDisplayName } from './utils/staffDirectory.js';
import ClientPortal from './components/ClientPortal.jsx';
import EmployeeKiosk from './components/EmployeeKiosk.jsx';
import AdminDashboard from './components/AdminDashboard.jsx';
import DurationSlider from './components/DurationSlider.jsx';
import MentionTextarea from './components/MentionTextarea.jsx';
import { getTaskDurationHours, getTaskEmployeeName } from './utils/taskLogDisplay.js';
import {
  buildPerplexityExpenseDescription,
  computePerplexityExpenseAmounts,
} from './utils/perplexityCredits.js';
import { getFxToCad, fetchLiveFxToCad } from './utils/fxToCad.js';
import { buildTeamAccessMergeForTodoAssignees } from './utils/teamClientAccess.js';
import { portalUserEmailsForClient } from './utils/clientAssignees.js';
import { isClientActiveForWork } from './utils/clientActiveForWork.js';
import {
  findActiveTaskForSelection,
  liveDurationForTask,
} from './utils/kioskWorkspaces.js';
import {
  normalizePortalEmail,
  normalizePortalEmailList,
  portalInviteStatusLabel,
  validatePortalEmailsExclusive,
} from './utils/portalAccess.js';
import { buildClientActivityDoc } from './utils/clientActivity.js';
import { normalizeClientConnectionFields } from './utils/clientConnections.js';
import { normalizeCompanyProfileFields } from './utils/clientCompanyProfile.js';
import {
  EMAIL_MARKETING_PROVIDERS,
  normalizeEmailMarketingProvider,
} from './utils/emailMarketingProvider.js';
import ClientEnrichPreviewModal from './components/ClientEnrichPreviewModal.jsx';
import GlobalEmailsHub from './components/GlobalEmailsHub.jsx';
import GlobalMessagesHub from './components/GlobalMessagesHub.jsx';
import PortalAnnouncementsPanel from './components/PortalAnnouncementsPanel.jsx';
import PortalSetPasswordPage from './components/PortalSetPasswordPage.jsx';
import IdleFailsafeGuard from './components/IdleFailsafeGuard.jsx';
import QuickBooksCustomerField from './components/QuickBooksCustomerField.jsx';
import {
  filterClientsForTeamMember,
  teamMemberCanViewClient,
} from './utils/teamClientAccess.js';
import {
  ensureRecurringSkipOnCategory,
  maintainCurrentCycleTodos,
  markPrimaryTodoDoneAcrossCycles,
  subtasksVisibleForCompletion,
  materializeCycleTodoFromPrev,
  mergeOpenItemsFromPrevCycle,
  propagateSubtasksAcrossCycles,
  reconcileRecurringTodoInstances,
  recurringAnchorKey,
  removeRecurringSeriesFromAllCycles,
  removeSubtaskFromCycles,
  removeTodoItemFromAllCycles,
  upsertRecurringSeriesTemplate,
} from './utils/recurringTodoMaterialize.js';
import { syncTaskCommentsAcrossCycles } from './utils/taskComments.js';
import {
  getSubtasks,
  parentTodoDoneBlockReason,
} from './utils/todoSubtasks.js';
import {
  addAttachmentToItem,
  buildDriveDocumentRecord,
  getProjectAttachments,
  getTodoAttachments,
  MAX_PROJECT_ATTACHMENTS,
  MAX_TODO_ATTACHMENTS,
  newContactId,
  normalizeClientContacts,
  normalizePrimaryContact,
  removeDocumentFromTodoCycles,
} from './utils/clientDocuments.js';
import {
  getEnabledRetainerCategoryNames,
  isRetainerCategoryEnabled,
  normalizeRetainerCategoryEnabled,
  carryoverCategoryKey,
  buildRetainerCategoryStartDates,
  allotmentForCycle,
  scheduleRetainerAllotmentChanges,
} from './utils/retainerCategories.js';

import {
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';

const DEFAULT_PROJECT_CATEGORIES = [
  'SEO',
  'Email Marketing',
  'Social Media',
  'Content Creation',
  'Web Development',
  'Consulting',
  'Social Ad Budget',
];

const IgniteLogo = ({ className }) => (
  <img
    src="/logo.png"
    alt="Ignite PM"
    className={className}
  />
);

const KioskRouteView = (props) => <EmployeeKiosk {...props} />;

/** Same dark zinc remaps as kiosk (`index.css` :is(..., [data-ignite-theme="dark"])) */
const StaffThemeShell = ({ children }) => (
  <div data-ignite-theme="dark" className="w-full">
    {children}
  </div>
);

/** Legacy client deep-links → canonical /clients/:id */
function RedirectStaffAdminClientToClients() {
  const { clientId } = useParams();
  const [searchParams] = useSearchParams();
  const qs = searchParams.toString();
  return (
    <Navigate
      to={`/clients/${clientId}${qs ? `?${qs}` : ''}`}
      replace
    />
  );
}

/** @deprecated Prefer RedirectStaffAdminClientToClients */
function RedirectKioskAdminClientToWorkspace() {
  return <RedirectStaffAdminClientToClients />;
}

function RedirectStaffWorkspaceClientToAdmin() {
  return <RedirectStaffAdminClientToClients />;
}

// Use `custom_projects` (not `projects`) for ?tab= to avoid clashes with routers/proxies treating "projects" specially.
const CLIENT_PAGE_TABS = [
  'summary',
  'company',
  'emails',
  'messages',
  'approvals',
  'files',
  'cycle_activity',
  'tasks',
  'custom_projects',
  'timesheets',
];

/** `<input type="datetime-local">` uses local wall time — never use `toISOString().slice(0,16)` (that is UTC). */
function formatMsForDatetimeLocal(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n)) return '';
  const d = new Date(n);
  if (Number.isNaN(d.getTime())) return '';
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Parse `YYYY-MM-DDTHH:mm` from datetime-local as local civil time → epoch ms. */
function parseDatetimeLocalToMs(s) {
  if (s == null || typeof s !== 'string') return NaN;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(s.trim());
  if (!m) return NaN;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const day = Number(m[3]);
  const h = Number(m[4]);
  const min = Number(m[5]);
  const sec = m[6] != null ? Number(m[6]) : 0;
  const d = new Date(y, mo, day, h, min, sec, 0);
  return d.getTime();
}

/** Round hours to the nearest minute (1/60 h). */
function roundHoursToMinute(hours) {
  const n = Number(hours);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.round(n * 60) / 60;
}

function emptyManualTaskValues(overrides = {}) {
  return {
    clientName: '',
    billingTarget: '',
    date: '',
    endDate: '',
    hours: '',
    minutes: '',
    notes: '',
    employeeName: '',
    parsedExpense: 0,
    shiftId: null,
    userId: 'manual',
    editDurationHours: 1,
    ...overrides,
  };
}

const AdminDashboardRouteView = ({
  adminDashboardProps,
  navigate,
  lockedTab = null,
}) => {
  const params = useParams();
  const clientId = params?.clientId || null;
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const normalizedTab =
    rawTab === 'projects' ? 'custom_projects' : rawTab;
  const clientPageTab =
    clientId && CLIENT_PAGE_TABS.includes(normalizedTab)
      ? normalizedTab
      : 'summary';
  const clientUrlCycle = clientId ? searchParams.get('cycle') : null;

  const mergeClientSearchParams = useCallback(
    (patch) => {
      if (!clientId) return;
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (patch.tab !== undefined) {
            if (patch.tab === 'summary') next.delete('tab');
            else next.set('tab', patch.tab);
          }
          if (patch.cycle !== undefined) {
            if (patch.cycle == null || patch.cycle === '') next.delete('cycle');
            else next.set('cycle', String(patch.cycle));
          }
          return next;
        },
        { replace: true },
      );
    },
    [clientId, setSearchParams],
  );

  const setClientPageTab = (tab) => mergeClientSearchParams({ tab });

  return (
    <AdminDashboard
      {...adminDashboardProps}
      lockedTab={lockedTab}
      clientId={clientId}
      clientPageTab={clientId ? clientPageTab : null}
      setClientPageTab={setClientPageTab}
      clientUrlCycle={clientUrlCycle}
      mergeClientSearchParams={mergeClientSearchParams}
      navigateToClient={(id) => navigate(`/clients/${id}`)}
      navigateToClientsList={() => navigate('/clients')}
    />
  );
};

export default function App() {
  // import.meta.env.DEV is statically replaced with false in production builds,
  // so the demo sign-in paths below are tree-shaken out of the shipped bundle
  // and cannot be re-enabled by an env var alone.
  const ENABLE_DEMOS =
    import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEMOS === 'true';
  const [user, setUser] = useState(null);
  const [view, setView] = useState('employee'); 
  const [timesheets, setTimesheets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Auth Form States
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [liveDuration, setLiveDuration] = useState(0);
  const [liveTaskDuration, setLiveTaskDuration] = useState(0);

  const [clients, setClients] = useState([]);
  const clientsRef = useRef([]);
  const [taskLogs, setTaskLogs] = useState([]);
  const [taskTypes, setTaskTypes] = useState([]);
  /** Own admins/{emailLower} doc — collection queries fail for kiosk/billing (Firestore rules). */
  const [myAdminDoc, setMyAdminDoc] = useState(null);
  /** Email key ('' when signed out) whose admins doc snapshot has loaded. */
  const [adminDocLoadedFor, setAdminDocLoadedFor] = useState(null);
  /** Email key whose admins doc the server confirmed does not exist. */
  const [adminDocMissingFor, setAdminDocMissingFor] = useState(null);
  const adminDocReady =
    adminDocLoadedFor === String(user?.email || '').trim().toLowerCase();
  /** Portal users: wait for the clientEmails query (and optional sync) before Access Denied. */
  const [portalClientsReady, setPortalClientsReady] = useState(false);
  const [adminUsersFromCollection, setAdminUsersFromCollection] = useState([]);
  const [inboxNotifications, setInboxNotifications] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [projects, setProjects] = useState([]);
  const [addons, setAddons] = useState([]);
  const [userTodos, setUserTodos] = useState([]);
  const [salesLeads, setSalesLeads] = useState([]);
  const [salesDeals, setSalesDeals] = useState([]);
  const [salesPipeline, setSalesPipeline] = useState(null);
  
  const [adminTab, setAdminTab] = useState('timesheets'); 
  const [searchQuery, setSearchQuery] = useState('');
  const [clientFilter, setClientFilter] = useState('');
  const [dateFilterType, setDateFilterType] = useState('week'); 
  const [customDateRange, setCustomDateRange] = useState({ start: '', end: '' });

  const location = useLocation();
  const navigate = useNavigate();

  // Keep legacy `view` state in sync with URL routes.
  useEffect(() => {
    // Don't fight client portal, which is role-driven and not yet routed.
    if (view === 'client_portal') return;
    const path = location.pathname || '/';
    if (
      path.startsWith('/admin') ||
      path.startsWith('/workspace') ||
      path.startsWith('/tasks') ||
      path.startsWith('/clients') ||
      path.startsWith('/sales')
    ) {
      if (view !== 'admin') setView('admin');
      if (path.startsWith('/tasks')) setAdminTab('tasks_global');
      else if (path.startsWith('/clients')) setAdminTab('clients');
      else if (path.startsWith('/sales')) setAdminTab('sales');
      else if (
        path === '/admin' ||
        path === '/workspace' ||
        path.startsWith('/admin/') ||
        path.startsWith('/workspace/')
      ) {
        // Admin/Workspace shell: keep current admin-only tab, or default.
        setAdminTab((prev) => {
          const adminOnly = [
            'timesheets',
            'billing',
            'payroll',
            'tasks',
            'users',
          ];
          return adminOnly.includes(prev) ? prev : 'timesheets';
        });
      }
      return;
    }
    if (path.startsWith('/kiosk') || path === '/') {
      if (view !== 'employee') setView('employee');
      return;
    }
  }, [location.pathname]);
  
  const [newClientName, setNewClientName] = useState('');
  const [newTaskType, setNewTaskType] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [expandedShifts, setExpandedShifts] = useState({});
  const [expandedClients, setExpandedClients] = useState({});
  
  // Modals
  const [editingItem, setEditingItem] = useState(null); 
  const [editValues, setEditValues] = useState({});
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [archiveConfirm, setArchiveConfirm] = useState(null);
  const [editingClient, setEditingClient] = useState(null);

  // Load whether email ESP API keys are saved (never load raw keys into UI state).
  useEffect(() => {
    const clientId = editingClient?.id;
    if (!clientId) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'clientIntegrationSecrets', clientId));
        if (cancelled) return;
        const data = snap.data() || {};
        const hasMailchimpKey = Boolean(String(data.mailchimpApiKey || '').trim());
        const hasGhlToken = Boolean(
          String(data.ghlPrivateApiToken || data.goHighLevelApiToken || '').trim(),
        );
        setEditingClient((prev) =>
          prev && prev.id === clientId
            ? {
                ...prev,
                mailchimpApiKeyConfigured: hasMailchimpKey,
                mailchimpApiKeyDraft: prev.mailchimpApiKeyDraft || '',
                mailchimpApiKeyClear: false,
                ghlPrivateApiTokenConfigured: hasGhlToken,
                ghlPrivateApiTokenDraft: prev.ghlPrivateApiTokenDraft || '',
                ghlPrivateApiTokenClear: false,
              }
            : prev,
        );
      } catch {
        /* ignore — staff without access still see blank field */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [editingClient?.id]);
  const [clientEnrichBusy, setClientEnrichBusy] = useState(false);
  const [clientEnrichPreview, setClientEnrichPreview] = useState(null);
  const [portalInvitesByEmail, setPortalInvitesByEmail] = useState({});
  const [portalInviteBusyEmail, setPortalInviteBusyEmail] = useState('');
  const [clientLogoUploading, setClientLogoUploading] = useState(false);
  const [expenseModal, setExpenseModal] = useState(null);
  const [expenseValues, setExpenseValues] = useState({
    billingTarget: '',
    description: '',
    amount: '',
    perplexityCredits: '',
    inputMode: 'amount',
    date: '',
    currency: 'CAD',
    applyMarkup: true,
    recurrenceMode: 'none',
  });
  const [manualTaskModal, setManualTaskModal] = useState(false);
  const [manualTaskValues, setManualTaskValues] = useState(() =>
    emptyManualTaskValues(),
  );
  const [addonModal, setAddonModal] = useState(null); 
  const [addonValues, setAddonValues] = useState({
    hours: '',
    notes: '',
    category: '',
    cycleTarget: 'current',
  });
  const [projectModal, setProjectModal] = useState(null); 
  const [projectValues, setProjectValues] = useState({
    clientId: '',
    clientName: '',
    title: '',
    description: '',
    category: '',
    requestDescription: '',
    estimatedBudget: '',
    estimatedHours: '',
    deadline: '',
  });
  const [projectBudgetOverride, setProjectBudgetOverride] = useState(false);
  const [projectSubmitting, setProjectSubmitting] = useState(false);
  const [projectSubmitError, setProjectSubmitError] = useState('');

  // Employee Form states
  const [selectedClient, setSelectedClient] = useState('');
  const [staffMobileNavOpen, setStaffMobileNavOpen] = useState(false);
  const [selectedBillingTarget, setSelectedBillingTarget] = useState('');
  const [kioskAutostartPending, setKioskAutostartPending] = useState(false);
  const kioskAutostartSearchProcessedRef = useRef('');
  const kioskAutostartClockInAttemptedRef = useRef(false);
  const taskStartInFlightRef = useRef(false);
  const recurringExpenseSyncInProgressRef = useRef(false);
  const recurringTodoReconcileInFlightRef = useRef(false);
  const policyWritePendingRef = useRef({});
  const policyWriteTimerRef = useRef(null);
  const [activeTaskNotesById, setActiveTaskNotesById] = useState({});
  const [liveTaskDurationsById, setLiveTaskDurationsById] = useState({});

  const idleShutdownRef = useRef({
    activeTasks: [],
    activeShift: null,
    activeTaskNotesById: {},
  });
  const idleAutoClockOutLockRef = useRef(false);
  const [idleClockOutNotice, setIdleClockOutNotice] = useState(null);
  const seenIdleNoticeShiftIdsRef = useRef(new Set());

  // Client Portal State
  const [portalOffset, setPortalOffset] = useState(0);
  // Admin-only: preview the client portal as a specific client.
  const [portalPreviewClientId, setPortalPreviewClientId] = useState(null);
  // Slack notification settings (settings/notifications, read by Cloud Functions).
  const [notifySettings, setNotifySettings] = useState({});
  // Live FX → CAD (settings/fxRates); fallback constants until first refresh.
  const [fxRatesDoc, setFxRatesDoc] = useState(null);
  const POLICY_DEFAULTS = {
    requireClockOutNote: false,
    idleReminderMinutes: 0,
    // Idle failsafe defaults ON: prompt after 2 hours of no activity.
    idleFailsafeMinutes: 120,
    // Give enough time to notice the prompt (was too easy to miss at 2m).
    idleFailsafeConfirmSeconds: 300,
    // Payroll (Wagepoint) export settings.
    payrollFrequency: 'biweekly',
    payrollAnchorDate: '',
  };
  const [policy, setPolicy] = useState(() => {
    try {
      const raw = localStorage.getItem('ignite_policy');
      if (!raw) return POLICY_DEFAULTS;
      const parsed = JSON.parse(raw);
      return typeof parsed === 'object' && parsed
        ? { ...POLICY_DEFAULTS, ...parsed }
        : POLICY_DEFAULTS;
    } catch {
      return POLICY_DEFAULTS;
    }
  });

  const updatePolicy = (updates) => {
    setPolicy((prev) => {
      const next = { ...prev, ...updates };
      try {
        localStorage.setItem('ignite_policy', JSON.stringify(next));
      } catch {
        // Ignore localStorage failures in restricted environments.
      }
      return next;
    });
    // Policy must reach every kiosk device, not just this browser. Debounce
    // the write so typing in a settings field doesn't fire one per keystroke.
    policyWritePendingRef.current = { ...policyWritePendingRef.current, ...updates };
    if (policyWriteTimerRef.current) clearTimeout(policyWriteTimerRef.current);
    policyWriteTimerRef.current = setTimeout(() => {
      const pending = policyWritePendingRef.current;
      policyWritePendingRef.current = {};
      policyWriteTimerRef.current = null;
      setDoc(doc(db, 'settings', 'policy'), pending, { merge: true }).catch(
        () => {},
      );
    }, 600);
  };

  const computeNextRecurringExpenseDate = (currentDateMs, recurrence) => {
    const base = new Date(Number(currentDateMs || 0));
    if (Number.isNaN(base.getTime()) || !recurrence?.type) return null;
    const type = String(recurrence.type);
    if (type === 'monthly_fixed_day') {
      const day = Number(recurrence.dayOfMonth || 0);
      if (!day) return null;
      const y = base.getFullYear();
      const m = base.getMonth() + 1;
      const lastDay = new Date(y, m + 1, 0).getDate();
      const clamped = Math.min(Math.max(day, 1), lastDay);
      return new Date(y, m, clamped, 12, 0, 0, 0).getTime();
    }
    if (type === 'annual_fixed') {
      const month = Number(recurrence.month);
      const day = Number(recurrence.day);
      if (!Number.isFinite(month) || month < 0 || month > 11 || !day) return null;
      const y = base.getFullYear() + 1;
      const lastDay = new Date(y, month + 1, 0).getDate();
      const clamped = Math.min(Math.max(day, 1), lastDay);
      return new Date(y, month, clamped, 12, 0, 0, 0).getTime();
    }
    return null;
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Staff (anyone with an admins/{email} doc) subscribe to the full workspace
  // dataset. Client portal users get narrow, per-client queries instead so
  // other clients' data never reaches their browser (see effects below).
  useEffect(() => {
    if (!user || !adminDocReady) return;
    const isDemoStaff = ENABLE_DEMOS && user.uid === 'demo-user-123';
    if (!myAdminDoc && !isDemoStaff) return;

    // Rolling history window: carryover math only needs the previous billing
    // cycle, so ~18 months covers all billing views while keeping listener
    // size/cost bounded as data grows. Older docs stay in Firestore.
    const HISTORY_WINDOW_MS = 548 * 24 * 60 * 60 * 1000; // ~18 months
    const historyCutoff = Date.now() - HISTORY_WINDOW_MS;

    const unsubTimesheets = onSnapshot(query(collection(db, 'timesheets'), where('clockInTime', '>=', historyCutoff)), (snapshot) => setTimesheets(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })).sort((a, b) => b.clockInTime - a.clockInTime)));
    // Internal staff notes live in a separate staff-only collection
    // (clientNotes/{clientId}) so portal users reading their client doc can't
    // see them. Merge them back onto the client objects for all staff UI.
    let rawClients = [];
    let staffNotesById = {};
    const applyMergedClients = () => {
      const merged = rawClients.map((c) => {
        const n = staffNotesById[c.id];
        // Flag legacy notes still stored on the (portal-readable) client doc
        // so the one-time migration knows to move and remove them.
        const legacyNotesOnDoc = !!(
          c.generalNotes ||
          (c.cycleNotes && Object.keys(c.cycleNotes).length)
        );
        return {
          ...c,
          _legacyNotesOnDoc: legacyNotesOnDoc,
          ...(n
            ? {
                generalNotes: n.generalNotes ?? c.generalNotes ?? '',
                cycleNotes: n.cycleNotes ?? c.cycleNotes ?? {},
              }
            : {}),
        };
      });
      clientsRef.current = merged;
      setClients(merged);
    };
    const unsubClients = onSnapshot(collection(db, 'clients'), (snapshot) => {
      rawClients = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      applyMergedClients();
    });
    const unsubClientNotes = onSnapshot(
      collection(db, 'clientNotes'),
      (snapshot) => {
        staffNotesById = Object.fromEntries(
          snapshot.docs.map((d) => [d.id, d.data()]),
        );
        applyMergedClients();
      },
      () => {}, // rules may not be deployed yet; legacy fields still merge
    );
    const unsubTasks = onSnapshot(query(collection(db, 'taskLogs'), where('clockInTime', '>=', historyCutoff)), (snapshot) => setTaskLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })).sort((a, b) => b.clockInTime - a.clockInTime)));
    const unsubTaskTypes = onSnapshot(collection(db, 'taskTypes'), (snapshot) => setTaskTypes(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))));
    const unsubExpenses = onSnapshot(query(collection(db, 'expenses'), where('date', '>=', historyCutoff)), (snapshot) => setExpenses(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })).sort((a,b) => b.date - a.date)));
    const unsubProjects = onSnapshot(collection(db, 'projects'), (snapshot) => setProjects(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })).sort((a,b) => b.createdAt - a.createdAt)));
    const unsubAddons = onSnapshot(collection(db, 'addons'), (snapshot) => setAddons(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })).sort((a,b) => b.date - a.date)));
    const unsubUserTodos = onSnapshot(doc(db, 'userTodos', user.uid), (snapshot) => {
      if (!snapshot.exists()) {
        setUserTodos([]);
        return;
      }
      const data = snapshot.data() || {};
      const items = Array.isArray(data.items) ? data.items : [];
      setUserTodos(items);
    });
    // Slack notification settings (webhook + toggles) read by Cloud Functions.
    const unsubNotify = onSnapshot(
      doc(db, 'settings', 'notifications'),
      (snapshot) => setNotifySettings(snapshot.exists() ? snapshot.data() : {}),
      () => {},
    );
    const unsubFxRates = onSnapshot(
      doc(db, 'settings', 'fxRates'),
      (snapshot) => setFxRatesDoc(snapshot.exists() ? snapshot.data() : null),
      () => setFxRatesDoc(null),
    );
    // Shared policy (idle failsafe etc.) so kiosks on other devices honor it.
    const unsubPolicy = onSnapshot(
      doc(db, 'settings', 'policy'),
      (snapshot) => {
        if (!snapshot.exists()) return;
        const data = snapshot.data() || {};
        setPolicy((prev) => ({ ...prev, ...data }));
        try {
          localStorage.setItem('ignite_policy', JSON.stringify(data));
        } catch {
          // localStorage may be unavailable; Firestore copy is authoritative.
        }
      },
      () => {
        // Rules may not allow this read yet; local defaults still apply.
      },
    );

    return () => {
      unsubTimesheets();
      unsubClients();
      unsubClientNotes();
      unsubTasks();
      unsubTaskTypes();
      unsubExpenses();
      unsubProjects();
      unsubAddons();
      unsubUserTodos();
      unsubNotify();
      unsubFxRates();
      unsubPolicy();
    };
  }, [user, adminDocReady, myAdminDoc?.id]);

  const fxToCad = useMemo(
    () => getFxToCad(fxRatesDoc?.rates),
    [fxRatesDoc?.rates],
  );

  // Sales Funnel data — only when the signed-in staff member has the feature enabled.
  useEffect(() => {
    if (!user || !adminDocReady || !myAdminDoc?.features?.salesFunnel) {
      setSalesLeads([]);
      setSalesDeals([]);
      setSalesPipeline(null);
      return undefined;
    }
    const unsubLeads = onSnapshot(
      collection(db, 'leads'),
      (snapshot) => {
        setSalesLeads(
          snapshot.docs.map((d) => ({ id: d.id, ...d.data() })),
        );
      },
      () => setSalesLeads([]),
    );
    const unsubDeals = onSnapshot(
      collection(db, 'deals'),
      (snapshot) => {
        setSalesDeals(
          snapshot.docs.map((d) => ({ id: d.id, ...d.data() })),
        );
      },
      () => setSalesDeals([]),
    );
    const unsubPipeline = onSnapshot(
      doc(db, 'settings', 'salesPipeline'),
      (snapshot) => {
        setSalesPipeline(snapshot.exists() ? snapshot.data() : null);
      },
      () => setSalesPipeline(null),
    );
    return () => {
      unsubLeads();
      unsubDeals();
      unsubPipeline();
    };
  }, [user, adminDocReady, myAdminDoc?.id, myAdminDoc?.features?.salesFunnel]);

  // Portal users (no admin doc): repair access, then load matching client docs.
  useEffect(() => {
    if (!user?.email || !adminDocReady) return undefined;
    if (myAdminDoc) {
      setPortalClientsReady(true);
      return undefined;
    }
    if (ENABLE_DEMOS && (user.uid === 'demo-user-123' || user.uid === 'demo-client-123')) {
      setPortalClientsReady(true);
      return undefined;
    }

    const emailKey = String(user.email).trim().toLowerCase();
    let cancelled = false;
    let unsub = () => {};
    setPortalClientsReady(false);

    const applyClients = (list) => {
      if (cancelled) return;
      clientsRef.current = list;
      setClients(list);
      setPortalClientsReady(true);
    };

    const loadByClientId = async (clientId) => {
      if (!clientId || cancelled) return false;
      try {
        const snap = await getDoc(doc(db, 'clients', clientId));
        if (cancelled) return false;
        if (snap.exists()) {
          applyClients([{ id: snap.id, ...snap.data() }]);
          return true;
        }
      } catch (err) {
        console.warn('[portal] getDoc client failed:', err?.code || err?.message || err);
      }
      return false;
    };

    (async () => {
      let sync = null;
      try {
        const resp = await authedFetch('/.netlify/functions/portal-sync-access', {});
        sync = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          console.warn('[portal] sync-access HTTP', resp.status, sync?.error);
        } else if (!sync?.ok) {
          console.warn('[portal] sync-access:', sync?.reason || sync);
        }
      } catch (err) {
        console.warn('[portal] sync-access failed:', err?.message || err);
      }
      if (cancelled) return;

      unsub = onSnapshot(
        query(collection(db, 'clients'), where('clientEmails', 'array-contains', emailKey)),
        async (snapshot) => {
          const next = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
          if (next.length > 0) {
            applyClients(next);
            return;
          }
          // Query empty after repair — try direct read of the synced client.
          if (sync?.ok && sync.clientId) {
            const ok = await loadByClientId(sync.clientId);
            if (ok) return;
          }
          applyClients([]);
        },
        async (err) => {
          console.warn('[portal] clients query failed:', err?.code || err?.message || err);
          if (sync?.ok && sync.clientId) {
            const ok = await loadByClientId(sync.clientId);
            if (ok) return;
          }
          applyClients([]);
        },
      );
    })();

    return () => {
      cancelled = true;
      unsub();
    };
  }, [user, adminDocReady, myAdminDoc?.id]);

  useEffect(() => {
    if (!user || !Array.isArray(expenses) || expenses.length === 0) return;
    // Only staff materialize recurring expenses; portal users lack write access.
    if (!myAdminDoc) return;
    if (recurringExpenseSyncInProgressRef.current) return;
    const recurringItems = expenses.filter(
      (e) => !!e?.recurring && !!e?.recurrence && Number(e?.date || 0) > 0,
    );
    if (recurringItems.length === 0) return;

    const run = async () => {
      recurringExpenseSyncInProgressRef.current = true;
      try {
        const now = Date.now();
        const bySeries = recurringItems.reduce((acc, exp) => {
          const seriesId = String(exp.recurringId || exp.id || '');
          if (!seriesId) return acc;
          if (!acc[seriesId]) acc[seriesId] = [];
          acc[seriesId].push(exp);
          return acc;
        }, {});

        const toCreate = [];
        Object.values(bySeries).forEach((series) => {
          const sorted = [...series].sort(
            (a, b) => Number(a.date || 0) - Number(b.date || 0),
          );
          if (sorted.length === 0) return;
          const latest = sorted[sorted.length - 1];
          const recurrence = latest.recurrence;
          const seriesId = String(latest.recurringId || latest.id || '');
          if (!seriesId || !recurrence) return;
          const seenDates = new Set(
            sorted.map((e) => Number(e.date || 0)).filter((n) => Number.isFinite(n)),
          );
          let cursor = Number(latest.date || 0);
          for (let i = 0; i < 24; i++) {
            const nextDate = computeNextRecurringExpenseDate(cursor, recurrence);
            if (!nextDate || nextDate > now) break;
            if (!seenDates.has(nextDate)) {
              toCreate.push({
                ...latest,
                id: undefined,
                date: nextDate,
                recurring: true,
                recurringId: seriesId,
                recurrence,
              });
              seenDates.add(nextDate);
            }
            cursor = nextDate;
          }
        });

        if (toCreate.length > 0) {
          await Promise.all(
            toCreate.map((e) =>
              // Deterministic doc id (series + due date) makes this idempotent:
              // two open tabs racing on the same instance write the same doc
              // instead of creating duplicates.
              setDoc(doc(db, 'expenses', `rec_${e.recurringId}_${Number(e.date || 0)}`), {
                clientId: e.clientId || '',
                clientName: e.clientName || '',
                category: e.category || '',
                projectId: e.projectId || null,
                description: e.description || '',
                rawAmount: Number(e.rawAmount || 0),
                finalCost: Number(e.finalCost || 0),
                equivalentHours: Number(e.equivalentHours || 0),
                date: Number(e.date || Date.now()),
                originalCurrency: e.originalCurrency || 'CAD',
                originalAmount: Number(e.originalAmount || e.rawAmount || 0),
                recurring: true,
                recurringId: e.recurringId,
                recurrence: e.recurrence,
              }),
            ),
          );
        }
      } finally {
        recurringExpenseSyncInProgressRef.current = false;
      }
    };

    run();
  }, [user, expenses, myAdminDoc]);

  // Firestore: only role === 'admin' may read all admins/*; kiosk/billing must read doc(admins, ownEmail).
  useEffect(() => {
    if (!user?.email) {
      setMyAdminDoc(null);
      setAdminDocMissingFor(null);
      setAdminDocLoadedFor('');
      return;
    }
    const emailKey = String(user.email).trim().toLowerCase();
    const unsub = onSnapshot(
      doc(db, 'admins', emailKey),
      (snap) => {
        setMyAdminDoc(snap.exists() ? { id: snap.id, ...snap.data() } : null);
        setAdminDocMissingFor(
          !snap.exists() && !snap.metadata.fromCache ? emailKey : null,
        );
        setAdminDocLoadedFor(emailKey);
      },
      (err) => {
        setMyAdminDoc(null);
        // Rules deny reading admins/* until the caller has their own doc.
        setAdminDocMissingFor(err?.code === 'permission-denied' ? emailKey : null);
        setAdminDocLoadedFor(emailKey);
      },
    );
    return () => unsub();
  }, [user?.email]);

  // New @ignitepm.com employees self-provision a kiosk-role admins doc so
  // security rules recognize them as staff before an admin assigns a role.
  // Only when the server confirmed the doc is missing: this is a full-doc
  // overwrite, and admins pass the update rule, so a stale/cached "missing"
  // would demote an existing admin to kiosk.
  useEffect(() => {
    if (!user?.email || !adminDocReady || myAdminDoc) return;
    const emailKey = String(user.email).trim().toLowerCase();
    if (adminDocMissingFor !== emailKey) return;
    if (!emailKey.endsWith('@ignitepm.com')) return;
    if (emailKey === 'chris@ignitepm.com') return; // owner bootstrap below
    setDoc(doc(db, 'admins', emailKey), {
      email: user.email,
      role: 'kiosk',
      createdAt: Date.now(),
      firstLoginAt: Date.now(),
      needsFirstLoginNotify: true,
    }).catch(() => {});
  }, [user?.email, adminDocReady, myAdminDoc, adminDocMissingFor]);

  // Email admins once when a newly provisioned staff account signs in.
  const firstLoginNotifyRef = useRef('');
  useEffect(() => {
    if (!user?.email || !adminDocReady || !myAdminDoc) return;
    const emailKey = String(user.email).trim().toLowerCase();
    if (firstLoginNotifyRef.current === emailKey) return;
    firstLoginNotifyRef.current = emailKey;
    authedFetch('/.netlify/functions/notify-staff-first-login', {}).catch((err) => {
      console.warn('[first-login notify]', err?.message || err);
    });
  }, [user?.email, adminDocReady, myAdminDoc]);

  const canListAllAdmins =
    !!user?.email &&
    ((!!myAdminDoc && myAdminDoc.disabled !== true) ||
      user.email === 'chris@ignitepm.com');

  useEffect(() => {
    if (!user?.email || !canListAllAdmins) {
      setAdminUsersFromCollection([]);
      return;
    }
    const unsub = onSnapshot(collection(db, 'admins'), (snapshot) => {
      setAdminUsersFromCollection(
        snapshot.docs.map((d) => ({ id: d.id, ...d.data() })),
      );
    });
    return () => unsub();
  }, [user?.email, canListAllAdmins]);

  const adminUsers = useMemo(() => {
    if (adminUsersFromCollection.length) return adminUsersFromCollection;
    return myAdminDoc ? [myAdminDoc] : [];
  }, [adminUsersFromCollection, myAdminDoc]);

  useEffect(() => {
    if (!user?.email) {
      setInboxNotifications([]);
      return;
    }
    const emailKey = String(user.email).trim().toLowerCase();
    const unsub = onSnapshot(
      query(collection(db, 'notifications'), where('recipientEmail', '==', emailKey)),
      (snapshot) => {
        setInboxNotifications(
          snapshot.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0)),
        );
      },
      () => setInboxNotifications([]),
    );
    return () => unsub();
  }, [user?.email]);

  const createInboxNotifications = useCallback(async (docs) => {
    const list = (docs || []).filter(Boolean);
    if (!list.length) return;
    await Promise.all(
      list.map((payload) => addDoc(collection(db, 'notifications'), payload)),
    );
  }, []);

  const staffEmails = useMemo(
    () => collectStaffEmails(adminUsers, [user?.email]),
    [adminUsers, user?.email],
  );

  const notifyTextMentions = useCallback(
    (args) => {
      createInboxNotifications(
        collectMentionNotificationsFromText({
          staffEmails,
          actorEmail: user?.email,
          actorName: staffDisplayName({
            email: user?.email,
            displayName: user?.displayName,
          }),
          ...args,
        }),
      ).catch(() => {});
    },
    [createInboxNotifications, staffEmails, user?.displayName, user?.email],
  );

  const dismissInboxNotification = useCallback(async (notification) => {
    if (!notification?.id) return;
    await updateDoc(doc(db, 'notifications', notification.id), {
      dismissed: true,
      dismissedAt: Date.now(),
    });
  }, []);

  const dismissAllInboxNotifications = useCallback(async () => {
    const open = inboxNotifications.filter((n) => !n.dismissed);
    await Promise.all(
      open.map((n) =>
        updateDoc(doc(db, 'notifications', n.id), {
          dismissed: true,
          dismissedAt: Date.now(),
        }),
      ),
    );
  }, [inboxNotifications]);

  const updateUserTodos = async (nextItems) => {
    if (!user?.uid) return;
    const items = Array.isArray(nextItems) ? nextItems : [];
    setUserTodos(items);
    await setDoc(doc(db, 'userTodos', user.uid), { items }, { merge: true });
  };

  // Ensure admins are addressable by doc id (email)
  useEffect(() => {
    if (!user?.email) return;
    if (user.email !== 'chris@ignitepm.com') return;

    // Ensure super admin doc exists for security rules
    setDoc(
      doc(db, 'admins', 'chris@ignitepm.com'),
      { email: 'chris@ignitepm.com', role: 'admin' },
      { merge: true },
    ).catch(() => {});

    const existingIds = new Set(adminUsersFromCollection.map((a) => a.id));
    adminUsersFromCollection.forEach((a) => {
      if (!a.email) return;
      const id = a.email.toLowerCase();
      if (a.id === id) return;
      if (existingIds.has(id)) return;
      // Mirror record to email-keyed doc id for security rules
      setDoc(doc(db, 'admins', id), { email: a.email, role: a.role || 'billing' }, { merge: true }).catch(() => {});
    });
  }, [user?.email, adminUsersFromCollection]);

  // Roles & Access Logic (own admins/{email} doc is authoritative for role).
  // Soft-disabled profiles keep the doc for historical name resolution but
  // must not retain staff access.
  const adminRecord = user && myAdminDoc ? myAdminDoc : null;
  const adminRecordActive =
    !!adminRecord && adminRecord.disabled !== true;
  const isUserAdmin =
    !!user &&
    (user.email === 'chris@ignitepm.com' || adminRecordActive);
  const currentUserRole =
    user?.email === 'chris@ignitepm.com'
      ? 'admin'
      : adminRecordActive
        ? adminRecord?.role || (isUserAdmin ? 'admin' : null)
        : null;

  // Seed / refresh FX when missing or older than ~36h (daily cron is primary).
  // Only billing/admin can write settings/fxRates; prefer the Netlify function.
  useEffect(() => {
    if (!user || !isUserAdmin) return;
    if (currentUserRole === 'kiosk') return;
    const updatedAt = Number(fxRatesDoc?.updatedAt || 0);
    const staleMs = 36 * 60 * 60 * 1000;
    if (updatedAt && Date.now() - updatedAt < staleMs) return;
    let cancelled = false;
    (async () => {
      try {
        const resp = await authedFetch('/.netlify/functions/refresh-fx-rates-http', {});
        if (cancelled) return;
        if (resp.ok) return;
      } catch {
        /* try browser fallback below */
      }
      if (currentUserRole !== 'admin' && currentUserRole !== 'billing') return;
      try {
        const live = await fetchLiveFxToCad();
        if (cancelled) return;
        await setDoc(doc(db, 'settings', 'fxRates'), live, { merge: true });
      } catch {
        /* keep fallback constants */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, isUserAdmin, currentUserRole, fxRatesDoc?.updatedAt]);
  
  // Inject Mock Client Profile for Demo Mode so you don't get Access Denied
  const userEmailLower = String(user?.email || '').trim().toLowerCase();
  let clientProfile = user && userEmailLower
    ? clients.find(
        (c) =>
          c.clientEmails &&
          c.clientEmails.map((e) => e.toLowerCase().trim()).includes(userEmailLower),
      )
    : null;
  if (ENABLE_DEMOS && user && user.uid === 'demo-client-123' && !clientProfile) {
    clientProfile = { id: 'demo', name: "Demo Client", status: 'active', hourlyRate: 100, billingDay: 1, clientEmails: ["client@demo.com"], retainers: { "SEO": 10 } };
  }
  
  const isClientUser = !!clientProfile && !isUserAdmin; 

  useEffect(() => {
    if (isClientUser && view !== 'client_portal') setView('client_portal');
    else if (isUserAdmin && view === 'client_portal')
      setView(currentUserRole === 'kiosk' ? 'employee' : 'admin');
  }, [isClientUser, isUserAdmin, currentUserRole, view]);

  // Portal users: mark invite accepted + email admins on first successful login.
  useEffect(() => {
    if (!isClientUser || !userEmailLower) return;
    let cancelled = false;
    (async () => {
      try {
        const ref = doc(db, 'portalInvites', userEmailLower);
        const snap = await getDoc(ref);
        if (cancelled) return;
        if (snap.exists()) {
          const data = snap.data() || {};
          if (data.status !== 'accepted') {
            await setDoc(
              ref,
              { status: 'accepted', acceptedAt: Date.now(), updatedAt: Date.now() },
              { merge: true },
            );
          }
        }
        await authedFetch('/.netlify/functions/notify-portal-first-login', {});
      } catch (err) {
        console.warn('[portalInvite] first login notify skipped:', err?.message || err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isClientUser, userEmailLower]);

  // Admin client editor: live invite status for this client's portal emails.
  useEffect(() => {
    if (!editingClient?.id || currentUserRole !== 'admin') {
      setPortalInvitesByEmail({});
      return undefined;
    }
    const q = query(
      collection(db, 'portalInvites'),
      where('clientId', '==', editingClient.id),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const map = {};
        snap.docs.forEach((d) => {
          const data = d.data() || {};
          const em = normalizePortalEmail(data.email || d.id);
          if (em) map[em] = { id: d.id, ...data };
        });
        setPortalInvitesByEmail(map);
      },
      () => setPortalInvitesByEmail({}),
    );
    return () => unsub();
  }, [editingClient?.id, currentUserRole]);

  // Portal users: per-client activity queries (tasks, expenses, projects,
  // addons stamped with their clientId). Security rules deny anything wider.
  const portalClientId = isClientUser && clientProfile?.id !== 'demo' ? clientProfile?.id : null;
  useEffect(() => {
    if (!portalClientId) return;
    const byClient = (name) =>
      query(collection(db, name), where('clientId', '==', portalClientId));
    const ignoreErr = () => {};
    const unsubTasks = onSnapshot(byClient('taskLogs'), (s) =>
      setTaskLogs(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => b.clockInTime - a.clockInTime)), ignoreErr);
    const unsubExpenses = onSnapshot(byClient('expenses'), (s) =>
      setExpenses(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => b.date - a.date)), ignoreErr);
    const unsubProjects = onSnapshot(byClient('projects'), (s) =>
      setProjects(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => b.createdAt - a.createdAt)), ignoreErr);
    const unsubAddons = onSnapshot(byClient('addons'), (s) =>
      setAddons(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => b.date - a.date)), ignoreErr);
    return () => {
      unsubTasks();
      unsubExpenses();
      unsubProjects();
      unsubAddons();
    };
  }, [portalClientId]);

  // One-time per session (admin/billing): stamp clientId onto legacy taskLogs
  // and expenses (joins were name-based, which breaks on client rename and is
  // required for scoped portal queries), and normalize clientEmails to
  // lowercase so portal logins match regardless of how the email was typed.
  const dataBackfillDoneRef = useRef({ tasks: false, expenses: false, clients: false, notes: false });
  useEffect(() => {
    if (!user?.email || !isUserAdmin || currentUserRole === 'kiosk') return;
    if (!clients?.length) return;

    const done = dataBackfillDoneRef.current;
    const idByName = new Map(clients.map((c) => [c.name, c.id]));
    const updates = [];

    if (!done.tasks && taskLogs.length) {
      done.tasks = true;
      taskLogs.forEach((t) => {
        if (t.clientId || !t.clientName) return;
        const cid = idByName.get(t.clientName);
        if (cid) updates.push({ coll: 'taskLogs', id: t.id, patch: { clientId: cid } });
      });
    }
    if (!done.expenses && expenses.length) {
      done.expenses = true;
      expenses.forEach((e) => {
        const cur = String(e.clientId || '');
        if (cur && cur !== 'manual') return;
        const cid = idByName.get(e.clientName);
        if (cid) updates.push({ coll: 'expenses', id: e.id, patch: { clientId: cid } });
      });
    }
    if (!done.clients) {
      done.clients = true;
      clients.forEach((c) => {
        const emails = Array.isArray(c.clientEmails) ? c.clientEmails : [];
        const lowered = emails
          .map((em) => String(em || '').trim().toLowerCase())
          .filter(Boolean);
        if (JSON.stringify(lowered) !== JSON.stringify(emails)) {
          updates.push({ coll: 'clients', id: c.id, patch: { clientEmails: lowered } });
        }
      });
    }
    if (!done.notes) {
      done.notes = true;
      // Migrate internal notes off the client doc (portal users can read it)
      // into the staff-only clientNotes collection. Copy first, then remove.
      (async () => {
        for (const c of clients) {
          if (!c._legacyNotesOnDoc) continue;
          try {
            await setDoc(
              doc(db, 'clientNotes', c.id),
              {
                ...(c.generalNotes ? { generalNotes: c.generalNotes } : {}),
                ...(c.cycleNotes && Object.keys(c.cycleNotes).length
                  ? { cycleNotes: c.cycleNotes }
                  : {}),
              },
              { merge: true },
            );
            await updateDoc(doc(db, 'clients', c.id), {
              generalNotes: deleteField(),
              cycleNotes: deleteField(),
            });
          } catch {
            // Rules not deployed yet or offline; retried next session.
          }
        }
      })();
    }

    if (!updates.length) return;
    (async () => {
      for (let i = 0; i < updates.length; i += 400) {
        const batch = writeBatch(db);
        updates
          .slice(i, i + 400)
          .forEach((u) => batch.update(doc(db, u.coll, u.id), u.patch));
        try {
          await batch.commit();
        } catch {
          // Offline or permission hiccup; next session retries.
        }
      }
    })();
  }, [user?.email, isUserAdmin, currentUserRole, clients, taskLogs, expenses]);

  // One-time per session (admin/billing): backfill assignees → teamMemberAccessEmails for
  // data created before deploy. Ongoing: every updateClientTodo / updateClientTodosBatch
  // already merges assignees — no admin login required for new assignments.
  const teamAccessAssigneeBackfillDoneRef = useRef(false);
  useEffect(() => {
    if (teamAccessAssigneeBackfillDoneRef.current) return;
    if (!user?.email || !isUserAdmin || currentUserRole === 'kiosk') return;
    if (!clients?.length) return;

    let cancelled = false;
    (async () => {
      for (const c of clients) {
        if (cancelled) return;
        const patch = buildTeamAccessMergeForTodoAssignees(c, c.todoCycles || {});
        if (!patch.teamMemberAccessEmails) continue;
        try {
          await updateDoc(doc(db, 'clients', c.id), patch);
        } catch {
          // ignore offline / permission edge cases
        }
      }
      if (!cancelled) teamAccessAssigneeBackfillDoneRef.current = true;
    })();
    return () => {
      cancelled = true;
    };
  }, [clients, isUserAdmin, currentUserRole, user?.email]);

  const activeTaskTypes = taskTypes.length > 0 ? taskTypes.map(t => t.name) : DEFAULT_PROJECT_CATEGORIES;
  // For the client settings Retainers UI, always ensure Social Ad Budget is present
  const retainerConfigCategories = Array.from(
    new Set([...activeTaskTypes, 'Social Ad Budget']),
  );
  const activeShift = timesheets.find(t => t.userId === user?.uid && (t.status === 'active' || t.status === 'break'));
  const activeTasks = useMemo(
    () =>
      activeShift
        ? taskLogs.filter(
            (t) => t.shiftId === activeShift.id && t.status === 'active',
          )
        : [],
    [activeShift, taskLogs],
  );
  // Focused timer = the one matching the open client tab (may be null while
  // other client timers keep running in parallel).
  const activeTask = useMemo(
    () =>
      findActiveTaskForSelection(activeTasks, {
        clientName: selectedClient,
        billingTarget: selectedBillingTarget,
        generalLabel: 'General / Unclassified',
      }),
    [activeTasks, selectedClient, selectedBillingTarget],
  );

  useEffect(() => {
    setActiveTaskNotesById((prev) => {
      const next = { ...prev };
      const ids = new Set(activeTasks.map((t) => t.id));
      let changed = false;
      for (const t of activeTasks) {
        if (!(t.id in next)) {
          next[t.id] = t.notes || '';
          changed = true;
        }
      }
      for (const id of Object.keys(next)) {
        if (!ids.has(id)) {
          delete next[id];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [activeTasks]);

  const activeTaskNotes = activeTask
    ? (activeTaskNotesById[activeTask.id] ?? activeTask.notes ?? '')
    : '';
  const setActiveTaskNotes = useCallback(
    (valueOrFn) => {
      if (!activeTask?.id) return;
      setActiveTaskNotesById((prev) => {
        const cur = prev[activeTask.id] ?? '';
        const nextVal =
          typeof valueOrFn === 'function' ? valueOrFn(cur) : valueOrFn;
        if (nextVal === cur) return prev;
        return { ...prev, [activeTask.id]: nextVal };
      });
    },
    [activeTask?.id],
  );

  useEffect(() => {
    idleShutdownRef.current = {
      activeTasks,
      activeShift,
      activeTaskNotesById,
    };
  }, [activeTasks, activeShift, activeTaskNotesById]);

  // Active Billing Targets — match by clientId when available (clientName can drift).
  // Admin-created / started projects are `active`; portal-approved ones are `approved`.
  const selectedClientObj = clients.find((c) => c.name === selectedClient);
  const projectMatchesClient = (p, clientObj, clientName) => {
    if (!p || p.archived) return false;
    if (clientObj?.id && p.clientId) return p.clientId === clientObj.id;
    return Boolean(clientName) && p.clientName === clientName;
  };
  const isKioskBillingProject = (p) => {
    const status = p?.status;
    if (status === 'active' || status === 'approved') return true;
    // Existing admin-created projects often stay `requested` until Start Project —
    // still offer them in Kiosk when they have a title (portal requests usually don't).
    if (status === 'requested' && String(p?.title || '').trim()) return true;
    return false;
  };
  const clientActiveProjects = projects.filter(
    (p) => projectMatchesClient(p, selectedClientObj, selectedClient) && isKioskBillingProject(p),
  );
  const manualClientObj = clients.find((c) => c.name === manualTaskValues.clientName);
  const clientActiveProjectsManual = projects.filter(
    (p) =>
      projectMatchesClient(p, manualClientObj, manualTaskValues.clientName) &&
      isKioskBillingProject(p),
  );
  const expenseClientObj = expenseModal
    ? clients.find((c) => c.id === expenseModal.id || c.name === expenseModal.name)
    : null;
  const clientActiveProjectsExp = expenseModal
    ? projects.filter(
        (p) =>
          projectMatchesClient(p, expenseClientObj, expenseModal.name) &&
          isKioskBillingProject(p),
      )
    : [];

  useEffect(() => {
    if (!selectedClient || !clients?.length) return;
    const c = clients.find((x) => x.name === selectedClient);
    if (c && isClientActiveForWork(c)) return;
    if (activeTasks.some((t) => t.clientName === selectedClient)) return;
    setSelectedClient('');
    setSelectedBillingTarget('');
  }, [clients, selectedClient, activeTasks]);
  const selectableRetainers = selectedClientObj
    ? Object.keys(selectedClientObj.retainers || {}).map((name) => ({
        name,
        enabled: isRetainerCategoryEnabled(selectedClientObj, name),
      }))
    : [];
  const GENERAL_LABEL = 'General / Unclassified';
  const isDollarCategory = (client, categoryName) =>
    !categoryName ? false : categoryName === 'Social Ad Budget' || client?.retainerUnits?.[categoryName] === 'dollar';

  useEffect(() => {
    let interval;
    if (activeShift || activeTasks.length) {
      const tick = () => {
        if (activeShift) {
          if (activeShift.status === 'active') setLiveDuration((activeShift.totalSavedDuration || 0) + (Date.now() - (activeShift.lastResumeTime || activeShift.clockInTime)));
          else setLiveDuration(activeShift.totalSavedDuration || 0);
        }
        if (activeTasks.length) {
          const now = Date.now();
          const next = {};
          for (const t of activeTasks) {
            next[t.id] = liveDurationForTask(t, now);
          }
          setLiveTaskDurationsById(next);
          setLiveTaskDuration(
            activeTask ? liveDurationForTask(activeTask, now) : 0,
          );
        } else {
          setLiveTaskDurationsById({});
          setLiveTaskDuration(0);
        }
      };
      tick();
      interval = setInterval(tick, 1000);
    }
    return () => {
      clearInterval(interval);
      if (!activeShift) setLiveDuration(0);
      if (!activeTasks.length) {
        setLiveTaskDuration(0);
        setLiveTaskDurationsById({});
      }
    };
  }, [activeShift, activeTasks, activeTask]);

  // Auth Methods
  const loginWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    try { await signInWithPopup(auth, provider); setError(''); } catch { setError("Sign in failed."); }
  };

  const handleEmailAuth = async (e) => {
    e.preventDefault();
    try {
      // Accounts are provisioned by an administrator; public sign-up is disabled.
      await signInWithEmailAndPassword(auth, email, password);
      setError('');
    } catch (err) { setError(err.message.replace('Firebase: ', '')); }
  };

  const handleResetPassword = async () => {
    if(!email) return setError("Please enter your email address above first to reset password.");
    try { await sendPasswordResetEmail(auth, email); setError("Password reset email sent! Please check your inbox."); } 
    catch(err) { setError(err.message.replace('Firebase: ', '')); }
  };

  const logAudit = async (entry) => {
    if (!user?.email) return;
    try {
      await addDoc(collection(db, 'auditLogs'), {
        ...entry,
        actorEmail: user.email,
        at: Date.now(),
      });
    } catch {
      // Audit logging should never block primary actions.
    }
  };

  const logClientActivity = useCallback(async (entry) => {
    try {
      const docData = buildClientActivityDoc({
        ...entry,
        actorEmail: entry?.actorEmail || user?.email || 'system',
        at: entry?.at || Date.now(),
      });
      await addDoc(collection(db, 'clientActivities'), docData);
    } catch (err) {
      console.warn('[clientActivity]', err?.message || err);
    }
  }, [user?.email]);

  const enterDemoMode = () => {
    if (!ENABLE_DEMOS) return;
    setUser({ displayName: "Chris Rouse (Admin Demo)", uid: "demo-user-123", email: "chris@ignitepm.com" });
  };
  const enterClientDemo = () => {
    if (!ENABLE_DEMOS) return;
    setUser({ displayName: "Client Demo", uid: "demo-client-123", email: "client@demo.com" });
  };

  // Tracking Logic
  const closeOrphanedActiveTasksForUser = useCallback(async () => {
    if (!user?.uid) return;
    const liveShiftIds = new Set(
      timesheets
        .filter(
          (s) =>
            s.userId === user.uid &&
            (s.status === 'active' || s.status === 'break'),
        )
        .map((s) => s.id),
    );
    const orphans = taskLogs.filter(
      (t) =>
        t.userId === user.uid &&
        t.status === 'active' &&
        t.shiftId &&
        !liveShiftIds.has(t.shiftId),
    );
    if (!orphans.length) return;
    const endTime = Date.now();
    const tag = '[Auto clock-out: task left running after shift ended]';
    for (const task of orphans) {
      const segment = Math.max(
        0,
        endTime - (task.lastResumeTime || task.clockInTime),
      );
      const newTotal = (task.totalSavedDuration || 0) + segment;
      const notes = [String(task.notes || '').trim(), tag].filter(Boolean).join('\n\n');
      await updateDoc(doc(db, 'taskLogs', task.id), {
        clockOutTime: endTime,
        status: 'completed',
        totalSavedDuration: newTotal,
        duration: newTotal,
        notes,
      });
    }
  }, [user?.uid, timesheets, taskLogs]);

  const handleClockIn = async () => {
    const existing = timesheets.find(
      (t) =>
        t.userId === user?.uid &&
        (t.status === 'active' || t.status === 'break'),
    );
    if (existing) {
      const started = new Date(existing.clockInTime || 0);
      const isPriorDay =
        Number.isFinite(started.getTime()) &&
        started.toDateString() !== new Date().toDateString();
      if (!isPriorDay) return;
      const result = await forceClockOutShift(existing, {
        adminNote: '[Auto closed — new day clock-in]',
      });
      if (!result?.ok) {
        window.alert(
          result?.error ||
            'Could not close your previous open shift. Ask an admin to clock you out, then try again.',
        );
        return;
      }
    }
    // Clock-in is a user gesture, so this is the best moment to ask for
    // notification permission (used by the idle "Still working?" failsafe).
    try {
      if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {});
      }
    } catch {
      // Notifications unsupported; failsafe still works via the modal.
    }
    await closeOrphanedActiveTasksForUser();
    await addDoc(collection(db, 'timesheets'), {
      employeeName: user.displayName || user.email,
      clockInTime: Date.now(),
      lastResumeTime: Date.now(),
      lastActivityAt: Date.now(),
      totalSavedDuration: 0,
      status: 'active',
      userId: user.uid,
    });
  };

  const queueKioskTaskStart = useCallback((clientName, billingTarget) => {
    const c = clients.find((x) => x.name === clientName);
    if (!isClientActiveForWork(c)) return;
    setSelectedClient(clientName);
    setSelectedBillingTarget(billingTarget);
    kioskAutostartClockInAttemptedRef.current = false;
    setKioskAutostartPending(true);
  }, [clients]);

  useEffect(() => {
    if (!user) return;
    if (!location.pathname.startsWith('/kiosk')) return;
    const qs = location.search || '';
    if (!qs.includes('autostart=1')) return;
    if (qs === kioskAutostartSearchProcessedRef.current) return;
    const params = new URLSearchParams(qs);
    if (params.get('autostart') !== '1') return;
    const c = params.get('client');
    const t = params.get('target');
    if (!c || !t) return;
    if (!clients?.length) return;
    const clientName = decodeURIComponent(c);
    const clientObj = clients.find((x) => x.name === clientName);
    if (!clientObj || !isClientActiveForWork(clientObj)) {
      kioskAutostartSearchProcessedRef.current = qs;
      navigate('/kiosk', { replace: true });
      return;
    }
    kioskAutostartSearchProcessedRef.current = qs;
    setSelectedClient(clientName);
    setSelectedBillingTarget(decodeURIComponent(t));
    kioskAutostartClockInAttemptedRef.current = false;
    setKioskAutostartPending(true);
    navigate('/kiosk', { replace: true });
  }, [user, location.pathname, location.search, navigate, clients]);

  const handleStopTask = async (taskArg = null) => {
    // Ignore React click/keyboard events mistakenly passed as onClick={handleStopTask}.
    const looksLikeTask =
      taskArg &&
      typeof taskArg === 'object' &&
      typeof taskArg.id === 'string' &&
      (taskArg.clientName || taskArg.projectName || taskArg.status);
    const task = looksLikeTask ? taskArg : activeTask || null;
    if (!task?.id) return;
    const endTime = Date.now();
    const segment = endTime - (task.lastResumeTime || task.clockInTime);
    const newTotal = (task.totalSavedDuration || 0) + segment;
    const notes = String(
      activeTaskNotesById[task.id] ?? task.notes ?? '',
    );
    await updateDoc(doc(db, 'taskLogs', task.id), {
      clockOutTime: endTime,
      status: 'completed',
      totalSavedDuration: newTotal,
      duration: newTotal,
      notes,
    });
    notifyTextMentions({
      text: notes,
      title: task.projectName
        ? `Work notes · ${task.projectName}`
        : 'Work notes',
      clientId: task.clientId || null,
      clientName: task.clientName || null,
    });
    setActiveTaskNotesById((prev) => {
      if (!(task.id in prev)) return prev;
      const next = { ...prev };
      delete next[task.id];
      return next;
    });
  };

  const handleStopAllActiveTasks = async () => {
    const running = [...activeTasks];
    for (const task of running) {
      await handleStopTask(task);
    }
  };

  const handleResumeTask = async (task) => {
    // Keep other client timers running — resume is additive.
    const already = findActiveTaskForSelection(activeTasks, {
      clientName: task.clientName,
      billingTarget: task.projectId
        ? `project_${task.projectId}`
        : task.projectName === GENERAL_LABEL ||
            task.projectName === 'General / Unclassified'
          ? 'retainer_GENERAL_UNCLASSIFIED'
          : task.projectName
            ? `retainer_${task.projectName}`
            : '',
      generalLabel: GENERAL_LABEL,
    });
    if (already) return;
    await updateDoc(doc(db, 'taskLogs', task.id), {
      status: 'active',
      lastResumeTime: Date.now(),
      clockOutTime: deleteField(),
      shiftId: activeShift?.id || task.shiftId,
      userId: user?.uid || task.userId,
    });
    setActiveTaskNotesById((prev) => ({
      ...prev,
      [task.id]: task.notes || '',
    }));
  };

  const handleStartTask = async () => {
    if (taskStartInFlightRef.current) return;
    if (!selectedClient || !selectedBillingTarget || !activeShift?.id) return;
    taskStartInFlightRef.current = true;
    try {

    const isProject = selectedBillingTarget.startsWith('project_');
    const isGeneral = selectedBillingTarget === 'retainer_GENERAL_UNCLASSIFIED';
    const targetId = isProject ? selectedBillingTarget.replace('project_', '') : null;
    let projName;

    if (isProject) projName = 'Custom Project';
    else if (isGeneral) projName = GENERAL_LABEL;
    else projName = selectedBillingTarget.replace('retainer_', '');

    // Already timing this client + category — nothing to start.
    if (
      findActiveTaskForSelection(activeTasks, {
        clientName: selectedClient,
        billingTarget: selectedBillingTarget,
        generalLabel: GENERAL_LABEL,
      })
    ) {
      return;
    }

    const matchesPausedForSelection = (t) => {
      if (t.shiftId !== activeShift.id || t.status !== 'completed') return false;
      if (t.clientName !== selectedClient) return false;
      if (isProject) return t.projectId === targetId;
      if (isGeneral) return !t.projectId && t.projectName === GENERAL_LABEL;
      return !t.projectId && t.projectName === projName;
    };

    const pausedCandidates = taskLogs.filter(matchesPausedForSelection);
    if (pausedCandidates.length > 0) {
      pausedCandidates.sort((a, b) => (b.clockOutTime || 0) - (a.clockOutTime || 0));
      await handleResumeTask(pausedCandidates[0]);
      return;
    }

    const startClient = clients.find((x) => x.name === selectedClient);
    if (!isClientActiveForWork(startClient)) return;

    await addDoc(collection(db, 'taskLogs'), {
      shiftId: activeShift.id,
      userId: user.uid,
      clientName: selectedClient,
      clientId: startClient?.id || '',
      projectName: projName,
      projectId: targetId,
      clockInTime: Date.now(),
      lastResumeTime: Date.now(),
      totalSavedDuration: 0,
      status: 'active',
      notes: '',
    });
    } finally {
      taskStartInFlightRef.current = false;
    }
  };

  useEffect(() => {
    if (!user || !kioskAutostartPending) return;
    if (!selectedClient || !selectedBillingTarget) return;
    if (!activeShift) {
      if (!kioskAutostartClockInAttemptedRef.current) {
        kioskAutostartClockInAttemptedRef.current = true;
        // On failure, allow a retry instead of leaving autostart stuck.
        Promise.resolve(handleClockIn()).catch(() => {
          kioskAutostartClockInAttemptedRef.current = false;
        });
      }
      return;
    }
    kioskAutostartClockInAttemptedRef.current = false;
    if (
      findActiveTaskForSelection(activeTasks, {
        clientName: selectedClient,
        billingTarget: selectedBillingTarget,
        generalLabel: GENERAL_LABEL,
      })
    ) {
      setKioskAutostartPending(false);
      return;
    }
    setKioskAutostartPending(false);
    Promise.resolve(handleStartTask()).catch(() => {
      // Shift exists but the task didn't start (offline/permissions); the
      // kiosk UI still lets the user start it manually.
    });
  }, [
    user,
    kioskAutostartPending,
    selectedClient,
    selectedBillingTarget,
    activeShift,
    activeTasks,
  ]);

  const handleTakeBreak = async () => {
    if (!activeShift) return;
    await handleStopAllActiveTasks();
    const endTime = Date.now();
    const segment = endTime - (activeShift.lastResumeTime || activeShift.clockInTime);
    await updateDoc(doc(db, 'timesheets', activeShift.id), { status: 'break', totalSavedDuration: (activeShift.totalSavedDuration || 0) + segment, lastResumeTime: endTime });
  };

  const handleEndBreak = async () => {
    if (!activeShift) return;
    await updateDoc(doc(db, 'timesheets', activeShift.id), { status: 'active', lastResumeTime: Date.now() });
  };

  const handleClockOut = async () => {
    if (!activeShift) return;
    if (policy.requireClockOutNote && activeTasks.length) {
      const missing = activeTasks.some((t) => {
        const notes = String(
          activeTaskNotesById[t.id] ?? t.notes ?? '',
        ).trim();
        return !notes;
      });
      if (missing) {
        window.alert(
          'Please add a brief note on each running timer before clocking out.',
        );
        return;
      }
    }
    await handleStopAllActiveTasks();
    const endTime = Date.now();
    let newTotal = activeShift.totalSavedDuration || 0;
    if (activeShift.status === 'active') newTotal += endTime - (activeShift.lastResumeTime || activeShift.clockInTime);
    await updateDoc(doc(db, 'timesheets', activeShift.id), { clockOutTime: endTime, status: 'completed', totalSavedDuration: newTotal, duration: newTotal });
    await closeOrphanedActiveTasksForUser();
  };

  const forceClockOutShift = useCallback(
    async (shift, { adminNote = '' } = {}) => {
      if (!shift?.id) {
        return { ok: false, error: 'Missing shift.' };
      }
      if (shift.status !== 'active' && shift.status !== 'break') {
        return { ok: false, error: 'This shift is not active.' };
      }

      const endTime = Date.now();
      const adminTag = `[Clocked out by admin: ${user?.email || 'admin'}]`;

      try {
        // Other shifts still live for this user; tasks tied to them stay put.
        const otherLiveShiftIds = new Set(
          timesheets
            .filter(
              (s) =>
                s.id !== shift.id &&
                s.userId === shift.userId &&
                (s.status === 'active' || s.status === 'break'),
            )
            .map((s) => s.id),
        );
        const activeTasksForShift = taskLogs.filter(
          (t) =>
            t.status === 'active' &&
            (t.shiftId === shift.id ||
              // Orphaned task: same user, but its shift id no longer matches
              // any live shift (stale/duplicate shift was created later).
              (shift.userId &&
                t.userId === shift.userId &&
                !otherLiveShiftIds.has(t.shiftId))),
        );

        for (const task of activeTasksForShift) {
          const segment = endTime - (task.lastResumeTime || task.clockInTime);
          const newTotal = (task.totalSavedDuration || 0) + segment;
          const noteParts = [
            String(task.notes || '').trim(),
            String(adminNote || '').trim(),
            adminTag,
          ].filter(Boolean);
          await updateDoc(doc(db, 'taskLogs', task.id), {
            clockOutTime: endTime,
            status: 'completed',
            totalSavedDuration: newTotal,
            duration: newTotal,
            notes: noteParts.join('\n\n'),
          });
        }

        let newTotal = shift.totalSavedDuration || 0;
        if (shift.status === 'active') {
          newTotal += endTime - (shift.lastResumeTime || shift.clockInTime);
        }
        const shiftNoteParts = [
          String(shift.shiftNote || '').trim(),
          String(adminNote || '').trim(),
          adminTag,
        ].filter(Boolean);

        await updateDoc(doc(db, 'timesheets', shift.id), {
          clockOutTime: endTime,
          status: 'completed',
          totalSavedDuration: newTotal,
          duration: newTotal,
          forcedClockOutBy: user?.email || '',
          forcedClockOutAt: endTime,
          shiftNote: shiftNoteParts.join('\n\n'),
        });

        logAudit?.({
          type: 'admin_force_clock_out',
          entityType: 'timesheet',
          entityId: shift.id,
          meta: {
            employeeName: shift.employeeName,
            userId: shift.userId,
            adminEmail: user?.email || '',
          },
        });

        return { ok: true };
      } catch (err) {
        return { ok: false, error: err?.message || String(err) };
      }
    },
    [taskLogs, timesheets, user?.email, logAudit],
  );

  const handleIdleAutoClockOut = useCallback(async ({ endTime: endTimeArg, source = 'confirm_expired' } = {}) => {
    if (idleAutoClockOutLockRef.current) return;
    idleAutoClockOutLockRef.current = true;
    const {
      activeTasks: runningTasks = [],
      activeShift: shift,
      activeTaskNotesById: notesById = {},
    } = idleShutdownRef.current;
    const IDLE_TAG =
      '[Clock stopped automatically: session was idle — Ignite PM]';
    // Backdate the clock-out to when the idle deadline expired (e.g. the
    // laptop slept overnight) so idle hours are not recorded as work time.
    const endTime = Math.min(
      Number(endTimeArg) > 0 ? Number(endTimeArg) : Date.now(),
      Date.now(),
    );
    let shiftUpdateError = null;
    let shiftDurationMs = null;
    let taskDurationMs = null;
    const primaryTask = runningTasks[0] || null;
    try {
      for (const task of runningTasks) {
        if (!task?.id) continue;
        try {
          const segment = Math.max(
            0,
            endTime - (task.lastResumeTime || task.clockInTime),
          );
          const newTotal = (task.totalSavedDuration || 0) + segment;
          taskDurationMs = (taskDurationMs || 0) + newTotal;
          const base =
            String(notesById[task.id] || '').trim() ||
            String(task.notes || '').trim();
          const finalNotes = base ? `${base}\n\n${IDLE_TAG}` : IDLE_TAG;
          await updateDoc(doc(db, 'taskLogs', task.id), {
            clockOutTime: endTime,
            status: 'completed',
            totalSavedDuration: newTotal,
            duration: newTotal,
            notes: finalNotes,
            autoStoppedReason: 'idle_timeout',
            autoStoppedAt: endTime,
            autoStoppedSource: source || 'client',
          });
        } catch (err) {
          console.error('Idle auto clock-out: task update failed:', err);
        }
      }
      if (runningTasks.length) {
        setActiveTaskNotesById({});
      }
      if (shift?.id) {
        try {
          let newTotal = shift.totalSavedDuration || 0;
          if (shift.status === 'active') {
            newTotal += Math.max(
              0,
              endTime - (shift.lastResumeTime || shift.clockInTime),
            );
          }
          shiftDurationMs = newTotal;
          await updateDoc(doc(db, 'timesheets', shift.id), {
            clockOutTime: endTime,
            status: 'completed',
            totalSavedDuration: newTotal,
            duration: newTotal,
            autoStoppedReason: 'idle_timeout',
            autoStoppedAt: endTime,
            autoStoppedSource: source || 'client',
            shiftNote: IDLE_TAG,
          });
          seenIdleNoticeShiftIdsRef.current.add(shift.id);
          const taskLabel =
            runningTasks.length > 1
              ? `${runningTasks.length} client timers`
              : primaryTask
                ? `${primaryTask.clientName || 'Client'} · ${primaryTask.projectName || 'Task'}`
                : null;
          setIdleClockOutNotice({
            shiftId: shift.id,
            endTime,
            shiftDurationMs: newTotal,
            taskLabel,
            taskDurationMs,
            source: source === 'deep_idle' ? 'deep_idle' : 'client',
          });
          const recipient = String(user?.email || '').trim().toLowerCase();
          if (recipient) {
            createInboxNotifications([
              buildNotificationDoc({
                recipientEmail: recipient,
                type: NOTIFICATION_TYPES.FORGOT_CLOCK_OUT,
                title: 'You were auto clocked out after being idle',
                body: runningTasks.length
                  ? `Your ${runningTasks.length} running timer${runningTasks.length === 1 ? '' : 's'} were stopped so idle time was not billed. Ended at ${new Date(endTime).toLocaleString()}.`
                  : `Your shift was ended automatically at ${new Date(endTime).toLocaleString()}. Check Timesheets if hours need correcting.`,
                actorEmail: recipient,
                actorName: staffDisplayName({
                  email: user?.email,
                  displayName: user?.displayName,
                }),
                clientId: primaryTask?.clientId || null,
                clientName: primaryTask?.clientName || null,
                itemId: primaryTask?.id || null,
              }),
            ]).catch(() => {});
          }
        } catch (err) {
          shiftUpdateError = err;
          console.error('Idle auto clock-out: shift update failed:', err);
        }
      }
    } finally {
      idleAutoClockOutLockRef.current = false;
    }
    if (shiftUpdateError) {
      window.alert(
        'Could not end your shift automatically after idle timeout. Please clock out manually or try again.',
      );
    }
  }, [user?.email, user?.displayName]);

  const writeShiftActivityHeartbeat = useCallback(
    async (at, { force = false } = {}) => {
      const shift = idleShutdownRef.current?.activeShift;
      if (!shift?.id) return;
      const now = Number(at) || Date.now();
      try {
        await updateDoc(doc(db, 'timesheets', shift.id), {
          lastActivityAt: now,
          ...(force ? { lastActivityForceAt: now } : {}),
        });
      } catch (err) {
        console.warn('[idle heartbeat]', err?.message || err);
      }
    },
    [],
  );

  // If the server (or another tab) auto-stopped this user's shift, show the same notice.
  // Use localStorage (not sessionStorage) so closing the browser doesn't resurface
  // the same idle clock-out on every subsequent visit for 12 hours.
  useEffect(() => {
    if (!user?.uid) return;
    let dismissed = new Set();
    try {
      const fromLocal = JSON.parse(
        localStorage.getItem('ignite_idle_notice_seen') || '[]',
      );
      const fromSession = JSON.parse(
        sessionStorage.getItem('ignite_idle_notice_seen') || '[]',
      );
      dismissed = new Set([
        ...(Array.isArray(fromLocal) ? fromLocal : []),
        ...(Array.isArray(fromSession) ? fromSession : []),
      ]);
      if (dismissed.size) {
        localStorage.setItem(
          'ignite_idle_notice_seen',
          JSON.stringify([...dismissed].slice(-40)),
        );
      }
    } catch {
      dismissed = new Set();
    }
    for (const id of seenIdleNoticeShiftIdsRef.current) dismissed.add(id);

    const mine = (timesheets || [])
      .filter((s) => s.userId === user.uid && s.autoStoppedReason === 'idle_timeout')
      .sort(
        (a, b) =>
          (b.autoStoppedAt || b.clockOutTime || 0) -
          (a.autoStoppedAt || a.clockOutTime || 0),
      );
    const latest = mine[0];
    if (!latest?.id || dismissed.has(latest.id)) return;
    const endedAt = Number(latest.autoStoppedAt || latest.clockOutTime || 0);
    // Only surface recent auto-stops (last 12h) so old history doesn't pop on login.
    if (!endedAt || Date.now() - endedAt > 12 * 60 * 60 * 1000) return;
    seenIdleNoticeShiftIdsRef.current.add(latest.id);
    dismissed.add(latest.id);
    try {
      localStorage.setItem(
        'ignite_idle_notice_seen',
        JSON.stringify([...dismissed].slice(-40)),
      );
    } catch {
      /* ignore */
    }
    const stoppedTask = (taskLogs || []).find(
      (t) => t.shiftId === latest.id && t.autoStoppedReason === 'idle_timeout',
    );
    setIdleClockOutNotice({
      shiftId: latest.id,
      endTime: endedAt,
      shiftDurationMs: latest.duration ?? latest.totalSavedDuration ?? null,
      taskLabel: stoppedTask
        ? `${stoppedTask.clientName || 'Client'} · ${stoppedTask.projectName || 'Task'}`
        : null,
      taskDurationMs: stoppedTask?.duration ?? stoppedTask?.totalSavedDuration ?? null,
      source: latest.autoStoppedSource === 'server' ? 'server' : 'client',
    });
  }, [timesheets, taskLogs, user?.uid]);

  // Smart Extract from HubSpot Notes
  const extractFromNotes = () => {
    const text = manualTaskValues.notes;
    if (!text) return;
    
    let extractedHours = 0;
    let extractedCost = 0;
    const timeRegex = /(\d+(?:\.\d+)?)\s*(hr|hrs|hour|hours|min|mins|minute|minutes)/gi;
    const costRegex = /\$(\d+(?:,\d{3})*(?:\.\d{2})?)/g;

    let timeMatch;
    while ((timeMatch = timeRegex.exec(text)) !== null) {
        const val = parseFloat(timeMatch[1]);
        const unit = timeMatch[2].toLowerCase();
        if (unit.startsWith('hr') || unit.startsWith('hour')) extractedHours += val;
        else if (unit.startsWith('min')) extractedHours += val / 60;
    }

    let costMatch;
    while ((costMatch = costRegex.exec(text)) !== null) {
        extractedCost += parseFloat(costMatch[1].replace(/,/g, ''));
    }

    const hrs = Math.floor(extractedHours);
    const mins = Math.round((extractedHours - hrs) * 60);

    setManualTaskValues(prev => ({
        ...prev,
        hours: hrs || prev.hours,
        minutes: mins || prev.minutes,
        parsedExpense: extractedCost || prev.parsedExpense
    }));
  };

  const saveManualTask = async () => {
    if (!manualTaskValues.clientName || !manualTaskValues.date || !manualTaskValues.employeeName || !manualTaskValues.billingTarget) return alert("Fill required fields");

    const manualClient = clients.find((c) => c.name === manualTaskValues.clientName);
    if (!isClientActiveForWork(manualClient)) {
      return alert('That client is inactive or archived. Manual tasks can only be logged for active clients.');
    }

    const isProject = manualTaskValues.billingTarget.startsWith('project_');
    const targetId = isProject ? manualTaskValues.billingTarget.replace('project_', '') : null;
    const projName = isProject
      ? (projects.find((p) => p.id === targetId)?.title || 'Custom Project')
      : manualTaskValues.billingTarget.replace('retainer_', '');

    const startMs = (() => {
      const raw = String(manualTaskValues.date || '');
      if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
        const [y, m, d] = raw.split('-').map(Number);
        return new Date(y, m - 1, d, 12, 0, 0, 0).getTime();
      }
      return parseDatetimeLocalToMs(raw) || new Date(raw).getTime();
    })();
    if (!Number.isFinite(startMs)) return alert('Invalid start time');

    let durationMs = 0;
    const endFromField = parseDatetimeLocalToMs(manualTaskValues.endDate);
    if (Number.isFinite(endFromField) && endFromField > startMs) {
      durationMs = endFromField - startMs;
    } else if (Number(manualTaskValues.editDurationHours) > 0) {
      durationMs = Number(manualTaskValues.editDurationHours) * 3600000;
    } else {
      durationMs =
        (Number(manualTaskValues.hours) || 0) * 3600000 +
        (Number(manualTaskValues.minutes) || 0) * 60000;
    }
    if (!(durationMs > 0)) {
      return alert('Set a duration or end time greater than the start.');
    }
    const endMs = startMs + durationMs;
    const attachShiftId = String(manualTaskValues.shiftId || '').trim();
    const taskUserId =
      String(manualTaskValues.userId || '').trim() ||
      (attachShiftId
        ? timesheets.find((s) => s.id === attachShiftId)?.userId || 'manual'
        : user?.uid || 'manual');

    let shiftDocId = attachShiftId;
    if (!shiftDocId) {
      const shiftDoc = await addDoc(collection(db, 'timesheets'), {
        employeeName: manualTaskValues.employeeName,
        clockInTime: startMs,
        clockOutTime: endMs,
        duration: durationMs,
        totalSavedDuration: durationMs,
        status: 'completed',
        userId: taskUserId,
        isManual: true,
      });
      shiftDocId = shiftDoc.id;
    }

    await addDoc(collection(db, 'taskLogs'), {
      shiftId: shiftDocId,
      userId: taskUserId,
      clientName: manualTaskValues.clientName,
      clientId: manualClient?.id || '',
      projectName: projName,
      projectId: targetId,
      clockInTime: startMs,
      clockOutTime: endMs,
      duration: durationMs,
      totalSavedDuration: durationMs,
      status: 'completed',
      notes: manualTaskValues.notes,
      isManual: true,
    });
    notifyTextMentions({
      text: manualTaskValues.notes,
      title: projName ? `Work notes · ${projName}` : 'Work notes',
      clientId: manualClient?.id || null,
      clientName: manualTaskValues.clientName || null,
    });

    if (manualTaskValues.parsedExpense > 0) {
      const clientObj = clients.find(c => c.name === manualTaskValues.clientName);
      const rawAmount = manualTaskValues.parsedExpense;
      const isDollar = isDollarCategory(clientObj, projName);
      const finalCost = isDollar ? rawAmount : rawAmount * 1.30;
      const rate = clientObj?.hourlyRate || 0;
      const equivalentHours = isDollar ? 0 : rate > 0 ? (finalCost / rate) : 0;

      await addDoc(collection(db, 'expenses'), {
        clientId: clientObj?.id || '',
        clientName: manualTaskValues.clientName,
        category: projName,
        projectId: targetId,
        description: 'Auto-extracted from notes',
        rawAmount,
        finalCost,
        equivalentHours,
        date: startMs,
      });
    }

    setManualTaskModal(false);
    setManualTaskValues(emptyManualTaskValues());
  };

  const openAddTimeRecord = () => {
    const now = Date.now();
    setManualTaskValues(
      emptyManualTaskValues({
        date: formatMsForDatetimeLocal(now - 3600000),
        endDate: formatMsForDatetimeLocal(now),
        editDurationHours: 1,
        employeeName: user?.displayName || user?.email || '',
        userId: user?.uid || 'manual',
      }),
    );
    setManualTaskModal(true);
  };

  const openAddTaskToShift = (shift) => {
    if (!shift?.id) return;
    const startMs = Number(shift.clockInTime || Date.now());
    const endMs = Number(shift.clockOutTime || startMs + 3600000);
    const hours = roundHoursToMinute(
      Math.min(12, Math.max(1 / 60, (endMs - startMs) / 3600000)),
    );
    setManualTaskValues(
      emptyManualTaskValues({
        date: formatMsForDatetimeLocal(startMs),
        endDate: formatMsForDatetimeLocal(
          startMs + Math.min(hours, 1) * 3600000,
        ),
        editDurationHours: Math.min(hours, 1) || 1,
        employeeName: shift.employeeName || '',
        shiftId: shift.id,
        userId: shift.userId || user?.uid || 'manual',
      }),
    );
    setManualTaskModal(true);
  };

  const saveExpense = async () => {
    if (!expenseValues.billingTarget) return;

    const freshClient = clients.find((c) => c.id === expenseModal.id) || expenseModal;
    const isProject = expenseValues.billingTarget.startsWith('project_');
    const targetId = isProject ? expenseValues.billingTarget.replace('project_', '') : null;
    const catName = isProject ? 'Custom Project' : expenseValues.billingTarget.replace('retainer_', '');

    const isPerplexity = expenseValues.inputMode === 'perplexity_credits';
    const isDollar = isDollarCategory(freshClient, catName);
    const clientRate = Number(freshClient.hourlyRate || 0);
    const applyMarkup = expenseValues.applyMarkup !== false && !isDollar;

    let rawAmount;
    let finalCost;
    let equivalentHours;
    let originalCurrency;
    let originalAmount;
    let perplexityCredits;
    let description = expenseValues.description;

    if (isPerplexity) {
      const credits = Number(expenseValues.perplexityCredits);
      if (!Number.isFinite(credits) || credits <= 0) return;
      const computed = computePerplexityExpenseAmounts(credits, {
        applyMarkup: expenseValues.applyMarkup !== false,
        hourlyRate: clientRate,
        isDollar,
        usdToCad: fxToCad.USD,
      });
      rawAmount = computed.rawAmount;
      finalCost = computed.finalCost;
      equivalentHours = computed.equivalentHours;
      originalCurrency = 'PERPLEXITY_CREDITS';
      originalAmount = credits;
      perplexityCredits = credits;
      description = buildPerplexityExpenseDescription(credits, expenseValues.description);
    } else {
      if (!expenseValues.amount) return;
      const currency = expenseValues.currency || 'CAD';
      const rateToCad = fxToCad[currency] ?? 1;
      const amountInOriginalCurrency = Number(expenseValues.amount);
      const amountCad = amountInOriginalCurrency * rateToCad;
      rawAmount = amountCad;
      finalCost = applyMarkup ? amountCad * 1.30 : amountCad;
      equivalentHours = isDollar ? 0 : clientRate > 0 ? (finalCost / clientRate) : 0;
      originalCurrency = currency;
      originalAmount = amountInOriginalCurrency;
    }

    const expenseDate = expenseValues.date
      ? (() => {
          const [y, m, d] = expenseValues.date.split('-').map(Number);
          return new Date(y, m - 1, d, 12, 0, 0, 0).getTime();
        })()
      : Date.now();
    const expenseDateObj = new Date(expenseDate);
    const recurrenceMode = String(expenseValues.recurrenceMode || 'none');
    const recurrence =
      recurrenceMode === 'monthly'
        ? { type: 'monthly_fixed_day', dayOfMonth: expenseDateObj.getDate() }
        : recurrenceMode === 'annual'
          ? {
              type: 'annual_fixed',
              month: expenseDateObj.getMonth(),
              day: expenseDateObj.getDate(),
            }
          : null;
    const recurring = !!recurrence;
    const recurringId = recurring
      ? `expense_recurring_${Date.now()}_${Math.random().toString(36).slice(2)}`
      : null;

    const fxMeta =
      isPerplexity || (originalCurrency && originalCurrency !== 'CAD')
        ? {
            fxRateToCad: isPerplexity
              ? fxToCad.USD
              : fxToCad[originalCurrency] ?? 1,
            fxAsOf: fxRatesDoc?.asOf || null,
            fxSource: fxRatesDoc?.source || 'fallback',
          }
        : {};

    await addDoc(collection(db, 'expenses'), {
      clientId: freshClient.id,
      clientName: freshClient.name,
      category: catName,
      projectId: targetId,
      description,
      rawAmount,
      finalCost,
      equivalentHours,
      date: expenseDate,
      originalCurrency,
      originalAmount,
      ...(perplexityCredits != null ? { perplexityCredits } : {}),
      ...fxMeta,
      recurring,
      recurringId,
      recurrence,
    });
    setExpenseModal(null);
    setExpenseValues({
      billingTarget: '',
      description: '',
      amount: '',
      perplexityCredits: '',
      inputMode: 'amount',
      date: '',
      currency: 'CAD',
      applyMarkup: true,
      recurrenceMode: 'none',
    });
  };

  const logSocialAdSpend = async ({ clientId, clientName, amount, description }) => {
    const amt = Number(amount);
    if (!clientId || !clientName || !Number.isFinite(amt) || amt <= 0) return;
    const finalCost = amt;
    const rawAmount = amt;
    await addDoc(collection(db, 'expenses'), {
      clientId,
      clientName,
      category: 'Social Ad Budget',
      projectId: null,
      description: description || 'Social ad spend (logged from kiosk)',
      rawAmount,
      finalCost,
      equivalentHours: 0,
      date: Date.now(),
    });
  };

  const logKioskClientExpense = async ({
    clientId,
    clientName,
    category,
    projectId = null,
    amount,
    description,
    currency = 'CAD',
    applyMarkup = true,
    perplexityCredits: perplexityCreditsInput,
  }) => {
    const clientObj = clients.find((c) => String(c.id) === String(clientId));
    const isDollar = isDollarCategory(clientObj, category);
    const hourlyRate = Number(clientObj?.hourlyRate || 0);

    let rawAmount;
    let finalCost;
    let equivalentHours;
    let originalCurrency;
    let originalAmount;
    let perplexityCredits;
    let expenseDescription = description;

    if (perplexityCreditsInput != null && perplexityCreditsInput !== '') {
      const credits = Number(perplexityCreditsInput);
      if (!clientId || !clientName || !category || !Number.isFinite(credits) || credits <= 0) return;
      const computed = computePerplexityExpenseAmounts(credits, {
        applyMarkup,
        hourlyRate,
        isDollar,
        usdToCad: fxToCad.USD,
      });
      rawAmount = computed.rawAmount;
      finalCost = computed.finalCost;
      equivalentHours = computed.equivalentHours;
      originalCurrency = 'PERPLEXITY_CREDITS';
      originalAmount = credits;
      perplexityCredits = credits;
      expenseDescription = buildPerplexityExpenseDescription(credits, description);
    } else {
      const amt = Number(amount);
      if (!clientId || !clientName || !category || !Number.isFinite(amt) || amt <= 0) return;
      const fx = fxToCad[currency] ?? 1;
      rawAmount = amt * fx;
      const shouldMarkup = applyMarkup && !isDollar;
      finalCost = shouldMarkup ? rawAmount * 1.3 : rawAmount;
      equivalentHours = isDollar ? 0 : hourlyRate > 0 ? finalCost / hourlyRate : 0;
      originalCurrency = currency;
      originalAmount = amt;
      expenseDescription = description || 'Logged from kiosk';
    }

    const fxMeta =
      perplexityCredits != null || (originalCurrency && originalCurrency !== 'CAD')
        ? {
            fxRateToCad:
              perplexityCredits != null
                ? fxToCad.USD
                : fxToCad[originalCurrency] ?? 1,
            fxAsOf: fxRatesDoc?.asOf || null,
            fxSource: fxRatesDoc?.source || 'fallback',
          }
        : {};

    await addDoc(collection(db, 'expenses'), {
      clientId,
      clientName,
      category,
      projectId: projectId || null,
      description: expenseDescription,
      rawAmount,
      finalCost,
      equivalentHours,
      date: Date.now(),
      originalCurrency,
      originalAmount,
      ...(perplexityCredits != null ? { perplexityCredits } : {}),
      ...fxMeta,
    });
  };

  const submitAddonRequest = async () => {
    const hoursNum = Math.max(0, Number(addonValues.hours) || 0);
    if (!hoursNum || !addonModal) return;

    const clientId = addonModal.id;
    if (!clientId || clientId === 'demo') {
      window.alert('Add-on hours are not available in demo mode.');
      return;
    }

    try {
      const resp = await authedFetch('/.netlify/functions/client-addon-request', {
        clientId,
        hours: hoursNum,
        notes: addonValues.notes || '',
        category: addonValues.category || 'Additional Hours',
        cycleTarget: addonValues.cycleTarget === 'next' ? 'next' : 'current',
        requestedBy: view === 'client_portal' ? 'client' : 'admin',
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error || 'Could not submit add-on request');
      setAddonModal(null);
      setAddonValues({ hours: '', notes: '', category: '', cycleTarget: 'current' });
    } catch (err) {
      window.alert(err?.message || String(err));
    }
  };

  const parseProjectDeadlineMs = (value) => {
    if (!value || typeof value !== 'string') return null;
    const [y, m, d] = value.split('-').map(Number);
    if (!y || !m || !d) return null;
    return new Date(y, m - 1, d, 12, 0, 0, 0).getTime();
  };

  const submitProjectRequest = async () => {
    const clientId = projectValues.clientId || (projectModal && projectModal.id);
    const clientName = projectValues.clientName || (projectModal && projectModal.name);

    if (projectSubmitting) return;
    setProjectSubmitError('');
    setProjectSubmitting(true);
    try {
      if (view === 'client_portal') {
        if (!projectValues.category || !projectValues.requestDescription || !clientId)
          return;

        const portalDue = parseProjectDeadlineMs(projectValues.deadline);
        await addDoc(collection(db, 'projects'), {
          clientId,
          clientName,
          category: projectValues.category,
          requestDescription: projectValues.requestDescription,
          status: 'requested',
          invoiced: false,
          createdAt: Date.now(),
          estimate: null,
          clientDecision: null,
          dueDate: portalDue || null,
          notificationState: {
            adminNeedsReview: true,
            clientVisible: true,
          },
        });

        await logClientActivity({
          clientId,
          clientName,
          type: 'project_request',
          title: `Project requested: ${projectValues.category || 'Custom'}`,
          body: String(projectValues.requestDescription || '').slice(0, 500),
          source: 'system',
          meta: { category: projectValues.category || null },
        });

        setProjectModal(null);
        setProjectBudgetOverride(false);
        setProjectValues({
          clientId: '',
          clientName: '',
          title: '',
          description: '',
          category: '',
          requestDescription: '',
          estimatedBudget: '',
          estimatedHours: '',
          deadline: '',
        });
        return;
      }

      if (!projectValues.title || !clientId) return;

      const adminDue = parseProjectDeadlineMs(projectValues.deadline);
      // Admin-created projects are ready to bill against immediately (show in Kiosk).
      await addDoc(collection(db, 'projects'), {
        clientId,
        clientName,
        title: projectValues.title,
        description: projectValues.description,
        category: projectValues.category || null,
        requestDescription: projectValues.requestDescription || null,
        estimatedBudget: Number(projectValues.estimatedBudget) || 0,
        estimatedHours: Number(projectValues.estimatedHours) || 0,
        dueDate: adminDue || null,
        status: 'active',
        startedAt: Date.now(),
        invoiced: false,
        createdAt: Date.now(),
      });

      await logClientActivity({
        clientId,
        clientName,
        type: 'project_request',
        title: `Project requested: ${projectValues.title}`,
        body: String(projectValues.description || projectValues.requestDescription || '').slice(0, 500),
        source: 'system',
        meta: { category: projectValues.category || null },
      });

      setProjectModal(null);
      setProjectBudgetOverride(false);
      setProjectValues({
        clientId: '',
        clientName: '',
        title: '',
        description: '',
        category: '',
        requestDescription: '',
        estimatedBudget: '',
        estimatedHours: '',
        deadline: '',
      });
    } catch (err) {
      setProjectSubmitError(err?.message || String(err));
    } finally {
      setProjectSubmitting(false);
    }
  };

  // Helpers
  const getShiftDuration = (shift) => {
    if (shift.status === 'active') {
      return (
        (shift.totalSavedDuration || 0) +
        (Date.now() - (shift.lastResumeTime || shift.clockInTime))
      );
    }
    if (shift.status === 'break') return shift.totalSavedDuration || 0;
    if (shift.status === 'completed') {
      return Number(shift.duration ?? shift.totalSavedDuration ?? 0);
    }
    const cin = Number(shift.clockInTime || 0);
    const out = Number(shift.clockOutTime || 0);
    if (out > cin) {
      return Number(shift.duration ?? shift.totalSavedDuration ?? 0);
    }
    return (
      (shift.totalSavedDuration || 0) +
      (Date.now() - (shift.lastResumeTime || shift.clockInTime))
    );
  };

  const todoCategoryKey = (cat) =>
    String(cat ?? '').replace(/[~*[\]/]/g, '_').replace(/\./g, '_');

  const buildVirtualCycleTodoData = (client, cycleStart, prevData) => {
    const categoryKeys = new Set([
      ...getEnabledRetainerCategoryNames(client).map((cat) => todoCategoryKey(cat)),
      ...Object.keys(prevData),
    ]);
    const { cycleData } = materializeCycleTodoFromPrev(
      {},
      prevData,
      cycleStart,
      () => `todo_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      Array.from(categoryKeys),
    );
    return cycleData;
  };

  const getTodoStateForCycle = (client, cycleStart) => {
    const cycles = client.todoCycles || {};
    const currentCycleStart = getBillingPeriod(client.billingDay || 1, 0).start;
    const existing = cycles[String(cycleStart)];
    if (existing) {
      if (cycleStart !== currentCycleStart) return existing;
      const prevStart = getBillingPeriod(client.billingDay || 1, -1).start;
      const prevData = cycles[String(prevStart)] || {};
      const merged = mergeOpenItemsFromPrevCycle(existing, prevData);
      const { cycleData } = materializeCycleTodoFromPrev(
        merged,
        prevData,
        cycleStart,
        () => `todo_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      );
      return cycleData;
    }
    if (cycleStart !== currentCycleStart) return {};
    const prevStart = getBillingPeriod(client.billingDay || 1, -1).start;
    const prevData = cycles[String(prevStart)] || {};
    return buildVirtualCycleTodoData(client, cycleStart, prevData);
  };

  const ensureCurrentCycleTodoData = (client, cycleStart) => {
    const cycles = { ...(client.todoCycles || {}) };
    const currentCycleStart = getBillingPeriod(client.billingDay || 1, 0).start;
    if (cycleStart !== currentCycleStart) return cycles;

    const prevStart = getBillingPeriod(client.billingDay || 1, -1).start;
    const prevData = cycles[String(prevStart)] || {};
    const categoryKeys = [
      ...getEnabledRetainerCategoryNames(client).map((cat) => todoCategoryKey(cat)),
      ...Object.keys(prevData),
    ];
    const existing = cycles[String(cycleStart)] || {};
    const { cycleData, changed } = materializeCycleTodoFromPrev(
      existing,
      prevData,
      cycleStart,
      () => `todo_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      categoryKeys,
    );
    if (changed || !cycles[String(cycleStart)]) {
      cycles[String(cycleStart)] = cycleData;
    }
    return cycles;
  };

  const newRecurringTodoRowId = useCallback(
    () => `todo_${Date.now()}_${Math.random().toString(36).slice(2)}`,
    [],
  );

  const resolveClient = useCallback((clientOrId) => {
    const id =
      typeof clientOrId === 'string' ? clientOrId : clientOrId?.id;
    if (!id) return null;
    return (
      clientsRef.current.find((c) => c.id === id) ||
      (typeof clientOrId === 'object' ? clientOrId : null)
    );
  }, []);

  const assertNewlyCompletedParentsHaveNoOpenSubtasks = (
    cycles,
    categoryKey,
    prevItems,
    nextItems,
  ) => {
    const prevById = new Map(
      (prevItems || []).filter((row) => row?.id).map((row) => [row.id, row]),
    );
    const siblings = [];
    const templates = [];
    for (const cycle of Object.values(cycles || {})) {
      const cat = cycle?.[categoryKey];
      if (!cat) continue;
      siblings.push(...(cat.items || []));
      if (Array.isArray(cat.recurringSeriesTemplates)) {
        templates.push(...cat.recurringSeriesTemplates);
      }
    }
    for (const next of nextItems || []) {
      if (!next?.id || !next.done) continue;
      if (prevById.get(next.id)?.done) continue;
      const visible = subtasksVisibleForCompletion(next, siblings, templates);
      const reason = parentTodoDoneBlockReason({ subtasks: visible });
      if (!reason) continue;
      const err = new Error(reason);
      err.code = 'subtasks_open';
      throw err;
    }
  };

  const logTodoDoneTransitions = (freshClient, categoryKey, cycleStart, prevItems, nextItems) => {
    const prevById = new Map(
      (prevItems || []).filter((row) => row?.id).map((row) => [row.id, row]),
    );
    const events = [];
    for (const next of nextItems || []) {
      if (!next?.id) continue;
      const prev = prevById.get(next.id);
      if (!prev) continue;
      const text = String(next.text || next.title || 'Task').trim() || 'Task';
      if (!prev.done && next.done) {
        events.push({ type: 'task_completed', title: text, subtaskId: null, todoId: next.id });
      } else if (prev.done && !next.done) {
        events.push({
          type: 'task_reopened',
          title: `Reopened: ${text}`,
          subtaskId: null,
          todoId: next.id,
        });
      }
      const prevSubs = new Map(getSubtasks(prev).map((sub) => [sub?.id, sub]));
      for (const sub of getSubtasks(next)) {
        const before = prevSubs.get(sub?.id);
        if (!before || !sub?.id || !!before.done === !!sub.done) continue;
        const subText = String(sub.text || 'Sub-task').trim() || 'Sub-task';
        events.push({
          type: sub.done ? 'task_completed' : 'task_reopened',
          title: sub.done ? `Completed sub-task: ${subText}` : `Reopened sub-task: ${subText}`,
          subtaskId: sub.id,
          todoId: next.id,
        });
      }
    }
    for (const event of events) {
      logClientActivity?.({
        clientId: freshClient?.id,
        clientName: freshClient?.name || '',
        type: event.type,
        title: event.title,
        body: categoryKey ? `Category: ${categoryKey}` : '',
        source: 'manual',
        meta: {
          todoId: event.todoId,
          subtaskId: event.subtaskId,
          categoryKey,
          cycleStart: Number(cycleStart) || null,
          actorEmail: user?.email || '',
        },
      });
    }
  };

  const updateClientTodo = async (
    client,
    cycleStart,
    categoryKey,
    nextCategoryData,
    options = {},
  ) => {
    const freshClient = resolveClient(client) || client;
    let cycles = ensureCurrentCycleTodoData(freshClient, cycleStart);
    const cycleData = cycles[String(cycleStart)] || {};
    const prevCategory = cycleData[categoryKey] || {};
    cycles[String(cycleStart)] = { ...cycleData, [categoryKey]: nextCategoryData };

    // When a primary is nested as a step, strip that primary id from every
    // billing cycle and skip recurring respawn. Otherwise prior-cycle merge
    // (and reconcile) brings the primary back alongside the new sub-task.
    const demotedPrimary = options?.demotedPrimary;
    if (demotedPrimary?.id) {
      let recurringSkipKey = '';
      const seriesId = demotedPrimary.recurring
        ? String(demotedPrimary.recurringId || demotedPrimary.id || '')
        : '';
      if (demotedPrimary.recurring) {
        recurringSkipKey = recurringAnchorKey(seriesId, demotedPrimary.dueDate);
      }
      const { cycles: strippedCycles } = removeTodoItemFromAllCycles(
        cycles,
        categoryKey,
        demotedPrimary.id,
        {
          recurringSkipKey,
          matchRecurringId: seriesId,
          matchDueDate: demotedPrimary.dueDate,
        },
      );
      cycles = strippedCycles;
      // Re-apply the nested list for this cycle (remove-all may have rewritten
      // the category from a stale snapshot before nest).
      cycles[String(cycleStart)] = {
        ...(cycles[String(cycleStart)] || {}),
        [categoryKey]: nextCategoryData,
      };
      if (recurringSkipKey) {
        cycles = ensureRecurringSkipOnCategory(
          cycles,
          String(cycleStart),
          categoryKey,
          recurringSkipKey,
        );
      }
    }

    const period = getBillingPeriod(freshClient.billingDay || 1, 0);
    if (String(cycleStart) === String(period.start)) {
      const slice = cycles[String(cycleStart)];
      const { cycleDataByCategory, changed } = reconcileRecurringTodoInstances(
        slice,
        period.start,
        period.end,
        newRecurringTodoRowId,
      );
      if (changed) cycles[String(cycleStart)] = cycleDataByCategory;
      // Nest list must win over any reconcile respawn of the demoted primary.
      if (demotedPrimary?.id) {
        const after = cycles[String(cycleStart)]?.[categoryKey];
        if (after && Array.isArray(after.items)) {
          const cleaned = after.items.filter((i) => i?.id !== demotedPrimary.id);
          if (cleaned.length !== after.items.length) {
            cycles[String(cycleStart)] = {
              ...(cycles[String(cycleStart)] || {}),
              [categoryKey]: { ...after, items: cleaned },
            };
          }
        }
      }
    }
    cycles = propagateSubtasksAcrossCycles(cycles).cycles;
    assertNewlyCompletedParentsHaveNoOpenSubtasks(
      cycles,
      categoryKey,
      prevCategory.items || [],
      cycles[String(cycleStart)]?.[categoryKey]?.items || [],
    );
    // Task notes @-tagged to portal contacts must show on the current-cycle
    // copy too — staff often leave the note on a prior billing cycle.
    const commentSync = syncTaskCommentsAcrossCycles(
      cycles,
      categoryKey,
      nextCategoryData?.items || [],
    );
    cycles = commentSync.cycles;
    const teamAccessPatch = buildTeamAccessMergeForTodoAssignees(freshClient, cycles);
    await updateDoc(doc(db, 'clients', freshClient.id), { todoCycles: cycles, ...teamAccessPatch });
    logTodoDoneTransitions(
      freshClient,
      categoryKey,
      cycleStart,
      prevCategory.items || [],
      cycles[String(cycleStart)]?.[categoryKey]?.items || nextCategoryData?.items || [],
    );
    const staffSet = new Set(staffEmails || []);
    const notifyDocs = collectTodoChangeNotifications({
      prevItems: prevCategory.items || [],
      nextItems: nextCategoryData?.items || [],
      actorEmail: user?.email,
      actorName: staffDisplayName({
        email: user?.email,
        displayName: user?.displayName,
      }),
      clientId: freshClient.id,
      clientName: freshClient.name,
      categoryKey,
      skipRecipientEmails: portalUserEmailsForClient(freshClient).filter(
        (email) => !staffSet.has(email),
      ),
    });
    createInboxNotifications(notifyDocs).catch(() => {});
  };

  const findSavedTodoItem = (cycles, categoryKey, item, preferredCycle) => {
    const wantedId = String(item?.id || '');
    const preferred = cycles?.[String(preferredCycle)]?.[categoryKey]?.items?.find(
      (row) => wantedId && row?.id === wantedId,
    );
    if (preferred) return preferred;
    const anchorKey = item?.recurring
      ? recurringAnchorKey(item.recurringId || item.id, item.dueDate)
      : '';
    let fallback = null;
    for (const cycle of Object.values(cycles || {})) {
      const cat = cycle?.[categoryKey];
      for (const row of cat?.items || []) {
        if (!row) continue;
        if (wantedId && row.id === wantedId) return row;
        if (
          !fallback &&
          anchorKey &&
          row.recurring &&
          recurringAnchorKey(row.recurringId || row.id, row.dueDate) === anchorKey
        ) {
          fallback = row;
        }
      }
    }
    return fallback;
  };

  const openCopyOfTodo = (cycles, categoryKey, item) => {
    const wantedId = String(item?.id || '');
    const anchorKey = item?.recurring
      ? recurringAnchorKey(item.recurringId || item.id, item.dueDate)
      : '';
    for (const cycle of Object.values(cycles || {})) {
      const cat = cycle?.[categoryKey];
      for (const row of cat?.items || []) {
        if (!row || row.done) continue;
        if (wantedId && row.id === wantedId) return row;
        if (
          anchorKey &&
          row.recurring &&
          recurringAnchorKey(row.recurringId || row.id, row.dueDate) === anchorKey
        ) {
          return row;
        }
      }
    }
    return null;
  };

  /** Mark a primary client task complete across every stored billing cycle copy. */
  const setClientTodoItemDone = useCallback(
    async (client, cycleStart, categoryKey, item, done = true) => {
      const freshClient = resolveClient(client) || client;
      if (!freshClient?.id || !item?.id) return false;

      const ref = doc(db, 'clients', freshClient.id);
      let blockReason = '';
      let missing = false;

      await runTransaction(db, async (tx) => {
        blockReason = '';
        missing = false;
        const snap = await tx.get(ref);
        if (!snap.exists()) {
          missing = true;
          return;
        }
        const data = snap.data() || {};
        const live = { ...freshClient, ...data, id: freshClient.id };
        const period = getBillingPeriod(live.billingDay || 1, 0);
        let cycles = { ...(live.todoCycles || {}) };
        if (String(cycleStart) === String(period.start)) {
          cycles = ensureCurrentCycleTodoData(live, cycleStart);
        }
        cycles = propagateSubtasksAcrossCycles(cycles).cycles;

        const cycleKey = String(cycleStart);
        const catTodo = cycles[cycleKey]?.[categoryKey] || { closed: false, items: [] };
        const items = catTodo.items || [];
        const stored =
          items.find((row) => row?.id === item.id) ||
          findSavedTodoItem(cycles, categoryKey, item);
        if (!stored?.id || !items.some((row) => row?.id === stored.id)) {
          missing = true;
          return;
        }

        if (done) {
          const siblings = [];
          const templates = [];
          for (const cycle of Object.values(cycles)) {
            const cat = cycle?.[categoryKey];
            if (!cat) continue;
            siblings.push(...(cat.items || []));
            if (Array.isArray(cat.recurringSeriesTemplates)) {
              templates.push(...cat.recurringSeriesTemplates);
            }
          }
          const reason = parentTodoDoneBlockReason({
            subtasks: subtasksVisibleForCompletion(stored, siblings, templates),
          });
          if (reason) {
            blockReason = reason;
            const teamAccessPatch = buildTeamAccessMergeForTodoAssignees(live, cycles);
            tx.update(ref, { todoCycles: cycles, ...teamAccessPatch });
            return;
          }

          const doneAt = Date.now();
          const nextItems = items.map((row) =>
            row.id === stored.id ? { ...row, done: true, doneAt } : row,
          );
          cycles[cycleKey] = {
            ...(cycles[cycleKey] || {}),
            [categoryKey]: { ...catTodo, items: nextItems },
          };

          let recurringSkipKey = '';
          if (stored.recurring || item.recurring) {
            recurringSkipKey = recurringAnchorKey(
              stored.recurringId || item.recurringId || stored.id,
              stored.dueDate || item.dueDate,
            );
          }
          const { cycles: markedCycles, touched } = markPrimaryTodoDoneAcrossCycles(
            cycles,
            categoryKey,
            stored.id,
            true,
            { recurringSkipKey },
          );
          if (!touched) {
            missing = true;
            return;
          }
          cycles = markedCycles;
          if (String(cycleStart) === String(period.start)) {
            const slice = cycles[String(period.start)];
            const { cycleDataByCategory, changed } = reconcileRecurringTodoInstances(
              slice,
              period.start,
              period.end,
              newRecurringTodoRowId,
            );
            if (changed) cycles[String(period.start)] = cycleDataByCategory;
          }
        } else {
          const nextItems = items.map((row) =>
            row.id === stored.id ? { ...row, done: false, doneAt: null } : row,
          );
          cycles[cycleKey] = {
            ...(cycles[cycleKey] || {}),
            [categoryKey]: { ...catTodo, items: nextItems },
          };
        }

        const teamAccessPatch = buildTeamAccessMergeForTodoAssignees(live, cycles);
        tx.update(ref, { todoCycles: cycles, ...teamAccessPatch });
      });

      if (missing) return false;
      if (blockReason) {
        const err = new Error(blockReason);
        err.code = 'subtasks_open';
        throw err;
      }

      const savedSnap = await getDoc(ref);
      const savedCycles = savedSnap.data()?.todoCycles || {};
      const saved = findSavedTodoItem(savedCycles, categoryKey, item, cycleStart);
      const savedDone = !!saved?.done;
      if (done && (!savedDone || openCopyOfTodo(savedCycles, categoryKey, item))) {
        throw new Error('Task did not stay complete');
      }
      if (!done && saved && savedDone) {
        throw new Error('Task did not stay open');
      }

      const title =
        String(item.text || item.title || (done ? 'Task completed' : 'Task reopened')).trim() ||
        (done ? 'Task completed' : 'Task reopened');
      logClientActivity?.({
        clientId: freshClient.id,
        clientName: freshClient.name || '',
        type: done ? 'task_completed' : 'task_reopened',
        title: done ? title : `Reopened: ${title}`,
        body: categoryKey ? `Category: ${categoryKey}` : '',
        source: 'manual',
        meta: {
          todoId: item.id,
          categoryKey,
          cycleStart: Number(cycleStart) || null,
          done: savedDone,
          actorEmail: user?.email || '',
        },
      });

      return {
        ok: true,
        done: savedDone,
        scope: 'primary',
        cycleStart: Number(cycleStart) || null,
        categoryKey,
      };
    },
    [resolveClient, newRecurringTodoRowId, logClientActivity, user?.email],
  );

  // Batch update multiple to-do categories in a single Firestore write.
  // This is important because calling `updateClientTodo` multiple times in a row
  // would otherwise overwrite earlier category updates based on stale client state.
  const updateClientTodosBatch = async (client, cycleStart, categoryKeyToData) => {
    const freshClient = resolveClient(client) || client;
    let cycles = ensureCurrentCycleTodoData(freshClient, cycleStart);
    const cycleData = cycles[String(cycleStart)] || {};
    const prevByKey = { ...cycleData };
    cycles[String(cycleStart)] = {
      ...cycleData,
      ...categoryKeyToData,
    };
    const period = getBillingPeriod(freshClient.billingDay || 1, 0);
    if (String(cycleStart) === String(period.start)) {
      const slice = cycles[String(cycleStart)];
      const { cycleDataByCategory, changed } = reconcileRecurringTodoInstances(
        slice,
        period.start,
        period.end,
        newRecurringTodoRowId,
      );
      if (changed) cycles[String(cycleStart)] = cycleDataByCategory;
    }
    cycles = propagateSubtasksAcrossCycles(cycles).cycles;
    const teamAccessPatch = buildTeamAccessMergeForTodoAssignees(freshClient, cycles);
    await updateDoc(doc(db, 'clients', freshClient.id), { todoCycles: cycles, ...teamAccessPatch });
    for (const [categoryKey, nextCategoryData] of Object.entries(categoryKeyToData || {})) {
      logTodoDoneTransitions(
        freshClient,
        categoryKey,
        cycleStart,
        prevByKey[categoryKey]?.items || [],
        cycles[String(cycleStart)]?.[categoryKey]?.items || nextCategoryData?.items || [],
      );
    }
    const actorName = staffDisplayName({
      email: user?.email,
      displayName: user?.displayName,
    });
    const staffSet = new Set(staffEmails || []);
    const skipRecipientEmails = portalUserEmailsForClient(freshClient).filter(
      (email) => !staffSet.has(email),
    );
    const batchDocs = Object.entries(categoryKeyToData || {}).flatMap(
      ([categoryKey, nextCategoryData]) =>
        collectTodoChangeNotifications({
          prevItems: prevByKey[categoryKey]?.items || [],
          nextItems: nextCategoryData?.items || [],
          actorEmail: user?.email,
          actorName,
          clientId: freshClient.id,
          clientName: freshClient.name,
          categoryKey,
          skipRecipientEmails,
        }),
    );
    createInboxNotifications(batchDocs).catch(() => {});
  };
  const deleteClientTodoItem = useCallback(
    async (
      clientId,
      cycleStart,
      categoryKey,
      itemId,
      { subtaskId, scope = 'occurrence' } = {},
    ) => {
      const client = resolveClient(clientId);
      if (!client?.id) return false;

      if (subtaskId) {
        const ref = doc(db, 'clients', client.id);
        let removed = false;
        await runTransaction(db, async (tx) => {
          removed = false;
          const snap = await tx.get(ref);
          if (!snap.exists()) return;
          const live = { ...client, ...(snap.data() || {}), id: client.id };
          let cycles = ensureCurrentCycleTodoData(live, cycleStart);
          cycles = propagateSubtasksAcrossCycles(cycles).cycles;
          const result = removeSubtaskFromCycles(cycles, {
            categoryKey,
            todoId: itemId,
            subtaskId,
          });
          if (!result.removed) return;
          removed = true;
          const teamAccessPatch = buildTeamAccessMergeForTodoAssignees(
            live,
            result.cycles,
          );
          tx.update(ref, { todoCycles: result.cycles, ...teamAccessPatch });
        });
        return removed;
      }

      const todoState = getTodoStateForCycle(client, cycleStart);
      const catTodo = todoState[categoryKey] || { closed: false, items: [] };
      const item = (catTodo.items || []).find((i) => i?.id === itemId);
      if (!item) return false;

      let cycles = ensureCurrentCycleTodoData(client, cycleStart);
      // Make sure the row the UI is looking at exists in the cycle map we
      // mutate (virtual materialization could otherwise use a different id).
      {
        const cycleKey = String(cycleStart);
        const cat = cycles[cycleKey]?.[categoryKey] || { closed: false, items: [] };
        const hasId = (cat.items || []).some((i) => i?.id === itemId);
        const hasSeriesDue =
          item.recurring &&
          (cat.items || []).some(
            (i) =>
              i?.recurring &&
              !i.done &&
              String(i.recurringId || i.id || '') ===
                String(item.recurringId || item.id || '') &&
              Number(i.dueDate || 0) &&
              Number(item.dueDate || 0) &&
              new Date(i.dueDate).toDateString() ===
                new Date(item.dueDate).toDateString(),
          );
        if (!hasId && !hasSeriesDue) {
          cycles[cycleKey] = {
            ...(cycles[cycleKey] || {}),
            [categoryKey]: { ...cat, items: [...(cat.items || []), item] },
          };
        }
      }

      // Recurring + "delete all future": end the whole series everywhere.
      if (item.recurring && scope === 'series') {
        const rid = String(item.recurringId || item.id || '');
        const { cycles: endedCycles, touched } = removeRecurringSeriesFromAllCycles(
          cycles,
          categoryKey,
          rid,
        );
        if (!touched) return false;
        const teamAccessPatch = buildTeamAccessMergeForTodoAssignees(
          client,
          endedCycles,
        );
        await updateDoc(doc(db, 'clients', client.id), {
          todoCycles: endedCycles,
          ...teamAccessPatch,
        });
        return true;
      }

      let recurringSkipKey = '';
      const seriesId = item.recurring
        ? String(item.recurringId || item.id || '')
        : '';
      if (item.recurring) {
        recurringSkipKey = recurringAnchorKey(seriesId, item.dueDate);
      }

      const { cycles: strippedCycles, removed } = removeTodoItemFromAllCycles(
        cycles,
        categoryKey,
        itemId,
        {
          recurringSkipKey,
          matchRecurringId: seriesId,
          matchDueDate: item.dueDate,
        },
      );
      if (!removed) return false;

      cycles = strippedCycles;
      if (recurringSkipKey) {
        cycles = ensureRecurringSkipOnCategory(
          cycles,
          String(cycleStart),
          categoryKey,
          recurringSkipKey,
        );
      }

      // Occurrence-only delete: keep a series template so later cycles can still
      // spawn the next due date — but never put a replacement back into this cycle
      // (that made deletes look like they did nothing).
      if (item.recurring && scope === 'occurrence') {
        const rid = seriesId;
        const seriesStillAlive = Object.values(cycles).some((cycleData) => {
          const cat = cycleData?.[categoryKey];
          return (cat?.items || []).some(
            (row) =>
              row?.recurring &&
              !row.done &&
              String(row.recurringId || row.id || '') === rid,
          );
        });
        const cycleKey = String(cycleStart);
        const cat = cycles[cycleKey]?.[categoryKey] || {
          closed: false,
          items: [],
        };
        const hasTemplate = (cat.recurringSeriesTemplates || []).some(
          (t) => String(t?.recurringId || t?.id || '') === rid,
        );
        if (!seriesStillAlive && !hasTemplate) {
          cycles[cycleKey] = {
            ...(cycles[cycleKey] || {}),
            [categoryKey]: upsertRecurringSeriesTemplate(cat, item),
          };
        }
      }

      const period = getBillingPeriod(client.billingDay || 1, 0);
      if (String(cycleStart) === String(period.start)) {
        const slice = cycles[String(cycleStart)];
        const { cycleDataByCategory, changed } = reconcileRecurringTodoInstances(
          slice,
          period.start,
          period.end,
          newRecurringTodoRowId,
        );
        if (changed) cycles[String(cycleStart)] = cycleDataByCategory;
      }

      // After reconcile, make sure the deleted occurrence did not come back.
      if (recurringSkipKey) {
        cycles = ensureRecurringSkipOnCategory(
          cycles,
          String(cycleStart),
          categoryKey,
          recurringSkipKey,
        );
        const scrub = removeTodoItemFromAllCycles(
          cycles,
          categoryKey,
          itemId,
          {
            recurringSkipKey,
            matchRecurringId: seriesId,
            matchDueDate: item.dueDate,
          },
        );
        cycles = scrub.cycles;
      }

      const teamAccessPatch = buildTeamAccessMergeForTodoAssignees(client, cycles);
      await updateDoc(doc(db, 'clients', client.id), {
        todoCycles: cycles,
        ...teamAccessPatch,
      });
      return true;
    },
    [resolveClient, newRecurringTodoRowId],
  );

  /** Attach a Google Drive file to a task (and optional legacy documents list). */
  const attachClientDriveFile = useCallback(
    async (client, driveFile, options = {}) => {
      if (!client?.id || !driveFile?.id) throw new Error('Missing client or Drive file.');

      const {
        linkedTodoId = null,
        linkedTodoText = null,
        linkedCategoryKey = null,
        linkedCycleStart = null,
      } = options;

      if (linkedTodoId) {
        const freshClient = clients.find((c) => c.id === client.id) || client;
        const cycleKey = String(linkedCycleStart);
        const cat = freshClient.todoCycles?.[cycleKey]?.[linkedCategoryKey];
        const item = (cat?.items || []).find((i) => i.id === linkedTodoId);
        if (item && getTodoAttachments(item).length >= MAX_TODO_ATTACHMENTS) {
          throw new Error(`Maximum ${MAX_TODO_ATTACHMENTS} attachments per task.`);
        }
      }

      const record = buildDriveDocumentRecord({
        driveFile,
        uploadedBy: user?.email || myAdminDoc?.email || '',
        linkedTodoId,
        linkedTodoText,
        linkedCategoryKey,
        linkedCycleStart,
      });

      const freshClient = clients.find((c) => c.id === client.id) || client;
      const existingDocs = Array.isArray(freshClient.documents) ? freshClient.documents : [];
      const documents = existingDocs.some(
        (d) => d.id === record.id || d.driveFileId === record.driveFileId,
      )
        ? existingDocs
        : [...existingDocs, record];
      const patch = { documents };

      if (linkedTodoId && linkedCategoryKey != null && linkedCycleStart != null) {
        const cycles = ensureCurrentCycleTodoData(freshClient, linkedCycleStart);
        const cycleKey = String(linkedCycleStart);
        const catTodo = cycles[cycleKey]?.[linkedCategoryKey];
        if (catTodo?.items) {
          const nextItems = catTodo.items.map((item) => {
            if (item.id !== linkedTodoId) return item;
            const already = getTodoAttachments(item).some(
              (a) => a.id === record.id || a.driveFileId === record.driveFileId,
            );
            return already ? item : addAttachmentToItem(item, record);
          });
          cycles[cycleKey] = {
            ...cycles[cycleKey],
            [linkedCategoryKey]: { ...catTodo, items: nextItems },
          };
          patch.todoCycles = cycles;
          Object.assign(
            patch,
            buildTeamAccessMergeForTodoAssignees(freshClient, cycles),
          );
        }
      }

      await updateDoc(doc(db, 'clients', client.id), patch);
      await logClientActivity({
        clientId: client.id,
        clientName: client.name || '',
        type: 'file_upload',
        title: `Drive file attached: ${record.name}`,
        body: linkedTodoText ? `Attached to task: ${linkedTodoText}` : '',
        source: 'system',
        meta: {
          documentId: record.id,
          driveFileId: record.driveFileId,
          fileName: record.name,
          sizeBytes: record.sizeBytes,
          linkedTodoId,
        },
      });
      return record;
    },
    [clients, user?.email, myAdminDoc?.email, logClientActivity],
  );

  /** Attach a Google Drive file to a custom project (+ client documents index). */
  const attachProjectDriveFile = useCallback(
    async (client, project, driveFile) => {
      if (!client?.id || !project?.id || !driveFile?.id) {
        throw new Error('Missing client, project, or Drive file.');
      }
      const existing = getProjectAttachments(project);
      if (existing.length >= MAX_PROJECT_ATTACHMENTS) {
        throw new Error(`Maximum ${MAX_PROJECT_ATTACHMENTS} attachments per project.`);
      }

      const record = buildDriveDocumentRecord({
        driveFile,
        uploadedBy: user?.email || myAdminDoc?.email || '',
        linkedProjectId: project.id,
        linkedProjectTitle: project.title || '',
      });

      if (
        existing.some((a) => a.id === record.id || a.driveFileId === record.driveFileId)
      ) {
        return record;
      }

      await updateDoc(doc(db, 'projects', project.id), {
        attachments: [...existing, record],
      });

      const freshClient = clients.find((c) => c.id === client.id) || client;
      const existingDocs = Array.isArray(freshClient.documents) ? freshClient.documents : [];
      if (
        !existingDocs.some((d) => d.id === record.id || d.driveFileId === record.driveFileId)
      ) {
        await updateDoc(doc(db, 'clients', client.id), {
          documents: [...existingDocs, record],
        });
      }

      await logClientActivity({
        clientId: client.id,
        clientName: client.name || '',
        type: 'file_upload',
        title: `Drive file attached: ${record.name}`,
        body: `Attached to project: ${project.title || project.id}`,
        source: 'system',
        meta: {
          documentId: record.id,
          driveFileId: record.driveFileId,
          fileName: record.name,
          sizeBytes: record.sizeBytes,
          linkedProjectId: project.id,
        },
      });
      return record;
    },
    [clients, user?.email, myAdminDoc?.email, logClientActivity],
  );

  /** Remove a task/client attachment record (does not delete the Drive file). */
  const removeClientDocument = useCallback(
    async (client, documentId) => {
      if (!client?.id || !documentId) return;
      const freshClient = clients.find((c) => c.id === client.id) || client;
      const documents = (freshClient.documents || []).filter((d) => d.id !== documentId);
      const todoCycles = removeDocumentFromTodoCycles(
        freshClient.todoCycles || {},
        documentId,
      );
      await updateDoc(doc(db, 'clients', client.id), { documents, todoCycles });
    },
    [clients],
  );

  /** Remove a project attachment (and matching client documents entry). */
  const removeProjectAttachment = useCallback(
    async (client, project, documentId) => {
      if (!project?.id || !documentId) return;
      const next = getProjectAttachments(project).filter((a) => a.id !== documentId);
      await updateDoc(doc(db, 'projects', project.id), { attachments: next });
      if (client?.id) {
        const freshClient = clients.find((c) => c.id === client.id) || client;
        const documents = (freshClient.documents || []).filter((d) => d.id !== documentId);
        if (documents.length !== (freshClient.documents || []).length) {
          await updateDoc(doc(db, 'clients', client.id), { documents });
        }
      }
    },
    [clients],
  );

  // Periodically materialize missing recurring rows (e.g. weekly anchors) even when
  // no one edits a category that billing period.
  useEffect(() => {
    if (!user || !clients?.length) return;

    const run = async () => {
      if (recurringTodoReconcileInFlightRef.current) return;
      recurringTodoReconcileInFlightRef.current = true;
      try {
        for (const client of clients) {
          if (!client?.id) continue;
          try {
            await runTransaction(db, async (tx) => {
              const ref = doc(db, 'clients', client.id);
              const snap = await tx.get(ref);
              if (!snap.exists()) return;
              const data = snap.data() || {};
              const live = { ...client, ...data, id: client.id };
              const bd = live.billingDay || 1;
              const period = getBillingPeriod(bd, 0);
              const key = String(period.start);
              const prevStart = getBillingPeriod(bd, -1).start;
              const prevData = (data.todoCycles || {})[String(prevStart)] || {};
              const categoryKeys = [
                ...getEnabledRetainerCategoryNames(live).map((cat) => todoCategoryKey(cat)),
                ...Object.keys(prevData),
                ...Object.keys((data.todoCycles || {})[key] || {}),
              ];
              const { cycles, changed } = maintainCurrentCycleTodos({
                todoCycles: data.todoCycles || {},
                prevCycleData: prevData,
                cycleStartMs: period.start,
                cycleEndMs: period.end,
                newTodoId: newRecurringTodoRowId,
                categoryKeys,
              });
              if (!changed) return;
              const teamAccessPatch = buildTeamAccessMergeForTodoAssignees(live, cycles);
              tx.update(ref, { todoCycles: cycles, ...teamAccessPatch });
            });
          } catch {
            // Offline / permission — skip
          }
        }
      } finally {
        recurringTodoReconcileInFlightRef.current = false;
      }
    };

    run();
    const interval = setInterval(run, 2 * 60 * 60 * 1000);
    return () => clearInterval(interval);
  }, [clients, user, newRecurringTodoRowId]);

  // Extracted to utils/billingEngine.js; bind the live collections here.
  const liveShiftIds = useMemo(() => getLiveShiftIdSet(timesheets), [timesheets]);
  const getTaskDurationForBilling = useCallback(
    (task) => getTaskDuration(task, { liveShiftIds }),
    [liveShiftIds],
  );
  const getGlobalRetainerStats = (client, mStart, mEnd) =>
    computeGlobalRetainerStats(client, mStart, mEnd, {
      taskLogs,
      expenses,
      addons,
      timesheets,
    });

  // Export Logic & Filtering
  const getDateRange = () => {
    const now = new Date();
    let start, end;
    if (dateFilterType === 'day') { start = new Date(now.setHours(0,0,0,0)).getTime(); end = new Date(now.setHours(23,59,59,999)).getTime(); } 
    else if (dateFilterType === 'week') {
      const day = now.getDay(); const diffToMonday = now.getDate() - day + (day === 0 ? -6 : 1);
      const monday = new Date(now.setDate(diffToMonday)); start = new Date(monday.setHours(0,0,0,0)).getTime();
      const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6); end = new Date(sunday.setHours(23,59,59,999)).getTime();
    } 
    else if (dateFilterType === 'month') { start = new Date(now.getFullYear(), now.getMonth(), 1).getTime(); end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999).getTime(); } 
    else if (dateFilterType === 'custom' && customDateRange.start && customDateRange.end) { start = new Date(customDateRange.start).getTime(); end = new Date(customDateRange.end).setHours(23,59,59,999); } 
    else return { start: null, end: null };
    return { start, end };
  };

  const currentRange = getDateRange();
  const filteredTimesheets = timesheets.filter(shift => {
    const matchesSearch = searchQuery === '' || String(shift.employeeName || '').toLowerCase().includes(searchQuery.toLowerCase()) || taskLogs.some(t => t.shiftId === shift.id && String(t.clientName || '').toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesClient = clientFilter === '' || taskLogs.some(t => t.shiftId === shift.id && t.clientName === clientFilter);
    let matchesDate = true;
    if (currentRange.start && currentRange.end) matchesDate = shift.clockInTime >= currentRange.start && shift.clockInTime <= currentRange.end;
    return matchesSearch && matchesClient && matchesDate;
  });

  const toggleShiftAccordion = (shiftId) => { setExpandedShifts(prev => ({ ...prev, [shiftId]: !prev[shiftId] })); };
  const toggleClientAccordion = (clientId) => { setExpandedClients(prev => ({ ...prev, [clientId]: !prev[clientId] })); };

  const startEditing = (type, item) => {
    setEditingItem({ type, id: item.id, notes: item.notes || '' });
    const clockInDate = formatMsForDatetimeLocal(item.clockInTime);
    if (type === 'shift') {
      const rawHours = getShiftDuration(item) / 3600000;
      const steppedHours =
        roundHoursToMinute(Math.min(12, Math.max(0, rawHours))) ||
        (rawHours > 0 ? 1 / 60 : 0);
      const origIn = Number(item.clockInTime || 0);
      const origOut = Number(item.clockOutTime || 0);
      const origDuration = Number(item.duration ?? item.totalSavedDuration ?? 0);
      const breakMs =
        origIn && origOut && origOut > origIn && origDuration > 0
          ? Math.max(0, origOut - origIn - origDuration)
          : 0;
      const clockOutDate =
        item.clockOutTime
          ? formatMsForDatetimeLocal(item.clockOutTime)
          : origIn && steppedHours > 0
            ? formatMsForDatetimeLocal(
                origIn + steppedHours * 3600000 + breakMs,
              )
            : '';
      setEditValues({
        ...item,
        clockInDate,
        clockOutDate,
        editDurationHours: steppedHours,
        editBreakMs: breakMs,
      });
      return;
    }
    const billingTarget = item.projectId
      ? `project_${item.projectId}`
      : `retainer_${item.projectName || ''}`;
    const rawHours = getTaskDurationHours(item, getTaskDurationForBilling);
    const steppedHours =
      roundHoursToMinute(Math.min(12, Math.max(0, rawHours))) ||
      (rawHours > 0 ? 1 / 60 : 0);
    const clockOutDate =
      item.clockOutTime
        ? formatMsForDatetimeLocal(item.clockOutTime)
        : Number(item.clockInTime) && steppedHours > 0
          ? formatMsForDatetimeLocal(
              Number(item.clockInTime) + steppedHours * 3600000,
            )
          : '';
    setEditValues({
      ...item,
      clockInDate,
      clockOutDate,
      editDurationHours: steppedHours,
      billingTarget,
      clientName: item.clientName || '',
    });
  };

  const syncEditDurationFromEnds = (clockInDate, clockOutDate, breakMs = 0) => {
    const inMs = parseDatetimeLocalToMs(clockInDate);
    const outMs = parseDatetimeLocalToMs(clockOutDate);
    if (!Number.isFinite(inMs) || !Number.isFinite(outMs) || outMs <= inMs) {
      return 0;
    }
    return roundHoursToMinute(
      Math.min(12, Math.max(0, (outMs - inMs - Number(breakMs || 0)) / 3600000)),
    );
  };

  const syncEditClockOutFromDuration = (
    clockInDate,
    durationHours,
    breakMs = 0,
  ) => {
    const inMs = parseDatetimeLocalToMs(clockInDate);
    if (!Number.isFinite(inMs)) return '';
    const hours = Number(durationHours) || 0;
    if (hours <= 0) return '';
    return formatMsForDatetimeLocal(
      inMs + hours * 3600000 + Number(breakMs || 0),
    );
  };

  const saveEdit = async () => {
    if (editingItem.type === 'task' && (!editValues.clientName || !editValues.billingTarget)) {
      window.alert('Please select both Client and Billing Target for the task.');
      return;
    }
    const coll = editingItem.type === 'shift' ? 'timesheets' : 'taskLogs';
    const clockInMs = parseDatetimeLocalToMs(editValues.clockInDate);
    if (!Number.isFinite(clockInMs)) {
      window.alert('Clock in time is invalid. Use the date and time picker.');
      return;
    }

    const durationHours = Number(editValues.editDurationHours || 0);
    const clockOutMs = parseDatetimeLocalToMs(editValues.clockOutDate);
    let durationMs = 0;
    if (Number.isFinite(clockOutMs) && clockOutMs > clockInMs) {
      const breakMs =
        editingItem.type === 'shift' ? Number(editValues.editBreakMs || 0) : 0;
      durationMs = Math.max(0, clockOutMs - clockInMs - breakMs);
    } else if (durationHours > 0) {
      durationMs = durationHours * 3600000;
    }
    if (durationMs <= 0) {
      window.alert('Please set a duration or clock-out time after clock-in.');
      return;
    }
    const breakMs = Number(editValues.editBreakMs || 0);

    const updates =
      editingItem.type === 'shift'
        ? {
            clockInTime: clockInMs,
            clockOutTime: clockInMs + durationMs + breakMs,
            duration: durationMs,
            totalSavedDuration: durationMs,
            status: 'completed',
            lastResumeTime: deleteField(),
          }
        : {
            clockInTime: clockInMs,
            clockOutTime: clockInMs + durationMs,
            duration: durationMs,
            totalSavedDuration: durationMs,
            status: 'completed',
            lastResumeTime: deleteField(),
          };

    if (editingItem.type === 'task') {
      const clientName = editValues.clientName || '';
      const client = clients.find((c) => c.name === clientName);
      updates.clientId = client?.id ?? null;
      updates.clientName = clientName;
      updates.notes = editValues.notes || '';
      const bt = editValues.billingTarget || '';
      if (bt.startsWith('project_')) {
        updates.projectId = bt.replace('project_', '');
        const proj = projects.find((p) => p.id === updates.projectId);
        updates.projectName = proj ? proj.title : 'Custom Project';
      } else {
        updates.projectId = null;
        updates.projectName = bt.replace('retainer_', '') || GENERAL_LABEL;
      }
    }

    try {
      await updateDoc(doc(db, coll, editingItem.id), updates);
      if (editingItem.type === 'task') {
        notifyTextMentions({
          text: editValues.notes || '',
          prevText: editingItem.notes || '',
          title: updates.projectName
            ? `Work notes · ${updates.projectName}`
            : 'Work notes',
          clientId: updates.clientId || null,
          clientName: updates.clientName || null,
        });
      }
      setEditingItem(null);
    } catch (err) {
      window.alert(err?.message || 'Could not save changes.');
    }
  };

  const exportCSV = () => {
    let rows = [["Employee", "Date", "Client", "Task Type", "Start", "End", "Duration", "Notes", "Association"]];
    const exportedTaskIds = new Set();
    filteredTimesheets.forEach(shift => {
      const shiftDate = new Date(shift.clockInTime).toLocaleDateString();
      const tasks = getTasksForShift(taskLogs, shift.id);
      
      if (tasks.length === 0) {
        // Shift with no FK-linked tasks: do not invent a billable "General Shift" row.
        rows.push([
          shift.employeeName, shiftDate, "UNRESOLVED", "NO_TASKS",
          new Date(shift.clockInTime).toLocaleTimeString(),
          shift.clockOutTime ? new Date(shift.clockOutTime).toLocaleTimeString() : "Active",
          formatTime(getShiftDuration(shift)),
          "",
          "shift_without_tasks",
        ]);
      } else {
        tasks.forEach(t => {
          if (clientFilter && t.clientName !== clientFilter) return;
          exportedTaskIds.add(t.id);
          rows.push([
            shift.employeeName, shiftDate, t.clientName, t.projectName,
            new Date(t.clockInTime).toLocaleTimeString(),
            t.clockOutTime ? new Date(t.clockOutTime).toLocaleTimeString() : "Active",
            formatTime(getTaskDurationForBilling(t)),
            t.notes || "",
            "shiftId",
          ]);
        });
      }
    });

    // Surface tasks that have no resolvable parent so they cannot vanish from exports.
    getUnassignedTasks(taskLogs, timesheets).forEach((t) => {
      if (exportedTaskIds.has(t.id)) return;
      if (clientFilter && t.clientName !== clientFilter) return;
      if (currentRange.start && currentRange.end) {
        const cin = Number(t.clockInTime || 0);
        if (cin < currentRange.start || cin > currentRange.end) return;
      }
      rows.push([
        t.employeeName || "UNRESOLVED",
        t.clockInTime ? new Date(t.clockInTime).toLocaleDateString() : "",
        t.clientName || "UNRESOLVED",
        t.projectName || "UNRESOLVED",
        t.clockInTime ? new Date(t.clockInTime).toLocaleTimeString() : "",
        t.clockOutTime ? new Date(t.clockOutTime).toLocaleTimeString() : "Active",
        formatTime(getTaskDurationForBilling(t)),
        t.notes || "",
        `UNRESOLVED:${t.shiftId || "missing_shiftId"}`,
      ]);
    });

    // Quote every field so commas/quotes/newlines in names or notes can't
    // shift columns in the export.
    const csvContent = rows
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `Ignite_Report_${new Date().toLocaleDateString().replace(/[/\\]/g, '-')}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const exportPDF = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      window.alert(
        'Could not open the report window. Allow pop-ups for this site and try again.',
      );
      return;
    }
    let html = `
      <html>
        <head>
          <title>Ignite PM Timesheet Report</title>
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 40px; color: #333; }
            h2 { color: #fd7414; border-bottom: 2px solid #eee; padding-bottom: 10px; }
            .meta { color: #666; margin-bottom: 30px; font-size: 14px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 14px; }
            th, td { border: 1px solid #ddd; padding: 12px; text-align: left; }
            th { background-color: #f8fafc; font-weight: bold; color: #475569; }
            tr:nth-child(even) { background-color: #fcfcfc; }
            .shift-row { background-color: #f1f5f9 !important; font-weight: bold; }
          </style>
        </head>
        <body>
          <h2>Ignite PM Timesheet Report</h2>
          <div class="meta">
            Generated on: ${new Date().toLocaleString()}<br/>
            Filter: ${esc(dateFilterType).toUpperCase()} | Client: ${esc(clientFilter || 'All')}
          </div>
          <table>
            <thead>
              <tr>
                <th>Employee</th>
                <th>Date</th>
                <th>Client / Task</th>
                <th>Clock In</th>
                <th>Clock Out</th>
                <th>Duration</th>
              </tr>
            </thead>
            <tbody>
    `;

    filteredTimesheets.forEach(shift => {
      const tasks = getTasksForShift(taskLogs, shift.id);
      
      html += `
        <tr class="shift-row">
          <td>${esc(shift.employeeName)}</td>
          <td>${new Date(shift.clockInTime).toLocaleDateString()}</td>
          <td colspan="3"><strong>Total Shift Time</strong></td>
          <td>${formatTime(getShiftDuration(shift))}</td>
        </tr>
      `;

      if (tasks.length > 0) {
        tasks.forEach(t => {
          if (clientFilter && t.clientName !== clientFilter) return;
          html += `
            <tr>
              <td></td>
              <td></td>
              <td>${esc(t.clientName)} - ${esc(t.projectName)}<br/><small style="color:#666">${esc(t.notes)}</small></td>
              <td>${new Date(t.clockInTime).toLocaleTimeString()}</td>
              <td>${t.clockOutTime ? new Date(t.clockOutTime).toLocaleTimeString() : 'Active'}</td>
              <td>${formatTime(getTaskDuration(t))}</td>
            </tr>
          `;
        });
      } else {
        html += `
          <tr>
            <td></td>
            <td></td>
            <td colspan="4"><em>No FK-linked tasks (UNRESOLVED — not inventing General Shift)</em></td>
          </tr>
        `;
      }
    });

    const unassigned = getUnassignedTasks(taskLogs, timesheets);
    if (unassigned.length > 0) {
      html += `
        <tr class="shift-row">
          <td colspan="6"><strong>Unassigned tasks (${unassigned.length})</strong></td>
        </tr>
      `;
      unassigned.forEach((t) => {
        if (clientFilter && t.clientName !== clientFilter) return;
        html += `
          <tr>
            <td>${esc(t.employeeName || 'UNRESOLVED')}</td>
            <td>${t.clockInTime ? new Date(t.clockInTime).toLocaleDateString() : ''}</td>
            <td>${esc(t.clientName || 'UNRESOLVED')} - ${esc(t.projectName || 'UNRESOLVED')}<br/><small style="color:#666">${esc(t.notes)} · shiftId: ${esc(t.shiftId || 'missing')}</small></td>
            <td>${t.clockInTime ? new Date(t.clockInTime).toLocaleTimeString() : ''}</td>
            <td>${t.clockOutTime ? new Date(t.clockOutTime).toLocaleTimeString() : 'Active'}</td>
            <td>${formatTime(getTaskDuration(t))}</td>
          </tr>
        `;
      });
    }

    html += `</tbody></table></body></html>`;
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 500);
  };

  // Render Checks
  if (loading || (user && !adminDocReady)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f0f11]">
        <RotateCw className="w-8 h-8 text-[#fd7414] animate-spin" />
      </div>
    );
  }

  // Global Auth Gate — wait for portal client lookup so we don't flash Access Denied.
  if (
    user &&
    !isUserAdmin &&
    !isClientUser &&
    !userEmailLower.endsWith('@ignitepm.com') &&
    !(ENABLE_DEMOS && (user.uid === 'demo-user-123' || user.uid === 'demo-client-123'))
  ) {
    if (!portalClientsReady) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#0f0f11]">
          <RotateCw className="w-8 h-8 text-[#fd7414] animate-spin" />
        </div>
      );
    }
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#0f0f11] p-6">
        <div className="bg-white p-12 rounded-[40px] shadow-2xl border border-slate-100 text-center max-w-sm w-full">
          <Shield className="w-16 h-16 text-red-500 mx-auto mb-6" />
          <h2 className="text-2xl font-black mb-2">Access Denied</h2>
          <p className="text-slate-500 text-sm mb-6 font-medium">
            Signed in as <span className="text-slate-800 font-bold">{String(user?.email || '').trim() || user?.uid || 'unknown'}</span>. This email is not linked to a client portal yet.
          </p>
          <p className="text-slate-400 text-xs mb-6">
            Ignite: open the client → Authorized Emails → confirm this exact address → Save Profile → Resend invite.
          </p>
          <button
            type="button"
            onClick={async () => {
              setPortalClientsReady(false);
              try {
                await authedFetch('/.netlify/functions/portal-sync-access', {});
              } catch {
                /* retry still reloads via effect below */
              }
              // Force effect to re-run by toggling ready; remount lookup:
              window.location.reload();
            }}
            className="w-full bg-black text-white p-4 rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-slate-800 transition-all mb-3"
          >
            Retry access
          </button>
          <button onClick={() => { setUser(null); signOut(auth); }} className="w-full bg-slate-100 text-slate-600 p-4 rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-slate-200 transition-all">Sign Out</button>
        </div>
      </div>
    );
  }

  // --- LOGIN SCREEN ---
  if (!user) {
    const path =
      typeof window !== 'undefined' ? window.location.pathname || '' : '';
    if (path.startsWith('/set-password')) {
      return <PortalSetPasswordPage />;
    }
    return (
      <div className="ignite-glow min-h-screen flex flex-col items-center justify-center p-6">
        <div className="mb-8 flex flex-col items-center text-center">
          <IgniteWordmark size="lg" />
          <p className="mt-4 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Ignite <span className="text-[#fd7414]">What&apos;s Next.</span>
          </p>
        </div>
        <div className="bg-white p-8 sm:p-10 rounded-[32px] shadow-2xl shadow-black/40 border border-white/10 flex flex-col items-center max-w-sm w-full text-center">
          <h1 className="text-xl font-bold text-slate-900 mb-1 tracking-tight">Sign in</h1>
          <p className="text-slate-400 font-bold mb-6 uppercase tracking-widest text-[10px]">Client Portal &amp; Team Workspace</p>
          
          {error && <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm mb-4 font-bold">{error}</div>}
          
          <form onSubmit={handleEmailAuth} className="w-full space-y-3 mb-4 text-left">
            <input type="email" placeholder="Email Address" value={email} onChange={e => setEmail(e.target.value)} className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-[#fd7414]" required />
            <input type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-[#fd7414]" required />
            
            <button type="submit" className="w-full bg-[#fd7414] text-white py-4 rounded-2xl font-black transition-all shadow-lg hover:bg-[#e66a12] active:scale-95 text-lg">
              Sign In
            </button>
          </form>

          <div className="flex flex-col gap-2 justify-center items-center w-full px-2 mb-6">
            <button type="button" onClick={handleResetPassword} className="text-xs font-bold text-slate-500 hover:text-[#fd7414] transition-colors">
              Forgot Password?
            </button>
          </div>

          <div className="relative w-full flex items-center justify-center mb-6">
            <div className="border-t border-slate-200 w-full"></div>
            <span className="bg-white px-3 text-[10px] font-black uppercase text-slate-300 absolute">OR</span>
          </div>

          <div className="w-full space-y-3">
            <button onClick={loginWithGoogle} type="button" className="w-full bg-black text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-3 hover:bg-slate-800 transition-all shadow-lg active:scale-95">
              Sign in with Google
            </button>
            {ENABLE_DEMOS && (
              <div className="flex gap-2">
                <button onClick={enterDemoMode} type="button" className="flex-1 bg-slate-100 text-slate-500 py-3 rounded-2xl font-bold text-[10px] uppercase tracking-widest hover:bg-slate-200 transition-all">Admin Demo</button>
                <button onClick={enterClientDemo} type="button" className="flex-1 bg-slate-100 text-slate-500 py-3 rounded-2xl font-bold text-[10px] uppercase tracking-widest hover:bg-slate-200 transition-all">Client Demo</button>
              </div>
            )}
          </div>
        </div>
        <p className="mt-6 text-xs font-medium text-white/40">
          Ignite Performance Marketing ·{' '}
          <a href="https://ignitepm.com" target="_blank" rel="noreferrer" className="hover:text-white/70">
            ignitepm.com
          </a>
        </p>
      </div>
    );
  }

  const kioskRouteProps = {
    user,
    activeShift,
    activeTask,
    activeTasks,
    liveDuration,
    liveTaskDuration,
    liveTaskDurationsById,
    clients: clients
      .filter(isClientActiveForWork)
      .filter((c) =>
        teamMemberCanViewClient(
          c,
          String(user?.email || myAdminDoc?.email || '').trim().toLowerCase(),
        ),
      ),
    selectableRetainers,
    GENERAL_LABEL,
    clientActiveProjects,
    policy,
    selectedClient,
    setSelectedClient,
    selectedBillingTarget,
    setSelectedBillingTarget,
    activeTaskNotes,
    setActiveTaskNotes,
    clientsFull: clients,
    getBillingPeriod,
    taskLogs,
    handleClockIn,
    handleEndBreak,
    handleStartTask,
    handleStopTask,
    handleResumeTask,
    handleTakeBreak,
    handleClockOut,
    getGlobalRetainerStats: (client, start, end) =>
      getGlobalRetainerStats(client, start, end),
    formatTime,
    onLogSocialAdSpend: logSocialAdSpend,
    onLogClientExpense: logKioskClientExpense,
    fxToCad,
    fxRatesDoc,
    getTodoStateForCycle,
    updateClientTodo,
    setClientTodoItemDone,
    deleteClientTodoItem,
    todoCategoryKey,
    projects,
    queueKioskTaskStart,
    userTodos,
    updateUserTodos,
    adminUsers,
    staffEmails,
    notifyTextMentions,
    currentUserRole,
    staffEmail: String(user?.email || myAdminDoc?.email || '').trim().toLowerCase(),
    attachClientDriveFile,
    removeClientDocument,
    attachProjectDriveFile,
    removeProjectAttachment,
    notifications: inboxNotifications,
    dismissNotification: dismissInboxNotification,
    dismissAllNotifications: dismissAllInboxNotifications,
    navigateToClient: (id) => navigate(`/clients/${id}`),
    timesheets,
    getShiftDuration,
    generateAiSummary: async ({ scope = 'overall', clientId = null } = {}) => {
      const context = buildAiSummaryPayload({
        scope,
        clientId,
        clients,
        getTodoStateForCycle,
        getBillingPeriod,
        getGlobalRetainerStats,
        timesheets,
        taskLogs,
        getShiftDuration,
        getTaskDuration: getTaskDurationForBilling,
        user,
        role: currentUserRole,
      });
      const resp = await authedFetch('/.netlify/functions/gemini-summarize', { context });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data?.error || 'Could not generate AI summary.');
      }
      return data;
    },
  };

  const adminDashboardBaseProps = {
    adminTab,
    setAdminTab,
    currentUserRole,
    previewClientPortal: (clientId) => setPortalPreviewClientId(clientId),
    notifySettings,
    updateNotifySettings: (patch) =>
      setDoc(doc(db, 'settings', 'notifications'), patch, { merge: true }),
    fxRatesDoc,
    user,
    clients,
    taskLogs,
    timesheets,
    expenses,
    projects,
    addons,
    taskTypes,
    adminUsers,
    staffEmails,
    notifyTextMentions,
    newClientName,
    setNewClientName,
    newTaskType,
    setNewTaskType,
    newAdminEmail,
    setNewAdminEmail,
    searchQuery,
    setSearchQuery,
    clientFilter,
    setClientFilter,
    dateFilterType,
    setDateFilterType,
    customDateRange,
    setCustomDateRange,
    expandedShifts,
    toggleShiftAccordion,
    expandedClients,
    toggleClientAccordion,
    manualTaskValues,
    setManualTaskValues,
    setManualTaskModal,
    openAddTimeRecord,
    openAddTaskToShift,
    setExpenseModal,
    setAddonModal,
    setProjectModal,
    setProjectValues,
    setEditingClient,
    setDeleteConfirm,
    startEditing,
    activeTaskTypes,
    getBillingPeriod,
    getShiftDuration,
    getTaskDuration: getTaskDurationForBilling,
    formatTime,
    getGlobalRetainerStats: (client, start, end) =>
      getGlobalRetainerStats(client, start, end),
    exportCSV,
    exportPDF,
    addDoc,
    setDoc,
    collection: (coll) => collection(db, coll),
    updateDoc,
    doc: (coll, id) => doc(db, coll, id),
    logAudit,
    logClientActivity,
    policy,
    getTodoStateForCycle,
    updateClientTodo,
    updateClientTodosBatch,
    setClientTodoItemDone,
    deleteClientTodoItem,
    attachClientDriveFile,
    removeClientDocument,
    attachProjectDriveFile,
    removeProjectAttachment,
    todoCategoryKey,
    userTodos,
    updateUserTodos,
    updatePolicy,
    navigateToKioskWithTask: (clientName, billingTarget) => {
      const cl = clients.find((c) => c.name === clientName);
      if (!isClientActiveForWork(cl)) return;
      navigate(
        `/kiosk?autostart=1&client=${encodeURIComponent(clientName)}&target=${encodeURIComponent(billingTarget)}`,
      );
    },
    forceClockOutShift,
    canSalesFunnel: !!myAdminDoc?.features?.salesFunnel,
    salesLeads,
    salesDeals,
    salesPipeline,
    generateSalesCoach: async ({ mineOnly = false } = {}) => {
      const context = buildSalesAiPayload({
        deals: salesDeals,
        leads: salesLeads,
        clients,
        salesPipeline,
        adminUsers,
        user,
        mineOnly,
      });
      const resp = await authedFetch('/.netlify/functions/gemini-summarize', { context });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data?.error || 'Could not generate sales coach.');
      }
      return data;
    },
  };

  const adminDashboardRouteProps = {
    ...adminDashboardBaseProps,
    adminBasePath: '/admin',
    dashboardTitle: 'Admin',
  };

  const workspaceDashboardRouteProps = {
    ...adminDashboardBaseProps,
    adminBasePath: '/workspace',
    dashboardTitle: 'Admin',
  };

  const portalPreviewClient =
    isUserAdmin && portalPreviewClientId
      ? clients.find((c) => c.id === portalPreviewClientId) || null
      : null;

  const content = portalPreviewClient ? (
    <div>
      <div className="sticky top-0 z-50 bg-amber-400 text-black px-4 py-2.5 flex items-center justify-between gap-3 shadow-md">
        <span className="text-xs font-black uppercase tracking-widest">
          Previewing client portal — {portalPreviewClient.name} (what this
          client&apos;s contacts see when they sign in)
        </span>
        <button
          type="button"
          onClick={() => setPortalPreviewClientId(null)}
          className="px-4 py-1.5 rounded-xl bg-black text-white text-[10px] font-black uppercase tracking-widest hover:bg-slate-800 transition-all shrink-0"
        >
          Exit preview
        </button>
      </div>
      <ClientPortal
        clientProfile={portalPreviewClient}
        portalOffset={portalOffset}
        setPortalOffset={setPortalOffset}
        taskLogs={taskLogs}
        expenses={expenses}
        projects={projects}
        addons={addons}
        getBillingPeriod={getBillingPeriod}
        getGlobalRetainerStats={(client, start, end) =>
          getGlobalRetainerStats(client, start, end)
        }
        formatTime={formatTime}
        getTaskDuration={getTaskDurationForBilling}
        getTodoStateForCycle={getTodoStateForCycle}
        todoCategoryKey={todoCategoryKey}
        setAddonModal={setAddonModal}
        setProjectModal={setProjectModal}
        updateProject={(projectId, data) =>
          updateDoc(doc(db, 'projects', projectId), data)
        }
        logAudit={logAudit}
        logClientActivity={logClientActivity}
        setUser={() => {}}
        signOut={() => setPortalPreviewClientId(null)}
        auth={auth}
        user={user}
      />
    </div>
  ) : view === 'client_portal' && clientProfile ? (
      <ClientPortal
        clientProfile={clientProfile}
        portalOffset={portalOffset}
        setPortalOffset={setPortalOffset}
        taskLogs={taskLogs}
        expenses={expenses}
        projects={projects}
        addons={addons}
        getBillingPeriod={getBillingPeriod}
        getGlobalRetainerStats={(client, start, end) =>
          getGlobalRetainerStats(client, start, end)
        }
        formatTime={formatTime}
        getTaskDuration={getTaskDurationForBilling}
        getTodoStateForCycle={getTodoStateForCycle}
        todoCategoryKey={todoCategoryKey}
        setAddonModal={setAddonModal}
        setProjectModal={setProjectModal}
        updateProject={(projectId, data) =>
          updateDoc(doc(db, 'projects', projectId), data)
        }
        logAudit={logAudit}
        logClientActivity={logClientActivity}
        setUser={setUser}
        signOut={signOut}
        auth={auth}
        user={user}
      />
    ) : (
      <div className="min-h-screen bg-[#0f0f11] text-zinc-100 font-sans">
        <nav className="sticky top-0 z-40 border-b border-white/10 bg-[#0f0f11]/90 backdrop-blur-md safe-pt">
          <div className="mx-auto flex w-full max-w-[min(1720px,calc(100vw-1.5rem))] items-center justify-between px-4 py-3 sm:px-6">
            <div
              className="flex items-center gap-2 group cursor-pointer min-w-0"
              onClick={() => navigate('/kiosk')}
            >
              <div className="w-10 h-10 flex items-center justify-center group-hover:scale-110 transition-transform shrink-0">
                <IgniteLogo className="w-full h-full object-contain" />
              </div>
              <span className="font-black text-xl tracking-tighter text-white hidden sm:inline">
                TimeTracker
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0 min-w-0">
              {activeShift ? (
                <button
                  type="button"
                  onClick={() => navigate('/kiosk')}
                  title={
                    activeTask?.clientName
                      ? `Active on ${activeTask.clientName} — open kiosk`
                      : 'Clocked in — open kiosk'
                  }
                  className="inline-flex items-center gap-1.5 max-w-[min(48vw,12rem)] md:max-w-[14rem] rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-left hover:bg-emerald-500/25 transition-colors"
                >
                  <span className="relative flex h-2 w-2 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[9px] font-black uppercase tracking-widest text-emerald-300 leading-none">
                      {activeShift.status === 'break' ? 'On break' : 'Active'}
                    </span>
                    <span className="block text-[10px] font-bold text-white truncate leading-tight mt-0.5">
                      {activeTask?.clientName
                        ? activeTask.clientName
                        : 'Clocked in'}
                    </span>
                  </span>
                </button>
              ) : null}

              <button
                type="button"
                className="md:hidden touch-target inline-flex items-center justify-center rounded-xl border border-white/10 bg-white/5 p-2 text-zinc-200"
                onClick={() => setStaffMobileNavOpen(true)}
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>

            {/* Desktop / tablet pill strip */}
            <div className="hidden md:flex items-center gap-1 sm:gap-2 rounded-2xl border border-white/10 bg-white/5 p-1.5 overflow-x-auto no-scrollbar max-w-[calc(100vw-14rem)]">
              <button
                onClick={() => navigate('/kiosk')}
                className={`px-3 sm:px-5 py-2 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap ${
                  location.pathname.startsWith('/kiosk')
                    ? 'bg-[#fd7414] text-white shadow-md shadow-[#fd7414]/25'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Kiosk
              </button>
              <button
                onClick={() => navigate('/tasks')}
                className={`px-3 sm:px-5 py-2 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap ${
                  location.pathname.startsWith('/tasks')
                    ? 'bg-[#fd7414] text-white shadow-md shadow-[#fd7414]/25'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Tasks
              </button>
              <button
                onClick={() => navigate('/messages')}
                className={`px-3 sm:px-5 py-2 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap ${
                  location.pathname.startsWith('/messages')
                    ? 'bg-[#fd7414] text-white shadow-md shadow-[#fd7414]/25'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Messages
              </button>
              <button
                onClick={() => navigate('/emails')}
                className={`px-3 sm:px-5 py-2 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap ${
                  location.pathname.startsWith('/emails')
                    ? 'bg-[#fd7414] text-white shadow-md shadow-[#fd7414]/25'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Emails
              </button>
              <button
                onClick={() => navigate('/clients')}
                className={`px-3 sm:px-5 py-2 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap ${
                  location.pathname.startsWith('/clients')
                    ? 'bg-[#fd7414] text-white shadow-md shadow-[#fd7414]/25'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Clients
              </button>
              {!!myAdminDoc?.features?.salesFunnel && (
                <button
                  onClick={() => navigate('/sales')}
                  className={`px-3 sm:px-5 py-2 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap ${
                    location.pathname.startsWith('/sales')
                      ? 'bg-[#fd7414] text-white shadow-md shadow-[#fd7414]/25'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Sales
                </button>
              )}
              {currentUserRole === 'kiosk' ? (
                <button
                  onClick={() => navigate('/workspace')}
                  className={`px-3 sm:px-5 py-2 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap ${
                    location.pathname.startsWith('/workspace') ||
                    location.pathname.startsWith('/admin')
                      ? 'bg-[#fd7414] text-white shadow-md shadow-[#fd7414]/25'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Admin
                </button>
              ) : (
                <button
                  onClick={() => navigate('/admin')}
                  className={`px-3 sm:px-5 py-2 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap ${
                    location.pathname.startsWith('/admin') ||
                    location.pathname.startsWith('/workspace')
                      ? 'bg-[#fd7414] text-white shadow-md shadow-[#fd7414]/25'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Admin
                </button>
              )}
              <button
                onClick={() => {
                  setUser(null);
                  signOut(auth);
                }}
                className="ml-1 p-2 text-zinc-500 hover:text-white transition-colors shrink-0"
                title="Sign out"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
            </div>
          </div>
        </nav>

        <MobileNavDrawer
          open={staffMobileNavOpen}
          onClose={() => setStaffMobileNavOpen(false)}
          title="Menu"
          side="right"
        >
          <MobileNavItem
            label="Kiosk"
            icon={Monitor}
            active={location.pathname.startsWith('/kiosk')}
            onClick={() => {
              setStaffMobileNavOpen(false);
              navigate('/kiosk');
            }}
          />
          <MobileNavItem
            label="Tasks"
            icon={ListChecks}
            active={location.pathname.startsWith('/tasks')}
            onClick={() => {
              setStaffMobileNavOpen(false);
              navigate('/tasks');
            }}
          />
          <MobileNavItem
            label="Messages"
            icon={MessageSquare}
            active={location.pathname.startsWith('/messages')}
            onClick={() => {
              setStaffMobileNavOpen(false);
              navigate('/messages');
            }}
          />
          <MobileNavItem
            label="Emails"
            icon={Inbox}
            active={location.pathname.startsWith('/emails')}
            onClick={() => {
              setStaffMobileNavOpen(false);
              navigate('/emails');
            }}
          />
          <MobileNavItem
            label="Clients"
            icon={Building2}
            active={location.pathname.startsWith('/clients')}
            onClick={() => {
              setStaffMobileNavOpen(false);
              navigate('/clients');
            }}
          />
          {!!myAdminDoc?.features?.salesFunnel && (
            <MobileNavItem
              label="Sales"
              icon={Briefcase}
              active={location.pathname.startsWith('/sales')}
              onClick={() => {
                setStaffMobileNavOpen(false);
                navigate('/sales');
              }}
            />
          )}
          <MobileNavItem
            label="Admin"
            icon={Settings}
            active={
              location.pathname.startsWith('/admin') ||
              location.pathname.startsWith('/workspace')
            }
            onClick={() => {
              setStaffMobileNavOpen(false);
              navigate(currentUserRole === 'kiosk' ? '/workspace' : '/admin');
            }}
          />
          <MobileNavItem
            label="Sign out"
            icon={LogOut}
            danger
            onClick={() => {
              setStaffMobileNavOpen(false);
              setUser(null);
              signOut(auth);
            }}
          />
        </MobileNavDrawer>

        <main className="mx-auto w-full max-w-[min(1720px,calc(100vw-1.5rem))] px-4 py-6 pb-24 sm:px-6 sm:py-8">
          <IdleFailsafeGuard
            activeShift={activeShift}
            policy={policy}
            handleIdleAutoClockOut={handleIdleAutoClockOut}
            onActivityHeartbeat={writeShiftActivityHeartbeat}
            idleClockOutNotice={idleClockOutNotice}
            onDismissIdleClockOutNotice={() => {
              if (idleClockOutNotice?.shiftId) {
                try {
                  const prev = JSON.parse(
                    localStorage.getItem('ignite_idle_notice_seen') || '[]',
                  );
                  const next = Array.from(
                    new Set([...(Array.isArray(prev) ? prev : []), idleClockOutNotice.shiftId]),
                  ).slice(-40);
                  localStorage.setItem('ignite_idle_notice_seen', JSON.stringify(next));
                } catch {
                  /* ignore */
                }
                seenIdleNoticeShiftIdsRef.current.add(idleClockOutNotice.shiftId);
              }
              setIdleClockOutNotice(null);
            }}
          />
          <Routes>
            <Route path="/" element={<Navigate to="/kiosk" replace />} />
            <Route
              path="/kiosk"
              element={
                <div data-kiosk-theme="dark" className="w-full">
                  <KioskRouteView {...kioskRouteProps} />
                </div>
              }
            />
            <Route
              path="/tasks"
              element={
                <StaffThemeShell>
                  <AdminDashboardRouteView
                    adminDashboardProps={
                      currentUserRole === 'kiosk'
                        ? workspaceDashboardRouteProps
                        : adminDashboardRouteProps
                    }
                    navigate={navigate}
                    lockedTab="tasks_global"
                  />
                </StaffThemeShell>
              }
            />
            <Route
              path="/messages"
              element={
                <StaffThemeShell>
                  <div className="mx-auto w-full max-w-[min(1200px,calc(100vw-1.5rem))] px-4 py-6 sm:px-6 space-y-10">
                    <PortalAnnouncementsPanel
                      clients={clients}
                      userEmail={user?.email || ''}
                    />
                    <GlobalMessagesHub
                      clients={clients}
                      onOpenClient={(id, tab) =>
                        navigate(`/clients/${id}${tab ? `?tab=${tab}` : ''}`)
                      }
                    />
                  </div>
                </StaffThemeShell>
              }
            />
            <Route
              path="/emails"
              element={
                <StaffThemeShell>
                  <div className="mx-auto w-full max-w-[min(1200px,calc(100vw-1.5rem))] px-4 py-6 sm:px-6">
                    <GlobalEmailsHub
                      clients={clients}
                      leads={salesLeads}
                      onOpenClient={(id, tab) =>
                        navigate(`/clients/${id}${tab ? `?tab=${tab}` : ''}`)
                      }
                      onOpenLead={() => navigate('/sales')}
                    />
                  </div>
                </StaffThemeShell>
              }
            />
            <Route
              path="/clients"
              element={
                <StaffThemeShell>
                  <AdminDashboardRouteView
                    adminDashboardProps={
                      currentUserRole === 'kiosk'
                        ? workspaceDashboardRouteProps
                        : adminDashboardRouteProps
                    }
                    navigate={navigate}
                    lockedTab="clients"
                  />
                </StaffThemeShell>
              }
            />
            <Route
              path="/clients/:clientId"
              element={
                <StaffThemeShell>
                  <AdminDashboardRouteView
                    adminDashboardProps={
                      currentUserRole === 'kiosk'
                        ? workspaceDashboardRouteProps
                        : adminDashboardRouteProps
                    }
                    navigate={navigate}
                    lockedTab="clients"
                  />
                </StaffThemeShell>
              }
            />
            <Route
              path="/sales"
              element={
                myAdminDoc?.features?.salesFunnel ? (
                  <StaffThemeShell>
                    <AdminDashboardRouteView
                      adminDashboardProps={
                        currentUserRole === 'kiosk'
                          ? workspaceDashboardRouteProps
                          : adminDashboardRouteProps
                      }
                      navigate={navigate}
                      lockedTab="sales"
                    />
                  </StaffThemeShell>
                ) : (
                  <Navigate to="/kiosk" replace />
                )
              }
            />
            <Route
              path="/admin"
              element={
                currentUserRole === 'kiosk' ? (
                  <Navigate to="/workspace" replace />
                ) : (
                  <StaffThemeShell>
                    <AdminDashboardRouteView
                      adminDashboardProps={adminDashboardRouteProps}
                      navigate={navigate}
                    />
                  </StaffThemeShell>
                )
              }
            />
            <Route
              path="/admin/clients/:clientId"
              element={<RedirectStaffAdminClientToClients />}
            />
            <Route
              path="/workspace"
              element={
                currentUserRole === 'kiosk' ? (
                  <StaffThemeShell>
                    <AdminDashboardRouteView
                      adminDashboardProps={workspaceDashboardRouteProps}
                      navigate={navigate}
                    />
                  </StaffThemeShell>
                ) : (
                  <Navigate to="/admin" replace />
                )
              }
            />
            <Route
              path="/workspace/clients/:clientId"
              element={<RedirectStaffAdminClientToClients />}
            />
            <Route path="*" element={<Navigate to="/kiosk" replace />} />
          </Routes>
        </main>
      </div>
    );

  // --- MAIN APP RENDER (ALL VIEWS) ---
  return (
    <>
      {content}

      {/* --- ALL MODALS BELOW --- */}

      {/* Manual Task Modal with SMART EXTRACT */}
      {manualTaskModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[100] animate-in fade-in">
          <div className="bg-white rounded-[32px] w-full max-w-xl shadow-2xl overflow-hidden animate-in zoom-in-95 flex flex-col max-h-[90vh]">
            <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 shrink-0">
              <div>
                <h3 className="font-black text-2xl text-slate-900">
                  {manualTaskValues.shiftId ? 'Add task to shift' : 'Add time record'}
                </h3>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                  {manualTaskValues.shiftId
                    ? `Attach work to ${manualTaskValues.employeeName || 'this shift'}`
                    : 'Log retainer or project time'}
                </p>
              </div>
              <button onClick={() => setManualTaskModal(false)} className="p-2 bg-white rounded-full hover:bg-slate-100 border border-slate-200"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-8 space-y-5 overflow-y-auto text-left">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2 sm:col-span-1 space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Client</label>
                  <select value={manualTaskValues.clientName} onChange={e => setManualTaskValues({...manualTaskValues, clientName: e.target.value, billingTarget: ''})} className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-[#fd7414]">
                    <option value="">Select Client...</option>
                    {clients.filter(isClientActiveForWork).map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                  </select>
                </div>
                <div className="col-span-2 sm:col-span-1 space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Retainer or project</label>
                  <select value={manualTaskValues.billingTarget} onChange={e => setManualTaskValues({...manualTaskValues, billingTarget: e.target.value})} className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-[#fd7414]">
                    <option value="">Select Target...</option>
                    <optgroup label="Monthly Retainers">
                      <option value={`retainer_${GENERAL_LABEL}`}>{GENERAL_LABEL}</option>
                      {manualTaskValues.clientName &&
                        (() => {
                          const client = clients.find(
                            (c) => c.name === manualTaskValues.clientName,
                          );
                          return getEnabledRetainerCategoryNames(client || {}).map(
                            (t) => (
                              <option key={t} value={`retainer_${t}`}>
                                {t}
                              </option>
                            ),
                          );
                        })()}
                    </optgroup>
                    {clientActiveProjectsManual.length > 0 && (
                      <optgroup label="Custom Projects">
                        {clientActiveProjectsManual.map(p => <option key={p.id} value={`project_${p.id}`}>{p.title}</option>)}
                      </optgroup>
                    )}
                  </select>
                </div>
                <div className="col-span-2 sm:col-span-1 space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Employee Name</label>
                  <input type="text" value={manualTaskValues.employeeName} onChange={e => setManualTaskValues({...manualTaskValues, employeeName: e.target.value})} className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-[#fd7414]" placeholder="John Doe" disabled={!!manualTaskValues.shiftId} />
                </div>
                <div className="col-span-2 sm:col-span-1 space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Start</label>
                  <input
                    type="datetime-local"
                    value={manualTaskValues.date}
                    onChange={(e) => {
                      const date = e.target.value;
                      setManualTaskValues({
                        ...manualTaskValues,
                        date,
                        endDate: syncEditClockOutFromDuration(
                          date,
                          manualTaskValues.editDurationHours,
                          0,
                        ),
                      });
                    }}
                    className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-[#fd7414]"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1 space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase ml-1">End</label>
                  <input
                    type="datetime-local"
                    value={manualTaskValues.endDate || ''}
                    onChange={(e) => {
                      const endDate = e.target.value;
                      setManualTaskValues({
                        ...manualTaskValues,
                        endDate,
                        editDurationHours: syncEditDurationFromEnds(
                          manualTaskValues.date,
                          endDate,
                          0,
                        ),
                      });
                    }}
                    className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-[#fd7414]"
                  />
                </div>
                <div className="col-span-2 space-y-2 rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 block">
                    Duration (or set end time above)
                  </label>
                  <DurationSlider
                    valueHours={Number(manualTaskValues.editDurationHours) || 0}
                    onChange={(hours) =>
                      setManualTaskValues({
                        ...manualTaskValues,
                        editDurationHours: hours,
                        endDate: syncEditClockOutFromDuration(
                          manualTaskValues.date,
                          hours,
                          0,
                        ),
                      })
                    }
                    startTimeMs={parseDatetimeLocalToMs(manualTaskValues.date)}
                    maxHours={12}
                  />
                </div>
                
                <div className="col-span-2 space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Notes</label>
                  <MentionTextarea
                    value={manualTaskValues.notes}
                    onChange={(next) => setManualTaskValues({...manualTaskValues, notes: next})}
                    staffEmails={staffEmails}
                    adminUsers={adminUsers}
                    placeholder="Work completed… Use @name to tag a teammate"
                    rows={4}
                    textareaClassName="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414] min-h-[100px]"
                  />
                  
                  <div className="flex justify-between items-center mt-2">
                    <button onClick={extractFromNotes} className="text-[10px] bg-[#fd7414]/10 hover:bg-[#fd7414]/20 text-[#fd7414] px-4 py-2 rounded-xl font-black uppercase tracking-widest transition-all">
                      ✨ Auto-Extract Time & Cost
                    </button>
                  </div>
                  
                  {manualTaskValues.parsedExpense > 0 && (
                    <div className="mt-3 p-4 bg-emerald-50 border border-emerald-100 rounded-xl flex justify-between items-center">
                      <div>
                        <span className="text-emerald-700 font-bold text-sm block">Found Expense: ${manualTaskValues.parsedExpense.toFixed(2)}</span>
                        <span className="text-emerald-500 text-[10px] uppercase font-black tracking-widest">Will be logged automatically with markup</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="p-8 border-t border-slate-100 shrink-0">
              <button onClick={saveManualTask} className="w-full bg-black text-white p-5 rounded-2xl font-black text-lg shadow-xl active:scale-95 transition-all">
                {manualTaskValues.shiftId ? 'Add task to shift' : 'Save time record'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Expense Modal */}
      {expenseModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 z-[100] animate-in fade-in safe-pb">
          <div className="bg-white rounded-t-3xl sm:rounded-[32px] w-full max-w-sm shadow-2xl animate-in zoom-in-95 mobile-safe-dialog">
            <div className="shrink-0 p-4 sm:p-6 border-b border-slate-100 flex justify-between items-center bg-blue-50/50 text-left">
              <div>
                <h3 className="font-black text-xl sm:text-2xl text-blue-900">Add Expense</h3>
                <p className="text-[10px] font-bold text-blue-500 uppercase tracking-widest mt-1">{expenseModal.name}</p>
              </div>
              <button onClick={() => setExpenseModal(null)} className="touch-target p-2 bg-white rounded-full hover:bg-slate-100 border border-slate-200"><X className="w-5 h-5" /></button>
            </div>
            <div className="mobile-safe-dialog-body p-4 sm:p-6 space-y-5 text-left">
              {!expenseModal.hourlyRate ? (
                <div className="bg-red-50 text-red-600 p-4 rounded-2xl text-sm font-bold border border-red-100">
                  Please set an Hourly Rate in this client's settings before adding expenses, so we can deduct the correct hours.
                </div>
              ) : (
                <>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Expense Date</label>
                    <input type="date" value={expenseValues.date} onChange={e => setExpenseValues({...expenseValues, date: e.target.value})} className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Billing Target</label>
                    <select value={expenseValues.billingTarget} onChange={e => setExpenseValues({...expenseValues, billingTarget: e.target.value})} className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-blue-500">
                      <option value="">Select Target...</option>
                      <optgroup label="Monthly Retainers">
                        {getEnabledRetainerCategoryNames(expenseModal).map((t) => (
                          <option key={t} value={`retainer_${t}`}>
                            {t}
                          </option>
                        ))}
                      </optgroup>
                      {clientActiveProjectsExp.length > 0 && (
                        <optgroup label="Custom Projects">
                          {clientActiveProjectsExp.map(p => <option key={p.id} value={`project_${p.id}`}>{p.title}</option>)}
                        </optgroup>
                      )}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Expense Type</label>
                    <select
                      value={expenseValues.inputMode || 'amount'}
                      onChange={(e) =>
                        setExpenseValues({
                          ...expenseValues,
                          inputMode: e.target.value,
                          amount: '',
                          perplexityCredits: '',
                        })
                      }
                      className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="amount">Dollar amount</option>
                      <option value="perplexity_credits">Perplexity Computer Credits</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Expense Description</label>
                    <input type="text" value={expenseValues.description} onChange={e => setExpenseValues({...expenseValues, description: e.target.value})} className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-medium text-sm outline-none focus:ring-2 focus:ring-blue-500" placeholder={expenseValues.inputMode === 'perplexity_credits' ? 'Optional note (credits are logged automatically)' : 'e.g., Backlinks, Software...'} />
                  </div>
                  {expenseValues.inputMode === 'perplexity_credits' ? (
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Credits used</label>
                      <div className="flex items-center bg-slate-50 border border-slate-200 rounded-2xl px-4 focus-within:ring-2 focus-within:ring-blue-500 transition-all">
                        <input
                          type="number"
                          min="1"
                          step="1"
                          placeholder="0"
                          value={expenseValues.perplexityCredits}
                          onChange={(e) => setExpenseValues({ ...expenseValues, perplexityCredits: e.target.value })}
                          className="w-full bg-transparent p-4 font-black text-2xl outline-none text-slate-900"
                        />
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 shrink-0">
                          credits
                        </span>
                      </div>
                      <p className="text-[10px] font-bold text-slate-500">
                        1 credit = $0.01 USD → CAD at live rate
                        {fxRatesDoc?.asOf ? ` (as of ${fxRatesDoc.asOf})` : ''}
                        {`: ×${Number(fxToCad.USD).toFixed(4)}`}
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Currency</label>
                        <select
                          value={expenseValues.currency || 'CAD'}
                          onChange={e => setExpenseValues({ ...expenseValues, currency: e.target.value })}
                          className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-blue-500"
                        >
                          <option value="CAD">CAD (Canadian Dollar)</option>
                          <option value="USD">USD (US Dollar)</option>
                          <option value="EUR">EUR (Euro)</option>
                          <option value="GBP">GBP (British Pound)</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Amount ({expenseValues.currency || 'CAD'})</label>
                        <div className="flex items-center bg-slate-50 border border-slate-200 rounded-2xl px-4 focus-within:ring-2 focus-within:ring-blue-500 transition-all">
                          <span className="font-black text-slate-400 text-xl">
                            {expenseValues.currency === 'GBP' ? '£' : expenseValues.currency === 'EUR' ? '€' : '$'}
                          </span>
                          <input type="number" min="0" step="0.01" placeholder="0.00" value={expenseValues.amount} onChange={e => setExpenseValues({ ...expenseValues, amount: e.target.value })} className="w-full bg-transparent p-4 pl-2 font-black text-2xl outline-none text-slate-900" />
                        </div>
                      </div>
                    </>
                  )}
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={expenseValues.applyMarkup !== false}
                      onChange={e => setExpenseValues({ ...expenseValues, applyMarkup: e.target.checked })}
                      className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm font-bold text-slate-700">Add 30% markup (HST)</span>
                  </label>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Recurrence</label>
                    <select
                      value={expenseValues.recurrenceMode || 'none'}
                      onChange={e => setExpenseValues({ ...expenseValues, recurrenceMode: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="none">One-time</option>
                      <option value="monthly">Monthly</option>
                      <option value="annual">Annually</option>
                    </select>
                    {(expenseValues.recurrenceMode || 'none') !== 'none' && (
                      <p className="text-[10px] font-bold text-slate-500">
                        Recurring expenses auto-create each period when the app loads.
                      </p>
                    )}
                  </div>
                  {expenseValues.amount && expenseValues.inputMode !== 'perplexity_credits' && (
                    (() => {
                      const currency = expenseValues.currency || 'CAD';
                      const rateToCad = fxToCad[currency] ?? 1;
                      const amountOrig = Number(expenseValues.amount);
                      const amountCad = amountOrig * rateToCad;
                      const applyMarkup = expenseValues.applyMarkup !== false;
                      const finalCostCad = applyMarkup ? amountCad * 1.30 : amountCad;
                      return (
                        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-2 mt-4">
                          {currency !== 'CAD' && (
                            <div className="flex justify-between text-xs font-bold text-slate-500">
                              <span>Converted to CAD (×{rateToCad.toFixed(2)}):</span>
                              <span>${amountCad.toFixed(2)} CAD</span>
                            </div>
                          )}
                          <div className="flex justify-between text-xs font-bold text-slate-500">
                            <span>Cost in CAD:</span>
                            <span>${amountCad.toFixed(2)}</span>
                          </div>
                          {applyMarkup && (
                            <>
                              <div className="flex justify-between text-xs font-bold text-slate-500"><span>Markup (30%):</span><span className="text-emerald-500">+${(amountCad * 0.3).toFixed(2)}</span></div>
                              <div className="h-px bg-slate-200 my-1"></div>
                            </>
                          )}
                          <div className="flex justify-between font-black text-slate-800"><span>Final Cost (CAD):</span><span>${finalCostCad.toFixed(2)}</span></div>
                          {(() => {
                            const retainerCat = expenseValues.billingTarget?.startsWith('retainer_') ? expenseValues.billingTarget.replace('retainer_', '') : null;
                            const isDollar = retainerCat && isDollarCategory(expenseModal, retainerCat);
                            if (isDollar) return <div className="flex justify-between text-[10px] font-black uppercase text-slate-500 pt-2"><span>Dollar category</span><span>No hours deduction</span></div>;
                            return <div className="flex justify-between text-[10px] font-black uppercase text-[#fd7414] pt-2"><span>Retainer Deduction:</span><span>{(expenseModal.hourlyRate ? (finalCostCad / expenseModal.hourlyRate).toFixed(2) : '0.00')} hrs</span></div>;
                          })()}
                        </div>
                      );
                    })()
                  )}
                  {expenseValues.perplexityCredits && expenseValues.inputMode === 'perplexity_credits' && (
                    (() => {
                      const credits = Number(expenseValues.perplexityCredits);
                      const retainerCat = expenseValues.billingTarget?.startsWith('retainer_')
                        ? expenseValues.billingTarget.replace('retainer_', '')
                        : null;
                      const isDollar = retainerCat && isDollarCategory(expenseModal, retainerCat);
                      const computed = computePerplexityExpenseAmounts(credits, {
                        applyMarkup: expenseValues.applyMarkup !== false,
                        hourlyRate: expenseModal.hourlyRate,
                        isDollar,
                        usdToCad: fxToCad.USD,
                      });
                      return (
                        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-2 mt-4">
                          <div className="flex justify-between text-xs font-bold text-slate-500">
                            <span>Credits × $0.01 USD:</span>
                            <span>${computed.rawUsd.toFixed(2)} USD</span>
                          </div>
                          <div className="flex justify-between text-xs font-bold text-slate-500">
                            <span>Converted to CAD (×{computed.usdToCad.toFixed(2)}):</span>
                            <span>${computed.rawAmount.toFixed(2)} CAD</span>
                          </div>
                          {computed.applyMarkup && (
                            <>
                              <div className="flex justify-between text-xs font-bold text-slate-500">
                                <span>Markup (30%):</span>
                                <span className="text-emerald-500">
                                  +${(computed.rawAmount * 0.3).toFixed(2)}
                                </span>
                              </div>
                              <div className="h-px bg-slate-200 my-1" />
                            </>
                          )}
                          <div className="flex justify-between font-black text-slate-800">
                            <span>Final Cost (CAD):</span>
                            <span>${computed.finalCost.toFixed(2)}</span>
                          </div>
                          {isDollar ? (
                            <div className="flex justify-between text-[10px] font-black uppercase text-slate-500 pt-2">
                              <span>Dollar category</span>
                              <span>No hours deduction</span>
                            </div>
                          ) : (
                            <div className="flex justify-between text-[10px] font-black uppercase text-[#fd7414] pt-2">
                              <span>Retainer Deduction:</span>
                              <span>{computed.equivalentHours.toFixed(2)} hrs</span>
                            </div>
                          )}
                        </div>
                      );
                    })()
                  )}

                  <button
                    onClick={saveExpense}
                    disabled={
                      !expenseValues.billingTarget ||
                      (expenseValues.inputMode === 'perplexity_credits'
                        ? !expenseValues.perplexityCredits || Number(expenseValues.perplexityCredits) <= 0
                        : !expenseValues.amount)
                    }
                    className="w-full bg-blue-600 text-white p-5 rounded-2xl font-black text-lg shadow-xl shadow-blue-500/20 active:scale-95 transition-all disabled:opacity-30 mt-4"
                  >
                    Log Expense
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Editing Shift/Task Modal */}
      {editingItem && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 z-[100] animate-in fade-in duration-200 safe-pb">
          <div className="bg-white rounded-t-3xl sm:rounded-[32px] w-full max-w-lg shadow-2xl animate-in zoom-in-95 mobile-safe-dialog">
            <div className="shrink-0 p-4 sm:p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <h3 className="font-black text-xl sm:text-2xl">Edit {editingItem.type === 'shift' ? 'Shift Log' : 'Task Record'}</h3>
              <button onClick={() => setEditingItem(null)} className="touch-target p-2 bg-white rounded-full hover:bg-slate-100 border border-slate-200"><X className="w-5 h-5" /></button>
            </div>
            
            <div className="mobile-safe-dialog-body p-4 sm:p-6 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2 text-left">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Clock In</label>
                  <input
                    type="datetime-local"
                    value={editValues.clockInDate}
                    onChange={(e) => {
                      const clockInDate = e.target.value;
                      const breakMs =
                        editingItem.type === 'shift'
                          ? Number(editValues.editBreakMs || 0)
                          : 0;
                      setEditValues({
                        ...editValues,
                        clockInDate,
                        clockOutDate: syncEditClockOutFromDuration(
                          clockInDate,
                          editValues.editDurationHours,
                          breakMs,
                        ),
                      });
                    }}
                    className="w-full bg-slate-50 border-slate-200 border p-4 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-[#fd7414]"
                  />
                </div>
                <div className="space-y-2 text-left">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Clock Out</label>
                  <input
                    type="datetime-local"
                    value={editValues.clockOutDate || ''}
                    onChange={(e) => {
                      const clockOutDate = e.target.value;
                      const breakMs =
                        editingItem.type === 'shift'
                          ? Number(editValues.editBreakMs || 0)
                          : 0;
                      setEditValues({
                        ...editValues,
                        clockOutDate,
                        editDurationHours: syncEditDurationFromEnds(
                          editValues.clockInDate,
                          clockOutDate,
                          breakMs,
                        ),
                      });
                    }}
                    className="w-full bg-slate-50 border-slate-200 border p-4 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-[#fd7414]"
                  />
                </div>
              </div>

              <div className="space-y-2 text-left rounded-2xl border border-slate-100 bg-slate-50/80 p-5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 block mb-1">
                  Duration (or set clock out above)
                </label>
                <DurationSlider
                  valueHours={editValues.editDurationHours ?? 0}
                  onChange={(hours) => {
                    const breakMs =
                      editingItem.type === 'shift'
                        ? Number(editValues.editBreakMs || 0)
                        : 0;
                    setEditValues({
                      ...editValues,
                      editDurationHours: hours,
                      clockOutDate: syncEditClockOutFromDuration(
                        editValues.clockInDate,
                        hours,
                        breakMs,
                      ),
                    });
                  }}
                  startTimeMs={parseDatetimeLocalToMs(editValues.clockInDate)}
                  extraEndMs={editingItem.type === 'shift' ? Number(editValues.editBreakMs || 0) : 0}
                  maxHours={12}
                />
                {editingItem.type === 'shift' && Number(editValues.editBreakMs || 0) > 0 && (
                  <p className="text-[10px] font-bold text-slate-400 mt-2">
                    Break time from the original shift is preserved and added to the end time shown above.
                  </p>
                )}
              </div>

              {editingItem.type === 'shift' && (
                <p className="text-xs font-bold text-slate-500 text-left">
                  Employee{' '}
                  <span className="text-slate-800">{editValues.employeeName || '—'}</span>
                </p>
              )}

              {editingItem.type === 'task' && (
                <div className="space-y-4 text-left">
                  <p className="text-xs font-bold text-slate-500">
                    Logged by{' '}
                    <span className="text-slate-800">
                      {getTaskEmployeeName(editValues, timesheets)}
                    </span>
                  </p>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Client</label>
                    <select
                      value={editValues.clientName || ''}
                      onChange={e => setEditValues({ ...editValues, clientName: e.target.value, billingTarget: '' })}
                      className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-[#fd7414]"
                    >
                      <option value="">Select client...</option>
                      {clients.filter(
                        (c) =>
                          isClientActiveForWork(c) ||
                          (editValues.clientName && c.name === editValues.clientName),
                      ).map(c => (
                        <option key={c.id} value={c.name}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                      Retainer or custom project
                    </label>
                    <p className="text-[11px] font-medium text-slate-500 -mt-1 mb-1">
                      Change this to move hours off a retainer (e.g. SEO/Web) onto a custom project — updates cycle usage and carryover.
                    </p>
                    <select
                      value={editValues.billingTarget || ''}
                      onChange={e => setEditValues({ ...editValues, billingTarget: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-[#fd7414]"
                      disabled={!editValues.clientName}
                    >
                      <option value="">Select target...</option>
                      {editValues.clientName && (() => {
                        const client = clients.find(c => c.name === editValues.clientName);
                        const retainers = client
                          ? getEnabledRetainerCategoryNames(client)
                          : [];
                        const clientProjs = projects
                          .filter(
                            (p) =>
                              !p.archived &&
                              p.clientName === editValues.clientName &&
                              ['active', 'approved', 'closed', 'requested', 'estimate_sent'].includes(
                                String(p.status || ''),
                              ),
                          )
                          .sort((a, b) =>
                            String(a.title || '').localeCompare(String(b.title || ''), undefined, {
                              sensitivity: 'base',
                            }),
                          );
                        const selectedProjectId = String(editValues.billingTarget || '').startsWith(
                          'project_',
                        )
                          ? editValues.billingTarget.replace('project_', '')
                          : '';
                        const selectedMissing =
                          selectedProjectId &&
                          !clientProjs.some((p) => p.id === selectedProjectId)
                            ? projects.find((p) => p.id === selectedProjectId)
                            : null;
                        return (
                          <>
                            <optgroup label="Retainers">
                              <option value={`retainer_${GENERAL_LABEL}`}>{GENERAL_LABEL}</option>
                              {retainers.map(name => (
                                <option key={name} value={`retainer_${name}`}>{name}</option>
                              ))}
                            </optgroup>
                            {(clientProjs.length > 0 || selectedMissing) && (
                              <optgroup label="Custom Projects">
                                {selectedMissing ? (
                                  <option value={`project_${selectedMissing.id}`}>
                                    {selectedMissing.title || 'Custom Project'} (current)
                                  </option>
                                ) : null}
                                {clientProjs.map(p => (
                                  <option key={p.id} value={`project_${p.id}`}>
                                    {p.title}
                                    {p.status && p.status !== 'active' && p.status !== 'approved'
                                      ? ` (${p.status})`
                                      : ''}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                          </>
                        );
                      })()}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Work Description / Notes</label>
                    <MentionTextarea
                      value={editValues.notes || ''}
                      onChange={(next) => setEditValues({...editValues, notes: next})}
                      staffEmails={staffEmails}
                      adminUsers={adminUsers}
                      placeholder="Task notes… Use @name to tag a teammate"
                      rows={4}
                      textareaClassName="w-full bg-slate-50 border-slate-200 border p-4 rounded-2xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414] min-h-[100px]"
                    />
                  </div>
                </div>
              )}

              <button onClick={saveEdit} className="w-full bg-[#fd7414] hover:bg-[#e66a12] text-white p-5 rounded-2xl font-black text-lg shadow-xl shadow-[#fd7414]/20 flex items-center justify-center gap-3 mt-4 transition-all">
                <Save className="w-5 h-5" /> Commit Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Client Retainer Setup Modal */}
      {editingClient && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[100] animate-in fade-in duration-200">
          <div className="bg-white rounded-[32px] w-full max-w-lg shadow-2xl overflow-hidden animate-in zoom-in-95 flex flex-col max-h-[90vh]">
            <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 shrink-0 gap-4">
              <div className="text-left flex items-center gap-4 min-w-0">
                {editingClient.logoUrl ? (
                  <img
                    src={editingClient.logoUrl}
                    alt=""
                    className="h-14 w-14 rounded-2xl object-cover border border-slate-200 shrink-0 bg-white"
                  />
                ) : (
                  <div
                    className="h-14 w-14 rounded-2xl border border-dashed border-slate-300 bg-white shrink-0 flex items-center justify-center text-[10px] font-bold text-slate-400 text-center leading-tight px-1"
                    aria-hidden
                  >
                    No logo
                  </div>
                )}
                <div className="min-w-0">
                  <h3 className="font-black text-2xl text-slate-900 truncate">{editingClient.name}</h3>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Client Settings & Retainers</p>
                </div>
              </div>
              <button onClick={() => setEditingClient(null)} className="p-2 bg-white rounded-full hover:bg-slate-100 border border-slate-200 shrink-0"><X className="w-5 h-5" /></button>
            </div>
            
            <div className="p-8 space-y-8 overflow-y-auto text-left">
              {/* Core Settings */}
              <div className="space-y-4 bg-slate-50 p-6 rounded-3xl border border-slate-100">
                <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                  <span className="font-bold text-slate-700 text-sm">Account Status</span>
                  <select 
                    value={editingClient.status || 'active'} 
                    onChange={e => setEditingClient({...editingClient, status: e.target.value})}
                    className="bg-white border border-slate-200 p-2 rounded-lg text-sm font-bold outline-none"
                  >
                    <option value="active">Active</option>
                    <option value="paused">Paused</option>
                  </select>
                </div>
                {editingClient.status === 'paused' && (
                  <div className="bg-orange-100 text-orange-700 p-3 rounded-xl text-xs font-bold">
                    This account is paused. Employees cannot log new tasks, and retainers will not actively renew or accrue base hours this period.
                  </div>
                )}

                <div className="space-y-2 pt-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Billing Day of Month (1-31)</label>
                  <input type="number" min="1" max="31" value={editingClient.billingDay || 1} onChange={e => setEditingClient({...editingClient, billingDay: Number(e.target.value)})} className="w-full bg-white border border-slate-200 p-4 rounded-xl font-black outline-none focus:ring-2 focus:ring-[#fd7414]" placeholder="e.g. 15" />
                  <p className="text-xs text-slate-400 mt-2 ml-1">Retainer periods reset on this day. Unused hours carry forward.</p>
                </div>
                <div className="space-y-2 pt-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Client Start Date (first invoice)</label>
                  <input
                    type="date"
                    value={editingClient.clientStartDate ? (() => { const d = new Date(editingClient.clientStartDate); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })() : ''}
                    onChange={e => {
                      const v = e.target.value;
                      if (!v) { setEditingClient({ ...editingClient, clientStartDate: null }); return; }
                      const [y, m, d] = v.split('-').map(Number);
                      setEditingClient({ ...editingClient, clientStartDate: new Date(y, m - 1, d, 0, 0, 0, 0).getTime() });
                    }}
                    className="w-full bg-white border border-slate-200 p-4 rounded-xl font-black outline-none focus:ring-2 focus:ring-[#fd7414]"
                  />
                  <p className="text-xs text-slate-400 mt-2 ml-1">Reporting and tracking for this client will only include data from this date onward.</p>
                </div>
                <div className="space-y-2 pt-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Client Hourly Rate ($)</label>
                  <input type="number" value={editingClient.hourlyRate || ''} onChange={e => setEditingClient({...editingClient, hourlyRate: Number(e.target.value)})} className="w-full bg-white border border-slate-200 p-4 rounded-xl font-black outline-none focus:ring-2 focus:ring-[#fd7414]" placeholder="e.g. 100" />
                </div>
                <div className="space-y-2 pt-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Authorized Emails (Comma separated)</label>
                  <p className="text-xs text-slate-400 mb-2">
                    Each email can access only this client. Invite creates their login and emails a set-password link (opens on our site — scanners cannot use it up). Google sign-in with the same address also works.
                  </p>
                  <textarea
                    value={(editingClient.clientEmails || []).join(', ')}
                    onChange={(e) =>
                      setEditingClient({
                        ...editingClient,
                        clientEmails: e.target.value.split(',').map((em) => em.trim()),
                      })
                    }
                    className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414] min-h-[80px]"
                    placeholder="ceo@client.com, cmo@client.com"
                  />
                  {currentUserRole === 'admin' && (
                    <div className="space-y-2 pt-2">
                      {normalizePortalEmailList(editingClient.clientEmails).length === 0 ? (
                        <p className="text-xs text-slate-400">Add emails above, Save Profile, then invite.</p>
                      ) : (
                        normalizePortalEmailList(editingClient.clientEmails).map((email) => {
                          const invite = portalInvitesByEmail[email];
                          const status = portalInviteStatusLabel(invite);
                          const savedOnClient = normalizePortalEmailList(
                            clients.find((c) => c.id === editingClient.id)?.clientEmails,
                          ).includes(email);
                          const busy = portalInviteBusyEmail === email;
                          const pending = invite?.status === 'pending';
                          const accepted = invite?.status === 'accepted';
                          return (
                            <div
                              key={email}
                              className="flex flex-col sm:flex-row sm:items-center gap-2 justify-between bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                            >
                              <div className="min-w-0">
                                <div className="font-bold text-sm text-slate-800 truncate">{email}</div>
                                <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                                  {status}
                                  {!savedOnClient ? ' · Save profile to authorize' : ''}
                                </div>
                              </div>
                              <div className="flex flex-wrap gap-2 shrink-0">
                                <button
                                  type="button"
                                  disabled={busy || !savedOnClient}
                                  onClick={async () => {
                                    setPortalInviteBusyEmail(email);
                                    try {
                                      const resp = await authedFetch('/.netlify/functions/portal-invite', {
                                        action: pending || accepted ? 'resend' : 'invite',
                                        clientId: editingClient.id,
                                        email,
                                      });
                                      const data = await resp.json().catch(() => ({}));
                                      if (!resp.ok) throw new Error(data.error || 'Invite failed');
                                      window.alert(
                                        pending || accepted
                                          ? `Resent set-password link to ${email}.`
                                          : `Invite sent to ${email}. They’ll get an email with a Set password button.`,
                                      );
                                    } catch (err) {
                                      window.alert(err?.message || String(err));
                                    } finally {
                                      setPortalInviteBusyEmail('');
                                    }
                                  }}
                                  className="px-3 py-1.5 rounded-lg text-xs font-black bg-black text-white disabled:opacity-40"
                                >
                                  {busy ? '…' : pending || accepted ? 'Resend' : 'Invite'}
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={async () => {
                                    if (
                                      !window.confirm(
                                        `Remove portal access for ${email}? Their login stays in Firebase Auth, but they can no longer open this client.`,
                                      )
                                    ) {
                                      return;
                                    }
                                    setPortalInviteBusyEmail(email);
                                    try {
                                      const nextEmails = normalizePortalEmailList(
                                        editingClient.clientEmails,
                                      ).filter((e) => e !== email);
                                      await updateDoc(doc(db, 'clients', editingClient.id), {
                                        clientEmails: nextEmails,
                                      });
                                      setEditingClient({
                                        ...editingClient,
                                        clientEmails: nextEmails,
                                      });
                                      const resp = await authedFetch('/.netlify/functions/portal-invite', {
                                        action: 'revoke',
                                        email,
                                      });
                                      const data = await resp.json().catch(() => ({}));
                                      if (!resp.ok) throw new Error(data.error || 'Revoke failed');
                                    } catch (err) {
                                      window.alert(err?.message || String(err));
                                    } finally {
                                      setPortalInviteBusyEmail('');
                                    }
                                  }}
                                  className="px-3 py-1.5 rounded-lg text-xs font-black bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                                >
                                  Remove access
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
                <div className="space-y-4 pt-4 border-t border-slate-200">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Company profile & connections</p>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Website</label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="url"
                        value={editingClient.website || ''}
                        onChange={(e) => setEditingClient({ ...editingClient, website: e.target.value })}
                        className="flex-1 bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                        placeholder="https://example.com"
                      />
                      <button
                        type="button"
                        disabled={clientEnrichBusy || !String(editingClient.website || '').trim()}
                        onClick={async () => {
                          if (clientEnrichBusy) return;
                          setClientEnrichBusy(true);
                          try {
                            const resp = await authedFetch(
                              '/.netlify/functions/enrich-client-from-website',
                              {
                                website: editingClient.website,
                                companyName: editingClient.name,
                              },
                            );
                            const data = await resp.json().catch(() => ({}));
                            if (!resp.ok) throw new Error(data.error || 'Enrichment failed');
                            setClientEnrichPreview({
                              suggestion: data.suggestion,
                              meta: data.meta || null,
                            });
                          } catch (err) {
                            window.alert(err?.message || String(err));
                          } finally {
                            setClientEnrichBusy(false);
                          }
                        }}
                        className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-black text-sm bg-[#fd7414] text-white disabled:opacity-40 shrink-0"
                        title="Auto-fill company details from the website"
                      >
                        <Sparkles className={`w-4 h-4 ${clientEnrichBusy ? 'animate-pulse' : ''}`} />
                        {clientEnrichBusy ? 'Enriching…' : 'Enrich'}
                      </button>
                    </div>
                    <p className="text-[10px] font-bold text-slate-400">
                      Enrich pulls public company info (phone, about, address, Google Business, socials) into empty fields for review.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                      SE Ranking project ID
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={editingClient.seRankingSiteId ?? ''}
                      onChange={(e) =>
                        setEditingClient({
                          ...editingClient,
                          seRankingSiteId: e.target.value.replace(/[^\d]/g, ''),
                        })
                      }
                      className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                      placeholder="e.g. 11991701"
                    />
                    <p className="text-[10px] font-bold text-slate-400">
                      Links this client’s portal Analytics → Website tab to their SE Ranking project (Project API site_id). Leave blank until SEO is set up.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                      GA4 property ID
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={editingClient.ga4PropertyId ?? ''}
                      onChange={(e) =>
                        setEditingClient({
                          ...editingClient,
                          ga4PropertyId: e.target.value.replace(/[^\d]/g, ''),
                        })
                      }
                      className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                      placeholder="e.g. 123456789"
                    />
                    <p className="text-[10px] font-bold text-slate-400">
                      Numeric Google Analytics 4 property ID (Admin → Config lists properties after GA4 is connected). Used for Website traffic on portal Analytics.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                      SE Ranking Local location ID
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={
                        editingClient.seRankingLocalLocationId ??
                        editingClient.googleBusinessProfileLocationId ??
                        ''
                      }
                      onChange={(e) =>
                        setEditingClient({
                          ...editingClient,
                          seRankingLocalLocationId: e.target.value.replace(
                            /[^\d]/g,
                            '',
                          ),
                        })
                      }
                      className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                      placeholder="e.g. 15"
                    />
                    <p className="text-[10px] font-bold text-slate-400">
                      SE Ranking Local Marketing location ID (Admin → Config lists locations). Used for Local SEO on portal Analytics → Website.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                      Email marketing provider
                    </label>
                    <select
                      value={normalizeEmailMarketingProvider(
                        editingClient.emailMarketingProvider,
                      )}
                      onChange={(e) =>
                        setEditingClient({
                          ...editingClient,
                          emailMarketingProvider: e.target.value,
                        })
                      }
                      className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                    >
                      {EMAIL_MARKETING_PROVIDERS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                    <p className="text-[10px] font-bold text-slate-400">
                      Controls which ESP powers portal Analytics → Email for this client.
                    </p>
                  </div>
                  {normalizeEmailMarketingProvider(
                    editingClient.emailMarketingProvider,
                  ) === 'mailchimp' ? (
                    <>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                      Mailchimp API key (this client’s account)
                    </label>
                    <input
                      type="password"
                      autoComplete="off"
                      value={editingClient.mailchimpApiKeyDraft ?? ''}
                      onChange={(e) =>
                        setEditingClient({
                          ...editingClient,
                          mailchimpApiKeyDraft: e.target.value,
                        })
                      }
                      className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                      placeholder={
                        editingClient.mailchimpApiKeyConfigured
                          ? 'Key saved — paste a new key to replace'
                          : 'Paste API key from client Mailchimp (ends in -usXX)'
                      }
                    />
                    <p className="text-[10px] font-bold text-slate-400">
                      {editingClient.mailchimpApiKeyConfigured
                        ? 'A Mailchimp API key is saved for this client (stored separately from the profile so portal users cannot see it). Leave blank to keep it.'
                        : 'Each client needs the API key from their own Mailchimp account (Account → Extras → API keys), not Ignite’s agency key.'}
                    </p>
                    {editingClient.mailchimpApiKeyConfigured ? (
                      <button
                        type="button"
                        onClick={() =>
                          setEditingClient({
                            ...editingClient,
                            mailchimpApiKeyClear: true,
                            mailchimpApiKeyDraft: '',
                            mailchimpApiKeyConfigured: false,
                          })
                        }
                        className="text-[10px] font-black uppercase tracking-widest text-rose-600 hover:text-rose-700"
                      >
                        Remove saved API key
                      </button>
                    ) : null}
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                      Mailchimp audience ID
                    </label>
                    <input
                      type="text"
                      value={editingClient.mailchimpAudienceId ?? ''}
                      onChange={(e) =>
                        setEditingClient({
                          ...editingClient,
                          mailchimpAudienceId: e.target.value.trim(),
                        })
                      }
                      className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                      placeholder="e.g. a1b2c3d4e5"
                    />
                    <p className="text-[10px] font-bold text-slate-400">
                      Audience ID from that same client account (Audience → Settings → Audience name and defaults). If the account has only one audience, it can be detected automatically.
                    </p>
                  </div>
                    </>
                  ) : (
                    <>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                      GoHighLevel Private Integration token
                    </label>
                    <input
                      type="password"
                      autoComplete="off"
                      value={editingClient.ghlPrivateApiTokenDraft ?? ''}
                      onChange={(e) =>
                        setEditingClient({
                          ...editingClient,
                          ghlPrivateApiTokenDraft: e.target.value,
                        })
                      }
                      className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                      placeholder={
                        editingClient.ghlPrivateApiTokenConfigured
                          ? 'Token saved — paste a new token to replace'
                          : 'Sub-account Private Integration token'
                      }
                    />
                    <p className="text-[10px] font-bold text-slate-400">
                      {editingClient.ghlPrivateApiTokenConfigured
                        ? 'A GHL token is saved for this client (stored separately from the profile). Leave blank to keep it.'
                        : 'Create a Sub-Account Private Integration with emails/campaigns.readonly and emails/stats.readonly (contacts.readonly optional for audience size).'}
                    </p>
                    {editingClient.ghlPrivateApiTokenConfigured ? (
                      <button
                        type="button"
                        onClick={() =>
                          setEditingClient({
                            ...editingClient,
                            ghlPrivateApiTokenClear: true,
                            ghlPrivateApiTokenDraft: '',
                            ghlPrivateApiTokenConfigured: false,
                          })
                        }
                        className="text-[10px] font-black uppercase tracking-widest text-rose-600 hover:text-rose-700"
                      >
                        Remove saved token
                      </button>
                    ) : null}
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                      GoHighLevel Location ID
                    </label>
                    <input
                      type="text"
                      value={editingClient.ghlLocationId ?? ''}
                      onChange={(e) =>
                        setEditingClient({
                          ...editingClient,
                          ghlLocationId: e.target.value.trim(),
                        })
                      }
                      className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                      placeholder="e.g. ve9EPM428h8vShlRW1KT"
                    />
                    <p className="text-[10px] font-bold text-slate-400">
                      Sub-account / location ID for this client’s GHL account (often in the agency URL or Settings → Company).
                    </p>
                  </div>
                    </>
                  )}
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                      Planable workspace ID
                    </label>
                    <input
                      type="text"
                      value={editingClient.planableWorkspaceId ?? ''}
                      onChange={(e) =>
                        setEditingClient({
                          ...editingClient,
                          planableWorkspaceId: e.target.value.trim(),
                        })
                      }
                      className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                      placeholder="Planable workspace ID"
                    />
                    <p className="text-[10px] font-bold text-slate-400">
                      Planable workspace ID for portal Analytics → Social Media.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                      Google Ads customer ID
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={editingClient.googleAdsCustomerId ?? ''}
                      onChange={(e) =>
                        setEditingClient({
                          ...editingClient,
                          googleAdsCustomerId: e.target.value.replace(/[^\d]/g, ''),
                        })
                      }
                      className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                      placeholder="e.g. 1234567890"
                    />
                    <p className="text-[10px] font-bold text-slate-400">
                      10-digit Google Ads customer ID (no dashes). Used for portal Analytics → Ads after Ads is connected in Config.
                    </p>
                  </div>
                  <QuickBooksCustomerField
                    customerId={editingClient.quickbooksCustomerId || ''}
                    customerName={editingClient.quickbooksCustomerName || ''}
                    suggestedQuery={editingClient.name || ''}
                    onChange={(next) =>
                      setEditingClient({
                        ...editingClient,
                        quickbooksCustomerId: next.quickbooksCustomerId,
                        quickbooksCustomerName: next.quickbooksCustomerName,
                      })
                    }
                  />
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">About</label>
                    <textarea
                      value={editingClient.companyDescription || ''}
                      onChange={(e) =>
                        setEditingClient({
                          ...editingClient,
                          companyDescription: e.target.value,
                        })
                      }
                      className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414] min-h-[88px]"
                      placeholder="Short company description…"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Industry</label>
                      <input
                        type="text"
                        value={editingClient.industry || ''}
                        onChange={(e) =>
                          setEditingClient({ ...editingClient, industry: e.target.value })
                        }
                        className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                        placeholder="e.g. Dental clinic"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Phone</label>
                      <input
                        type="tel"
                        value={editingClient.phone || ''}
                        onChange={(e) => setEditingClient({ ...editingClient, phone: e.target.value })}
                        className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                        placeholder="+1 (555) 555-5555"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Street address</label>
                    <input
                      type="text"
                      value={editingClient.address || ''}
                      onChange={(e) =>
                        setEditingClient({ ...editingClient, address: e.target.value })
                      }
                      className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                      placeholder="123 Main St"
                    />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="space-y-2 col-span-2 sm:col-span-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">City</label>
                      <input
                        type="text"
                        value={editingClient.city || ''}
                        onChange={(e) =>
                          setEditingClient({ ...editingClient, city: e.target.value })
                        }
                        className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Province</label>
                      <input
                        type="text"
                        value={editingClient.region || ''}
                        onChange={(e) =>
                          setEditingClient({ ...editingClient, region: e.target.value })
                        }
                        className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Postal</label>
                      <input
                        type="text"
                        value={editingClient.postalCode || ''}
                        onChange={(e) =>
                          setEditingClient({ ...editingClient, postalCode: e.target.value })
                        }
                        className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Country</label>
                      <input
                        type="text"
                        value={editingClient.country || ''}
                        onChange={(e) =>
                          setEditingClient({ ...editingClient, country: e.target.value })
                        }
                        className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Google Business Profile URL</label>
                    <input
                      type="url"
                      value={editingClient.googleBusinessProfileUrl || ''}
                      onChange={(e) =>
                        setEditingClient({
                          ...editingClient,
                          googleBusinessProfileUrl: e.target.value,
                        })
                      }
                      className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                      placeholder="https://maps.google.com/… or GBP share link"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">LinkedIn</label>
                      <input
                        type="url"
                        value={editingClient.linkedinUrl || ''}
                        onChange={(e) =>
                          setEditingClient({ ...editingClient, linkedinUrl: e.target.value })
                        }
                        className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                        placeholder="https://linkedin.com/company/..."
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Facebook</label>
                      <input
                        type="url"
                        value={editingClient.facebookUrl || ''}
                        onChange={(e) =>
                          setEditingClient({ ...editingClient, facebookUrl: e.target.value })
                        }
                        className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Instagram</label>
                      <input
                        type="url"
                        value={editingClient.instagramUrl || ''}
                        onChange={(e) =>
                          setEditingClient({ ...editingClient, instagramUrl: e.target.value })
                        }
                        className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">X / Twitter</label>
                      <input
                        type="url"
                        value={editingClient.twitterUrl || ''}
                        onChange={(e) =>
                          setEditingClient({ ...editingClient, twitterUrl: e.target.value })
                        }
                        className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                      Google Drive folder URL
                    </label>
                    <input
                      type="url"
                      value={editingClient.googleDriveFolderUrl || ''}
                      onChange={(e) =>
                        setEditingClient({
                          ...editingClient,
                          googleDriveFolderUrl: e.target.value,
                        })
                      }
                      className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                      placeholder="https://drive.google.com/drive/folders/..."
                    />
                    <p className="text-[10px] font-medium text-slate-400 ml-1">
                      Prefer Create/Link folder on the client Files tab (sets folder ID for CRM browse).
                      This URL is also updated automatically when you link Drive.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">HubSpot profile URL</label>
                    <input
                      type="url"
                      value={editingClient.hubspotProfileUrl || ''}
                      onChange={(e) =>
                        setEditingClient({
                          ...editingClient,
                          hubspotProfileUrl: e.target.value,
                        })
                      }
                      className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                      placeholder="https://app.hubspot.com/contacts/..."
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Slack channel URL</label>
                    <input
                      type="url"
                      value={editingClient.slackChannelUrl || ''}
                      onChange={(e) =>
                        setEditingClient({
                          ...editingClient,
                          slackChannelUrl: e.target.value,
                        })
                      }
                      className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                      placeholder="https://ignitepm.slack.com/archives/C..."
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Slack channel webhook (optional)</label>
                    <input
                      type="url"
                      value={editingClient.slackWebhookUrl || ''}
                      onChange={(e) =>
                        setEditingClient({
                          ...editingClient,
                          slackWebhookUrl: e.target.value,
                        })
                      }
                      className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                      placeholder="https://hooks.slack.com/services/..."
                    />
                    <p className="text-[10px] font-bold text-slate-400">
                      Incoming webhook for this client’s channel. Used for invite / estimate / overdue alerts.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Google Calendar / scheduling URL</label>
                    <input
                      type="url"
                      value={editingClient.googleCalendarUrl || ''}
                      onChange={(e) =>
                        setEditingClient({
                          ...editingClient,
                          googleCalendarUrl: e.target.value,
                        })
                      }
                      className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                      placeholder="https://calendar.google.com/..."
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Perplexity space / project URL</label>
                    <input
                      type="url"
                      value={editingClient.perplexityUrl || ''}
                      onChange={(e) =>
                        setEditingClient({
                          ...editingClient,
                          perplexityUrl: e.target.value,
                        })
                      }
                      className="w-full bg-white border border-slate-200 p-4 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                      placeholder="https://www.perplexity.ai/..."
                    />
                  </div>
                  <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Pinned Docs</p>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingClient({
                            ...editingClient,
                            pinnedDocs: [
                              ...(editingClient.pinnedDocs || []),
                              { id: `pin_${Date.now()}`, label: '', url: '' },
                            ],
                          })
                        }
                        className="text-[10px] font-black uppercase tracking-widest text-[#fd7414]"
                      >
                        + Add doc
                      </button>
                    </div>
                    {(editingClient.pinnedDocs || []).length === 0 ? (
                      <p className="text-xs text-slate-400">Pin SOWs, strategy briefs, or other key Google Docs.</p>
                    ) : (
                      (editingClient.pinnedDocs || []).map((pin, idx) => (
                        <div key={pin.id || idx} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
                          <input
                            type="text"
                            value={pin.label || ''}
                            onChange={(e) => {
                              const next = [...(editingClient.pinnedDocs || [])];
                              next[idx] = { ...next[idx], label: e.target.value };
                              setEditingClient({ ...editingClient, pinnedDocs: next });
                            }}
                            className="w-full bg-white border border-slate-200 p-3 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                            placeholder="Label (e.g. SOW)"
                          />
                          <input
                            type="url"
                            value={pin.url || ''}
                            onChange={(e) => {
                              const next = [...(editingClient.pinnedDocs || [])];
                              next[idx] = { ...next[idx], url: e.target.value };
                              setEditingClient({ ...editingClient, pinnedDocs: next });
                            }}
                            className="w-full bg-white border border-slate-200 p-3 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                            placeholder="https://docs.google.com/..."
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const next = (editingClient.pinnedDocs || []).filter((_, i) => i !== idx);
                              setEditingClient({ ...editingClient, pinnedDocs: next });
                            }}
                            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-black text-slate-500 hover:bg-white"
                          >
                            Remove
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Primary contact</p>
                    {['name', 'title', 'email', 'phone'].map((field) => (
                      <input
                        key={field}
                        type={field === 'email' ? 'email' : field === 'phone' ? 'tel' : 'text'}
                        value={editingClient.primaryContact?.[field] || ''}
                        onChange={(e) =>
                          setEditingClient({
                            ...editingClient,
                            primaryContact: {
                              ...normalizePrimaryContact(editingClient.primaryContact),
                              [field]: e.target.value,
                            },
                          })
                        }
                        className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                        placeholder={
                          field === 'name'
                            ? 'Full name'
                            : field === 'title'
                              ? 'Title / role'
                              : field === 'email'
                                ? 'Email address'
                                : 'Phone number'
                        }
                      />
                    ))}
                  </div>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Additional contacts</p>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingClient({
                            ...editingClient,
                            contacts: [
                              ...(editingClient.contacts || []),
                              { id: newContactId(), name: '', email: '', phone: '', title: '', notes: '' },
                            ],
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-slate-700 hover:bg-slate-200"
                      >
                        <Plus className="w-3 h-3" /> Add contact
                      </button>
                    </div>
                    {(editingClient.contacts || []).length === 0 ? (
                      <p className="text-xs italic text-slate-400">No additional contacts yet.</p>
                    ) : (
                      (editingClient.contacts || []).map((contact, idx) => (
                        <div key={contact.id || idx} className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                              Contact {idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingClient({
                                  ...editingClient,
                                  contacts: (editingClient.contacts || []).filter((_, i) => i !== idx),
                                })
                              }
                              className="text-[10px] font-black uppercase tracking-widest text-red-500 hover:text-red-600"
                            >
                              Remove
                            </button>
                          </div>
                          {['name', 'title', 'email', 'phone'].map((field) => (
                            <input
                              key={field}
                              type={field === 'email' ? 'email' : field === 'phone' ? 'tel' : 'text'}
                              value={contact[field] || ''}
                              onChange={(e) => {
                                const next = [...(editingClient.contacts || [])];
                                next[idx] = { ...next[idx], [field]: e.target.value };
                                setEditingClient({ ...editingClient, contacts: next });
                              }}
                              className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                              placeholder={
                                field === 'name'
                                  ? 'Full name'
                                  : field === 'title'
                                    ? 'Title / role'
                                    : field === 'email'
                                      ? 'Email address'
                                      : 'Phone number'
                              }
                            />
                          ))}
                          <textarea
                            value={contact.notes || ''}
                            onChange={(e) => {
                              const next = [...(editingClient.contacts || [])];
                              next[idx] = { ...next[idx], notes: e.target.value };
                              setEditingClient({ ...editingClient, contacts: next });
                            }}
                            className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414] min-h-[70px]"
                            placeholder="Notes (optional)"
                          />
                        </div>
                      ))
                    )}
                  </div>
                </div>
                <div className="space-y-2 pt-4 border-t border-slate-200">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Client logo</label>
                  <p className="text-xs text-slate-400 mb-2">
                    Shown next to the client name in admin, kiosk, and the client portal. PNG, JPG, WebP, or GIF — max 2.5 MB. If upload fails, enable Storage and publish the project&apos;s{' '}
                    <code className="text-[11px] bg-slate-100 px-1 rounded">storage.rules</code>.
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-black uppercase tracking-widest text-slate-700 cursor-pointer hover:bg-slate-50 disabled:opacity-40">
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/jpg,image/webp,image/gif"
                        className="sr-only"
                        disabled={clientLogoUploading}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file || !editingClient?.id) return;
                          if (!file.type.startsWith('image/')) {
                            window.alert('Please choose an image file.');
                            return;
                          }
                          if (file.size > 2.5 * 1024 * 1024) {
                            window.alert('Image must be under 2.5 MB.');
                            return;
                          }
                          setClientLogoUploading(true);
                          try {
                            const safe =
                              file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80) ||
                              'logo';
                            const path = `client-logos/${editingClient.id}/${Date.now()}_${safe}`;
                            const r = storageRef(storage, path);
                            await uploadBytes(r, file, { contentType: file.type });
                            const url = await getDownloadURL(r);
                            setEditingClient((prev) => ({ ...prev, logoUrl: url }));
                          } catch (err) {
                            window.alert(
                              err?.message ||
                                'Upload failed. Enable Firebase Storage and deploy storage.rules (see project storage.rules).',
                            );
                          } finally {
                            setClientLogoUploading(false);
                          }
                        }}
                      />
                      {clientLogoUploading ? 'Uploading…' : 'Upload image'}
                    </label>
                    {editingClient.logoUrl && (
                      <button
                        type="button"
                        className="text-xs font-bold text-red-600 hover:underline"
                        onClick={() => setEditingClient((prev) => ({ ...prev, logoUrl: null }))}
                      >
                        Remove logo
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Workspace access */}
              {(() => {
                const kioskEmails = Array.from(
                  new Set(
                    (adminUsers || [])
                      .filter((u) => u?.role === 'kiosk')
                      .map((u) =>
                        String(u?.email || '').trim().toLowerCase(),
                      )
                      .filter(Boolean),
                  ),
                ).sort();

                const current = editingClient.teamMemberAccessEmails;
                const legacyOpen = current == null;

                return (
                  <div className="space-y-2 pt-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 block">
                      Workspace access (Kiosk users)
                    </label>
                    <p className="text-xs text-slate-400">
                      Until you set a list, every kiosk user can see this client
                      (legacy). An explicit empty list blocks all kiosk access.
                    </p>
                    {legacyOpen ? (
                      <button
                        type="button"
                        className="w-full px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-black uppercase tracking-widest"
                        onClick={() => {
                          if (kioskEmails.length === 0) {
                            window.alert(
                              'No users with the Kiosk role found. Add a kiosk user under Users first.',
                            );
                            return;
                          }
                          setEditingClient({
                            ...editingClient,
                            teamMemberAccessEmails: kioskEmails,
                          });
                        }}
                      >
                        Set access list (all kiosk users)
                      </button>
                    ) : (
                      <div className="flex flex-wrap gap-x-4 gap-y-2">
                        {kioskEmails.length === 0 ? (
                          <p className="text-xs italic text-slate-400">
                            No kiosk users exist yet.
                          </p>
                        ) : (
                          kioskEmails.map((email) => {
                            const normalized = String(email || '').trim().toLowerCase();
                            const selected =
                              Array.isArray(current) &&
                              current
                                .map((e) => String(e || '').trim().toLowerCase())
                                .includes(normalized);
                            return (
                              <label
                                key={normalized}
                                className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={selected}
                                  onChange={() => {
                                    const cur = Array.isArray(
                                      editingClient.teamMemberAccessEmails,
                                    )
                                      ? editingClient.teamMemberAccessEmails
                                          .map((e) => String(e || '').trim().toLowerCase())
                                      : [];
                                    const set = new Set(cur);
                                    if (set.has(normalized)) set.delete(normalized);
                                    else set.add(normalized);
                                    const next = [...set].sort();
                                    setEditingClient({
                                      ...editingClient,
                                      teamMemberAccessEmails: next,
                                    });
                                  }}
                                  className="rounded border-slate-300"
                                />
                                <span>{email}</span>
                              </label>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Retainers */}
              <div>
                <div className="flex justify-between items-center mb-4">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 block">
                    Monthly Base Allocation
                    <span className="ml-1 text-[9px] font-bold text-slate-400 normal-case">
                      (set hours or dollars per category below)
                    </span>
                  </label>
                  <button 
                    onClick={() => {
                      if(confirm("Are you sure? This will clear surplus/deficit carryover from prior billing periods for this client, starting fresh for the current period.")) {
                        setEditingClient({
                          ...editingClient,
                          lastCarryoverResetDate: Date.now(),
                          carryoverResetByCategory: {},
                        })
                      }
                    }} 
                    className="text-[10px] bg-red-50 text-red-500 hover:bg-red-100 px-3 py-1.5 rounded-lg font-bold uppercase tracking-widest transition-all"
                  >
                    Reset Carryover (All)
                  </button>
                </div>
                  <p className="text-xs text-slate-400">
                  Tip: each hourly retainer row has its own
                  <span className="mx-1 font-black text-amber-700">
                    Reset Carryover
                  </span>
                  button. Toggle
                  <span className="mx-1 font-black text-slate-600">Active</span>
                  off for services this client does not receive — disabled
                  categories are hidden everywhere in the app.
                </p>
                <p className="text-xs text-slate-500 mt-2">
                  A new amount starts on the next billing cycle (
                  {new Date(
                    getBillingPeriod(editingClient.billingDay || 1, 1).start,
                  ).toLocaleDateString()}
                  ). This cycle and earlier cycles keep the hours or dollars they
                  already have. Time already logged does not change.
                </p>
                <div className="space-y-3">
                  {retainerConfigCategories.map((type) => {
                    const units = (editingClient.retainerUnits || {})[type] ?? (type === 'Social Ad Budget' ? 'dollar' : 'hours');
                    const unitLabel = units === 'dollar' ? '$' : 'hrs';
                    const step = units === 'dollar' ? 1 : 0.5;
                    const categoryResetKey = carryoverCategoryKey(type);
                    const lastCategoryReset = editingClient.carryoverResetByCategory?.[categoryResetKey];
                    const categoryActive = isRetainerCategoryEnabled(editingClient, type);
                    return (
                      <div
                        key={type}
                        className={`flex justify-between items-start p-4 rounded-2xl border gap-3 transition-opacity ${
                          categoryActive
                            ? 'bg-slate-50 border-slate-100'
                            : 'bg-slate-100/80 border-slate-200 opacity-70'
                        }`}
                      >
                        <div className="flex flex-col gap-2 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="font-bold text-slate-700 text-sm">
                              {type}
                            </span>
                            <label className="inline-flex items-center gap-2 cursor-pointer shrink-0">
                              <input
                                type="checkbox"
                                checked={categoryActive}
                                onChange={(e) => {
                                  const enabled = e.target.checked;
                                  setEditingClient({
                                    ...editingClient,
                                    retainerCategoryEnabled: {
                                      ...(editingClient.retainerCategoryEnabled || {}),
                                      [type]: enabled,
                                    },
                                    retainers: {
                                      ...(editingClient.retainers || {}),
                                      [type]:
                                        editingClient.retainers?.[type] ??
                                        0,
                                    },
                                  });
                                }}
                                className="rounded border-slate-300 text-[#fd7414] focus:ring-[#fd7414]"
                              />
                              <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                                Active for this client
                              </span>
                            </label>
                          </div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                            {units === 'dollar' ? 'Per-cycle budget (dollars)' : 'Allocation in hours'}
                          </span>
                          {(() => {
                            const saved =
                              clients.find((c) => c.id === editingClient.id) ||
                              editingClient;
                            const cycleStart = getBillingPeriod(
                              editingClient.billingDay || 1,
                              0,
                            ).start;
                            const nextStart = getBillingPeriod(
                              editingClient.billingDay || 1,
                              1,
                            ).start;
                            const inEffect = allotmentForCycle(saved, type, cycleStart);
                            const draft = Number(editingClient.retainers?.[type] ?? 0);
                            if (!Number.isFinite(draft) || Math.abs(draft - inEffect) < 0.001) {
                              return null;
                            }
                            const unitWord = units === 'dollar' ? 'dollars' : 'hours';
                            return (
                              <p className="text-[10px] font-bold text-amber-700 normal-case tracking-normal">
                                This cycle stays at {inEffect} {unitWord}. {draft}{' '}
                                {unitWord} starts {new Date(nextStart).toLocaleDateString()}.
                              </p>
                            );
                          })()}
                          {units !== 'dollar' && (
                            <div className="mt-2">
                              <button
                                type="button"
                                onClick={() => {
                                  if (
                                    !confirm(
                                      `Reset carryover for "${type}" only? This starts this category fresh from the current period.`,
                                    )
                                  ) {
                                    return;
                                  }
                                  setEditingClient({
                                    ...editingClient,
                                    carryoverResetByCategory: {
                                      ...(editingClient.carryoverResetByCategory || {}),
                                      [categoryResetKey]: Date.now(),
                                    },
                                  });
                                }}
                                className="text-[10px] bg-amber-100 text-amber-800 hover:bg-amber-200 px-3 py-1.5 rounded-lg font-black uppercase tracking-widest transition-all"
                                title="Reset this category carryover only"
                              >
                                Reset Carryover
                              </button>
                              {lastCategoryReset ? (
                                <div className="mt-1 text-[10px] font-bold text-slate-400">
                                  Last reset:{' '}
                                  {new Date(lastCategoryReset).toLocaleDateString()}
                                </div>
                              ) : (
                                <div className="mt-1 text-[10px] font-bold text-slate-400">
                                  Last reset: never
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <select
                            value={units}
                            disabled={!categoryActive}
                            onChange={(e) =>
                              setEditingClient({
                                ...editingClient,
                                retainerUnits: { ...(editingClient.retainerUnits || {}), [type]: e.target.value },
                              })
                            }
                            className="bg-white border border-slate-200 p-2 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                          >
                            <option value="hours">Hours</option>
                            <option value="dollar">Dollars ($)</option>
                          </select>
                          <input
                            type="number"
                            min="0"
                            step={step}
                            disabled={!categoryActive}
                            value={editingClient.retainers?.[type] || ''}
                            onChange={(e) =>
                              setEditingClient({
                                ...editingClient,
                                retainers: {
                                  ...editingClient.retainers,
                                  [type]: Number(e.target.value),
                                },
                              })
                            }
                            className="w-24 bg-white border border-slate-200 p-2 text-center rounded-xl font-black outline-none focus:ring-2 focus:ring-[#fd7414]"
                            placeholder="0"
                          />
                          <span className="text-xs font-bold text-slate-400 uppercase">
                            {unitLabel}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {currentUserRole !== 'kiosk' && (
                <div className="space-y-3 pt-2 border-t border-slate-200">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                    Archive &amp; delete
                  </p>
                  <p className="text-xs text-slate-500">
                    Archiving hides the client from the main list. Deleting removes
                    the client record from the database permanently.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setArchiveConfirm({
                          id: editingClient.id,
                          name: editingClient.name,
                          unarchive: !!editingClient.archived,
                        })
                      }
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50 text-slate-800 font-bold text-sm hover:bg-slate-100 transition-colors"
                    >
                      <FolderGit2 className="w-4 h-4" />
                      {editingClient.archived
                        ? 'Unarchive client'
                        : 'Archive client'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteConfirm({
                          collection: 'clients',
                          id: editingClient.id,
                          title: `the client "${editingClient.name}"`,
                        })
                      }
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border border-red-200 bg-red-50 text-red-600 font-bold text-sm hover:bg-red-100 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                      Delete client permanently
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="p-8 border-t border-slate-100 bg-white shrink-0">
              <button 
                onClick={async () => {
                  const prevClient = clients.find((c) => c.id === editingClient.id);
                  const emailCheck = validatePortalEmailsExclusive(
                    clients,
                    editingClient.clientEmails,
                    editingClient.id,
                  );
                  if (!emailCheck.ok) {
                    window.alert(emailCheck.message);
                    return;
                  }
                  const nextEmails = emailCheck.emails;
                  const prevEmails = normalizePortalEmailList(prevClient?.clientEmails);
                  const removed = prevEmails.filter((e) => !nextEmails.includes(e));
                  const retainerCategoryStartDates = buildRetainerCategoryStartDates(
                    editingClient,
                    prevClient,
                  );
                  const allotmentSchedule = prevClient
                    ? scheduleRetainerAllotmentChanges(
                        prevClient,
                        editingClient.retainers || {},
                        {
                          currentCycleStart: getBillingPeriod(
                            editingClient.billingDay || 1,
                            0,
                          ).start,
                          nextCycleStart: getBillingPeriod(
                            editingClient.billingDay || 1,
                            1,
                          ).start,
                        },
                      )
                    : {
                        retainerAllotmentBaseline:
                          editingClient.retainerAllotmentBaseline || {},
                        retainerAllotmentSchedule:
                          editingClient.retainerAllotmentSchedule || {},
                      };
                  await updateDoc(doc(db, 'clients', editingClient.id), {
                    retainers: editingClient.retainers,
                    retainerAllotmentBaseline: allotmentSchedule.retainerAllotmentBaseline,
                    retainerAllotmentSchedule: allotmentSchedule.retainerAllotmentSchedule,
                    retainerUnits: editingClient.retainerUnits || {},
                    hourlyRate: editingClient.hourlyRate || 0,
                    clientEmails: nextEmails,
                    billingDay: editingClient.billingDay || 1,
                    status: editingClient.status || 'active',
                    teamMemberAccessEmails:
                      editingClient.teamMemberAccessEmails === undefined
                        ? null
                        : editingClient.teamMemberAccessEmails,
                    lastCarryoverResetDate: editingClient.lastCarryoverResetDate || null,
                    carryoverResetByCategory: editingClient.carryoverResetByCategory || {},
                    retainerCategoryStartDates,
                    clientStartDate: editingClient.clientStartDate || null,
                    retainerHourMovesByCycle: editingClient.retainerHourMovesByCycle || {},
                    logoUrl: editingClient.logoUrl || null,
                    website: String(editingClient.website || '').trim(),
                    phone: String(editingClient.phone || '').trim(),
                    seRankingSiteId: String(editingClient.seRankingSiteId || '')
                      .replace(/[^\d]/g, '')
                      .trim()
                      ? Number(
                          String(editingClient.seRankingSiteId || '').replace(/[^\d]/g, ''),
                        )
                      : null,
                    ga4PropertyId: String(editingClient.ga4PropertyId || '')
                      .replace(/[^\d]/g, '')
                      .trim() || null,
                    seRankingLocalLocationId: String(
                      editingClient.seRankingLocalLocationId ||
                        editingClient.googleBusinessProfileLocationId ||
                        '',
                    )
                      .replace(/[^\d]/g, '')
                      .trim() || null,
                    mailchimpAudienceId:
                      String(editingClient.mailchimpAudienceId || '').trim() || null,
                    emailMarketingProvider: normalizeEmailMarketingProvider(
                      editingClient.emailMarketingProvider,
                    ),
                    ghlLocationId:
                      String(editingClient.ghlLocationId || '').trim() || null,
                    planableWorkspaceId:
                      String(editingClient.planableWorkspaceId || '').trim() || null,
                    googleAdsCustomerId: String(editingClient.googleAdsCustomerId || '')
                      .replace(/[^\d]/g, '')
                      .trim() || null,
                    quickbooksCustomerId:
                      String(editingClient.quickbooksCustomerId || '')
                        .replace(/[^\d]/g, '')
                        .trim() || null,
                    quickbooksCustomerName:
                      String(editingClient.quickbooksCustomerId || '').replace(/[^\d]/g, '')
                        ? String(editingClient.quickbooksCustomerName || '').trim().slice(0, 160) ||
                          null
                        : null,
                    ...normalizeCompanyProfileFields(editingClient),
                    ...normalizeClientConnectionFields(editingClient),
                    retainerCategoryEnabled: normalizeRetainerCategoryEnabled(
                      editingClient.retainerCategoryEnabled,
                    ),
                    primaryContact: normalizePrimaryContact(editingClient.primaryContact),
                    contacts: normalizeClientContacts(editingClient.contacts),
                  });
                  const secretRef = doc(db, 'clientIntegrationSecrets', editingClient.id);
                  const draftKey = String(editingClient.mailchimpApiKeyDraft || '').trim();
                  const draftGhl = String(editingClient.ghlPrivateApiTokenDraft || '').trim();
                  const secretPatch = { updatedAt: Date.now() };
                  let writeSecrets = false;
                  if (editingClient.mailchimpApiKeyClear && !draftKey) {
                    secretPatch.mailchimpApiKey = deleteField();
                    writeSecrets = true;
                  } else if (draftKey) {
                    secretPatch.mailchimpApiKey = draftKey;
                    writeSecrets = true;
                  }
                  if (editingClient.ghlPrivateApiTokenClear && !draftGhl) {
                    secretPatch.ghlPrivateApiToken = deleteField();
                    secretPatch.goHighLevelApiToken = deleteField();
                    writeSecrets = true;
                  } else if (draftGhl) {
                    secretPatch.ghlPrivateApiToken = draftGhl;
                    writeSecrets = true;
                  }
                  if (writeSecrets) {
                    await setDoc(secretRef, secretPatch, { merge: true });
                  }
                  if (currentUserRole === 'admin' && removed.length) {
                    await Promise.all(
                      removed.map(async (email) => {
                        try {
                          await authedFetch('/.netlify/functions/portal-invite', {
                            action: 'revoke',
                            email,
                          });
                        } catch {
                          /* best-effort */
                        }
                      }),
                    );
                  }
                  setEditingClient(null);
                }} 
                className="w-full bg-black hover:bg-slate-800 text-white p-5 rounded-2xl font-black text-lg shadow-xl flex items-center justify-center gap-3 transition-all active:scale-95"
              >
                <Save className="w-5 h-5" /> Save Profile
              </button>
            </div>
          </div>
        </div>
      )}

      {clientEnrichPreview && editingClient && (
        <ClientEnrichPreviewModal
          client={editingClient}
          suggestion={clientEnrichPreview.suggestion}
          meta={clientEnrichPreview.meta}
          onClose={() => setClientEnrichPreview(null)}
          onApply={(next) => {
            setEditingClient(next);
            setClientEnrichPreview(null);
          }}
        />
      )}

      {/* Addon Modal */}
      {addonModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 z-[100] animate-in fade-in safe-pb">
          <div className="bg-white rounded-t-3xl sm:rounded-[32px] w-full max-w-sm shadow-2xl animate-in zoom-in-95 mobile-safe-dialog">
            <div className="shrink-0 p-4 sm:p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 text-left">
              <div>
                <h3 className="font-black text-xl sm:text-2xl text-slate-900">Add Hours</h3>
              </div>
              <button onClick={() => setAddonModal(null)} className="touch-target p-2 bg-white rounded-full hover:bg-slate-100 border border-slate-200"><X className="w-5 h-5" /></button>
            </div>
            <div className="mobile-safe-dialog-body p-4 sm:p-6 space-y-5 text-left">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">
                  Apply hours to
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setAddonValues({ ...addonValues, cycleTarget: 'current' })
                    }
                    className={`rounded-xl px-3 py-2 text-[10px] font-black uppercase tracking-widest border ${
                      addonValues.cycleTarget !== 'next'
                        ? 'bg-[#fd7414] text-white border-[#fd7414]'
                        : 'bg-slate-50 text-slate-500 border-slate-200'
                    }`}
                  >
                    This cycle
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setAddonValues({ ...addonValues, cycleTarget: 'next' })
                    }
                    className={`rounded-xl px-3 py-2 text-[10px] font-black uppercase tracking-widest border ${
                      addonValues.cycleTarget === 'next'
                        ? 'bg-[#fd7414] text-white border-[#fd7414]'
                        : 'bg-slate-50 text-slate-500 border-slate-200'
                    }`}
                  >
                    Next cycle
                  </button>
                </div>
                <p className="text-[11px] font-bold text-slate-400 pt-1">
                  Unused hours carry forward into future cycles.
                </p>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Additional Hours Requested</label>
                {view === 'client_portal' || portalPreviewClientId ? (
                  <div className="space-y-3">
                    <input
                      type="range"
                      min="1"
                      max="25"
                      step="1"
                      value={Math.max(1, Math.min(25, Number(addonValues.hours) || 1))}
                      onChange={(e) =>
                        setAddonValues({ ...addonValues, hours: e.target.value })
                      }
                      className="w-full"
                    />
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-black text-slate-800">
                        {Math.max(1, Math.min(25, Number(addonValues.hours) || 1))} hours
                      </span>
                      <span className="text-xs font-bold text-slate-400">
                        1–25
                      </span>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-1">
                      {(() => {
                        const hoursNum = Math.max(
                          1,
                          Math.min(25, Number(addonValues.hours) || 1),
                        );
                        const rate = Number(addonModal.hourlyRate) || 0;
                        const subtotal = hoursNum * rate;
                        const hst = subtotal * 0.13;
                        const total = subtotal + hst;
                        return (
                          <>
                            <div className="flex justify-between text-sm font-black">
                              <span className="text-slate-600">
                                Subtotal
                              </span>
                              <span className="text-slate-900">
                                ${subtotal.toFixed(2)}
                              </span>
                            </div>
                            <div className="flex justify-between text-xs font-bold">
                              <span className="text-slate-400">
                                HST (13%)
                              </span>
                              <span className="text-slate-500">
                                ${hst.toFixed(2)}
                              </span>
                            </div>
                            <div className="flex justify-between text-sm font-black pt-2 border-t border-slate-200">
                              <span className="text-slate-700">
                                Total due
                              </span>
                              <span className="text-[#fd7414]">
                                ${total.toFixed(2)}
                              </span>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                    <p className="text-xs text-slate-400 font-bold">
                      Price is calculated automatically from your retainer rate (rate not shown). Unused hours carry forward.
                    </p>
                  </div>
                ) : (
                  <input type="number" min="0" step="0.5" value={addonValues.hours} onChange={e => setAddonValues({...addonValues, hours: e.target.value})} className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-black outline-none focus:ring-2 focus:ring-[#fd7414]" placeholder="e.g. 5" />
                )}
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Notes / Reason (Optional)</label>
                <textarea value={addonValues.notes} onChange={e => setAddonValues({...addonValues, notes: e.target.value})} className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414] min-h-[80px]" placeholder="..." />
              </div>
              <button onClick={submitAddonRequest} disabled={!addonValues.hours} className="w-full bg-[#fd7414] text-white p-5 rounded-2xl font-black text-lg shadow-xl shadow-[#fd7414]/20 active:scale-95 transition-all disabled:opacity-30 mt-4">Submit Request</button>
            </div>
          </div>
        </div>
      )}

      {/* Project Modal */}
      {projectModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 z-[100] animate-in fade-in safe-pb">
          <div className="bg-white rounded-t-3xl sm:rounded-[32px] w-full max-w-sm shadow-2xl animate-in zoom-in-95 mobile-safe-dialog">
            <div className="shrink-0 p-4 sm:p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 text-left">
              <div>
                <h3 className="font-black text-xl sm:text-2xl text-slate-900">Custom Project</h3>
              </div>
              <button
                onClick={() => {
                  setProjectModal(null);
                  setProjectBudgetOverride(false);
                  setProjectSubmitting(false);
                  setProjectSubmitError('');
                }}
                className="touch-target p-2 bg-white rounded-full hover:bg-slate-100 border border-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mobile-safe-dialog-body p-4 sm:p-6 space-y-5 text-left">
              {projectSubmitError && (
                <div className="bg-red-50 text-red-700 border border-red-100 p-3 rounded-2xl text-sm font-bold">
                  {projectSubmitError}
                </div>
              )}
              {view === 'client_portal' ? (
                <>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase ml-1">
                      Category
                    </label>
                    <select
                      value={projectValues.category}
                      onChange={(e) =>
                        setProjectValues({
                          ...projectValues,
                          category: e.target.value,
                        })
                      }
                      className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-black outline-none focus:ring-2 focus:ring-[#fd7414]"
                    >
                      <option value="">Select a category...</option>
                      {DEFAULT_PROJECT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase ml-1">
                      Project Description
                    </label>
                    <textarea
                      value={projectValues.requestDescription}
                      onChange={(e) =>
                        setProjectValues({
                          ...projectValues,
                          requestDescription: e.target.value,
                        })
                      }
                      className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414] min-h-[120px]"
                      placeholder="Describe what you want completed..."
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase ml-1">
                      Target deadline (optional)
                    </label>
                    <input
                      type="date"
                      value={projectValues.deadline || ''}
                      onChange={(e) =>
                        setProjectValues({ ...projectValues, deadline: e.target.value })
                      }
                      className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-black outline-none focus:ring-2 focus:ring-[#fd7414]"
                    />
                  </div>
                  <button
                    onClick={submitProjectRequest}
                    disabled={!projectValues.category || !projectValues.requestDescription}
                    className="w-full bg-black text-white p-5 rounded-2xl font-black text-lg shadow-xl active:scale-95 transition-all disabled:opacity-30 mt-4"
                  >
                    {projectSubmitting ? 'Submitting...' : 'Submit Request'}
                  </button>
                </>
              ) : (
                <>
                  {projectModal?.lockClient ? (
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase ml-1">
                        Client
                      </label>
                      <div className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-black text-slate-800">
                        {projectValues.clientName || projectModal?.name || 'Selected client'}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase ml-1">
                        Client
                      </label>
                      <select
                        value={projectValues.clientId}
                        onChange={(e) => {
                          const id = e.target.value;
                          const client = clients.find((c) => c.id === id);
                          setProjectValues((prev) => ({
                            ...prev,
                            clientId: id,
                            clientName: client?.name || '',
                          }));
                          if (!projectBudgetOverride) {
                            const hours = Number(projectValues.estimatedHours) || 0;
                            const rate = Number(client?.hourlyRate) || 0;
                            if (hours > 0 && rate > 0) {
                              setProjectValues((prev) => ({
                                ...prev,
                                estimatedBudget: (hours * rate).toFixed(2),
                              }));
                            }
                          }
                        }}
                        className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-black outline-none focus:ring-2 focus:ring-[#fd7414]"
                      >
                        <option value="">Select client...</option>
                        {clients.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Project Title</label>
                    <input type="text" value={projectValues.title} onChange={e => setProjectValues({...projectValues, title: e.target.value})} className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-black outline-none focus:ring-2 focus:ring-[#fd7414]" placeholder="e.g. Website Redesign" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Scope / Description / Notes</label>
                    <textarea value={projectValues.description} onChange={e => setProjectValues({...projectValues, description: e.target.value})} className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414] min-h-[120px]" placeholder="Details about what you need done..." />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Estimated Budget ($)</label>
                      <input
                        type="number"
                        min="0"
                        value={projectValues.estimatedBudget}
                        onChange={(e) => {
                          setProjectBudgetOverride(true);
                          setProjectValues({ ...projectValues, estimatedBudget: e.target.value });
                        }}
                        disabled={!projectBudgetOverride}
                        className={`w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-black outline-none focus:ring-2 focus:ring-[#fd7414] ${
                          projectBudgetOverride ? '' : 'opacity-60'
                        }`}
                        placeholder="e.g. 5000"
                      />
                      <label className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400 mt-2 select-none">
                        <input
                          type="checkbox"
                          checked={projectBudgetOverride}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setProjectBudgetOverride(checked);
                            if (!checked) {
                              const hours = Number(projectValues.estimatedHours) || 0;
                              const client = clients.find((c) => c.id === projectValues.clientId);
                              const rate = Number(client?.hourlyRate) || 0;
                              if (hours > 0 && rate > 0) {
                                setProjectValues((prev) => ({
                                  ...prev,
                                  estimatedBudget: (hours * rate).toFixed(2),
                                }));
                              }
                            }
                          }}
                        />
                        Override budget
                      </label>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Estimated Hours</label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={projectValues.estimatedHours}
                        onChange={(e) => {
                          const hoursStr = e.target.value;
                          const hours = Number(hoursStr) || 0;
                          setProjectValues({ ...projectValues, estimatedHours: hoursStr });
                          if (!projectBudgetOverride) {
                            const client = clients.find((c) => c.id === projectValues.clientId);
                            const rate = Number(client?.hourlyRate) || 0;
                            if (hours > 0 && rate > 0) {
                              setProjectValues((prev) => ({
                                ...prev,
                                estimatedBudget: (hours * rate).toFixed(2),
                              }));
                            }
                          }
                        }}
                        className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-black outline-none focus:ring-2 focus:ring-[#fd7414]"
                        placeholder="e.g. 40"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase ml-1">
                      Project deadline (optional)
                    </label>
                    <input
                      type="date"
                      value={projectValues.deadline || ''}
                      onChange={(e) =>
                        setProjectValues({ ...projectValues, deadline: e.target.value })
                      }
                      className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-black outline-none focus:ring-2 focus:ring-[#fd7414]"
                    />
                  </div>
                  <button
                    onClick={submitProjectRequest}
                    disabled={!projectValues.title}
                    className="w-full bg-black text-white p-5 rounded-2xl font-black text-lg shadow-xl active:scale-95 transition-all disabled:opacity-30 mt-4"
                  >
                    {projectSubmitting ? 'Submitting...' : 'Submit Request'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Archive / unarchive confirmation */}
      {archiveConfirm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[110] animate-in fade-in duration-200">
          <div className="bg-white rounded-[32px] w-full max-w-sm shadow-2xl overflow-hidden animate-in zoom-in-95 p-8 text-center space-y-6">
            <div className="w-16 h-16 bg-slate-100 text-slate-600 rounded-full flex items-center justify-center mx-auto border border-slate-200">
              <FolderGit2 className="w-8 h-8" />
            </div>
            <div>
              <h3 className="font-black text-xl mb-2">
                {archiveConfirm.unarchive
                  ? 'Restore this client?'
                  : 'Archive this client?'}
              </h3>
              <p className="text-sm text-slate-500 font-medium">
                {archiveConfirm.unarchive
                  ? `Are you sure you want to restore "${archiveConfirm.name}" to the client list?`
                  : `Are you sure you want to archive "${archiveConfirm.name}"? They will be hidden from the main list until you unarchive them from Client settings or Firestore.`}
              </p>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setArchiveConfirm(null)}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold py-4 rounded-2xl transition-all"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await updateDoc(doc(db, 'clients', archiveConfirm.id), {
                    archived: !archiveConfirm.unarchive,
                  }).catch(() => {});
                  setArchiveConfirm(null);
                  setEditingClient(null);
                }}
                className="flex-1 bg-slate-900 hover:bg-slate-800 text-white font-bold py-4 rounded-2xl transition-all"
              >
                {archiveConfirm.unarchive ? 'Restore' : 'Archive'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete / deactivate confirmation */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[110] animate-in fade-in duration-200">
          <div className="bg-white rounded-[32px] w-full max-w-sm shadow-2xl overflow-hidden animate-in zoom-in-95 p-8 text-center space-y-6">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto border ${
              deleteConfirm.mode === 'deactivate'
                ? 'bg-amber-50 text-amber-600 border-amber-100'
                : 'bg-red-50 text-red-500 border-red-100'
            }`}>
              <Trash2 className="w-8 h-8" />
            </div>
            <div>
              <h3 className="font-black text-xl mb-2">
                {deleteConfirm.mode === 'deactivate'
                  ? 'Deactivate this user?'
                  : 'Confirm permanent deletion'}
              </h3>
              <p className="text-sm text-slate-500 font-medium">
                {deleteConfirm.mode === 'deactivate'
                  ? `Turn off access for ${deleteConfirm.title}? Their notes, comments, and timesheets stay in the system under their name.`
                  : `Are you sure you want to delete ${deleteConfirm.title}?`}
              </p>
              {deleteConfirm.mode === 'deactivate' && (
                <p className="text-xs text-slate-400 font-medium mt-3 leading-snug">
                  Tip: use Transfer work first if someone else is taking over their tasks and clients.
                </p>
              )}
              {deleteConfirm.collection === 'clients' && (
                <p className="text-sm text-red-600 font-bold mt-3 leading-snug">
                  This permanently removes the client and all references in this app.
                  Only proceed if you are absolutely sure.
                </p>
              )}
              {deleteConfirm.collection !== 'clients' && deleteConfirm.mode !== 'deactivate' && (
                <p className="text-xs text-slate-400 font-medium mt-2">
                  This action cannot be undone.
                </p>
              )}
            </div>
            <div className="flex gap-3">
              <button type="button" onClick={() => setDeleteConfirm(null)} className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold py-4 rounded-2xl transition-all">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  const ids = Array.isArray(deleteConfirm.ids)
                    ? deleteConfirm.ids
                    : [deleteConfirm.id].filter(Boolean);
                  if (deleteConfirm.mode === 'deactivate' && deleteConfirm.collection === 'admins') {
                    const now = Date.now();
                    const goneEmail = String(
                      deleteConfirm.email || '',
                    )
                      .trim()
                      .toLowerCase();
                    await Promise.all(
                      ids.map((id) =>
                        updateDoc(doc(db, 'admins', id), {
                          disabled: true,
                          disabledAt: now,
                          updatedAt: now,
                        }).catch(() => {}),
                      ),
                    );
                    if (goneEmail) {
                      await setDoc(
                        doc(db, 'admins', goneEmail),
                        {
                          email: goneEmail,
                          disabled: true,
                          disabledAt: now,
                          updatedAt: now,
                        },
                        { merge: true },
                      ).catch(() => {});
                      // Drop them from client workspace ACLs + digest list so
                      // mailers stop attempting delivery to departed addresses.
                      const clientScrubs = (clients || [])
                        .filter((c) => {
                          const raw = c?.teamMemberAccessEmails;
                          if (!Array.isArray(raw)) return false;
                          return raw.some(
                            (e) =>
                              String(e || '')
                                .trim()
                                .toLowerCase() === goneEmail,
                          );
                        })
                        .map((c) => {
                          const next = (c.teamMemberAccessEmails || [])
                            .map((e) => String(e || '').trim().toLowerCase())
                            .filter((e) => e && e !== goneEmail);
                          return updateDoc(doc(db, 'clients', c.id), {
                            teamMemberAccessEmails: next,
                          }).catch(() => {});
                        });
                      await Promise.all(clientScrubs);
                      const digest = Array.isArray(
                        notifySettings?.emailDigestRecipients,
                      )
                        ? notifySettings.emailDigestRecipients
                        : [];
                      if (
                        digest.some(
                          (e) =>
                            String(e || '')
                              .trim()
                              .toLowerCase() === goneEmail,
                        )
                      ) {
                        await setDoc(
                          doc(db, 'settings', 'notifications'),
                          {
                            emailDigestRecipients: digest
                              .map((e) =>
                                String(e || '')
                                  .trim()
                                  .toLowerCase(),
                              )
                              .filter((e) => e && e !== goneEmail),
                          },
                          { merge: true },
                        ).catch(() => {});
                      }
                    }
                    logAudit?.({
                      action: 'staff_deactivate',
                      email: goneEmail || ids[0],
                    });
                  } else {
                    await Promise.all(
                      ids.map((id) =>
                        deleteDoc(doc(db, deleteConfirm.collection, id)).catch(() => {})
                      )
                    );
                  }
                  if (deleteConfirm.collection === 'clients') {
                    setEditingClient(null);
                  }
                  setDeleteConfirm(null);
                }}
                className={`flex-1 text-white font-bold py-4 rounded-2xl transition-all ${
                  deleteConfirm.mode === 'deactivate'
                    ? 'bg-amber-500 hover:bg-amber-600 shadow-lg shadow-amber-500/30'
                    : 'bg-red-500 hover:bg-red-600 shadow-lg shadow-red-500/30'
                }`}
              >
                {deleteConfirm.mode === 'deactivate' ? 'Deactivate' : 'Delete permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
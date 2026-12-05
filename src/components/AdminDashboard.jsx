import React, { useState, useEffect, useCallback, useMemo, Component } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckSquare,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  DollarSign,
  Edit3,
  Eye,
  FileDown,
  FileText,
  FolderGit2,
  GripVertical,
  History,
  List,
  Lock,
  LogOut,
  Mail,
  Pencil,
  Pin,
  Play,
  Plus,
  Search,
  Settings,
  ShoppingCart,
  Trash2,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import StaffTransferModal from './StaffTransferModal.jsx';
import { isAdminDisabled } from '../utils/staffDirectory.js';
import PayrollView from './PayrollView.jsx';
import TimeSpentAnalytics from './TimeSpentAnalytics.jsx';
import SalesFunnelPanel from './sales/SalesFunnelPanel.jsx';
import TaskApprovalModal, {
  canCurrentUserDecideStaffApproval,
  TodoApprovalBadge,
} from './TaskApprovalModal.jsx';
import {
  isTodoPendingApproval,
} from '../utils/todoApproval.js';
import { getAdminTodoUrgencyStyles } from '../utils/todoUrgency.js';
import {
  orderTodosForDisplay,
  toggleTodoPinnedById,
} from '../utils/todoListOrder.js';
import {
  applyTodoListDragDrop,
  readTodoDragPayload,
  writeTodoDragPayload,
} from '../utils/todoDragDrop.js';
import { buildGlobalTodoRows } from '../utils/todoGlobalRows.js';
import { isClientActiveForWork } from '../utils/clientActiveForWork.js';
import { authedFetch } from '../utils/authedFetch.js';
import { db, collection as fsCollection, onSnapshot } from '../firebase.js';
import { portalInviteStatusLabel } from '../utils/portalAccess.js';
import {
  findDuplicatePortalEmails,
  validatePortalEmailsExclusive,
} from '../utils/portalAccess.js';
import {
  filterClientsForTeamMember,
  teamMemberCanViewClient,
} from '../utils/teamClientAccess.js';
import {
  buildKioskBillingTargetFromTodoRow,
  globalAdminTaskRowMatchesFilters,
  itemMatchesDueWindowWithSubtasks,
  taskMatchesDueWindow,
  taskMatchesStatus,
} from '../utils/todoFilters.js';
import {
  addSubtaskToItems,
  canMarkParentTodoDone,
  clampAllSubtaskDueDatesToParent,
  clampSubtaskDueToParent,
  collectEffectiveAssigneesForTodoTree,
  getSubtasks,
  mapItemSubtasks,
  newSubtaskTemplate,
  openSubtaskCount,
  parentDueCapMs,
  removeSubtaskFromItems,
} from '../utils/todoSubtasks.js';
import {
  buildTodoItemsFromPasteRows,
  parseTodoSpreadsheetPaste,
  removePastePreviewRow,
} from '../utils/parseTodoSpreadsheetPaste.js';
import { recurringAnchorKey } from '../utils/recurringTodoMaterialize.js';
import { safeDisplayForReact } from '../utils/safeReactText.js';
import {
  clientHasEnabledRetainers,
  getEnabledRetainerCategoryEntries,
  getEnabledRetainerCategoryNames,
  isRetainerCategoryDollar,
} from '../utils/retainerCategories.js';
import { computeRetainerDaysLeft } from '../utils/retainerCategoryStats.js';
import { resolveExpenseEquivalentHours } from '../utils/billingEngine.js';
import {
  describeTaskOutsideWindow,
  getDerivedShiftWindow,
  getStoredShiftWindow,
  getTasksForShift,
  getUnassignedTasks,
  isTaskOutsideShiftWindow,
} from '../utils/shiftTaskAssociation.js';
import ClientProfileSummary from './ClientProfileSummary.jsx';
import CompanyWorkspace from '../brand/CompanyWorkspace.jsx';
import ClientFilesPanel from './ClientFilesPanel.jsx';
import ClientMessagesPanel from './ClientMessagesPanel.jsx';
import ClientReviewsPanel from './ClientReviewsPanel.jsx';
import ClientTaskApprovalsPanel from './ClientTaskApprovalsPanel.jsx';
import PortalFeedbackPanel from './PortalFeedbackPanel.jsx';
import ClientCycleActivityPanel from './ClientCycleActivityPanel.jsx';
import RetainerCategoryStats from './RetainerCategoryStats.jsx';
import TaskLogSessionDetail from './TaskLogSessionDetail.jsx';
import TaskLogTimesheetRow from './TaskLogTimesheetRow.jsx';
import TodoItemAttachments from './TodoItemAttachments.jsx';
import TodoItemEmailAttachments from './TodoItemEmailAttachments.jsx';
import ProjectAttachments from './ProjectAttachments.jsx';
import {
  addEmailAttachmentToItem,
  buildEmailAttachmentRecord,
  removeEmailAttachmentFromItem,
} from '../utils/todoEmailAttachments.js';
import { buildTaskComment } from '../utils/taskComments.js';
import TodoEstimateHoursSlider, {
  normalizeTodoEstimatedHours,
} from './TodoEstimateHoursSlider.jsx';
import TodoExpenseEstimateFields, {
  DEFAULT_EXPENSE_MARKUP_PERCENT,
  formatTodoExpenseEstimate,
  normalizeTodoExpenseAmount,
  normalizeTodoMarkupPercent,
} from './TodoExpenseEstimateFields.jsx';
import TaskNotesSection from './TaskNotesSection.jsx';
import MentionTextarea from './MentionTextarea.jsx';
import SlackNotificationsCard from './SlackNotificationsCard.jsx';
import EmailDigestCard from './EmailDigestCard.jsx';
import StrategySessionRemindersCard from './StrategySessionRemindersCard.jsx';
import FxRatesCard from './FxRatesCard.jsx';
import GmailConnectCard from './GmailConnectCard.jsx';
import DriveConnectCard from './DriveConnectCard.jsx';
import Ga4ConnectCard from './Ga4ConnectCard.jsx';
import GoogleAdsConnectCard from './GoogleAdsConnectCard.jsx';
import QuickBooksConnectCard from './QuickBooksConnectCard.jsx';
import AssigneeChoiceList from './AssigneeChoiceList.jsx';
import { portalUserEmailsForClient } from '../utils/clientAssignees.js';
import SeRankingLocalConnectCard from './SeRankingLocalConnectCard.jsx';
import ClientEmailComposeModal, {
  replySubject,
} from './ClientEmailComposeModal.jsx';
import ClientEmailHistory from './ClientEmailHistory.jsx';
import ClientActivityTimeline from './ClientActivityTimeline.jsx';
import TodoDeleteConfirmModal from './TodoDeleteConfirmModal.jsx';
import ClientPortalAnalyticsPanel from './ClientPortalAnalyticsPanel.jsx';
import {
  exportClientCyclePDF,
  exportClientInvoicePDF,
  exportClientCycleCSV,
} from '../utils/clientCycleExports.js';

/** Normalize ?tab= for /admin/clients/:id (supports legacy `projects`). */
function parseClientSubTabFromSearch(search) {
  let t = '';
  try {
    t = new URLSearchParams(search || '').get('tab') || '';
  } catch {
    t = '';
  }
  if (t === 'projects' || t === 'custom_projects') return 'custom_projects';
  if (t === 'tasks') return 'tasks';
  if (t === 'timesheets') return 'timesheets';
  if (t === 'cycle_activity' || t === 'activity') return 'cycle_activity';
  if (t === 'emails' || t === 'email') return 'emails';
  if (t === 'messages' || t === 'message') return 'messages';
  if (t === 'approvals' || t === 'approval' || t === 'reviews' || t === 'review')
    return 'approvals';
  if (t === 'files' || t === 'drive') return 'files';
  if (t === 'analytics' || t === 'seo' || t === 'website') return 'analytics';
  if (t === 'company' || t === 'brand') return 'company';
  return 'summary';
}

function safeProjectStatus(p) {
  const s = p?.status;
  return typeof s === 'string' ? s : '';
}

/** User-facing status label for custom projects. */
function projectStatusLabel(status) {
  const s = typeof status === 'string' ? status : '';
  if (s === 'closed') return 'Completed';
  if (s === 'estimate_sent') return 'Estimate sent';
  if (!s) return '—';
  return s.replace(/_/g, ' ');
}

function safeTaskDurationMs(getTaskDuration, task) {
  try {
    if (typeof getTaskDuration !== 'function' || task == null) return 0;
    const n = Number(getTaskDuration(task));
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

class ClientProjectsPanelErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('ClientCustomProjectsPanel crashed:', error, info?.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="bg-red-50 border border-red-200 text-red-900 text-sm p-4 rounded-2xl min-h-[120px]">
          <p className="font-black mb-2">Custom projects couldn&apos;t load</p>
          <p className="text-xs opacity-90 mb-3 break-words">
            {String(this.state.error?.message || this.state.error)}
          </p>
          <button
            type="button"
            className="px-3 py-1.5 rounded-xl bg-red-700 text-white text-[10px] font-black uppercase tracking-widest hover:bg-red-800"
            onClick={() => {
              this.props.onRetry?.();
            }}
          >
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

/** Custom projects list used on client cards (list accordion + client detail Projects tab). */
function ClientCustomProjectsPanelInner({
  client,
  clientProjects,
  taskLogs,
  cycleStartMs,
  getTaskDuration,
  getTodoStateForCycle,
  updateClientTodo,
  todoCategoryKey,
  assignableEmails,
  isCycleLocked,
  setProjectModal,
  setProjectValues,
  setProjectEditError,
  setProjectEditModal,
  setProjectEditValues,
  setDeleteConfirm,
  updateDoc,
  /** Firestore doc ref helper — named to avoid shadowing the `doc` import */
  firestoreDoc,
  logAudit,
  readOnly = false,
  setManualTaskModal,
  setManualTaskValues,
  user,
  onOpenTodoItemOptions,
  attachProjectDriveFile,
  removeProjectAttachment,
  attachClientDriveFile,
  removeClientDocument,
}) {
  const c = client;
  const mStart = cycleStartMs;
  const fd = firestoreDoc;
  const [projectTodoDraft, setProjectTodoDraft] = useState({});
  const [projectTodoAssigneeDraft, setProjectTodoAssigneeDraft] = useState({});
  const [projectTodoSaving, setProjectTodoSaving] = useState(false);
  const [projectAssigneePickerOpenKey, setProjectAssigneePickerOpenKey] =
    useState(null);
  const [projectSubtaskComposer, setProjectSubtaskComposer] = useState(null);
  const [projectSubtaskText, setProjectSubtaskText] = useState('');
  const [projectSubtaskDue, setProjectSubtaskDue] = useState('');
  const [projectSubtaskEstimate, setProjectSubtaskEstimate] = useState('');
  const [projectSubtaskAssignees, setProjectSubtaskAssignees] = useState([]);
  const [pasteListProjectId, setPasteListProjectId] = useState(null);
  const [pasteListText, setPasteListText] = useState('');
  const [pasteListRows, setPasteListRows] = useState([]);
  const [pasteListSaving, setPasteListSaving] = useState(false);

  const refreshPasteListPreview = (rawText, projectId) => {
    const todoState =
      getTodoStateForCycle && c && mStart ? getTodoStateForCycle(c, mStart) : {};
    const catKey = todoCategoryKey
      ? todoCategoryKey(`project_${projectId}`)
      : `project_${projectId}`;
    const existingItems = todoState?.[catKey]?.items || [];
    const me = String(user?.email || '')
      .trim()
      .toLowerCase();
    const rows = parseTodoSpreadsheetPaste(rawText, {
      assignableEmails: [
        ...new Set([...(assignableEmails || []), ...portalUserEmailsForClient(c)]),
      ],
      defaultAssigneeEmail: me,
      existingParentTexts: existingItems.map((i) => i?.text),
    });
    setPasteListRows(rows);
  };

  const openPasteListModal = (projectId) => {
    setPasteListProjectId(projectId);
    setPasteListText('');
    setPasteListRows([]);
  };

  const closePasteListModal = () => {
    setPasteListProjectId(null);
    setPasteListText('');
    setPasteListRows([]);
    setPasteListSaving(false);
  };

  const renderAssigneeMultiSelect = ({ openKey, value, onChange, disabled }) => {
    const cleaned = Array.isArray(value)
      ? value
          .map((e) => String(e || '').trim().toLowerCase())
          .filter(Boolean)
      : [];
    const summary =
      cleaned.length === 0
        ? 'Unassigned'
        : cleaned.length === 1
          ? cleaned[0]
          : `${cleaned.length} assignees`;
    const isOpen = projectAssigneePickerOpenKey === openKey;
    return (
      <div className="relative">
        <button
          type="button"
          disabled={disabled}
          onClick={() =>
            setProjectAssigneePickerOpenKey((prev) =>
              prev === openKey ? null : openKey,
            )
          }
          className="w-full min-w-0 sm:w-auto sm:min-w-[160px] sm:max-w-[240px] rounded-xl border border-white/20 bg-zinc-950/95 px-3 py-2 text-xs font-black text-white outline-none focus:ring-2 focus:ring-[#fd7414] h-[42px] flex items-center justify-between gap-2 disabled:opacity-40"
          title="Assign to users"
        >
          <span className="truncate">{summary}</span>
          <ChevronDown className="w-4 h-4 shrink-0 text-zinc-400" />
        </button>
        {isOpen && (
          <div className="absolute right-0 z-[120] mt-2 w-[320px] max-w-[min(92vw,320px)] rounded-2xl border border-white/20 bg-zinc-950 p-3 shadow-xl">
            <div className="mb-2 text-[10px] font-black uppercase tracking-widest text-zinc-400">
              Assign to
            </div>
            <div className="max-h-[280px] overflow-y-auto pr-1">
              <AssigneeChoiceList
                staffEmails={assignableEmails}
                client={c}
                selected={cleaned}
                onChange={onChange}
                tone="dark"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                className="rounded-xl bg-zinc-800 px-3 py-2 text-xs font-black uppercase tracking-widest text-zinc-200 hover:bg-zinc-700"
                onClick={() => onChange([])}
              >
                Clear
              </button>
              <button
                type="button"
                className="rounded-xl bg-[#fd7414] px-3 py-2 text-xs font-black uppercase tracking-widest text-white hover:brightness-95"
                onClick={() => setProjectAssigneePickerOpenKey(null)}
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };
  const todoStateForCycle =
    getTodoStateForCycle && c && mStart ? getTodoStateForCycle(c, mStart) : {};
  if (!c?.id) {
    return (
      <div className="bg-slate-50 text-slate-600 text-sm p-4 rounded-2xl border border-slate-100">
        Client data is missing; custom projects can&apos;t be shown.
      </div>
    );
  }
  if (typeof fd !== 'function' || typeof updateDoc !== 'function') {
    return (
      <div className="bg-amber-50 border border-amber-200 text-amber-900 text-sm p-4 rounded-2xl">
        Custom projects can&apos;t load (missing Firestore helper). Refresh the page or contact support.
      </div>
    );
  }
  return (
    <div className="w-full min-w-0 bg-slate-50/50 p-4 sm:p-6 border-t border-slate-100 animate-in slide-in-from-top-4 duration-300 space-y-6 min-h-[120px]">
      <div className="w-full min-w-0">
        <div className="flex justify-between items-center mb-3 gap-3">
          <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
            Custom Projects
          </h5>
          {readOnly ? (
            <span
              className="text-[10px] font-black uppercase tracking-widest text-slate-300 cursor-not-allowed"
              title="Admin only"
            >
              + New Project
            </span>
          ) : (
            <button
              onClick={() => {
                setProjectModal({ ...c, lockClient: true });
                setProjectValues({
                  clientId: c.id,
                  clientName: c.name,
                  title: '',
                  description: '',
                  category: '',
                  requestDescription: '',
                  estimatedBudget: '',
                  estimatedHours: '',
                  deadline: '',
                });
              }}
              className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest"
            >
              + New Project
            </button>
          )}
        </div>
        {(clientProjects || []).length === 0 ? (
          <p className="text-xs italic text-slate-400">No custom projects yet.</p>
        ) : (
          <div className="space-y-4 w-full min-w-0">
            {(clientProjects || [])
              .filter(
                (p) => p != null && p.id != null && String(p.id).length > 0,
              )
              .slice()
              .sort((a, b) => {
                const rank = (p) => {
                  const s = safeProjectStatus(p);
                  if (s === 'active' || s === 'approved') return 0;
                  if (s === 'closed') return 2;
                  return 1;
                };
                const d = rank(a) - rank(b);
                if (d !== 0) return d;
                return Number(b.createdAt || 0) - Number(a.createdAt || 0);
              })
              .map((p) => {
                const pTasks = (taskLogs || []).filter((t) => t?.projectId === p.id);
                const totalHours =
                  pTasks.reduce(
                    (a, b) => a + safeTaskDurationMs(getTaskDuration, b),
                    0,
                  ) / 3600000;
                const estHours = Number(p.estimatedHours || 0);
                const projectPercent =
                  estHours > 0
                    ? Math.min(100, (totalHours / estHours) * 100)
                    : totalHours > 0
                      ? 100
                      : 0;
                const statusStr = safeProjectStatus(p);
                const titleStr = safeDisplayForReact(p.title) || '(Untitled project)';
                const descStr = safeDisplayForReact(p.description);
                return (
                  <div
                    key={String(p.id)}
                    className={`w-full min-w-0 p-4 sm:p-5 rounded-2xl border border-slate-100 bg-white flex flex-col gap-4 ${
                      statusStr === 'closed' ? 'opacity-90' : ''
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row gap-4 w-full min-w-0">
                      <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="font-black text-base sm:text-lg text-slate-800">
                          {titleStr}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest ${
                            statusStr === 'requested'
                              ? 'bg-orange-100 text-orange-600'
                              : statusStr === 'active'
                                ? 'bg-emerald-100 text-emerald-600'
                                : statusStr === 'closed'
                                  ? 'bg-slate-800 text-white'
                                  : 'bg-slate-200 text-slate-500'
                          }`}
                        >
                          {projectStatusLabel(statusStr)}
                        </span>
                        {p.invoiced && (
                          <span className="bg-blue-100 text-blue-600 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest">
                            Invoiced
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mb-1">
                        Est. Budget: ${Number(p.estimatedBudget || 0).toFixed(2)} • Est. Hours:{' '}
                        {Number(p.estimatedHours || 0).toFixed(1)}h • Tracked:{' '}
                        {totalHours.toFixed(2)}h
                        {p.dueDate ? (
                          <>
                            {' '}
                            • Deadline:{' '}
                            <span className="font-bold text-slate-700">
                              {new Date(p.dueDate).toLocaleDateString()}
                            </span>
                          </>
                        ) : null}
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden mb-1">
                        <div
                          className={`h-2 rounded-full ${
                            projectPercent > 100
                              ? 'bg-red-500'
                              : projectPercent > 85
                                ? 'bg-orange-500'
                                : 'bg-emerald-500'
                          }`}
                          style={{
                            width: `${Math.min(projectPercent, 100)}%`,
                          }}
                        />
                      </div>
                      {descStr && (
                        <p className="text-xs text-slate-600 italic">
                          &quot;{descStr}&quot;
                        </p>
                      )}

                      {attachProjectDriveFile ? (
                        <ProjectAttachments
                          project={p}
                          client={c}
                          disabled={readOnly}
                          onAttachDriveFile={attachProjectDriveFile}
                          onRemove={removeProjectAttachment}
                        />
                      ) : null}
                      </div>
                    <div className="flex flex-row flex-wrap lg:flex-col gap-2 shrink-0 lg:w-44">
                      <button
                        type="button"
                        disabled={readOnly}
                        onClick={() => {
                          if (readOnly) return;
                          setManualTaskValues({
                            clientName: c.name,
                            billingTarget: `project_${p.id}`,
                            date: '',
                            hours: '',
                            minutes: '',
                            notes: '',
                            employeeName:
                              user?.displayName || user?.email || '',
                            parsedExpense: 0,
                          });
                          setManualTaskModal(true);
                        }}
                        className={`px-3 py-1.5 rounded-xl lg:w-full text-center text-[10px] font-black uppercase tracking-widest transition-colors ${
                          readOnly
                            ? 'opacity-40 cursor-not-allowed bg-slate-100 text-slate-400'
                            : 'bg-slate-800 text-white hover:bg-black'
                        }`}
                        title={readOnly ? 'Admin only' : `Log task for ${p.title}`}
                      >
                        Log Task
                      </button>
                      {!readOnly && (
                        <>
                          {(statusStr === 'requested' || statusStr === 'approved') && (
                            <button
                              onClick={async () => {
                                try {
                                  await updateDoc(fd('projects', p.id), {
                                    status: 'active',
                                    startedAt: Date.now(),
                                    notificationState: {
                                      ...(p.notificationState || {}),
                                      adminApproved: false,
                                    },
                                  });
                                  await logAudit?.({
                                    type: 'project_started',
                                    entityType: 'project',
                                    entityId: p.id,
                                    clientId: c.id,
                                  });
                                } catch (err) {
                                  window.alert(
                                    `Could not start project: ${err?.message || String(err)}`,
                                  );
                                }
                              }}
                              className="px-3 py-1.5 rounded-xl lg:w-full text-center bg-black text-white text-[10px] font-black uppercase tracking-widest hover:bg-slate-900"
                            >
                              Start Project
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setProjectEditError('');
                              setProjectEditModal({ project: p, client: c });
                              setProjectEditValues({
                                estimatedBudget: String(p.estimatedBudget ?? ''),
                                estimatedHours: String(p.estimatedHours ?? ''),
                                deadline: p.dueDate
                                  ? (() => {
                                      const d = new Date(p.dueDate);
                                      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                                    })()
                                  : '',
                              });
                            }}
                            className="px-3 py-1.5 rounded-xl lg:w-full text-center bg-white border border-slate-200 text-[10px] font-black uppercase tracking-widest text-slate-600 hover:bg-slate-100"
                          >
                            Edit Estimates
                          </button>
                          {statusStr !== 'closed' && (
                            <button
                              onClick={async () => {
                                try {
                                  await updateDoc(fd('projects', p.id), {
                                    status: 'closed',
                                    closedAt: Date.now(),
                                  });
                                  await logAudit?.({
                                    type: 'project_closed',
                                    entityType: 'project',
                                    entityId: p.id,
                                    clientId: c.id,
                                  });
                                } catch (err) {
                                  window.alert(
                                    `Could not close project: ${err?.message || String(err)}`,
                                  );
                                }
                              }}
                              className="px-3 py-1.5 rounded-xl lg:w-full text-center bg-slate-800 text-white text-[10px] font-black uppercase tracking-widest hover:bg-black"
                            >
                              Mark Complete
                            </button>
                          )}
                          {statusStr === 'closed' && !p.invoiced && (
                            <button
                              onClick={() =>
                                updateDoc(fd('projects', p.id), {
                                  invoiced: true,
                                }).then(() =>
                                  logAudit?.({
                                    type: 'project_marked_invoiced',
                                    entityType: 'project',
                                    entityId: p.id,
                                    clientId: c.id,
                                  }),
                                )
                              }
                              className="px-3 py-1.5 rounded-xl lg:w-full text-center bg-blue-500 text-white text-[10px] font-black uppercase tracking-widest hover:bg-blue-600"
                            >
                              Mark Invoiced
                            </button>
                          )}
                          <button
                            onClick={() =>
                              setDeleteConfirm({
                                collection: 'projects',
                                id: p.id,
                                title: `custom project "${titleStr}" for ${c.name}`,
                              })
                            }
                            className="px-3 py-1.5 rounded-xl lg:w-full text-center bg-white border border-red-100 text-[10px] font-black uppercase tracking-widest text-red-400 hover:bg-red-50"
                          >
                            Delete Project
                          </button>
                        </>
                      )}
                    </div>
                    </div>

                      {/* Project to-do checklist (cycle-based like client Tasks) */}
                      <div className="w-full min-w-0 pt-3 border-t border-slate-100">
                        {(() => {
                          const catKey = todoCategoryKey
                            ? todoCategoryKey(`project_${p.id}`)
                            : `project_${p.id}`;
                          const catTodo = todoStateForCycle?.[catKey] || {
                            closed: false,
                            items: [],
                          };
                          const items = catTodo.items || [];
                          const total = items.length;
                          const done = items.filter((i) => !!i.done).length;
                          const pct =
                            total > 0 ? Math.min(100, (done / total) * 100) : 0;
                          const barClass =
                            total === 0
                              ? 'bg-slate-200'
                              : pct >= 100
                                ? 'bg-emerald-500'
                                : pct >= 85
                                  ? 'bg-orange-500'
                                  : 'bg-emerald-500';

                          return (
                            <div className="flex flex-col">
                              <div className="order-1 flex items-center justify-between gap-3 mb-2">
                                <h6 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                                  To-dos
                                </h6>
                                <div className="flex items-center gap-2">
                                  {!readOnly &&
                                    updateClientTodo &&
                                    !isCycleLocked(c, mStart) && (
                                      <button
                                        type="button"
                                        disabled={projectTodoSaving || pasteListSaving}
                                        onClick={() => openPasteListModal(p.id)}
                                        className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-[9px] font-black uppercase tracking-widest text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                                        title="Paste a spreadsheet list of tasks"
                                      >
                                        Paste list
                                      </button>
                                    )}
                                  <span className="text-[10px] font-black text-slate-400">
                                    {done}/{total} done
                                  </span>
                                </div>
                              </div>

                              {total === 0 ? (
                                <p className="order-3 text-xs italic text-slate-400 mb-3">
                                  No to-dos yet.
                                </p>
                              ) : (
                                <div className="order-3 space-y-3 mb-3 w-full min-w-0">
                                  {items.map((item) => {
                                    const itemAssignees = Array.isArray(item?.assigneeEmails)
                                      ? item.assigneeEmails
                                          .map((e) => String(e || '').trim().toLowerCase())
                                          .filter(Boolean)
                                      : [];
                                    const subs = getSubtasks(item);
                                    const composerMatch =
                                      !!projectSubtaskComposer &&
                                      String(projectSubtaskComposer.projectId) === String(p.id) &&
                                      String(projectSubtaskComposer.parentId) === String(item.id);
                                    return (
                                      <div
                                        key={item.id}
                                        className={`rounded-xl border border-slate-100 bg-slate-50/50 p-3 space-y-2 w-full min-w-0 ${
                                          item.done ? 'opacity-70' : ''
                                        }`}
                                      >
                                        <label className="flex items-start gap-2 cursor-pointer">
                                          <input
                                            type="checkbox"
                                            checked={!!item.done}
                                            disabled={
                                              projectTodoSaving || isCycleLocked(c, mStart)
                                            }
                                            onChange={async () => {
                                              if (!updateClientTodo || !getTodoStateForCycle)
                                                return;
                                              if (!item.done && !canMarkParentTodoDone(item)) {
                                                window.alert(
                                                  'Complete every sub-task before marking this primary task complete.',
                                                );
                                                return;
                                              }
                                              setProjectTodoSaving(true);
                                              try {
                                                const prev = todoStateForCycle?.[catKey] || {
                                                  closed: false,
                                                  items: [],
                                                };
                                                const nextItems = (prev.items || []).map(
                                                  (i) =>
                                                    i.id === item.id
                                                      ? {
                                                          ...i,
                                                          done: !i.done,
                                                          doneAt: !i.done ? Date.now() : null,
                                                        }
                                                      : i,
                                                );
                                                await updateClientTodo(c, mStart, catKey, {
                                                  ...prev,
                                                  items: nextItems,
                                                });
                                              } catch (err) {
                                                window.alert(err?.message || 'Could not update this task.');
                                              } finally {
                                                setProjectTodoSaving(false);
                                              }
                                            }}
                                            className="mt-1"
                                          />
                                          <span
                                            className={`text-sm flex-1 min-w-0 ${
                                              item.done
                                                ? 'line-through text-slate-400'
                                                : 'text-slate-800'
                                            }`}
                                          >
                                            {item.text || '(no text)'}
                                            {formatTodoExpenseEstimate(item) ? (
                                              <span className="block text-[10px] font-bold text-slate-500 normal-case tracking-normal mt-0.5">
                                                {formatTodoExpenseEstimate(item)}
                                              </span>
                                            ) : null}
                                          </span>
                                          {subs.length > 0 ? (
                                            <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 shrink-0">
                                              {subs.filter((s) => !s.done).length}/{subs.length}{' '}
                                              sub-tasks
                                            </span>
                                          ) : null}
                                        </label>
                                        <div className="text-[10px] font-bold text-slate-400 pl-6">
                                          {item.dueDate
                                            ? `Due ${new Date(item.dueDate).toLocaleDateString()}`
                                            : 'No due date'}
                                        </div>
                                        {!readOnly && (
                                          <div className="flex flex-wrap items-center gap-2 pl-6">
                                            {renderAssigneeMultiSelect({
                                              openKey: `proj_item__${p.id}__${item.id}`,
                                              value: itemAssignees,
                                              disabled:
                                                projectTodoSaving || isCycleLocked(c, mStart),
                                              onChange: async (nextAssignees) => {
                                                if (!updateClientTodo || !getTodoStateForCycle)
                                                  return;
                                                setProjectTodoSaving(true);
                                                try {
                                                  const prev = todoStateForCycle?.[catKey] || {
                                                    closed: false,
                                                    items: [],
                                                  };
                                                  const nextItems = (prev.items || []).map((i) =>
                                                    i.id === item.id
                                                      ? { ...i, assigneeEmails: nextAssignees }
                                                      : i,
                                                  );
                                                  await updateClientTodo(c, mStart, catKey, {
                                                    ...prev,
                                                    items: nextItems,
                                                  });
                                                } finally {
                                                  setProjectTodoSaving(false);
                                                  setProjectAssigneePickerOpenKey(null);
                                                }
                                              },
                                            })}
                                            {typeof onOpenTodoItemOptions === 'function' &&
                                              !isCycleLocked(c, mStart) && (
                                                <button
                                                  type="button"
                                                  disabled={projectTodoSaving}
                                                  onClick={() =>
                                                    onOpenTodoItemOptions(c, mStart, catKey, item)
                                                  }
                                                  className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-[9px] font-black uppercase tracking-widest text-slate-600"
                                                >
                                                  Options
                                                </button>
                                              )}
                                          </div>
                                        )}
                                        {attachClientDriveFile ? (
                                          <div className="pl-6">
                                            <TodoItemAttachments
                                              item={item}
                                              client={c}
                                              cycleStart={mStart}
                                              categoryKey={catKey}
                                              disabled={
                                                readOnly ||
                                                projectTodoSaving ||
                                                isCycleLocked(c, mStart)
                                              }
                                              onAttachDriveFile={attachClientDriveFile}
                                              onRemove={removeClientDocument}
                                              compact
                                            />
                                          </div>
                                        ) : null}
                                        {updateClientTodo ? (
                                          <div className="pl-6">
                                            <TodoItemEmailAttachments
                                              item={item}
                                              client={c}
                                              compact
                                              disabled={
                                                readOnly ||
                                                projectTodoSaving ||
                                                isCycleLocked(c, mStart)
                                              }
                                              onAttach={
                                                readOnly
                                                  ? undefined
                                                  : async (record) => {
                                                      const prev =
                                                        todoStateForCycle?.[catKey] || {
                                                          closed: false,
                                                          items: [],
                                                        };
                                                      const nextItems = (
                                                        prev.items || []
                                                      ).map((i) =>
                                                        i.id === item.id
                                                          ? addEmailAttachmentToItem(
                                                              i,
                                                              record,
                                                            )
                                                          : i,
                                                      );
                                                      await updateClientTodo(
                                                        c,
                                                        mStart,
                                                        catKey,
                                                        {
                                                          ...prev,
                                                          items: nextItems,
                                                        },
                                                      );
                                                    }
                                              }
                                              onRemove={
                                                readOnly
                                                  ? undefined
                                                  : async (attachmentId) => {
                                                      const prev =
                                                        todoStateForCycle?.[catKey] || {
                                                          closed: false,
                                                          items: [],
                                                        };
                                                      const nextItems = (
                                                        prev.items || []
                                                      ).map((i) =>
                                                        i.id === item.id
                                                          ? removeEmailAttachmentFromItem(
                                                              i,
                                                              attachmentId,
                                                            )
                                                          : i,
                                                      );
                                                      await updateClientTodo(
                                                        c,
                                                        mStart,
                                                        catKey,
                                                        {
                                                          ...prev,
                                                          items: nextItems,
                                                        },
                                                      );
                                                    }
                                              }
                                            />
                                          </div>
                                        ) : null}
                                        <div className="pl-4 sm:pl-6 w-full min-w-0 space-y-2">
                                          {subs.length > 0 ? (
                                            <ul className="ml-1 border-l border-slate-200 pl-3 space-y-2 w-full min-w-0">
                                              {subs.map((sub) => {
                                                const subAs = Array.isArray(sub?.assigneeEmails)
                                                  ? sub.assigneeEmails
                                                      .map((e) =>
                                                        String(e || '').trim().toLowerCase(),
                                                      )
                                                      .filter(Boolean)
                                                  : [];
                                                return (
                                                  <li
                                                    key={sub.id}
                                                    className={`flex flex-col gap-2 rounded-lg px-2 py-2 bg-white border border-slate-100 w-full min-w-0 ${
                                                      sub.done ? 'opacity-70' : ''
                                                    }`}
                                                  >
                                                    <div className="flex items-start gap-2 w-full min-w-0">
                                                    <input
                                                      type="checkbox"
                                                      checked={!!sub.done}
                                                      disabled={
                                                        projectTodoSaving ||
                                                        isCycleLocked(c, mStart) ||
                                                        readOnly
                                                      }
                                                      onChange={async () => {
                                                        if (!updateClientTodo) return;
                                                        setProjectTodoSaving(true);
                                                        try {
                                                          const prev =
                                                            todoStateForCycle?.[catKey] || {
                                                              closed: false,
                                                              items: [],
                                                            };
                                                          const next = (prev.items || []).map(
                                                            (i) =>
                                                              i.id === item.id
                                                                ? mapItemSubtasks(i, (s) =>
                                                                    s.id === sub.id
                                                                      ? {
                                                                          ...s,
                                                                          done: !s.done,
                                                                          doneAt: !s.done
                                                                            ? Date.now()
                                                                            : null,
                                                                        }
                                                                      : s,
                                                                  )
                                                                : i,
                                                          );
                                                          await updateClientTodo(
                                                            c,
                                                            mStart,
                                                            catKey,
                                                            { ...prev, items: next },
                                                          );
                                                        } finally {
                                                          setProjectTodoSaving(false);
                                                        }
                                                      }}
                                                      className="rounded border-slate-300 text-[#fd7414] w-4 h-4 shrink-0 mt-0.5"
                                                    />
                                                    <div className="flex-1 min-w-0">
                                                      <span
                                                        className={`block text-sm font-bold break-words [overflow-wrap:anywhere] leading-snug ${
                                                          sub.done
                                                            ? 'line-through text-slate-400'
                                                            : 'text-slate-700'
                                                        }`}
                                                      >
                                                        {safeDisplayForReact(sub.text) ||
                                                          '(sub-task)'}
                                                      </span>
                                                      <div className="mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5">
                                                        {Number(sub.estimatedHours) > 0 ? (
                                                          <span className="text-[10px] font-black uppercase tracking-widest text-slate-500 tabular-nums">
                                                            Est.{' '}
                                                            {Number(sub.estimatedHours).toFixed(2)}h
                                                          </span>
                                                        ) : null}
                                                        <span className="text-[10px] font-bold text-slate-400">
                                                          {sub.dueDate
                                                            ? `Due ${new Date(sub.dueDate).toLocaleDateString()}`
                                                            : 'No due'}
                                                        </span>
                                                      </div>
                                                    </div>
                                                    </div>
                                                    {!readOnly ? (
                                                      <div className="flex flex-wrap items-center gap-2 w-full min-w-0 pl-6">
                                                        {renderAssigneeMultiSelect({
                                                          openKey: `proj_sub__${p.id}__${item.id}__${sub.id}`,
                                                          value: subAs,
                                                          className: 'w-full min-w-0 sm:w-auto',
                                                          disabled:
                                                            projectTodoSaving ||
                                                            isCycleLocked(c, mStart),
                                                          onChange: async (nextAssignees) => {
                                                            if (!updateClientTodo) return;
                                                            setProjectTodoSaving(true);
                                                            try {
                                                              const prev =
                                                                todoStateForCycle?.[catKey] || {
                                                                  closed: false,
                                                                  items: [],
                                                                };
                                                              const next = (
                                                                prev.items || []
                                                              ).map((i) =>
                                                                i.id === item.id
                                                                  ? mapItemSubtasks(i, (s) =>
                                                                      s.id === sub.id
                                                                        ? {
                                                                            ...s,
                                                                            assigneeEmails:
                                                                              nextAssignees,
                                                                          }
                                                                        : s,
                                                                    )
                                                                  : i,
                                                              );
                                                              await updateClientTodo(
                                                                c,
                                                                mStart,
                                                                catKey,
                                                                { ...prev, items: next },
                                                              );
                                                            } finally {
                                                              setProjectTodoSaving(false);
                                                              setProjectAssigneePickerOpenKey(
                                                                null,
                                                              );
                                                            }
                                                          },
                                                        })}
                                                        {typeof onOpenTodoItemOptions ===
                                                          'function' &&
                                                          !isCycleLocked(c, mStart) && (
                                                            <button
                                                              type="button"
                                                              disabled={projectTodoSaving}
                                                              onClick={() =>
                                                                onOpenTodoItemOptions(
                                                                  c,
                                                                  mStart,
                                                                  catKey,
                                                                  item,
                                                                  sub,
                                                                )
                                                              }
                                                              className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-[9px] font-black uppercase tracking-widest text-slate-600"
                                                            >
                                                              Options
                                                            </button>
                                                          )}
                                                        <button
                                                          type="button"
                                                          disabled={
                                                            projectTodoSaving ||
                                                            isCycleLocked(c, mStart)
                                                          }
                                                          onClick={async () => {
                                                            if (
                                                              !window.confirm(
                                                                'Remove this sub-task?',
                                                              )
                                                            )
                                                              return;
                                                            setProjectTodoSaving(true);
                                                            try {
                                                              const prev =
                                                                todoStateForCycle?.[catKey] || {
                                                                  closed: false,
                                                                  items: [],
                                                                };
                                                              const next =
                                                                removeSubtaskFromItems(
                                                                  prev.items || [],
                                                                  item.id,
                                                                  sub.id,
                                                                );
                                                              await updateClientTodo(
                                                                c,
                                                                mStart,
                                                                catKey,
                                                                { ...prev, items: next },
                                                              );
                                                            } finally {
                                                              setProjectTodoSaving(false);
                                                            }
                                                          }}
                                                          className="p-1 text-slate-300 hover:text-red-500"
                                                          title="Delete sub-task"
                                                        >
                                                          <Trash2 className="w-4 h-4" />
                                                        </button>
                                                      </div>
                                                    ) : null}
                                                  </li>
                                                );
                                              })}
                                            </ul>
                                          ) : null}
                                          {!readOnly && !item.done ? (
                                            <div className="w-full">
                                              {!composerMatch ? (
                                                <button
                                                  type="button"
                                                  disabled={
                                                    projectTodoSaving ||
                                                    isCycleLocked(c, mStart)
                                                  }
                                                  onClick={() => {
                                                    setProjectSubtaskComposer({
                                                      projectId: p.id,
                                                      parentId: item.id,
                                                    });
                                                    setProjectSubtaskText('');
                                                    setProjectSubtaskDue('');
                                                    setProjectSubtaskEstimate('');
                                                    setProjectSubtaskAssignees([]);
                                                  }}
                                                  className="text-[10px] font-black uppercase tracking-widest text-[#fd7414] hover:underline disabled:opacity-40"
                                                >
                                                  + Add sub-task
                                                </button>
                                              ) : (
                                                <div className="flex flex-col sm:flex-row flex-wrap gap-2 items-start sm:items-end bg-white rounded-xl p-3 border border-slate-200 w-full">
                                                  <input
                                                    type="text"
                                                    value={projectSubtaskText}
                                                    onChange={(e) =>
                                                      setProjectSubtaskText(e.target.value)
                                                    }
                                                    placeholder="Sub-task description"
                                                    className="flex-1 min-w-[140px] border border-slate-200 rounded-lg px-2 py-2 text-sm w-full"
                                                  />
                                                  <input
                                                    type="date"
                                                    value={projectSubtaskDue}
                                                    max={
                                                      item.dueDate
                                                        ? (() => {
                                                            const d = new Date(item.dueDate);
                                                            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                                                          })()
                                                        : undefined
                                                    }
                                                    onChange={(e) =>
                                                      setProjectSubtaskDue(e.target.value)
                                                    }
                                                    className="border border-slate-200 rounded-lg px-2 py-2 text-sm"
                                                  />
                                                  <label className="flex flex-col gap-1">
                                                    <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">
                                                      Est. hours
                                                    </span>
                                                    <input
                                                      type="number"
                                                      min={0}
                                                      step={0.25}
                                                      value={projectSubtaskEstimate}
                                                      onChange={(e) =>
                                                        setProjectSubtaskEstimate(e.target.value)
                                                      }
                                                      placeholder="0"
                                                      className="w-24 border border-slate-200 rounded-lg px-2 py-2 text-sm"
                                                    />
                                                  </label>
                                                  {renderAssigneeMultiSelect({
                                                    openKey: `proj_sub_add__${p.id}__${item.id}`,
                                                    value: projectSubtaskAssignees,
                                                    disabled: projectTodoSaving,
                                                    onChange: setProjectSubtaskAssignees,
                                                  })}
                                                  <button
                                                    type="button"
                                                    disabled={
                                                      projectTodoSaving ||
                                                      !String(projectSubtaskText || '').trim()
                                                    }
                                                    onClick={async () => {
                                                      if (!updateClientTodo) return;
                                                      const text = String(
                                                        projectSubtaskText || '',
                                                      ).trim();
                                                      if (!text) return;
                                                      setProjectTodoSaving(true);
                                                      try {
                                                        const prev =
                                                          todoStateForCycle?.[catKey] || {
                                                            closed: false,
                                                            items: [],
                                                          };
                                                        const dueMs = projectSubtaskDue
                                                          ? new Date(
                                                              `${projectSubtaskDue}T12:00:00`,
                                                            ).getTime()
                                                          : null;
                                                        const capped = clampSubtaskDueToParent(
                                                          item,
                                                          dueMs,
                                                        );
                                                        const me = String(user?.email || '')
                                                          .trim()
                                                          .toLowerCase();
                                                        const assignees =
                                                          projectSubtaskAssignees.length > 0
                                                            ? projectSubtaskAssignees
                                                            : me
                                                              ? [me]
                                                              : [];
                                                        const estRaw = String(
                                                          projectSubtaskEstimate || '',
                                                        ).trim();
                                                        const estimatedHours =
                                                          estRaw === '' || Number(estRaw) === 0
                                                            ? null
                                                            : normalizeTodoEstimatedHours(estRaw);
                                                        const sub = newSubtaskTemplate({
                                                          text,
                                                          dueDate: capped,
                                                          assigneeEmails: assignees,
                                                          estimatedHours,
                                                        });
                                                        const next = addSubtaskToItems(
                                                          prev.items || [],
                                                          item.id,
                                                          sub,
                                                        );
                                                        await updateClientTodo(
                                                          c,
                                                          mStart,
                                                          catKey,
                                                          { ...prev, items: next },
                                                        );
                                                        setProjectSubtaskComposer(null);
                                                        setProjectSubtaskText('');
                                                        setProjectSubtaskDue('');
                                                        setProjectSubtaskEstimate('');
                                                        setProjectSubtaskAssignees([]);
                                                      } finally {
                                                        setProjectTodoSaving(false);
                                                      }
                                                    }}
                                                    className="px-3 py-2 rounded-lg bg-[#fd7414] text-white text-[10px] font-black uppercase tracking-widest disabled:opacity-40"
                                                  >
                                                    Save sub-task
                                                  </button>
                                                  <button
                                                    type="button"
                                                    onClick={() => {
                                                      setProjectSubtaskComposer(null);
                                                      setProjectSubtaskText('');
                                                      setProjectSubtaskDue('');
                                                      setProjectSubtaskEstimate('');
                                                      setProjectSubtaskAssignees([]);
                                                    }}
                                                    className="px-3 py-2 rounded-lg border border-slate-200 text-[10px] font-black uppercase tracking-widest text-slate-500"
                                                  >
                                                    Cancel
                                                  </button>
                                                </div>
                                              )}
                                            </div>
                                          ) : null}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}

                              <div className="order-4 w-full bg-slate-100 rounded-full h-2 overflow-hidden mb-3">
                                <div
                                  className={`h-2 rounded-full ${barClass}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>

                              {!readOnly && (
                                <div className="order-2 space-y-2 mb-3">
                                  <input
                                    type="text"
                                    value={projectTodoDraft?.[p.id] || ''}
                                    onChange={(e) =>
                                      setProjectTodoDraft((prev) => ({
                                        ...prev,
                                        [p.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="New to-do..."
                                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                                    onKeyDown={(e) => {
                                      if (e.key !== 'Enter') return;
                                      e.preventDefault();
                                      (async () => {
                                        if (!updateClientTodo) return;
                                        if (isCycleLocked(c, mStart)) return;
                                        const text = String(
                                          projectTodoDraft?.[p.id] || '',
                                        ).trim();
                                        if (!text) return;
                                        setProjectTodoSaving(true);
                                        try {
                                          const prev = todoStateForCycle?.[catKey] || {
                                            closed: false,
                                            items: [],
                                          };
                                          const items = prev.items || [];
                                          const me = String(
                                            user?.email || '',
                                          )
                                            .trim()
                                            .toLowerCase();
                                          const chosenAssigneesRaw =
                                            projectTodoAssigneeDraft?.[p.id];
                                          const chosenAssignees = Array.isArray(
                                            chosenAssigneesRaw,
                                          )
                                            ? chosenAssigneesRaw
                                            : String(chosenAssigneesRaw || '')
                                                .trim()
                                                .toLowerCase()
                                              ? [
                                                  String(chosenAssigneesRaw || '')
                                                    .trim()
                                                    .toLowerCase(),
                                                ]
                                              : me
                                                ? [me]
                                                : [];
                                          const nid = `todo_${Date.now()}_${Math.random()
                                            .toString(36)
                                            .slice(2)}`;
                                          const newItem = {
                                            id: nid,
                                            text,
                                            done: false,
                                            doneAt: null,
                                            pinned: false,
                                            recurring: false,
                                            recurringId: null,
                                            dueDate: null,
                                          assigneeEmails: chosenAssignees,
                                          subtasks: [],
                                          };
                                          await updateClientTodo(c, mStart, catKey, {
                                            ...prev,
                                            closed: false,
                                            items: [...items, newItem],
                                          });
                                          setProjectTodoDraft((prevDraft) => ({
                                            ...prevDraft,
                                            [p.id]: '',
                                          }));
                                          setProjectTodoAssigneeDraft((prevAss) => ({
                                            ...prevAss,
                                            [p.id]: me ? [me] : [],
                                          }));
                                        } finally {
                                          setProjectTodoSaving(false);
                                        }
                                      })();
                                    }}
                                  />
                                  <div className="flex flex-wrap items-center gap-2">
                                    {renderAssigneeMultiSelect({
                                      openKey: `proj_todo_add__${c.id}__${mStart}__${p.id}`,
                                      value: (() => {
                                        const raw = projectTodoAssigneeDraft?.[p.id];
                                        if (Array.isArray(raw)) return raw;
                                        const one = String(raw || '').trim().toLowerCase();
                                        const me = user?.email
                                          ? String(user.email).trim().toLowerCase()
                                          : '';
                                        return one ? [one] : me ? [me] : [];
                                      })(),
                                      disabled: projectTodoSaving,
                                      onChange: (nextAssignees) =>
                                        setProjectTodoAssigneeDraft((prev) => ({
                                          ...prev,
                                          [p.id]: nextAssignees,
                                        })),
                                    })}
                                    <button
                                      type="button"
                                      disabled={projectTodoSaving || !String(projectTodoDraft?.[p.id] || '').trim()}
                                      onClick={() => {
                                        (async () => {
                                          if (!updateClientTodo) return;
                                          if (isCycleLocked(c, mStart)) return;
                                          const text = String(projectTodoDraft?.[p.id] || '')
                                            .trim();
                                          if (!text) return;
                                          setProjectTodoSaving(true);
                                          try {
                                            const prev = todoStateForCycle?.[catKey] || {
                                              closed: false,
                                              items: [],
                                            };
                                            const items = prev.items || [];
                                            const me = String(user?.email || '')
                                              .trim()
                                              .toLowerCase();
                                            const chosenAssigneesRaw =
                                              projectTodoAssigneeDraft?.[p.id];
                                            const chosenAssignees = Array.isArray(
                                              chosenAssigneesRaw,
                                            )
                                              ? chosenAssigneesRaw
                                              : String(chosenAssigneesRaw || '')
                                                  .trim()
                                                  .toLowerCase()
                                                ? [
                                                    String(chosenAssigneesRaw || '')
                                                      .trim()
                                                      .toLowerCase(),
                                                  ]
                                                : me
                                                  ? [me]
                                                  : [];
                                            const nid = `todo_${Date.now()}_${Math.random()
                                              .toString(36)
                                              .slice(2)}`;
                                            const newItem = {
                                              id: nid,
                                              text,
                                              done: false,
                                              doneAt: null,
                                              pinned: false,
                                              recurring: false,
                                              recurringId: null,
                                              dueDate: null,
                                            assigneeEmails: chosenAssignees,
                                            subtasks: [],
                                            };
                                            await updateClientTodo(c, mStart, catKey, {
                                              ...prev,
                                              closed: false,
                                              items: [...items, newItem],
                                            });
                                            setProjectTodoDraft((prevDraft) => ({
                                              ...prevDraft,
                                              [p.id]: '',
                                            }));
                                          setProjectTodoAssigneeDraft((prevAss) => ({
                                            ...prevAss,
                                            [p.id]: me ? [me] : [],
                                          }));
                                          } finally {
                                            setProjectTodoSaving(false);
                                          }
                                        })();
                                      }}
                                      className="px-4 py-2 rounded-xl bg-[#fd7414] text-white font-bold text-sm disabled:opacity-40 shrink-0"
                                      title="Add to-do"
                                    >
                                      Add
                                    </button>
                                  </div>
                                  <p className="text-[10px] text-slate-400">
                                    These to-dos appear in the global Tasks list.
                                  </p>
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                  </div>
                );
              })}
          </div>
        )}
      </div>

      {pasteListProjectId != null &&
        (() => {
          const pasteProject = (clientProjects || []).find(
            (proj) => String(proj?.id) === String(pasteListProjectId),
          );
          const pasteTitle = safeDisplayForReact(
            pasteProject?.title || pasteProject?.name || 'Project',
          );
          const parentCount = pasteListRows.filter((r) => r.role === 'parent').length;
          const subCount = pasteListRows.filter((r) => r.role === 'subtask').length;
          return (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 z-[200] animate-in fade-in">
              <div className="bg-white rounded-t-3xl sm:rounded-[32px] w-full max-w-3xl shadow-2xl max-h-[92vh] flex flex-col">
                <div className="shrink-0 p-4 sm:p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                  <div>
                    <h3 className="font-black text-xl sm:text-2xl text-slate-900">
                      Paste list
                    </h3>
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                      {pasteTitle} · Task | Assignee | Due | Est. hours
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closePasteListModal}
                    className="touch-target p-2 bg-white rounded-full hover:bg-slate-100 border border-slate-200"
                    title="Close"
                  >
                    <X className="w-5 h-5 text-slate-500" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                      Spreadsheet paste (TSV / CSV)
                    </label>
                    <textarea
                      value={pasteListText}
                      onChange={(e) => {
                        const next = e.target.value;
                        setPasteListText(next);
                        refreshPasteListPreview(next, pasteListProjectId);
                      }}
                      className="w-full bg-white border border-slate-200 p-4 rounded-2xl outline-none focus:ring-2 focus:ring-[#fd7414] min-h-[140px] sm:min-h-[180px] font-mono text-sm"
                      placeholder={`Task\tAssignee\tDue\tEst\nShip invoice\talice@ex.com\t2026-04-01\t4\n\tGather line items\t\t2026-03-20\t1.5`}
                    />
                    <p className="text-[11px] text-slate-400 font-bold">
                      Columns: Task (required), optional Assignee email, optional Due
                      (YYYY-MM-DD), optional Est. hours. Indent the task with Tab or 2+
                      spaces for a sub-task under the previous parent. Blank assignee
                      defaults to you.
                    </p>
                  </div>

                  {pasteListRows.length > 0 && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <h4 className="text-[12px] font-black text-slate-900">
                          Preview ({parentCount} task
                          {parentCount === 1 ? '' : 's'}
                          {subCount
                            ? `, ${subCount} sub-task${subCount === 1 ? '' : 's'}`
                            : ''}
                          )
                        </h4>
                      </div>
                      <div className="max-h-[320px] overflow-auto rounded-2xl border border-slate-200">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-slate-50 sticky top-0">
                            <tr className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                              <th className="px-3 py-2">Type</th>
                              <th className="px-3 py-2">Task</th>
                              <th className="px-3 py-2">Assignee</th>
                              <th className="px-3 py-2">Due</th>
                              <th className="px-3 py-2">Est.</th>
                              <th className="px-3 py-2 w-16" />
                            </tr>
                          </thead>
                          <tbody>
                            {pasteListRows.map((row) => (
                              <tr
                                key={row.previewId}
                                className="border-t border-slate-100 hover:bg-slate-50/80"
                              >
                                <td className="px-3 py-2 align-top">
                                  <span
                                    className={`inline-block text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-lg ${
                                      row.role === 'subtask'
                                        ? 'bg-slate-200 text-slate-600'
                                        : 'bg-[#fd7414]/15 text-[#fd7414]'
                                    }`}
                                  >
                                    {row.role === 'subtask' ? 'Sub' : 'Parent'}
                                  </span>
                                </td>
                                <td
                                  className={`px-3 py-2 align-top font-bold text-slate-800 ${
                                    row.role === 'subtask' ? 'pl-6' : ''
                                  }`}
                                >
                                  {row.text}
                                </td>
                                <td className="px-3 py-2 align-top text-xs text-slate-500">
                                  {row.assigneeEmail || '—'}
                                </td>
                                <td className="px-3 py-2 align-top text-xs text-slate-500">
                                  {row.dueDisplay || '—'}
                                </td>
                                <td className="px-3 py-2 align-top text-xs text-slate-500 tabular-nums">
                                  {row.estimatedHours != null
                                    ? `${Number(row.estimatedHours).toFixed(2)}h`
                                    : '—'}
                                </td>
                                <td className="px-3 py-2 align-top">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPasteListRows((prev) =>
                                        removePastePreviewRow(prev, row.previewId),
                                      )
                                    }
                                    className="p-1 text-slate-300 hover:text-red-500"
                                    title="Remove row"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>

                <div className="shrink-0 flex justify-end gap-3 p-4 sm:p-6 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={closePasteListModal}
                    className="px-5 py-3 rounded-2xl font-black text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={
                      pasteListSaving ||
                      pasteListRows.length === 0 ||
                      !updateClientTodo ||
                      isCycleLocked(c, mStart)
                    }
                    onClick={async () => {
                      if (!updateClientTodo || !pasteListProjectId) return;
                      if (isCycleLocked(c, mStart)) return;
                      const catKey = todoCategoryKey
                        ? todoCategoryKey(`project_${pasteListProjectId}`)
                        : `project_${pasteListProjectId}`;
                      const todoState =
                        getTodoStateForCycle && c && mStart
                          ? getTodoStateForCycle(c, mStart)
                          : {};
                      const prev = todoState?.[catKey] || {
                        closed: false,
                        items: [],
                      };
                      const existing = prev.items || [];
                      const newItems = buildTodoItemsFromPasteRows(pasteListRows);
                      if (!newItems.length) return;
                      setPasteListSaving(true);
                      try {
                        await updateClientTodo(c, mStart, catKey, {
                          ...prev,
                          closed: false,
                          items: [...existing, ...newItems],
                        });
                        closePasteListModal();
                      } finally {
                        setPasteListSaving(false);
                      }
                    }}
                    className="bg-[#fd7414] text-white px-8 py-3 rounded-2xl font-black shadow-lg active:scale-95 transition-all disabled:opacity-50"
                  >
                    {pasteListSaving
                      ? 'Adding…'
                      : `Add ${parentCount} task${parentCount === 1 ? '' : 's'}`}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
}

function ClientCustomProjectsPanel(props) {
  const [crashKey, setCrashKey] = useState(0);
  return (
    <ClientProjectsPanelErrorBoundary
      key={crashKey}
      onRetry={() => setCrashKey((k) => k + 1)}
    >
      <ClientCustomProjectsPanelInner {...props} />
    </ClientProjectsPanelErrorBoundary>
  );
}

const AdminDashboard = ({
  adminTab,
  setAdminTab,
  clientId,
  /** @deprecated Sub-tab is read from ?tab= via useSearchParams when clientId is set (avoids blank UI if prop/URL drift). */
  setClientPageTab = () => {},
  /** Billing cycle start (ms) from ?cycle= on client detail URL */
  clientUrlCycle = null,
  mergeClientSearchParams = () => {},
  navigateToClient,
  navigateToClientsList,
  adminBasePath = '/admin',
  dashboardTitle = 'Admin',
  currentUserRole,
  user,
  clients,
  taskLogs,
  timesheets,
  expenses,
  projects,
  addons,
  taskTypes,
  adminUsers,
  staffEmails = [],
  notifyTextMentions,
  policy,
  updatePolicy,
  previewClientPortal,
  notifySettings,
  updateNotifySettings,
  fxRatesDoc,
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
  getTaskDuration,
  formatTime,
  getGlobalRetainerStats,
  exportCSV,
  exportPDF,
  addDoc,
  setDoc,
  collection,
  updateDoc,
  doc,
  logAudit,
  logClientActivity,
  getTodoStateForCycle,
  updateClientTodo,
  updateClientTodosBatch,
  deleteClientTodoItem,
  setClientTodoItemDone,
  attachClientDriveFile,
  removeClientDocument,
  attachProjectDriveFile,
  removeProjectAttachment,
  todoCategoryKey,
  userTodos = [],
  updateUserTodos,
  navigateToKioskWithTask = () => {},
  forceClockOutShift,
  canSalesFunnel = false,
  salesLeads = [],
  salesDeals = [],
  salesPipeline = null,
  generateSalesCoach,
  lockedTab = null,
}) => {
  const canBilling = currentUserRole === 'admin' || currentUserRole === 'billing';
  const isAdmin = currentUserRole === 'admin';
  const isRestrictedStaff = currentUserRole === 'kiosk';
  const hasSalesFunnelAccess = !!canSalesFunnel;
  const isPrimarySection = !!lockedTab;
  const sectionTitle = lockedTab === 'tasks_global'
    ? 'Tasks'
    : lockedTab === 'clients'
      ? 'Clients'
      : lockedTab === 'sales'
        ? 'Sales'
        : dashboardTitle;
  const teamAccessibleClients = useMemo(
    () => filterClientsForTeamMember(clients, user?.email),
    [clients, user?.email],
  );
  // Workspace access lists only restrict kiosk staff — all other roles manage every client.
  const staffClientScope = useMemo(
    () => (isRestrictedStaff ? teamAccessibleClients : clients || []),
    [isRestrictedStaff, teamAccessibleClients, clients],
  );
  const visibleClients = staffClientScope;
  const duplicatePortalEmails = useMemo(
    () => (isAdmin ? findDuplicatePortalEmails(clients) : []),
    [isAdmin, clients],
  );
  const clientsActiveForWork = useMemo(
    () => staffClientScope.filter(isClientActiveForWork),
    [staffClientScope],
  );

  /** Move hour budget between retainer lines for a billing cycle (admin / billing). */
  const [retainerMoveModal, setRetainerMoveModal] = useState(null);
  const [forceClockOutLoadingId, setForceClockOutLoadingId] = useState(null);

  const activeShiftsNow = React.useMemo(
    () =>
      (timesheets || []).filter(
        (s) => s?.status === 'active' || s?.status === 'break',
      ),
    [timesheets],
  );

  const getActiveTaskForShift = React.useCallback(
    (shift) => {
      const shiftId = typeof shift === 'string' ? shift : shift?.id;
      const userId = typeof shift === 'string' ? null : shift?.userId;
      const byShiftId =
        taskLogs.find((t) => t.shiftId === shiftId && t.status === 'active') ||
        null;
      if (byShiftId || !userId) return byShiftId;
      // Fallback: the user's task may be tagged with a stale/duplicate shift
      // id. Show it here as long as it isn't owned by another live shift.
      const liveShiftIds = new Set(activeShiftsNow.map((s) => s.id));
      const orphans = taskLogs
        .filter(
          (t) =>
            t.status === 'active' &&
            t.userId === userId &&
            !liveShiftIds.has(t.shiftId),
        )
        .sort(
          (a, b) =>
            (b.lastResumeTime || b.clockInTime || 0) -
            (a.lastResumeTime || a.clockInTime || 0),
        );
      return orphans[0] || null;
    },
    [taskLogs, activeShiftsNow],
  );

  /** True when this user has more than one live shift (one is likely stale). */
  const shiftHasLiveDuplicate = React.useCallback(
    (shift) =>
      !!shift?.userId &&
      activeShiftsNow.some(
        (s) => s.id !== shift.id && s.userId === shift.userId,
      ),
    [activeShiftsNow],
  );

  const handleAdminForceClockOut = async (shift) => {
    if (!isAdmin || !forceClockOutShift || !shift?.id) return;
    const activeTask = getActiveTaskForShift(shift);
    const taskLabel = activeTask
      ? `${activeTask.clientName || 'client'} · ${activeTask.projectName || 'task'}`
      : 'no active task';
    const confirmed = window.confirm(
      `Clock out ${shift.employeeName}? This will stop their shift (${taskLabel}) and save recorded time.`,
    );
    if (!confirmed) return;

    const adminNote = window.prompt(
      'Optional note for this clock-out (shown on the shift record):',
      '',
    );
    if (adminNote === null) return;

    setForceClockOutLoadingId(shift.id);
    try {
      const result = await forceClockOutShift(shift, {
        adminNote: adminNote.trim(),
      });
      if (!result?.ok) {
        window.alert(result?.error || 'Could not clock out this user.');
      }
    } finally {
      setForceClockOutLoadingId(null);
    }
  };

  // Keep retainer categories stable in the UI even if Firestore map key ordering changes.
  const retainerCategoryOrder = Array.from(
    new Set([...(activeTaskTypes || []), 'Social Ad Budget']),
  );
  const getRetainerCategorySortIndex = (cat) => {
    const idx = retainerCategoryOrder.indexOf(cat);
    return idx === -1 ? 9999 : idx;
  };

  const adminEmailKey = (e) => String(e || '').trim().toLowerCase();
  const adminGroups = (adminUsers || []).reduce((acc, a) => {
    const key = adminEmailKey(a?.email);
    if (!key) return acc;
    if (!acc[key]) {
      acc[key] = {
        email: a.email,
        ids: [],
        role: a.role || 'billing',
        features: a.features || {},
        displayName: String(a.displayName || '').trim(),
        hasCanonical: false,
        disabled: false,
      };
    }
    acc[key].ids.push(a.id);
    if (a.id === key) acc[key].hasCanonical = true;
    // Prefer canonical record's role / features / name if present
    if (a.id === key && a.role) acc[key].role = a.role;
    if (a.id === key && a.features) acc[key].features = a.features;
    else if (a.features?.salesFunnel && !acc[key].features?.salesFunnel) {
      acc[key].features = { ...(acc[key].features || {}), ...a.features };
    }
    if (isAdminDisabled(a) || (a.id === key && a.disabled === true)) {
      acc[key].disabled = true;
    }
    const named = String(a.displayName || '').trim();
    if (named && (a.id === key || !acc[key].displayName)) {
      acc[key].displayName = named;
    }
    return acc;
  }, {});
  const dedupedAdminUsers = Object.entries(adminGroups)
    .filter(([email]) => email !== 'chris@ignitepm.com')
    .map(([email, g]) => ({
      email,
      ids: g.ids,
      role: g.role || 'billing',
      features: g.features || {},
      displayName: g.displayName || '',
      hasCanonical: g.hasCanonical,
      disabled: !!g.disabled,
    }))
    .sort((a, b) => {
      if (!!a.disabled !== !!b.disabled) return a.disabled ? 1 : -1;
      return a.email.localeCompare(b.email);
    });
  const activeTransferTargets = [
    {
      email: 'chris@ignitepm.com',
      displayName: 'Chris (Super Admin)',
      ids: ['chris@ignitepm.com'],
    },
    ...dedupedAdminUsers
      .filter((a) => !a.disabled)
      .map((a) => ({
        email: a.email,
        displayName: a.displayName,
        ids: a.ids,
      })),
  ];
  const [clientCycleOffsets, setClientCycleOffsets] = useState({});
  const [clientStatusFilter, setClientStatusFilter] = useState('all');
  const [clientSearchQuery, setClientSearchQuery] = useState('');
  const [addClientModalOpen, setAddClientModalOpen] = useState(false);
  const [addClientValues, setAddClientValues] = useState({
    name: '',
    status: 'active',
    hourlyRate: '100',
    billingDay: '1',
    clientStartDate: '',
    clientEmails: '',
  });
  const [addClientSaving, setAddClientSaving] = useState(false);
  const [clientNotesOpen, setClientNotesOpen] = useState({});
  const [clientNotesDraft, setClientNotesDraft] = useState({});
  const [clientNotesSaving, setClientNotesSaving] = useState({});
  const [cycleNotesDraft, setCycleNotesDraft] = useState({});
  const [cycleNotesSaving, setCycleNotesSaving] = useState({});
  const [aiTodoModalOpen, setAiTodoModalOpen] = useState(false);
  const [aiTodoSource, setAiTodoSource] = useState('transcript'); // transcript | email
  const [aiTodoTranscript, setAiTodoTranscript] = useState('');
  const [aiTodoSourceMessage, setAiTodoSourceMessage] = useState(null);
  const [aiTodoCandidates, setAiTodoCandidates] = useState([]);
  const [aiTodoSelected, setAiTodoSelected] = useState({});
  const [aiTodoLoading, setAiTodoLoading] = useState(false);
  const [retainerCategoryOpen, setRetainerCategoryOpen] = useState({});
  const [expandedProjectsExpenses, setExpandedProjectsExpenses] = useState({});
  const location = useLocation();
  /**
   * Sub-tab uses local state updated immediately on click, then kept in sync with the URL.
   * Relying only on `useSearchParams`/location after `setSearchParams` can lag one render in
   * React Router 7 + React 19, leaving every `showClient*` flag false → blank content.
   */
  const [clientDetailSubTab, setClientDetailSubTab] = useState(() =>
    parseClientSubTabFromSearch(
      typeof window !== 'undefined' ? window.location.search : '',
    ),
  );
  useEffect(() => {
    if (!clientId) {
      setClientDetailSubTab('summary');
      return;
    }
    setClientDetailSubTab(parseClientSubTabFromSearch(location.search));
  }, [clientId, location.search]);
  const [todoEditId, setTodoEditId] = useState(null);
  const [todoEditText, setTodoEditText] = useState('');
  const [todoSaving, setTodoSaving] = useState(false);
  const [newAdminRole, setNewAdminRole] = useState('kiosk');
  const [staffInviteBusyEmail, setStaffInviteBusyEmail] = useState('');
  const [staffInvitesByEmail, setStaffInvitesByEmail] = useState({});

  // Staff invites are stored in portalInvites with kind: 'staff' (existing rules).
  useEffect(() => {
    if (!isAdmin || adminTab !== 'users') {
      setStaffInvitesByEmail({});
      return undefined;
    }
    const unsub = onSnapshot(
      fsCollection(db, 'portalInvites'),
      (snap) => {
        const map = {};
        snap.docs.forEach((d) => {
          const data = d.data() || {};
          if (String(data.kind || '').toLowerCase() !== 'staff') return;
          const em = String(data.email || d.id || '')
            .trim()
            .toLowerCase();
          if (em) map[em] = { id: d.id, ...data };
        });
        setStaffInvitesByEmail(map);
      },
      () => setStaffInvitesByEmail({}),
    );
    return () => unsub();
  }, [isAdmin, adminTab]);

  const ensureStaffAdminDoc = async (emailKey, { role, displayName } = {}) => {
    const em = String(emailKey || '')
      .trim()
      .toLowerCase();
    if (!em) throw new Error('Enter a valid email address.');
    const patch = {
      email: em,
      role: role || 'kiosk',
      updatedAt: Date.now(),
      needsFirstLoginNotify: true,
    };
    if (displayName) patch.displayName = displayName;
    await setDoc(doc('admins', em), patch, { merge: true });
    return em;
  };
  const [userClientAccessOpen, setUserClientAccessOpen] = useState({});
  const [userClientAccessBusy, setUserClientAccessBusy] = useState('');
  const [staffTransferFrom, setStaffTransferFrom] = useState(null);

  const kioskStaffEmails = useMemo(
    () =>
      Array.from(
        new Set(
          (adminUsers || [])
            .filter(
              (u) =>
                String(u?.role || '') === 'kiosk' && !isAdminDisabled(u),
            )
            .map((u) => adminEmailKey(u?.email))
            .filter(Boolean),
        ),
      ).sort(),
    [adminUsers],
  );

  const clientsSortedForAccess = useMemo(
    () =>
      [...(clients || [])]
        .filter((c) => c?.id)
        .sort((a, b) =>
          String(a.name || '').localeCompare(String(b.name || ''), undefined, {
            sensitivity: 'base',
          }),
        ),
    [clients],
  );

  const toggleUserClientAccess = async (staffEmail, client) => {
    const em = adminEmailKey(staffEmail);
    const clientId = String(client?.id || '').trim();
    if (!em || !clientId) return;
    const busyKey = `${em}__${clientId}`;
    setUserClientAccessBusy(busyKey);
    try {
      const raw = client.teamMemberAccessEmails;
      let next;
      if (raw == null) {
        // Legacy open (everyone can see): unchecking this user converts to an
        // explicit list of all kiosk emails except them.
        const seeded = new Set(kioskStaffEmails);
        seeded.delete(em);
        next = [...seeded].sort();
      } else {
        const cur = Array.isArray(raw)
          ? raw.map(adminEmailKey).filter(Boolean)
          : typeof raw === 'string' && raw.trim()
            ? [adminEmailKey(raw)]
            : [];
        const set = new Set(cur);
        if (set.has(em)) set.delete(em);
        else set.add(em);
        next = [...set].sort();
      }
      await updateDoc(doc('clients', clientId), {
        teamMemberAccessEmails: next,
      });
    } catch (err) {
      window.alert(
        `Could not update client access.\n\n${err?.message || String(err)}`,
      );
    } finally {
      setUserClientAccessBusy('');
    }
  };
  const [approvalResendBusy, setApprovalResendBusy] = useState('');
  const [todoAddTextDraft, setTodoAddTextDraft] = useState({});
  const [todoAddDueDraft, setTodoAddDueDraft] = useState({});
  const [todoAddAssigneesDraft, setTodoAddAssigneesDraft] = useState({});
  const [todoAddRecurrenceDraft, setTodoAddRecurrenceDraft] = useState({});
  /** Draft estimated hours (string) keyed by category when adding a new to-do. */
  const [todoAddEstimateDraft, setTodoAddEstimateDraft] = useState({});
  const [todoAddExpenseDraft, setTodoAddExpenseDraft] = useState({});
  const [todoAddMarkupDraft, setTodoAddMarkupDraft] = useState({});
  /** Which retainer category's add-to-do "Options" modal is open (due date + recurrence + estimate). */
  const [todoAddOptionsModalCatKey, setTodoAddOptionsModalCatKey] = useState(null);
  /** Existing to-do row: which item's due/recurrence is being edited in the Options modal. */
  const [todoEditOptionsTarget, setTodoEditOptionsTarget] = useState(null);
  const [todoDeletePrompt, setTodoDeletePrompt] = useState(null);
  const [todoEditOptionsTitle, setTodoEditOptionsTitle] = useState('');
  const [todoEditOptionsDue, setTodoEditOptionsDue] = useState('');
  const [todoEditOptionsRecurrence, setTodoEditOptionsRecurrence] = useState('none');
  const [todoEditOptionsEstimate, setTodoEditOptionsEstimate] = useState('');
  const [todoEditOptionsExpense, setTodoEditOptionsExpense] = useState('');
  const [todoEditOptionsMarkup, setTodoEditOptionsMarkup] = useState(
    String(DEFAULT_EXPENSE_MARKUP_PERCENT),
  );
  const [taskApprovalModal, setTaskApprovalModal] = useState(null);
  /** Global Tasks tab: inline add sub-task (one parent at a time). */
  const [globalSubtaskComposer, setGlobalSubtaskComposer] = useState(null);
  const [globalSubtaskText, setGlobalSubtaskText] = useState('');
  const [globalSubtaskDue, setGlobalSubtaskDue] = useState('');
  const [globalSubtaskAssignees, setGlobalSubtaskAssignees] = useState([]);
  /** Client page to-dos: inline add sub-task. */
  const [clientSubtaskComposer, setClientSubtaskComposer] = useState(null);
  const [clientSubtaskText, setClientSubtaskText] = useState('');
  const [clientSubtaskDue, setClientSubtaskDue] = useState('');
  const [clientSubtaskAssignees, setClientSubtaskAssignees] = useState([]);
  const [assigneePickerOpenKey, setAssigneePickerOpenKey] = useState(null);
  const [taskClientFilter, setTaskClientFilter] = useState('all');
  const [taskCategoryFilter, setTaskCategoryFilter] = useState('all');
  const [taskAssigneeFilter, setTaskAssigneeFilter] = useState('me');
  const [taskStatusFilter, setTaskStatusFilter] = useState('open');
  const [taskDueFilter, setTaskDueFilter] = useState('next30');
  const [clientTaskStatusFilter, setClientTaskStatusFilter] = useState('open');
  const [clientTaskDueFilter, setClientTaskDueFilter] = useState('next30');
  const [userTodoDraft, setUserTodoDraft] = useState('');
  const [userTodoSaving, setUserTodoSaving] = useState(false);

  useEffect(() => {
    if (lockedTab) {
      if (adminTab !== lockedTab) setAdminTab(lockedTab);
      return;
    }
    if (!isRestrictedStaff) {
      const adminOnly = [
        'timesheets',
        'time_spent',
        'billing',
        'payroll',
        'tasks',
        'users',
      ];
      if (!adminOnly.includes(adminTab)) setAdminTab('timesheets');
      return;
    }
    // Kiosk staff in Admin shell: timesheets only.
    if (adminTab !== 'timesheets' && adminTab !== 'time_spent') setAdminTab('timesheets');
  }, [isRestrictedStaff, adminTab, setAdminTab, lockedTab]);

  // OAuth callbacks land on /admin?gmail= or ?qbo= — open Config tab.
  useEffect(() => {
    if (lockedTab || isRestrictedStaff) return;
    try {
      const params = new URLSearchParams(window.location.search || '');
      if (!params.get('gmail') && !params.get('qbo')) return;
      if (adminTab !== 'tasks') setAdminTab('tasks');
    } catch {
      /* ignore */
    }
  }, [lockedTab, isRestrictedStaff, adminTab, setAdminTab]);

  const [estimateModal, setEstimateModal] = useState(null);
  const [emailComposeClient, setEmailComposeClient] = useState(null);
  const [emailComposeDraft, setEmailComposeDraft] = useState(null);
  const [estimateValues, setEstimateValues] = useState({
    hours: '',
    cost: '',
    notes: '',
  });
  const [estimateError, setEstimateError] = useState('');
  const [projectEditModal, setProjectEditModal] = useState(null);
  const [projectEditValues, setProjectEditValues] = useState({
    estimatedBudget: '',
    estimatedHours: '',
    deadline: '',
  });
  const [projectEditError, setProjectEditError] = useState('');
  const [legacyProjectsEnabled] = useState(false);

  const getDateRange = () => {
    const now = new Date();
    let start;
    let end;
    if (dateFilterType === 'day') {
      start = new Date(now.setHours(0, 0, 0, 0)).getTime();
      end = new Date(now.setHours(23, 59, 59, 999)).getTime();
    } else if (dateFilterType === 'week') {
      const day = now.getDay();
      const diffToMonday = now.getDate() - day + (day === 0 ? -6 : 1);
      const monday = new Date(now.setDate(diffToMonday));
      start = new Date(monday.setHours(0, 0, 0, 0)).getTime();
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      end = new Date(
        sunday.setHours(23, 59, 59, 999),
      ).getTime();
    } else if (dateFilterType === 'month') {
      start = new Date(
        now.getFullYear(),
        now.getMonth(),
        1,
      ).getTime();
      end = new Date(
        now.getFullYear(),
        now.getMonth() + 1,
        0,
        23,
        59,
        59,
        999,
      ).getTime();
    } else if (
      dateFilterType === 'custom' &&
      customDateRange.start &&
      customDateRange.end
    ) {
      start = new Date(customDateRange.start).getTime();
      end = new Date(customDateRange.end).setHours(
        23,
        59,
        59,
        999,
      );
    } else {
      return { start: null, end: null };
    }
    return { start, end };
  };

  const currentRange = getDateRange();
  const addonNeedsInvoiceCount = addons.filter(
    (a) => a.notificationState?.adminNeedsInvoice && a.status === 'pending',
  ).length;
  const projectNeedsReviewCount = projects.filter(
    (p) => p.notificationState?.adminNeedsReview && p.status === 'requested',
  ).length;
  const projectApprovedCount = projects.filter(
    (p) => p.notificationState?.adminApproved && p.status === 'approved',
  ).length;
  const clientFilterId = clientFilter
    ? clients.find((c) => c.name === clientFilter)?.id || null
    : null;
  const taskMatchesClientFilter = (t) =>
    t.clientName === clientFilter ||
    (clientFilterId && t.clientId === clientFilterId);

  const filteredTimesheets = timesheets.filter((shift) => {
    if (isRestrictedStaff) {
      const uidOk = shift.userId && shift.userId === user?.uid;
      const nameOk =
        !shift.userId &&
        shift.employeeName &&
        (shift.employeeName === user?.displayName ||
          shift.employeeName === user?.email);
      if (!uidOk && !nameOk) return false;
    }
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      searchQuery === '' ||
      String(shift.employeeName || '')
        .toLowerCase()
        .includes(q) ||
      taskLogs.some(
        (t) =>
          t.shiftId === shift.id &&
          String(t.clientName || '')
            .toLowerCase()
            .includes(q),
      );
    const matchesClient =
      clientFilter === '' ||
      taskLogs.some(
        (t) => t.shiftId === shift.id && taskMatchesClientFilter(t),
      );
    let matchesDate = true;
    if (currentRange.start && currentRange.end) {
      matchesDate =
        shift.clockInTime >= currentRange.start &&
        shift.clockInTime <= currentRange.end;
    }
    return matchesSearch && matchesClient && matchesDate;
  });

  const filteredUnassignedTasks = (() => {
    let list = getUnassignedTasks(taskLogs, timesheets);
    if (isRestrictedStaff) {
      list = list.filter((t) => {
        const uidOk = t.userId && t.userId === user?.uid;
        const nameOk =
          !t.userId &&
          t.employeeName &&
          (t.employeeName === user?.displayName ||
            t.employeeName === user?.email);
        return uidOk || nameOk;
      });
    }
    if (clientFilter) {
      list = list.filter(taskMatchesClientFilter);
    }
    if (currentRange.start && currentRange.end) {
      list = list.filter((t) => {
        const cin = Number(t.clockInTime || 0);
        return cin >= currentRange.start && cin <= currentRange.end;
      });
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (t) =>
          String(t.employeeName || '')
            .toLowerCase()
            .includes(q) ||
          String(t.clientName || '')
            .toLowerCase()
            .includes(q) ||
          String(t.projectName || '')
            .toLowerCase()
            .includes(q),
      );
    }
    return list.sort(
      (a, b) => Number(b.clockInTime || 0) - Number(a.clockInTime || 0),
    );
  })();

  const getOrdinalSuffix = (i) => {
    let j = i % 10;
    let k = i % 100;
    if (j === 1 && k !== 11) return `${i}st`;
    if (j === 2 && k !== 12) return `${i}nd`;
    if (j === 3 && k !== 13) return `${i}rd`;
    return `${i}th`;
  };

  const getCycleNoteKey = (clientId, cycleStart, category) =>
    `${clientId}__${cycleStart}__${category}`;

  // Firestore field paths cannot contain characters like `/`.
  // Retainer categories are user-defined and sometimes include `/` (e.g. "SEO/Web Development"),
  // so we store notes under a sanitized key but display the original label.
  const safeCategoryKey = (category) =>
    String(category)
      .replace(/[~*[\]/]/g, '_')
      .replace(/\./g, '_');

  const isCycleLocked = (client, cycleStart) =>
    !!client?.cycleLocks?.[String(cycleStart)]?.locked;

  const findOffsetForBillingCycleStart = useCallback(
    (client, targetStartMs) => {
      const bd = client.billingDay || 1;
      for (let o = 0; o >= -1200; o--) {
        const p = getBillingPeriod(bd, o);
        if (p.start === targetStartMs) return o;
      }
      for (let o = 1; o <= 120; o++) {
        const p = getBillingPeriod(bd, o);
        if (p.start === targetStartMs) return o;
      }
      return null;
    },
    [getBillingPeriod],
  );

  useEffect(() => {
    if (!clientId || clientUrlCycle == null || clientUrlCycle === '') return;
    const target = Number(clientUrlCycle);
    if (!Number.isFinite(target)) {
      mergeClientSearchParams({ cycle: null });
      return;
    }
    const c = clients.find((cl) => cl.id === clientId);
    if (!c) return;
    const off = findOffsetForBillingCycleStart(c, target);
    if (off === null) {
      mergeClientSearchParams({ cycle: null });
      return;
    }
    setClientCycleOffsets((prev) => {
      if (prev[c.id] === off) return prev;
      return { ...prev, [c.id]: off };
    });
  }, [
    clientId,
    clientUrlCycle,
    clients,
    findOffsetForBillingCycleStart,
    mergeClientSearchParams,
  ]);

  const globalTodoRows = useMemo(
    () =>
      buildGlobalTodoRows(
        clientsActiveForWork,
        projects,
        getBillingPeriod,
        getTodoStateForCycle,
        todoCategoryKey,
      ),
    [clientsActiveForWork, projects, getBillingPeriod, getTodoStateForCycle, todoCategoryKey],
  );

  const clientTodoFiltersAllowReorder =
    clientTaskStatusFilter === 'open' && clientTaskDueFilter === 'next7';

  const assignableEmails = Array.from(
    new Set([
      ...(adminUsers || [])
        .map((a) => String(a?.email || '').trim().toLowerCase())
        .filter(Boolean),
      String(user?.email || '').trim().toLowerCase(),
    ]),
  ).filter(Boolean);

  const asDateInput = (ms) => {
    if (!ms) return '';
    const d = new Date(ms);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const parseDateInputToMs = (value) => {
    if (!value) return null;
    const [y, m, d] = value.split('-').map(Number);
    if (!y || !m || !d) return null;
    return new Date(y, m - 1, d, 12, 0, 0, 0).getTime();
  };

  /** Map UI recurrence mode + anchor due date into stored `recurrence` object. */
  const buildRecurrenceFromMode = (mode, dueDateMs) => {
    const m = String(mode || 'none');
    if (m === 'none') return null;
    const hasMs = dueDateMs != null && !Number.isNaN(Number(dueDateMs));
    const src = hasMs ? new Date(dueDateMs) : new Date();
    if (Number.isNaN(src.getTime())) return null;
    src.setHours(12, 0, 0, 0);
    if (m === 'weekly') {
      return { type: 'weekly_weekday', weekday: src.getDay() };
    }
    if (m === 'biweekly') {
      return {
        type: 'biweekly_weekday',
        weekday: src.getDay(),
        anchorMs: src.getTime(),
      };
    }
    if (m === 'daily') {
      return { type: 'daily_fixed' };
    }
    if (m === 'monthly') {
      return { type: 'monthly_fixed_day', dayOfMonth: src.getDate() };
    }
    if (m === 'annual') {
      return {
        type: 'annual_fixed',
        month: src.getMonth(),
        day: src.getDate(),
      };
    }
    return null;
  };

  const getDraftRecurrence = (categoryKey, dueDateMs) =>
    buildRecurrenceFromMode(
      todoAddRecurrenceDraft?.[categoryKey] || 'none',
      dueDateMs,
    );

  const resetTodoAddDraftOptionsForCategory = (categoryKey) => {
    setTodoAddDueDraft((prev) => ({ ...prev, [categoryKey]: '' }));
    setTodoAddRecurrenceDraft((prev) => ({ ...prev, [categoryKey]: 'none' }));
    setTodoAddEstimateDraft((prev) => ({ ...prev, [categoryKey]: '' }));
    setTodoAddExpenseDraft((prev) => ({ ...prev, [categoryKey]: '' }));
    setTodoAddMarkupDraft((prev) => ({
      ...prev,
      [categoryKey]: String(DEFAULT_EXPENSE_MARKUP_PERCENT),
    }));
  };

  const getDraftEstimatedHours = (categoryKey) =>
    normalizeTodoEstimatedHours(todoAddEstimateDraft?.[categoryKey]);

  const getDraftExpenseFields = (categoryKey) => ({
    estimatedExpense: normalizeTodoExpenseAmount(todoAddExpenseDraft?.[categoryKey]),
    expenseMarkupPercent: normalizeTodoMarkupPercent(
      todoAddMarkupDraft?.[categoryKey] ?? DEFAULT_EXPENSE_MARKUP_PERCENT,
    ),
  });

  const openTodoEditOptionsModal = (c, cycleStart, categoryKey, item, subtask = null) => {
    setTodoAddOptionsModalCatKey(null);
    setTodoEditOptionsTarget({
      clientId: c.id,
      cycleStart,
      categoryKey,
      itemId: item.id,
      subtaskId: subtask?.id || null,
    });
    setTodoEditOptionsTitle(String(subtask ? subtask.text : item.text || ''));
    setTodoEditOptionsDue(asDateInput(subtask ? subtask.dueDate : item.dueDate));
    setTodoEditOptionsEstimate(
      (() => {
        const src = subtask || item;
        return src?.estimatedHours != null && src.estimatedHours !== ''
          ? String(src.estimatedHours)
          : '';
      })(),
    );
    setTodoEditOptionsExpense(
      (() => {
        const src = subtask || item;
        return src?.estimatedExpense != null && src.estimatedExpense !== ''
          ? String(src.estimatedExpense)
          : '';
      })(),
    );
    setTodoEditOptionsMarkup(
      (() => {
        const src = subtask || item;
        return src?.expenseMarkupPercent != null && src.expenseMarkupPercent !== ''
          ? String(src.expenseMarkupPercent)
          : String(DEFAULT_EXPENSE_MARKUP_PERCENT);
      })(),
    );
    const recurrenceSource = subtask || item;
    const t = recurrenceSource?.recurrence?.type;
    let editMode = 'none';
    if (t === 'weekly_weekday') editMode = 'weekly';
    else if (t === 'biweekly_weekday') editMode = 'biweekly';
    else if (t === 'daily_fixed') editMode = 'daily';
    else if (t === 'annual_fixed') editMode = 'annual';
    else if (t === 'monthly_fixed_day') editMode = 'monthly';
    else if (recurrenceSource?.recurring) editMode = 'monthly';
    setTodoEditOptionsRecurrence(editMode);
  };

  const openTaskApprovalForItem = (
    client,
    cycleStart,
    categoryKey,
    item,
    mode = 'send',
  ) => {
    if (!client || !item) return;
    setTaskApprovalModal({ mode, client, cycleStart, categoryKey, item });
  };

  const resendTodoApprovalEmail = async (
    client,
    cycleStart,
    categoryKey,
    item,
  ) => {
    if (!client || !item?.id || !isTodoPendingApproval(item)) return;
    const key = `${client.id}__${categoryKey}__${item.id}`;
    if (approvalResendBusy === key) return;
    setApprovalResendBusy(key);
    try {
      const resp = await authedFetch('/.netlify/functions/client-todo-approval-send', {
        clientId: client.id,
        cycleStart,
        categoryKey,
        itemId: item.id,
        resend: true,
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || data?.error) {
        throw new Error(data?.error || 'Could not resend approval email.');
      }
      const n = Number(data?.email?.sent || 0);
      window.alert(
        n > 0
          ? `Approval email resent to ${n} recipient${n === 1 ? '' : 's'}.`
          : 'Resend finished, but no recipients were notified (check portal emails / reviewers).',
      );
    } catch (err) {
      window.alert(err?.message || String(err));
    } finally {
      setApprovalResendBusy('');
    }
  };

  const markClientTodoCompleteNow = async (
    client,
    cycleStart,
    categoryKey,
    item,
  ) => {
    if (!client || !item) return;
    if (!canMarkParentTodoDone(item)) {
      throw new Error(
        'Complete every sub-task before marking this primary task complete.',
      );
    }
    setTodoSaving(true);
    try {
      if (setClientTodoItemDone) {
        const ok = await setClientTodoItemDone(
          client,
          cycleStart,
          categoryKey,
          item,
          true,
        );
        if (!ok) {
          throw new Error(
            'Could not mark this task complete. Finish every sub-task first, then try again.',
          );
        }
        return;
      }
      const todoState = getTodoStateForCycle(client, cycleStart);
      const catTodo = todoState[categoryKey] || { closed: false, items: [] };
      const next = (catTodo.items || []).map((i) =>
        i.id === item.id ? { ...i, done: true, doneAt: Date.now() } : i,
      );
      await updateClientTodo(client, cycleStart, categoryKey, {
        ...catTodo,
        items: next,
      });
    } finally {
      setTodoSaving(false);
    }
  };

  const handleTodoCompleteClick = async (
    client,
    cycleStart,
    categoryKey,
    item,
    catTodo,
  ) => {
    if (!client || !item) return;
    const me = String(user?.email || '').trim().toLowerCase();
    if (!item.done && isTodoPendingApproval(item)) {
      if (canCurrentUserDecideStaffApproval(item, me)) {
        openTaskApprovalForItem(client, cycleStart, categoryKey, item, 'decide');
      }
      return;
    }
    if (!item.done && !canMarkParentTodoDone(item)) {
      window.alert(
        'Complete every sub-task before marking this primary task complete.',
      );
      return;
    }
    if (!item.done) {
      openTaskApprovalForItem(client, cycleStart, categoryKey, item, 'finish');
      return;
    }
    if (todoSaving) return;
    setTodoSaving(true);
    try {
      const items = catTodo?.items || [];
      const next = items.map((i) =>
        i.id === item.id ? { ...i, done: false, doneAt: null } : i,
      );
      await updateClientTodo(client, cycleStart, categoryKey, {
        ...catTodo,
        items: next,
      });
    } finally {
      setTodoSaving(false);
    }
  };

  const applyTodoEditOptionsModal = async () => {
    if (!todoEditOptionsTarget || !updateClientTodo || !getTodoStateForCycle) {
      setTodoEditOptionsTarget(null);
      return;
    }
    const { clientId, cycleStart, categoryKey, itemId } = todoEditOptionsTarget;
    const client = clients.find((cl) => cl.id === clientId);
    if (!client) {
      setTodoEditOptionsTarget(null);
      return;
    }
    if (isCycleLocked(client, cycleStart)) {
      setTodoEditOptionsTarget(null);
      return;
    }
    const todoState = getTodoStateForCycle(client, cycleStart);
    const catTodo = todoState[categoryKey] || { closed: false, items: [] };
    const list = catTodo.items || [];
    const item = list.find((i) => i.id === itemId);
    if (!item) {
      setTodoEditOptionsTarget(null);
      return;
    }
    const { subtaskId } = todoEditOptionsTarget;
    const dueDate = parseDateInputToMs(todoEditOptionsDue);
    const title = String(todoEditOptionsTitle || '').trim();
    let nextList;
    if (subtaskId) {
      const sub = getSubtasks(item).find((s) => s.id === subtaskId);
      if (!sub) {
        setTodoEditOptionsTarget(null);
        return;
      }
      if (!title) {
        window.alert('Title cannot be empty.');
        return;
      }
      const cap = parentDueCapMs(item);
      if (cap && dueDate && dueDate > cap) {
        // Keep the modal open so the user can correct the date.
        window.alert('Sub-task due date cannot be after the primary task due date.');
        return;
      }
      const clamped = clampSubtaskDueToParent(item, dueDate);
      const recurrence = buildRecurrenceFromMode(todoEditOptionsRecurrence, clamped);
      const estimateRaw = String(todoEditOptionsEstimate || '').trim();
      const estimatedHours =
        estimateRaw === '' || Number(estimateRaw) === 0
          ? null
          : normalizeTodoEstimatedHours(estimateRaw);
      const nextItem = mapItemSubtasks(item, (s) =>
        s.id === subtaskId
          ? {
              ...s,
              text: title,
              dueDate: clamped,
              recurring: !!recurrence,
              recurringId: recurrence ? s.recurringId || s.id : null,
              recurrence,
              estimatedHours,
              estimatedExpense: normalizeTodoExpenseAmount(todoEditOptionsExpense),
              expenseMarkupPercent: normalizeTodoMarkupPercent(todoEditOptionsMarkup),
            }
          : s,
      );
      nextList = list.map((i) => (i.id === itemId ? nextItem : i));
    } else {
      if (!title) {
        window.alert('Title cannot be empty.');
        return;
      }
      const recurrence = buildRecurrenceFromMode(todoEditOptionsRecurrence, dueDate);
      const estimateRaw = String(todoEditOptionsEstimate || '').trim();
      const estimatedHours =
        estimateRaw === '' || Number(estimateRaw) === 0
          ? null
          : normalizeTodoEstimatedHours(estimateRaw);
      let nextItem = {
        ...item,
        text: title,
        dueDate,
        recurring: !!recurrence,
        recurringId: recurrence ? item.recurringId || item.id : null,
        recurrence,
        estimatedHours,
        estimatedExpense: normalizeTodoExpenseAmount(todoEditOptionsExpense),
        expenseMarkupPercent: normalizeTodoMarkupPercent(todoEditOptionsMarkup),
      };
      nextItem = clampAllSubtaskDueDatesToParent(nextItem);
      nextList = list.map((i) => (i.id === itemId ? nextItem : i));
    }
    setTodoSaving(true);
    try {
      await updateClientTodo(client, cycleStart, categoryKey, {
        ...catTodo,
        items: nextList,
      });
      setTodoEditOptionsTarget(null);
    } catch (err) {
      // Keep the modal open so edits aren't silently lost on a failed save.
      window.alert(
        'Could not save changes. Check your connection and try again.\n\n' +
          (err?.message || String(err)),
      );
    } finally {
      setTodoSaving(false);
    }
  };

  const openTodoDeleteConfirm = () => {
    if (
      !todoEditOptionsTarget ||
      (!deleteClientTodoItem && !updateClientTodo)
    ) {
      return;
    }
    const { clientId, cycleStart, categoryKey, itemId, subtaskId } =
      todoEditOptionsTarget;
    const client = clients.find((cl) => cl.id === clientId);
    if (!client) return;
    if (isCycleLocked(client, cycleStart)) {
      setTodoEditOptionsTarget(null);
      return;
    }

    let isRecurring = false;
    let taskTitle = todoEditOptionsTitle || '';
    if (!subtaskId && getTodoStateForCycle) {
      const todoStateNow = getTodoStateForCycle(client, cycleStart);
      const itemNow = (todoStateNow[categoryKey]?.items || []).find(
        (i) => i?.id === itemId,
      );
      isRecurring = !!itemNow?.recurring;
      if (!taskTitle && itemNow?.text) taskTitle = itemNow.text;
    }

    setTodoDeletePrompt({
      clientId,
      cycleStart,
      categoryKey,
      itemId,
      subtaskId,
      isRecurring,
      taskTitle,
    });
  };

  const confirmTodoDelete = async (scope = 'occurrence') => {
    if (!todoDeletePrompt) return;
    const { clientId, cycleStart, categoryKey, itemId, subtaskId } =
      todoDeletePrompt;
    const client = clients.find((cl) => cl.id === clientId);
    if (!client) {
      setTodoDeletePrompt(null);
      return;
    }

    setTodoSaving(true);
    try {
      if (deleteClientTodoItem) {
        const deleted = await deleteClientTodoItem(
          clientId,
          cycleStart,
          categoryKey,
          itemId,
          { subtaskId, scope },
        );
        if (deleted) {
          setTodoDeletePrompt(null);
          setTodoEditOptionsTarget(null);
        } else {
          window.alert(
            'Could not delete that task. Try refreshing, then delete again. For recurring tasks, use “Delete series” if you want it gone from future cycles too.',
          );
        }
        return;
      }

      if (!getTodoStateForCycle) {
        setTodoDeletePrompt(null);
        setTodoEditOptionsTarget(null);
        return;
      }
      const todoState = getTodoStateForCycle(client, cycleStart);
      const catTodo = todoState[categoryKey] || { closed: false, items: [] };
      const list = catTodo.items || [];
      const item = list.find((i) => i.id === itemId);
      if (!item) {
        setTodoDeletePrompt(null);
        setTodoEditOptionsTarget(null);
        return;
      }

      let nextList = list;
      let nextSkippedAnchors = Array.isArray(catTodo.skippedRecurringAnchors)
        ? [...catTodo.skippedRecurringAnchors]
        : [];
      if (subtaskId) {
        nextList = removeSubtaskFromItems(list, itemId, subtaskId);
      } else {
        if (item?.recurring) {
          const skipKey = recurringAnchorKey(
            item.recurringId || item.id,
            item.dueDate,
          );
          if (skipKey && !nextSkippedAnchors.includes(skipKey)) {
            nextSkippedAnchors.push(skipKey);
          }
        }
        nextList = list.filter((i) => i.id !== itemId);
      }

      await updateClientTodo(client, cycleStart, categoryKey, {
        ...catTodo,
        items: nextList,
        skippedRecurringAnchors: nextSkippedAnchors,
      });
      setTodoDeletePrompt(null);
      setTodoEditOptionsTarget(null);
    } finally {
      setTodoSaving(false);
    }
  };

  const deleteTodoEditOptionsTarget = openTodoDeleteConfirm;

  const normalizeTodoAssignees = (item) =>
    collectEffectiveAssigneesForTodoTree(item, user?.email);

  const getDraftAssigneeEmails = (categoryKey) => {
    const raw = todoAddAssigneesDraft?.[categoryKey];
    if (Array.isArray(raw)) {
      const cleaned = raw
        .map((e) => String(e || '').trim().toLowerCase())
        .filter(Boolean);
      if (cleaned.length > 0) return cleaned;
    }
    const one = String(raw || '').trim().toLowerCase();
    if (one) return [one];
    const me = String(user?.email || '').trim().toLowerCase();
    return me ? [me] : [];
  };

  const renderAssigneeMultiSelect = ({
    openKey,
    value,
    onChange,
    disabled,
    className = '',
    tone = 'dark',
    client = null,
  }) => {
    const isLight = tone === 'light';
    const cleaned = Array.isArray(value)
      ? value
          .map((e) => String(e || '').trim().toLowerCase())
          .filter(Boolean)
      : [];
    const summary =
      cleaned.length === 0
        ? 'Unassigned'
        : cleaned.length === 1
          ? cleaned[0]
          : `${cleaned.length} assignees`;
    const isOpen = assigneePickerOpenKey === openKey;
    const preferDropUp =
      String(openKey).includes('todo_add__') || String(openKey).includes('ai_todo__');
    return (
      <div className={`relative ${className}`}>
        <button
          type="button"
          disabled={disabled}
          onClick={() =>
            setAssigneePickerOpenKey((prev) => (prev === openKey ? null : openKey))
          }
          className={
            isLight
              ? 'w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-[#fd7414] h-[42px] flex items-center justify-between gap-2 disabled:opacity-40'
              : 'w-full min-w-0 sm:w-auto sm:min-w-[160px] sm:max-w-[240px] rounded-xl border border-white/20 bg-zinc-950/95 px-3 py-2 text-xs font-black text-white outline-none focus:ring-2 focus:ring-[#fd7414] h-[42px] flex items-center justify-between gap-2 disabled:opacity-40'
          }
          title="Assign to users"
        >
          <span className="truncate">{summary}</span>
          <ChevronDown className={`w-4 h-4 shrink-0 ${isLight ? 'text-slate-400' : 'text-zinc-400'}`} />
        </button>
        {isOpen && (
          <div
            className={`absolute right-0 z-[120] w-[320px] max-w-[min(92vw,320px)] rounded-2xl border p-3 shadow-xl ${
              isLight
                ? 'border-slate-200 bg-white'
                : 'border-white/20 bg-zinc-950'
            } ${preferDropUp ? 'bottom-full mb-2' : 'top-full mt-2'}`}
          >
            <div
              className={`mb-2 text-[10px] font-black uppercase tracking-widest ${
                isLight ? 'text-slate-400' : 'text-zinc-400'
              }`}
            >
              Assign to
            </div>
            <div className="max-h-[280px] overflow-y-auto pr-1">
              <AssigneeChoiceList
                staffEmails={assignableEmails}
                client={client}
                selected={cleaned}
                onChange={onChange}
                tone={isLight ? 'light' : 'dark'}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                className={
                  isLight
                    ? 'rounded-xl bg-slate-100 px-3 py-2 text-xs font-black uppercase tracking-widest text-slate-600 hover:bg-slate-200'
                    : 'rounded-xl bg-zinc-800 px-3 py-2 text-xs font-black uppercase tracking-widest text-zinc-200 hover:bg-zinc-700'
                }
                onClick={() => onChange([])}
              >
                Clear
              </button>
              <button
                type="button"
                className="rounded-xl bg-[#fd7414] px-3 py-2 text-xs font-black uppercase tracking-widest text-white hover:brightness-95"
                onClick={() => setAssigneePickerOpenKey(null)}
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  const getTodoUrgencyStyles = (item) => getAdminTodoUrgencyStyles(item);

  const workspaceRouteClient = clientId
    ? (clients || []).find((cl) => String(cl.id) === String(clientId))
    : null;
  const workspaceClientAllowed =
    workspaceRouteClient &&
    teamMemberCanViewClient(workspaceRouteClient, user?.email);
  if (clientId && isRestrictedStaff && !workspaceClientAllowed) {
    return (
      <div className="space-y-8 animate-in fade-in duration-500">
        <div className="bg-white p-10 rounded-[32px] border border-slate-100 shadow-sm text-center">
          <h2 className="font-black text-xl text-slate-800 mb-2">
            No access to this client
          </h2>
          <p className="text-sm text-slate-500 font-medium mb-6">
            Ask an admin to add you under Workspace access on the client page, or open a
            client you&apos;re assigned to.
          </p>
          <button
            type="button"
            onClick={() => navigateToClientsList?.()}
            className="px-6 py-3 rounded-2xl bg-[#fd7414] text-white font-black text-sm uppercase tracking-widest"
          >
            Back to {dashboardTitle}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="bg-white p-4 sm:p-6 rounded-[32px] shadow-sm border border-slate-100 flex flex-col lg:flex-row justify-between items-center gap-6">
        <div className="flex flex-col gap-2 w-full lg:w-auto">
          <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-1">
            {sectionTitle}
          </div>
        {!isPrimarySection && (
        <div className="flex bg-slate-100 p-1 rounded-2xl w-full lg:w-auto overflow-x-auto no-scrollbar">
          {[
            { id: 'timesheets', label: 'Timesheets', icon: List },
            { id: 'time_spent', label: 'Time spent', icon: BarChart3 },
            ...(canBilling && !isRestrictedStaff
              ? [
                  {
                    id: 'billing',
                    label: 'Requests & Billing',
                    icon: ShoppingCart,
                  },
                ]
              : []),
            ...(isAdmin ? [{ id: 'payroll', label: 'Payroll', icon: DollarSign }] : []),
            ...(!isRestrictedStaff ? [{ id: 'tasks', label: 'Config', icon: Settings }] : []),
            ...(isAdmin ? [{ id: 'users', label: 'Users', icon: Users }] : []),
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setAdminTab(tab.id)}
              className={`flex-1 lg:flex-none px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all whitespace-nowrap ${
                adminTab === tab.id
                  ? 'bg-white shadow-md text-[#fd7414]'
                  : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              <tab.icon className="w-4 h-4" /> {tab.label}
            </button>
          ))}
        </div>
        )}
        </div>
      </div>

      {/* Payroll Tab (Wagepoint hours) */}
      {adminTab === 'payroll' && isAdmin && (
        <PayrollView
          timesheets={timesheets}
          policy={policy}
          updatePolicy={updatePolicy}
          canEditSettings={isAdmin}
        />
      )}

      {adminTab === 'time_spent' && (
        <TimeSpentAnalytics
          taskLogs={taskLogs}
          timesheets={timesheets}
          projects={projects}
          clients={clients}
          adminUsers={adminUsers}
          isRestrictedStaff={isRestrictedStaff}
          user={user}
        />
      )}

      {adminTab === 'sales' && hasSalesFunnelAccess && (
        <SalesFunnelPanel
          leads={salesLeads}
          deals={salesDeals}
          salesPipeline={salesPipeline}
          clients={clients}
          adminUsers={adminUsers}
          staffEmails={staffEmails}
          notifyTextMentions={notifyTextMentions}
          user={user}
          addDoc={addDoc}
          updateDoc={updateDoc}
          collection={collection}
          doc={doc}
          setDoc={setDoc}
          setDeleteConfirm={setDeleteConfirm}
          generateSalesCoach={generateSalesCoach}
          canComposeEmail={!isRestrictedStaff && (isAdmin || canBilling)}
        />
      )}

      {/* Timesheets Tab */}
      {adminTab === 'timesheets' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div className="relative">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2 mb-2 block">
                Search
              </label>
              <Search className="absolute left-4 bottom-4 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Employee Name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 p-3.5 pl-10 rounded-2xl outline-none focus:ring-2 focus:ring-[#fd7414]/50 transition-all font-bold text-sm"
              />
            </div>
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2 mb-2 block">
                Filter by Client
              </label>
              <select
                value={clientFilter}
                onChange={(e) => setClientFilter(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 p-3.5 rounded-2xl outline-none focus:ring-2 focus:ring-[#fd7414]/50 transition-all font-bold text-sm"
              >
                <option value="">All Clients</option>
                {visibleClients.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2 mb-2 block">
                Date Range
              </label>
              <select
                value={dateFilterType}
                onChange={(e) => setDateFilterType(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 p-3.5 rounded-2xl outline-none focus:ring-2 focus:ring-[#fd7414]/50 transition-all font-bold text-sm"
              >
                <option value="day">Today</option>
                <option value="week">Current Week</option>
                <option value="month">Current Month</option>
                <option value="custom">Custom Range...</option>
                <option value="all">All Time</option>
              </select>
            </div>
            {dateFilterType === 'custom' && (
              <div className="md:col-span-3 flex gap-4 bg-orange-50 p-4 rounded-2xl border border-orange-100 mt-2">
                <div className="flex-1">
                  <label className="text-[10px] font-black text-orange-600 uppercase tracking-widest ml-2 mb-1 block">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={customDateRange.start}
                    onChange={(e) =>
                      setCustomDateRange((prev) => ({
                        ...prev,
                        start: e.target.value,
                      }))
                    }
                    className="w-full bg-white border border-orange-200 p-3 rounded-xl text-sm font-bold outline-none focus:border-[#fd7414]"
                  />
                </div>
                <div className="flex-1">
                  <label className="text-[10px] font-black text-orange-600 uppercase tracking-widest ml-2 mb-1 block">
                    End Date
                  </label>
                  <input
                    type="date"
                    value={customDateRange.end}
                    onChange={(e) =>
                      setCustomDateRange((prev) => ({
                        ...prev,
                        end: e.target.value,
                      }))
                    }
                    className="w-full bg-white border border-orange-200 p-3 rounded-xl text-sm font-bold outline-none focus:border-[#fd7414]"
                  />
                </div>
              </div>
            )}
          </div>

          {isAdmin && activeShiftsNow.length > 0 && (
            <div className="rounded-[32px] border border-slate-200 bg-slate-50 p-5 space-y-3">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h5 className="text-sm font-black text-slate-700 uppercase tracking-widest">
                    Active shifts ({activeShiftsNow.length})
                  </h5>
                  <p className="text-xs text-slate-500 mt-1">
                    Users currently clocked in. Admins can stop their task and
                    clock them out here.
                  </p>
                </div>
              </div>
              <div className="space-y-2">
                {activeShiftsNow.map((shift) => {
                  const activeTask = getActiveTaskForShift(shift);
                  const loading = forceClockOutLoadingId === shift.id;
                  const hasDuplicate = shiftHasLiveDuplicate(shift);
                  return (
                    <div
                      key={shift.id}
                      className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-slate-200 bg-white p-4"
                    >
                      <div className="min-w-0">
                        <div className="font-black text-slate-800">
                          {shift.employeeName}
                        </div>
                        <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mt-1 flex flex-wrap gap-x-2 gap-y-1">
                          <span>
                            {shift.status === 'break' ? 'On break' : 'Clocked in'}{' '}
                            · {formatTime(getShiftDuration(shift))}
                          </span>
                          <span>
                            Since{' '}
                            {new Date(shift.clockInTime).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        {activeTask ? (
                          <div className="text-xs text-slate-600 mt-2">
                            Working:{' '}
                            <span className="font-bold text-slate-800">
                              {activeTask.clientName || '—'}
                            </span>
                            {' · '}
                            {activeTask.projectName || '—'}
                            {activeTask.shiftId !== shift.id && (
                              <span className="ml-2 text-[9px] font-black uppercase tracking-widest text-amber-700">
                                From another session
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="text-xs text-slate-400 mt-2 italic">
                            No active task
                          </div>
                        )}
                        {hasDuplicate && (
                          <div className="text-[10px] font-bold text-amber-700 mt-1">
                            This user has another active shift — one of them is
                            likely stale. Clocking out a stale shift will not
                            stop their current task.
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => handleAdminForceClockOut(shift)}
                        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        <LogOut className="w-4 h-4" aria-hidden />
                        {loading ? 'Clocking out…' : 'Clock out user'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-3 px-2">
            {!isRestrictedStaff && openAddTimeRecord ? (
              <button
                type="button"
                onClick={openAddTimeRecord}
                className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest bg-[#fd7414] text-white px-4 py-2 rounded-xl hover:brightness-95"
              >
                <Plus className="w-4 h-4" /> Add time record
              </button>
            ) : null}
            <button
              onClick={exportCSV}
              className="text-xs font-black uppercase text-[#fd7414] hover:underline flex items-center gap-1"
            >
              <FileDown className="w-4 h-4" /> Export CSV
            </button>
            <button
              onClick={exportPDF}
              className="text-xs font-black uppercase text-slate-600 hover:underline flex items-center gap-1"
            >
              <FileText className="w-4 h-4" /> Export PDF
            </button>
          </div>

          <div className="space-y-4">
            {filteredTimesheets.map((shift) => {
              const shiftTasks = getTasksForShift(taskLogs, shift.id);
              const storedWindow = getStoredShiftWindow(shift);
              const derivedWindow = getDerivedShiftWindow(shiftTasks);
              const displayWindow = derivedWindow || storedWindow;
              const isExpanded = expandedShifts[shift.id];
              const visibleTasks = clientFilter
                ? shiftTasks.filter(taskMatchesClientFilter)
                : shiftTasks;
              const outOfWindowCount = shiftTasks.filter((t) =>
                isTaskOutsideShiftWindow(t, shift),
              ).length;

              return (
                <div
                  key={shift.id}
                  className={`bg-white rounded-[32px] border ${
                    isExpanded
                      ? 'border-slate-300 shadow-md'
                      : 'border-slate-100 shadow-sm'
                  } overflow-hidden transition-all duration-300`}
                >
                  <div
                    className="p-4 sm:p-6 flex flex-col sm:flex-row justify-between items-center gap-4 bg-white cursor-pointer select-none"
                    onClick={() => toggleShiftAccordion(shift.id)}
                  >
                    <div className="flex items-center gap-4 w-full sm:w-auto">
                      <div className="p-2 text-slate-400 hover:text-[#fd7414] hover:bg-orange-50 rounded-full transition-colors hidden sm:block">
                        {isExpanded ? (
                          <ChevronUp className="w-5 h-5" />
                        ) : (
                          <ChevronDown className="w-5 h-5" />
                        )}
                      </div>
                      <div className="w-12 h-12 bg-slate-100 rounded-2xl flex items-center justify-center font-black text-slate-400 shrink-0">
                        {String(shift.employeeName || '?')[0]}
                      </div>
                      <div>
                        <h4 className="font-black text-lg">
                          {shift.employeeName}
                        </h4>
                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1 flex gap-2 flex-wrap">
                          <span>
                            {new Date(
                              displayWindow.start || shift.clockInTime,
                            ).toLocaleDateString()}
                          </span>
                          {displayWindow.start ? (
                            <span>
                              {new Date(displayWindow.start).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                                second: '2-digit',
                              })}
                              {' → '}
                              {new Date(displayWindow.end).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                                second: '2-digit',
                              })}
                              {derivedWindow ? ' (from tasks)' : ''}
                            </span>
                          ) : null}
                          <span className="text-[#fd7414]">
                            • {formatTime(getShiftDuration(shift))} Total
                          </span>
                          {outOfWindowCount > 0 && (
                            <span
                              className="bg-amber-100 text-amber-800 px-1.5 rounded text-[8px] flex items-center gap-1"
                              title="One or more tasks fall outside the stored shift clock-in/out window"
                            >
                              <AlertTriangle className="w-3 h-3" />
                              {outOfWindowCount} outside window
                            </span>
                          )}
                          {shift.isManual && (
                            <span className="bg-blue-100 text-blue-600 px-1.5 rounded text-[8px] flex items-center">
                              Manual
                            </span>
                          )}
                          {shift.autoStoppedReason === 'idle_timeout' && (
                            <span
                              className="bg-amber-100 text-amber-700 px-1.5 rounded text-[8px] flex items-center"
                              title="This shift was ended automatically after inactivity — the user may have forgotten to clock out. Review the recorded time."
                            >
                              Auto clock-out (idle)
                            </span>
                          )}
                          {(shift.status === 'active' || shift.status === 'break') && (
                            <span className="bg-emerald-100 text-emerald-700 px-1.5 rounded text-[8px] flex items-center">
                              {shift.status === 'break' ? 'On break' : 'Active now'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div
                      className="flex gap-2 w-full sm:w-auto justify-end"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => toggleShiftAccordion(shift.id)}
                        className="p-3 bg-slate-50 text-slate-500 rounded-xl hover:text-black transition-colors sm:hidden flex gap-2 items-center text-xs font-bold uppercase tracking-widest"
                      >
                        {isExpanded ? (
                          <>
                            <ChevronUp className="w-4 h-4" /> Close
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-4 h-4" /> Expand
                          </>
                        )}
                      </button>
                      {!isRestrictedStaff && (
                        <>
                      {isAdmin &&
                        (shift.status === 'active' || shift.status === 'break') && (
                        <button
                          type="button"
                          disabled={forceClockOutLoadingId === shift.id}
                          onClick={() => handleAdminForceClockOut(shift)}
                          className="px-3 py-2 rounded-xl bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 transition-colors text-[10px] font-black uppercase tracking-widest inline-flex items-center gap-1.5 disabled:opacity-50"
                          title="Stop active task and clock out this user"
                        >
                          <LogOut className="w-4 h-4" aria-hidden />
                          Clock out
                        </button>
                      )}
                      <button
                        onClick={() => startEditing('shift', shift)}
                        className="p-3 bg-slate-50 text-slate-500 rounded-xl hover:text-[#fd7414] transition-colors"
                        title="Edit shift times"
                      >
                        <Pencil className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() =>
                          setDeleteConfirm({
                            collection: 'timesheets',
                            id: shift.id,
                            title:
                              'this entire shift and its tasks',
                          })
                        }
                        className="p-3 bg-slate-50 text-slate-300 rounded-xl hover:text-red-500 transition-colors"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                        </>
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="bg-slate-50/50 p-6 pt-4 border-t border-slate-100 animate-in slide-in-from-top-4 duration-300">
                      <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center justify-between gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-2">
                          <List className="w-3 h-3" /> Recorded Tasks{' '}
                          {clientFilter && '(Filtered)'}
                        </span>
                        {!isRestrictedStaff && openAddTaskToShift ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openAddTaskToShift(shift);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-[10px] font-black uppercase tracking-widest text-[#fd7414] hover:border-[#fd7414]/40"
                          >
                            <Plus className="w-3.5 h-3.5" /> Add task
                          </button>
                        ) : null}
                      </div>
                      {visibleTasks.length === 0 ? (
                        <p className="text-xs italic text-slate-400 pb-2">
                          No relevant tasks found.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {visibleTasks.map((task) => {
                            const outside = isTaskOutsideShiftWindow(task, shift);
                            const outsideReason = outside
                              ? describeTaskOutsideWindow(task, shift)
                              : '';
                            return (
                            <div
                              key={task.id}
                              className={`bg-white p-5 rounded-2xl border shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 group ${
                                outside
                                  ? 'border-amber-300 bg-amber-50/40'
                                  : 'border-slate-100'
                              }`}
                            >
                              <div className="flex-1 text-left">
                                <div className="flex items-center gap-2 mb-2 flex-wrap">
                                  <span className="font-black text-sm text-slate-800">
                                    {task.clientName}
                                  </span>
                                  <span className="bg-slate-100 px-2 py-0.5 rounded-md text-[8px] font-black text-slate-500 uppercase tracking-tighter">
                                    {task.projectId
                                      ? `Proj: ${task.projectName}`
                                      : task.projectName}
                                  </span>
                                  {outside && (
                                    <span
                                      className="bg-amber-100 text-amber-900 px-2 py-0.5 rounded-md text-[8px] font-black uppercase tracking-tighter border border-amber-300 inline-flex items-center gap-1"
                                      title={outsideReason}
                                    >
                                      <AlertTriangle className="w-3 h-3" />
                                      Outside shift window — {outsideReason}
                                    </span>
                                  )}
                                </div>
                                <TaskLogSessionDetail
                                  task={task}
                                  clients={clients}
                                  getTodoStateForCycle={getTodoStateForCycle}
                                  getBillingPeriod={getBillingPeriod}
                                  todoCategoryKey={todoCategoryKey}
                                />
                                <div className="text-[10px] text-slate-400 font-bold flex items-center gap-2 mt-2">
                                  {new Date(
                                    task.clockInTime,
                                  ).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                    second: '2-digit',
                                  })}
                                  <ArrowRight className="w-3 h-3" />
                                  {task.clockOutTime
                                    ? new Date(
                                        task.clockOutTime,
                                      ).toLocaleTimeString([], {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                        second: '2-digit',
                                      })
                                    : 'Active Now'}
                                </div>
                              </div>
                              <div className="flex flex-col items-end gap-2 w-full sm:w-auto">
                                <div className="font-black text-lg text-[#fd7414] font-mono">
                                  {formatTime(getTaskDuration(task))}
                                </div>
                                {!isRestrictedStaff && (
                                <div className="flex gap-2">
                                  <button
                                    onClick={() => startEditing('task', task)}
                                    className="p-2 text-slate-400 hover:text-[#fd7414]"
                                    title="Edit task"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() =>
                                      setDeleteConfirm({
                                        collection: 'taskLogs',
                                        id: task.id,
                                        title: 'this task record',
                                      })
                                    }
                                    className="p-2 text-slate-200 hover:text-red-500"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                                )}
                              </div>
                            </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            {filteredTimesheets.length === 0 && (
              <div className="p-20 text-center text-slate-400 font-bold italic">
                No timesheets match your active filters.
              </div>
            )}
          </div>

          {filteredUnassignedTasks.length > 0 && (
            <div className="mt-8 rounded-[32px] border border-amber-200 bg-amber-50/40 p-6 space-y-4">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h5 className="text-sm font-black text-amber-900 uppercase tracking-widest inline-flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" />
                    Unassigned tasks ({filteredUnassignedTasks.length})
                  </h5>
                  <p className="text-xs text-amber-800/80 mt-1">
                    These task records have no resolvable parent shift (missing
                    or unknown shiftId). They still count for billing — reassign
                    them or run the shiftId backfill migration.
                  </p>
                </div>
              </div>
              <div className="space-y-3">
                {filteredUnassignedTasks.map((task) => (
                  <div
                    key={task.id}
                    className="bg-white p-5 rounded-2xl border border-amber-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4"
                  >
                    <div className="flex-1 text-left">
                      <div className="flex items-center gap-2 mb-2 flex-wrap">
                        <span className="font-black text-sm text-slate-800">
                          {task.employeeName || 'Unknown employee'}
                        </span>
                        <span className="font-black text-sm text-slate-600">
                          {task.clientName || 'No client'}
                        </span>
                        <span className="bg-slate-100 px-2 py-0.5 rounded-md text-[8px] font-black text-slate-500 uppercase tracking-tighter">
                          {task.projectId
                            ? `Proj: ${task.projectName}`
                            : task.projectName || '—'}
                        </span>
                        <span className="bg-amber-100 text-amber-900 px-2 py-0.5 rounded-md text-[8px] font-black uppercase tracking-tighter border border-amber-300">
                          shiftId: {task.shiftId || 'UNRESOLVED'}
                        </span>
                      </div>
                      <TaskLogSessionDetail
                        task={task}
                        clients={clients}
                        getTodoStateForCycle={getTodoStateForCycle}
                        getBillingPeriod={getBillingPeriod}
                        todoCategoryKey={todoCategoryKey}
                      />
                      <div className="text-[10px] text-slate-400 font-bold flex items-center gap-2 mt-2">
                        {new Date(task.clockInTime).toLocaleString()}
                        <ArrowRight className="w-3 h-3" />
                        {task.clockOutTime
                          ? new Date(task.clockOutTime).toLocaleString()
                          : 'Active Now'}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2 w-full sm:w-auto">
                      <div className="font-black text-lg text-[#fd7414] font-mono">
                        {formatTime(getTaskDuration(task))}
                      </div>
                      {!isRestrictedStaff && (
                        <div className="flex gap-2">
                          <button
                            onClick={() => startEditing('task', task)}
                            className="p-2 text-slate-400 hover:text-[#fd7414]"
                            title="Edit task"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() =>
                              setDeleteConfirm({
                                collection: 'taskLogs',
                                id: task.id,
                                title: 'this task record',
                              })
                            }
                            className="p-2 text-slate-200 hover:text-red-500"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Global Tasks Tab */}
      {adminTab === 'tasks_global' && (
        <div className="space-y-6">
          {/* User-scoped tasks (not tied to a client / cycle) */}
          <div className="bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h4 className="font-black text-xl text-slate-900">Your Tasks</h4>
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                {Array.isArray(userTodos) ? userTodos.length : 0}
              </span>
            </div>

            {(() => {
              const sorted = [...(userTodos || [])].sort((a, b) => {
                const ad = !!a?.done;
                const bd = !!b?.done;
                if (ad === bd) return 0;
                return ad ? 1 : -1; // undone first
              });

              if (sorted.length === 0) {
                return (
                  <p className="text-sm italic text-slate-400">
                    No personal tasks yet.
                  </p>
                );
              }

              return (
                <div className="space-y-2">
                  {sorted.map((t) => (
                    <label
                      key={t.id}
                      className={`flex items-start gap-2 p-3 rounded-2xl border border-slate-100 bg-slate-50/50 cursor-pointer ${
                        t.done ? 'opacity-70' : ''
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={!!t.done}
                        disabled={userTodoSaving || !updateUserTodos}
                        onChange={async () => {
                          if (!updateUserTodos) return;
                          setUserTodoSaving(true);
                          try {
                            const next = (userTodos || []).map((x) =>
                              x.id === t.id
                                ? {
                                    ...x,
                                    done: !x.done,
                                    doneAt: !x.done ? Date.now() : null,
                                  }
                                : x,
                            );
                            await updateUserTodos(next);
                          } finally {
                            setUserTodoSaving(false);
                          }
                        }}
                        className="mt-1"
                      />
                      <div className="flex-1 min-w-0">
                        <div
                          className={`text-sm font-medium ${
                            t.done ? 'line-through text-slate-400' : 'text-slate-800'
                          }`}
                        >
                          {t.text || '(no text)'}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              );
            })()}

            <div className="flex flex-wrap gap-2 items-center pt-2 border-t border-slate-100">
              <input
                type="text"
                value={userTodoDraft}
                onChange={(e) => setUserTodoDraft(e.target.value)}
                placeholder="Add a personal task..."
                className="flex-1 bg-slate-50 border border-slate-200 p-3 rounded-3xl font-bold outline-none placeholder:text-slate-300"
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return;
                  e.preventDefault();
                  (async () => {
                    if (!updateUserTodos) return;
                    const text = String(userTodoDraft || '').trim();
                    if (!text) return;
                    setUserTodoSaving(true);
                    try {
                      const nid = `user_todo_${Date.now()}_${Math.random()
                        .toString(36)
                        .slice(2)}`;
                      const next = [
                        ...(userTodos || []),
                        {
                          id: nid,
                          text,
                          done: false,
                          doneAt: null,
                          createdAt: Date.now(),
                        },
                      ];
                      await updateUserTodos(next);
                      setUserTodoDraft('');
                    } finally {
                      setUserTodoSaving(false);
                    }
                  })();
                }}
              />
              <button
                type="button"
                disabled={userTodoSaving || !String(userTodoDraft || '').trim() || !updateUserTodos}
                onClick={async () => {
                  if (!updateUserTodos) return;
                  const text = String(userTodoDraft || '').trim();
                  if (!text) return;
                  setUserTodoSaving(true);
                  try {
                    const nid = `user_todo_${Date.now()}_${Math.random()
                      .toString(36)
                      .slice(2)}`;
                    const next = [
                      ...(userTodos || []),
                      {
                        id: nid,
                        text,
                        done: false,
                        doneAt: null,
                        createdAt: Date.now(),
                      },
                    ];
                    await updateUserTodos(next);
                    setUserTodoDraft('');
                  } finally {
                    setUserTodoSaving(false);
                  }
                }}
                className="bg-black text-white px-10 py-5 rounded-3xl font-black shadow-2xl active:scale-95 transition-all disabled:opacity-40"
              >
                Add
              </button>
            </div>
          </div>

          <div className="bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2 mb-2 block">
                Client
              </label>
              <select
                value={taskClientFilter}
                onChange={(e) => setTaskClientFilter(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 p-3.5 rounded-2xl outline-none focus:ring-2 focus:ring-[#fd7414]/50 transition-all font-bold text-sm"
              >
                <option value="all">All Clients</option>
                {clientsActiveForWork.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2 mb-2 block">
                Category
              </label>
              <select
                value={taskCategoryFilter}
                onChange={(e) => setTaskCategoryFilter(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 p-3.5 rounded-2xl outline-none focus:ring-2 focus:ring-[#fd7414]/50 transition-all font-bold text-sm"
              >
                <option value="all">All Categories</option>
                {Array.from(new Set(globalTodoRows.map((r) => r.categoryLabel))).sort().map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2 mb-2 block">
                Assignee
              </label>
              <select
                value={taskAssigneeFilter}
                onChange={(e) => setTaskAssigneeFilter(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 p-3.5 rounded-2xl outline-none focus:ring-2 focus:ring-[#fd7414]/50 transition-all font-bold text-sm"
              >
                <option value="me">Assigned to me</option>
                <option value="all">All assignees</option>
                {assignableEmails.map((email) => (
                  <option key={email} value={email}>
                    {email}
                  </option>
                ))}
                {taskClientFilter !== 'all'
                  ? portalUserEmailsForClient(
                      clients.find((c) => c.id === taskClientFilter),
                    )
                      .filter((email) => !assignableEmails.includes(email))
                      .map((email) => (
                        <option key={`client-${email}`} value={email}>
                          {email}
                        </option>
                      ))
                  : null}
              </select>
            </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2 mb-2 block">
                Status
              </label>
              <select
                value={taskStatusFilter}
                onChange={(e) => setTaskStatusFilter(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 p-3.5 rounded-2xl outline-none focus:ring-2 focus:ring-[#fd7414]/50 transition-all font-bold text-sm"
              >
                <option value="open">Open</option>
                <option value="open_work">Open (workable)</option>
                <option value="awaiting_client">Awaiting client</option>
                <option value="awaiting_staff">Awaiting staff</option>
                <option value="pending_approval">Any awaiting approval</option>
                <option value="revisions">Revisions requested</option>
                <option value="completed">Completed</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2 mb-2 block">
                Due
              </label>
              <select
                value={taskDueFilter}
                onChange={(e) => setTaskDueFilter(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 p-3.5 rounded-2xl outline-none focus:ring-2 focus:ring-[#fd7414]/50 transition-all font-bold text-sm"
              >
                <option value="next7">Next 7 days</option>
                <option value="next14">Next 14 days</option>
                <option value="next30">Next 30 days</option>
                <option value="all_future">All future</option>
              </select>
            </div>
            </div>
          </div>

          <div className="bg-white rounded-[32px] border border-slate-100 shadow-sm p-6 space-y-3">
            {(() => {
              const filtered = globalTodoRows.filter((row) => {
                if (taskClientFilter !== 'all' && row.clientId !== taskClientFilter) {
                  return false;
                }
                if (taskCategoryFilter !== 'all' && row.categoryLabel !== taskCategoryFilter) {
                  return false;
                }
                const assigneeSpecific =
                  taskAssigneeFilter !== 'all' && taskAssigneeFilter !== 'me'
                    ? taskAssigneeFilter
                    : '';
                return globalAdminTaskRowMatchesFilters(
                  row,
                  taskStatusFilter,
                  taskDueFilter,
                  taskAssigneeFilter,
                  assigneeSpecific,
                  user?.email,
                );
              });

              filtered.sort((a, b) => {
                if (isRestrictedStaff) {
                  const me = String(user?.email || '').trim().toLowerCase();
                  const aMine = normalizeTodoAssignees(a.item).includes(me);
                  const bMine = normalizeTodoAssignees(b.item).includes(me);
                  if (aMine !== bMine) return aMine ? -1 : 1;
                }
                const ad = Number(a.item?.dueDate || 0);
                const bd = Number(b.item?.dueDate || 0);
                if (ad && bd) return ad - bd;
                if (ad && !bd) return -1;
                if (!ad && bd) return 1;
                return String(a.clientName).localeCompare(String(b.clientName));
              });

              if (filtered.length === 0) {
                return (
                  <div className="p-8 text-center text-slate-400 font-bold italic">
                    No tasks match these filters.
                  </div>
                );
              }

              return filtered
                .filter((row) => row?.item?.id != null && row.item.id !== '')
                .map((row) => {
                const styles = getTodoUrgencyStyles(row.item);
                const assignees = normalizeTodoAssignees(row.item);
                const rowClient = clients.find((c) => c.id === row.clientId);
                const assigneeValue = Array.isArray(row.item?.assigneeEmails)
                  ? row.item.assigneeEmails
                      .map((e) => String(e || '').trim().toLowerCase())
                      .filter(Boolean)
                  : [];
                const subs = getSubtasks(row.item);
                const globalComposerMatch =
                  !!globalSubtaskComposer &&
                  String(globalSubtaskComposer.clientId) === String(row.clientId) &&
                  Number(globalSubtaskComposer.cycleStart) === Number(row.cycleStart) &&
                  String(globalSubtaskComposer.categoryKey) === String(row.categoryKey) &&
                  String(globalSubtaskComposer.parentId) === String(row.item.id);
                return (
                  <div
                    key={`${row.clientId}__${row.categoryKey}__${row.item.id}`}
                    className={`client-task-row flex flex-col gap-3 rounded-2xl p-3 sm:p-4 min-w-0 max-w-full overflow-hidden ${styles.rowClass}`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                      <input
                        type="checkbox"
                        checked={!!row.item.done}
                        onChange={async () => {
                          const client = clients.find((c) => c.id === row.clientId);
                          if (!client) {
                            window.alert('Client not found for this task. It may have been deleted.');
                            return;
                          }
                          await handleTodoCompleteClick(
                            client,
                            row.cycleStart,
                            row.categoryKey,
                            row.item,
                            row.catTodo,
                          );
                        }}
                        disabled={todoSaving}
                        className="w-4 h-4 mt-1 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className={`font-black text-sm break-words leading-snug ${styles.textClass}`}>
                          {safeDisplayForReact(row.item.text) || '(no text)'}
                          {subs.length > 0 && (
                            <span className={`ml-2 text-[9px] font-bold ${styles.metaClass}`}>
                              ({subs.filter((s) => !s.done).length}/{subs.length} sub-tasks)
                            </span>
                          )}
                          <span className="ml-2 inline-flex align-middle">
                            <TodoApprovalBadge item={row.item} />
                          </span>
                        </div>
                        <div className={`text-[10px] font-bold uppercase tracking-widest mt-1 ${styles.metaClass}`}>
                          <button
                            type="button"
                            onClick={() => navigateToClient?.(row.clientId)}
                            className="font-black text-[#fd7414] hover:underline mr-1"
                            title="Open client page"
                          >
                            {row.clientName}
                          </button>
                          <span className="text-slate-400">•</span>{' '}
                          {row.categoryLabel}
                          {row.item.dueDate
                            ? ` • Due ${new Date(row.item.dueDate).toLocaleDateString()}`
                            : ' • No due date'}
                        </div>
                        <div className={`text-[10px] font-bold ${styles.metaClass}`}>
                          Assigned: {assignees.join(', ') || 'Unassigned'}
                        </div>
                      </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto sm:ml-auto">
                      {isAdmin && rowClient && (
                        <>
                          {renderAssigneeMultiSelect({
                            openKey: `global_task__${row.clientId}__${row.categoryKey}__${row.item.id}`,
                            client: rowClient,
                            value: assigneeValue,
                            disabled: todoSaving || !updateClientTodo,
                            onChange: async (nextAssignees) => {
                              if (!updateClientTodo || !rowClient) return;
                              setTodoSaving(true);
                              try {
                                const items = row.catTodo.items || [];
                                const nextItems = items.map((i) =>
                                  i.id === row.item.id
                                    ? { ...i, assigneeEmails: nextAssignees }
                                    : i,
                                );
                                await updateClientTodo(
                                  rowClient,
                                  row.cycleStart,
                                  row.categoryKey,
                                  { ...row.catTodo, items: nextItems },
                                );
                              } finally {
                                setTodoSaving(false);
                                setAssigneePickerOpenKey(null);
                              }
                            },
                          })}
                          <button
                            type="button"
                            disabled={todoSaving || isCycleLocked(rowClient, row.cycleStart)}
                            onClick={() =>
                              openTodoEditOptionsModal(
                                rowClient,
                                row.cycleStart,
                                row.categoryKey,
                                row.item,
                              )
                            }
                            className="shrink-0 px-3 py-2 rounded-xl border border-slate-200 bg-white text-[10px] font-black uppercase tracking-widest text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                            title="Due date and recurrence"
                          >
                            Options
                          </button>
                          {canCurrentUserDecideStaffApproval(
                            row.item,
                            String(user?.email || '').trim().toLowerCase(),
                          ) ? (
                            <button
                              type="button"
                              disabled={todoSaving}
                              onClick={() =>
                                openTaskApprovalForItem(
                                  rowClient,
                                  row.cycleStart,
                                  row.categoryKey,
                                  row.item,
                                  'decide',
                                )
                              }
                              className="shrink-0 px-3 py-2 rounded-xl border border-violet-200 bg-violet-50 text-[10px] font-black uppercase tracking-widest text-violet-800 hover:bg-violet-100 disabled:opacity-40"
                            >
                              Review
                            </button>
                          ) : null}
                          {isTodoPendingApproval(row.item) ? (
                            <button
                              type="button"
                              disabled={
                                todoSaving ||
                                approvalResendBusy ===
                                  `${row.clientId}__${row.categoryKey}__${row.item.id}`
                              }
                              onClick={() =>
                                resendTodoApprovalEmail(
                                  rowClient,
                                  row.cycleStart,
                                  row.categoryKey,
                                  row.item,
                                )
                              }
                              className="shrink-0 px-3 py-2 rounded-xl border border-orange-200 bg-orange-50 text-[10px] font-black uppercase tracking-widest text-[#fd7414] hover:bg-orange-100 disabled:opacity-40"
                              title="Resend the approval notification email"
                            >
                              {approvalResendBusy ===
                              `${row.clientId}__${row.categoryKey}__${row.item.id}`
                                ? 'Resending…'
                                : 'Resend'}
                            </button>
                          ) : null}
                        </>
                      )}
                      {!row.item.done && (
                        <button
                          type="button"
                          onClick={() => {
                            const client = clients.find((cl) => cl.id === row.clientId);
                            if (!client) return;
                            const target = buildKioskBillingTargetFromTodoRow(
                              row,
                              client,
                              projects,
                              todoCategoryKey,
                              'General / Unclassified',
                            );
                            navigateToKioskWithTask(row.clientName, target);
                          }}
                          className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#fd7414] text-white text-xs font-black uppercase tracking-widest hover:bg-[#e66a12] transition-colors w-full sm:w-auto"
                          title="Start timer on kiosk with this client and billing target"
                        >
                          <Play className="w-4 h-4" aria-hidden />
                          Start
                        </button>
                      )}
                      </div>
                    </div>
                    {rowClient && (
                      <div className="min-w-0 w-full space-y-2">
                        {attachClientDriveFile ? (
                          <TodoItemAttachments
                            item={row.item}
                            client={rowClient}
                            cycleStart={row.cycleStart}
                            categoryKey={row.categoryKey}
                            disabled={
                              todoSaving ||
                              isCycleLocked(rowClient, row.cycleStart)
                            }
                            onAttachDriveFile={attachClientDriveFile}
                            onRemove={removeClientDocument}
                            compact
                          />
                        ) : null}
                        {updateClientTodo ? (
                          <TodoItemEmailAttachments
                            item={row.item}
                            client={rowClient}
                            compact
                            disabled={
                              todoSaving ||
                              isCycleLocked(rowClient, row.cycleStart)
                            }
                            onAttach={async (record) => {
                              const catTodo = row.catTodo || {
                                closed: false,
                                items: [],
                              };
                              const nextItems = (catTodo.items || [row.item]).map(
                                (i) =>
                                  i.id === row.item.id
                                    ? addEmailAttachmentToItem(i, record)
                                    : i,
                              );
                              await updateClientTodo(
                                rowClient,
                                row.cycleStart,
                                row.categoryKey,
                                { ...catTodo, items: nextItems },
                              );
                            }}
                            onRemove={async (attachmentId) => {
                              const catTodo = row.catTodo || {
                                closed: false,
                                items: [],
                              };
                              const nextItems = (catTodo.items || [row.item]).map(
                                (i) =>
                                  i.id === row.item.id
                                    ? removeEmailAttachmentFromItem(i, attachmentId)
                                    : i,
                              );
                              await updateClientTodo(
                                rowClient,
                                row.cycleStart,
                                row.categoryKey,
                                { ...catTodo, items: nextItems },
                              );
                            }}
                          />
                        ) : null}
                        <TaskNotesSection
                          item={row.item}
                          allItems={row.catTodo?.items || [row.item]}
                          onPersistItems={(nextItems) =>
                            updateClientTodo(rowClient, row.cycleStart, row.categoryKey, {
                              ...row.catTodo,
                              items: nextItems,
                            })
                          }
                          user={user}
                          staffEmails={assignableEmails}
                          adminUsers={adminUsers}
                          client={rowClient}
                          cycleStart={row.cycleStart}
                          categoryKey={row.categoryKey}
                          disabled={
                            todoSaving || isCycleLocked(rowClient, row.cycleStart)
                          }
                          compact
                        />
                      </div>
                    )}
                    {subs.length > 0 && (
                      <ul className="ml-2 border-l border-slate-300/60 pl-3 space-y-2 w-full min-w-0 max-w-full overflow-x-hidden">
                        {subs.map((sub) => {
                          const subStyles = getTodoUrgencyStyles(sub);
                          const subAssigneeVal = Array.isArray(sub.assigneeEmails)
                            ? sub.assigneeEmails
                                .map((e) => String(e || '').trim().toLowerCase())
                                .filter(Boolean)
                            : [];
                          return (
                            <li
                              key={sub.id}
                              className={`flex flex-col gap-2 rounded-xl px-2 py-2 min-w-0 max-w-full w-full overflow-hidden ${subStyles.rowClass}`}
                            >
                              <div className="flex items-start gap-2 w-full min-w-0">
                              <input
                                type="checkbox"
                                checked={!!sub.done}
                                onChange={async () => {
                                  if (!updateClientTodo || !rowClient) return;
                                  setTodoSaving(true);
                                  try {
                                    const items = row.catTodo.items || [];
                                    const next = items.map((i) =>
                                      i.id === row.item.id
                                        ? mapItemSubtasks(i, (s) =>
                                            s.id === sub.id
                                              ? {
                                                  ...s,
                                                  done: !s.done,
                                                  doneAt: !s.done ? Date.now() : null,
                                                }
                                              : s,
                                          )
                                        : i,
                                    );
                                    await updateClientTodo(
                                      rowClient,
                                      row.cycleStart,
                                      row.categoryKey,
                                      { ...row.catTodo, items: next },
                                    );
                                  } finally {
                                    setTodoSaving(false);
                                  }
                                }}
                                disabled={todoSaving}
                                className="w-4 h-4 shrink-0 mt-0.5"
                              />
                              <div className="flex-1 min-w-0">
                                <div className={`text-sm font-bold break-words [overflow-wrap:anywhere] leading-snug ${subStyles.textClass}`}>
                                  {safeDisplayForReact(sub.text) || '(sub-task)'}
                                </div>
                                {sub.dueDate && (
                                  <div className={`text-[10px] font-bold ${subStyles.metaClass}`}>
                                    Due {new Date(sub.dueDate).toLocaleDateString()}
                                  </div>
                                )}
                              </div>
                              </div>
                              {isAdmin && rowClient && (
                                <div className="flex flex-wrap gap-2 w-full min-w-0 pl-6">
                                  {renderAssigneeMultiSelect({
                                    openKey: `global_sub__${row.clientId}__${row.categoryKey}__${row.item.id}__${sub.id}`,
                                    client: rowClient,
                                    value: subAssigneeVal,
                                    className: 'w-full min-w-0 sm:w-auto',
                                    disabled: todoSaving || !updateClientTodo,
                                    onChange: async (nextAssignees) => {
                                      if (!updateClientTodo || !rowClient) return;
                                      setTodoSaving(true);
                                      try {
                                        const items = row.catTodo.items || [];
                                        const nextItems = items.map((i) =>
                                          i.id === row.item.id
                                            ? mapItemSubtasks(i, (s) =>
                                                s.id === sub.id
                                                  ? { ...s, assigneeEmails: nextAssignees }
                                                  : s,
                                              )
                                            : i,
                                        );
                                        await updateClientTodo(
                                          rowClient,
                                          row.cycleStart,
                                          row.categoryKey,
                                          { ...row.catTodo, items: nextItems },
                                        );
                                      } finally {
                                        setTodoSaving(false);
                                        setAssigneePickerOpenKey(null);
                                      }
                                    },
                                  })}
                                  <button
                                    type="button"
                                    disabled={todoSaving || isCycleLocked(rowClient, row.cycleStart)}
                                    onClick={() =>
                                      openTodoEditOptionsModal(
                                        rowClient,
                                        row.cycleStart,
                                        row.categoryKey,
                                        row.item,
                                        sub,
                                      )
                                    }
                                    className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-[9px] font-black uppercase tracking-widest text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                                    title="Sub-task due date"
                                  >
                                    Due
                                  </button>
                                  <button
                                    type="button"
                                    disabled={todoSaving || isCycleLocked(rowClient, row.cycleStart)}
                                    onClick={async () => {
                                      if (!updateClientTodo || !rowClient) return;
                                      if (!window.confirm('Remove this sub-task?')) return;
                                      setTodoSaving(true);
                                      try {
                                        const items = row.catTodo.items || [];
                                        const next = removeSubtaskFromItems(
                                          items,
                                          row.item.id,
                                          sub.id,
                                        );
                                        await updateClientTodo(
                                          rowClient,
                                          row.cycleStart,
                                          row.categoryKey,
                                          { ...row.catTodo, items: next },
                                        );
                                      } finally {
                                        setTodoSaving(false);
                                      }
                                    }}
                                    className="p-1.5 text-slate-400 hover:text-red-600"
                                    title="Delete sub-task"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                    {isAdmin && rowClient && (
                      <div className="pl-2 pt-1 w-full">
                        {!globalComposerMatch ? (
                          <button
                            type="button"
                            disabled={todoSaving || isCycleLocked(rowClient, row.cycleStart)}
                            onClick={() => {
                              setGlobalSubtaskComposer({
                                clientId: row.clientId,
                                cycleStart: row.cycleStart,
                                categoryKey: row.categoryKey,
                                parentId: row.item.id,
                              });
                              setGlobalSubtaskText('');
                              setGlobalSubtaskDue('');
                              setGlobalSubtaskAssignees([]);
                            }}
                            className="text-[10px] font-black uppercase tracking-widest text-[#fd7414] hover:underline disabled:opacity-40"
                          >
                            + Add sub-task
                          </button>
                        ) : (
                          <div className="flex flex-col sm:flex-row flex-wrap gap-2 items-start sm:items-end bg-white/60 rounded-xl p-3 border border-slate-200">
                            <input
                              type="text"
                              value={globalSubtaskText}
                              onChange={(e) => setGlobalSubtaskText(e.target.value)}
                              placeholder="Sub-task description"
                              className="flex-1 min-w-[160px] bg-white border border-slate-200 rounded-lg px-2 py-2 text-sm"
                            />
                            <input
                              type="date"
                              value={globalSubtaskDue}
                              max={row.item.dueDate ? asDateInput(row.item.dueDate) : undefined}
                              onChange={(e) => setGlobalSubtaskDue(e.target.value)}
                              className="bg-white border border-slate-200 rounded-lg px-2 py-2 text-sm"
                            />
                            {renderAssigneeMultiSelect({
                              openKey: `global_sub_add__${row.clientId}__${row.categoryKey}__${row.item.id}`,
                              client: rowClient,
                              value: globalSubtaskAssignees,
                              disabled: todoSaving,
                              onChange: (next) => setGlobalSubtaskAssignees(next),
                            })}
                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={todoSaving}
                                onClick={() => {
                                  setGlobalSubtaskComposer(null);
                                  setGlobalSubtaskText('');
                                  setGlobalSubtaskDue('');
                                  setGlobalSubtaskAssignees([]);
                                }}
                                className="px-3 py-2 rounded-lg text-xs font-bold text-slate-600 bg-slate-100"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={todoSaving || !globalSubtaskText.trim()}
                                onClick={async () => {
                                  if (!updateClientTodo || !rowClient || !globalSubtaskText.trim()) return;
                                  const rawDue = parseDateInputToMs(globalSubtaskDue);
                                  const dueDate = clampSubtaskDueToParent(row.item, rawDue);
                                  if (
                                    parentDueCapMs(row.item) &&
                                    rawDue &&
                                    rawDue > parentDueCapMs(row.item)
                                  ) {
                                    window.alert(
                                      'Sub-task due cannot be after the primary task due date.',
                                    );
                                    return;
                                  }
                                  const sub = newSubtaskTemplate({
                                    text: globalSubtaskText.trim(),
                                    dueDate,
                                    assigneeEmails: globalSubtaskAssignees,
                                  });
                                  setTodoSaving(true);
                                  try {
                                    const items = row.catTodo.items || [];
                                    const next = addSubtaskToItems(items, row.item.id, sub);
                                    await updateClientTodo(
                                      rowClient,
                                      row.cycleStart,
                                      row.categoryKey,
                                      { ...row.catTodo, items: next },
                                    );
                                    setGlobalSubtaskComposer(null);
                                    setGlobalSubtaskText('');
                                    setGlobalSubtaskDue('');
                                    setGlobalSubtaskAssignees([]);
                                  } finally {
                                    setTodoSaving(false);
                                  }
                                }}
                                className="px-3 py-2 rounded-lg text-xs font-black uppercase tracking-widest bg-[#fd7414] text-white disabled:opacity-40"
                              >
                                Save sub-task
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              });
            })()}
          </div>
        </div>
      )}

      {/* Clients Tab */}
      {adminTab === 'clients' && (
        <div className="space-y-6">
          {isAdmin && !clientId && duplicatePortalEmails.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-[28px] p-6 space-y-3">
              <h3 className="font-black text-amber-900 text-lg">
                Portal emails shared across clients
              </h3>
              <p className="text-sm text-amber-800 font-medium">
                Each email can only access one client. Remove the address from all but one client, then invite from that client’s profile.
              </p>
              <ul className="space-y-2 text-sm text-amber-950">
                {duplicatePortalEmails.map((row) => (
                  <li key={row.email} className="font-bold">
                    {row.email}
                    <span className="font-medium text-amber-800">
                      {' '}
                      → {row.clients.map((c) => c.name).join(', ')}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {clientId && (
            <div className="flex flex-wrap items-center gap-3 justify-between w-full min-w-0">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  onClick={() => navigateToClientsList?.()}
                  className="px-4 py-2 rounded-2xl font-black text-slate-600 bg-white border border-slate-100 shadow-sm hover:bg-slate-50 transition-colors flex items-center gap-2 shrink-0"
                  title="Back to Clients"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Back to Clients
                </button>
                <div className="text-xs font-black text-slate-400 uppercase tracking-widest shrink-0">
                  Client details
                </div>
              </div>
              {workspaceRouteClient && (
                <div className="flex items-center gap-2 min-w-0 max-w-full">
                  {workspaceRouteClient.logoUrl ? (
                    <img
                      src={workspaceRouteClient.logoUrl}
                      alt=""
                      className="h-9 w-9 rounded-xl object-cover border border-slate-200 shrink-0 bg-white"
                    />
                  ) : null}
                  <span className="font-black text-slate-800 truncate text-sm sm:text-base max-w-[min(100%,280px)]">
                    {workspaceRouteClient.name}
                  </span>
                </div>
              )}
            </div>
          )}

          {!clientId && !isRestrictedStaff && (
            <div className="bg-white p-4 sm:p-8 rounded-2xl sm:rounded-[40px] border border-slate-100 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-black text-xl mb-1">Add Client Account</h3>
                <p className="text-[12px] font-bold text-slate-400">
                  Enter details in a popup before submitting.
                </p>
              </div>
              <button
                onClick={() => {
                  setAddClientValues({
                    name: '',
                    status: 'active',
                    hourlyRate: '100',
                    billingDay: '1',
                    clientStartDate: '',
                    clientEmails: '',
                  });
                  setAddClientModalOpen(true);
                }}
                className="w-full sm:w-auto bg-[#fd7414] text-white px-8 sm:px-10 py-4 rounded-3xl font-black shadow-lg active:scale-95 transition-all touch-target"
              >
                Add a Client
              </button>
            </div>
          )}

          {addClientModalOpen && (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 z-[120] animate-in fade-in safe-pb">
              <div className="bg-white rounded-t-3xl sm:rounded-[32px] w-full max-w-xl shadow-2xl mobile-safe-dialog">
                <div className="shrink-0 p-4 sm:p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                  <div>
                    <h3 className="font-black text-xl sm:text-2xl text-slate-900">
                      Add a Client
                    </h3>
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                      Create the client profile
                    </p>
                  </div>
                  <button
                    onClick={() => setAddClientModalOpen(false)}
                    className="touch-target p-2 bg-white rounded-full hover:bg-slate-100 border border-slate-200"
                    title="Close"
                  >
                    <X className="w-5 h-5 text-slate-500" />
                  </button>
                </div>

                <div className="mobile-safe-dialog-body p-4 sm:p-6 space-y-5">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase ml-1">
                      Client Name
                    </label>
                    <input
                      type="text"
                      value={addClientValues.name}
                      onChange={(e) =>
                        setAddClientValues((prev) => ({
                          ...prev,
                          name: e.target.value,
                        }))
                      }
                      placeholder="e.g. Ignite Media"
                      className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-[#fd7414]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase ml-1">
                        Status
                      </label>
                      <select
                        value={addClientValues.status}
                        onChange={(e) =>
                          setAddClientValues((prev) => ({
                            ...prev,
                            status: e.target.value,
                          }))
                        }
                        className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-[#fd7414]"
                      >
                        <option value="active">Active</option>
                        <option value="paused">Paused</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase ml-1">
                        Billing Day
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={addClientValues.billingDay}
                        onChange={(e) =>
                          setAddClientValues((prev) => ({
                            ...prev,
                            billingDay: e.target.value,
                          }))
                        }
                        className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-[#fd7414]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase ml-1">
                        Hourly Rate
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={addClientValues.hourlyRate}
                        onChange={(e) =>
                          setAddClientValues((prev) => ({
                            ...prev,
                            hourlyRate: e.target.value,
                          }))
                        }
                        className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-[#fd7414]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase ml-1">
                        Client Start Date (optional)
                      </label>
                      <input
                        type="date"
                        value={addClientValues.clientStartDate}
                        onChange={(e) =>
                          setAddClientValues((prev) => ({
                            ...prev,
                            clientStartDate: e.target.value,
                          }))
                        }
                        className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-[#fd7414]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase ml-1">
                      Client Emails (optional, comma-separated)
                    </label>
                    <textarea
                      value={addClientValues.clientEmails}
                      onChange={(e) =>
                        setAddClientValues((prev) => ({
                          ...prev,
                          clientEmails: e.target.value,
                        }))
                      }
                      placeholder="name@company.com, billing@company.com"
                      className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-[#fd7414] min-h-[90px]"
                    />
                  </div>

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      onClick={() => setAddClientModalOpen(false)}
                      className="px-5 py-3 rounded-2xl font-black text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      disabled={addClientSaving}
                      onClick={async () => {
                        if (addClientSaving) return;
                        const name = (addClientValues.name || '').trim();
                        if (!name) return;

                        const billingDay = Number(addClientValues.billingDay) || 1;
                        const hourlyRate = Number(addClientValues.hourlyRate) || 0;
                        const status = addClientValues.status || 'active';

                        const startDateStr = (addClientValues.clientStartDate || '').trim();
                        const clientStartDate = startDateStr
                          ? (() => {
                              const [y, m, d] = startDateStr
                                .split('-')
                                .map(Number);
                              // Store as ms at local noon so it doesn't drift.
                              return new Date(y, m - 1, d, 12, 0, 0, 0).getTime();
                            })()
                          : null;

                        const clientEmails = (addClientValues.clientEmails || '')
                          .split(/[,\n;]/g)
                          .map((s) => s.trim().toLowerCase())
                          .filter(Boolean);

                        const emailCheck = validatePortalEmailsExclusive(
                          clients,
                          clientEmails,
                        );
                        if (!emailCheck.ok) {
                          window.alert(emailCheck.message);
                          return;
                        }

                        setAddClientSaving(true);
                        try {
                          await addDoc(collection('clients'), {
                            name,
                            status,
                            hourlyRate,
                            billingDay,
                            retainers: {},
                            retainerUnits: {},
                            clientEmails: emailCheck.emails,
                            clientStartDate,
                          });
                          setAddClientModalOpen(false);
                        } catch (err) {
                          console.error('Create client failed:', err);
                          window.alert(
                            'Could not create client. You may need admin or billing access.\n\n' +
                              (err?.message || String(err)),
                          );
                        } finally {
                          setAddClientSaving(false);
                        }
                      }}
                      className="bg-black text-white px-10 py-3 rounded-2xl font-black shadow-lg active:scale-95 transition-all disabled:opacity-50"
                    >
                      {addClientSaving ? 'Saving…' : 'Submit'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {!clientId && (
            <div className="bg-white p-4 rounded-[32px] border border-slate-100 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex bg-slate-100 p-1 rounded-2xl w-full sm:w-auto flex-wrap">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'active', label: 'Active' },
                  { id: 'inactive', label: 'Inactive' },
                  { id: 'archived', label: 'Archived' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => setClientStatusFilter(opt.id)}
                    className={`flex-1 sm:flex-none px-3 sm:px-6 py-2.5 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap touch-target ${
                      clientStatusFilter === opt.id
                        ? 'bg-white shadow-md text-[#fd7414]'
                        : 'text-slate-400 hover:text-slate-600'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {!clientId && (
                <>
                  <input
                    type="text"
                    value={clientSearchQuery}
                    onChange={(e) => setClientSearchQuery(e.target.value)}
                    className="flex-1 bg-slate-50 border-slate-200 border px-4 py-3 rounded-2xl font-bold outline-none placeholder:text-slate-300"
                    placeholder="Search clients (name or email)…"
                  />

                  {clientSearchQuery.trim() !== '' && (
                    <button
                      onClick={() => setClientSearchQuery('')}
                      className="px-4 py-3 rounded-2xl font-black text-slate-500 bg-slate-100 hover:bg-slate-200 transition-colors"
                      title="Clear search"
                    >
                      Clear
                    </button>
                  )}
                </>
              )}
            </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6">
            {visibleClients
              .filter(
                (c) => !clientId || String(c.id) === String(clientId),
              )
              .filter((c) => {
                if (clientStatusFilter === 'active') return c.status !== 'paused';
                if (clientStatusFilter === 'inactive') return c.status === 'paused';
                if (clientStatusFilter === 'archived') return !!c.archived;
                return true;
              })
              .filter((c) => {
                if (clientId) return true;
                const q = clientSearchQuery.trim().toLowerCase();
                if (!q) return true;
                const name = String(c?.name || '').toLowerCase();
                const emails = Array.isArray(c?.clientEmails) ? c.clientEmails : [];
                const emailMatch = emails.some((e) =>
                  String(e || '').toLowerCase().includes(q),
                );
                return name.includes(q) || emailMatch;
              })
              .filter((c) => {
                // Always allow opening a deep-linked archived client page.
                if (clientId && String(c.id) === String(clientId)) return true;
                // Archived tab shows only archived; other tabs hide archived.
                if (clientStatusFilter === 'archived') return !!c.archived;
                return !c.archived;
              })
              .map((c) => {
              const isClientPage = !!clientId;
              const showClientSummary =
                !isClientPage || clientDetailSubTab === 'summary';
              const showClientEmails =
                isClientPage && clientDetailSubTab === 'emails';
              const showClientMessages =
                isClientPage && clientDetailSubTab === 'messages';
              const showClientApprovals =
                isClientPage && clientDetailSubTab === 'approvals';
              const showClientFiles =
                isClientPage && clientDetailSubTab === 'files';
              const showClientTasks =
                !isClientPage || clientDetailSubTab === 'tasks';
              const showClientProjectsTab =
                !isClientPage || clientDetailSubTab === 'custom_projects';
              const showClientTimesheets =
                !isClientPage || clientDetailSubTab === 'timesheets';
              const showClientCycleActivity =
                !isClientPage || clientDetailSubTab === 'cycle_activity';
              const showClientAnalytics =
                isClientPage && clientDetailSubTab === 'analytics';
              const showClientCompany =
                isClientPage && clientDetailSubTab === 'company';
              const offset = clientCycleOffsets[c.id] ?? 0;
              const minCycleOffset = (() => {
                if (!c.clientStartDate) return -1e9;
                let o = 0;
                for (let i = 0; i < 1200; i++) {
                  const p = getBillingPeriod(c.billingDay || 1, o - 1);
                  if (p.end < c.clientStartDate) return o;
                  o--;
                }
                return o;
              })();
              const effectiveOffset = Math.max(offset, minCycleOffset);
              const period = getBillingPeriod(c.billingDay || 1, effectiveOffset);
              const mStart = period.start;
              const mEnd = period.end;
              const _isExpanded = isClientPage ? true : expandedClients[c.id];

              // clientId matching is rename-safe; legacy rows match by name.
              const rowIsForClient = (row) =>
                row.clientId ? row.clientId === c.id : row.clientName === c.name;
              const periodTasks = taskLogs.filter((t) => {
                if (!rowIsForClient(t) || t.projectId) return false;
                const startedThisCycle =
                  t.clockInTime >= mStart && t.clockInTime <= mEnd;
                const completedThisCycle =
                  t.status === 'completed' &&
                  t.clockOutTime &&
                  t.clockOutTime >= mStart &&
                  t.clockOutTime <= mEnd;
                return startedThisCycle || completedThisCycle;
              });
              const periodExps = expenses.filter(
                (e) =>
                  rowIsForClient(e) &&
                  e.date >= mStart &&
                  e.date <= mEnd &&
                  !e.projectId,
              );
              const periodProjectTasks = taskLogs.filter((t) => {
                if (!rowIsForClient(t) || !t.projectId) return false;
                const startedThisCycle =
                  t.clockInTime >= mStart && t.clockInTime <= mEnd;
                const completedThisCycle =
                  t.status === 'completed' &&
                  t.clockOutTime &&
                  t.clockOutTime >= mStart &&
                  t.clockOutTime <= mEnd;
                return startedThisCycle || completedThisCycle;
              });
              const periodProjectExps = expenses.filter(
                (e) =>
                  rowIsForClient(e) &&
                  e.projectId &&
                  e.date >= mStart &&
                  e.date <= mEnd,
              );
              const stats = getGlobalRetainerStats(
                c,
                mStart,
                mEnd,
                {
                  taskLogs,
                  expenses,
                  addons,
                  getTaskDuration,
                },
              );
              const clientProjects = (projects || []).filter(
                (p) => p.clientId === c.id,
              );

              return (
                <div
                  key={c.id}
                  className={`bg-white rounded-3xl border border-slate-100 shadow-sm flex flex-col ${
                    isClientPage ? 'admin-client-shell overflow-visible' : 'overflow-hidden'
                  }`}
                >
                  <div
                    className={`p-4 sm:p-6 border-b border-slate-50 flex flex-col sm:flex-row justify-between items-start gap-4 bg-slate-50/50 transition-colors ${
                      isClientPage ? 'cursor-default' : 'hover:bg-slate-50 cursor-pointer'
                    }`}
                    role={isClientPage ? undefined : 'button'}
                    tabIndex={isClientPage ? undefined : 0}
                    title={isClientPage ? undefined : 'Open client page'}
                    onClick={isClientPage ? undefined : () => navigateToClient?.(c.id)}
                    onKeyDown={
                      isClientPage
                        ? undefined
                        : (e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              navigateToClient?.(c.id);
                            }
                          }
                    }
                  >
                    <div className="min-w-0 w-full max-w-full overflow-hidden">
                      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 sm:gap-3 w-full max-w-full">
                        {c.logoUrl ? (
                          <img
                            src={c.logoUrl}
                            alt=""
                            className="h-10 w-10 sm:h-11 sm:w-11 rounded-xl object-cover border border-slate-200 shrink-0 bg-white"
                          />
                        ) : (
                          <span className="h-10 w-10 sm:h-11 sm:w-11 rounded-xl bg-slate-100 border border-slate-200 shrink-0" aria-hidden />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 min-w-0">
                            <h4
                              className={`font-black text-lg sm:text-xl truncate min-w-0 ${
                                c.status === 'paused'
                                  ? 'text-slate-400'
                                  : 'text-slate-800'
                              }`}
                            >
                              {c.name}
                            </h4>
                            {c.status === 'paused' && (
                              <span className="shrink-0 bg-slate-200 text-slate-500 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest">
                                Paused
                              </span>
                            )}
                          </div>
                        </div>
                        {!isClientPage ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigateToClient?.(c.id);
                            }}
                            className="shrink-0 px-3 py-2 text-white bg-[#fd7414] rounded-2xl hover:bg-[#e66a12] transition-colors font-black inline-flex items-center gap-1.5 shadow-sm max-w-full"
                            title="Open client page"
                          >
                            Open
                            <ArrowRight className="w-4 h-4 shrink-0" />
                          </button>
                        ) : (
                          <span className="w-0" aria-hidden />
                        )}
                      </div>
                      <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">
                        {!isRestrictedStaff && (
                          <>
                            Rate: ${c.hourlyRate || 0}/hr{' '}
                            <span className="mx-1">•</span>{' '}
                          </>
                        )}
                        Renews on the {getOrdinalSuffix(c.billingDay || 1)}
                        {!isClientPage && !clientHasEnabledRetainers(c) && (
                          <>
                            <span className="mx-1">•</span>
                            <span className="text-amber-700/90 normal-case tracking-normal font-bold">
                              No active retainer hours
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <div
                      className="flex flex-wrap gap-1 w-full sm:w-auto justify-end shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={isRestrictedStaff}
                        onClick={() => {
                          setManualTaskValues({
                            clientName: c.name,
                            billingTarget: '',
                            date: '',
                            hours: '',
                            minutes: '',
                            notes: '',
                            employeeName:
                              user?.displayName || user?.email || '',
                            parsedExpense: 0,
                          });
                          setManualTaskModal(true);
                        }}
                        className={`p-2 text-white bg-slate-800 rounded-xl transition-colors shadow-sm flex items-center justify-center ${
                          isRestrictedStaff
                            ? 'opacity-40 cursor-not-allowed'
                            : 'hover:bg-black'
                        }`}
                        title={
                          isRestrictedStaff ? 'Admin only' : 'Log a task for this client'
                        }
                      >
                        <History className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        disabled={isRestrictedStaff}
                        onClick={() => {
                          setProjectModal({ ...c, lockClient: true });
                          setProjectValues({
                            clientId: c.id,
                            clientName: c.name,
                            title: '',
                            description: '',
                            estimatedBudget: '',
                            estimatedHours: '',
                          });
                        }}
                        className={`p-2 text-slate-700 bg-slate-100 rounded-xl transition-colors ${
                          isRestrictedStaff
                            ? 'opacity-40 cursor-not-allowed'
                            : 'hover:bg-slate-200'
                        }`}
                        title={isRestrictedStaff ? 'Admin only' : 'Add Custom Project'}
                      >
                        <CheckSquare className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        disabled={isRestrictedStaff}
                        onClick={() => {
                          if (isCycleLocked(c, mStart)) {
                            window.alert(
                              'This billing cycle is locked. Unlock to add expenses.',
                            );
                            return;
                          }
                          setExpenseModal(c);
                        }}
                        className={`p-2 text-blue-500 bg-blue-50 rounded-xl transition-colors ${
                          isRestrictedStaff
                            ? 'opacity-40 cursor-not-allowed'
                            : 'hover:bg-blue-100'
                        }`}
                        title={isRestrictedStaff ? 'Admin only' : 'Add Expense'}
                      >
                        <DollarSign className="w-5 h-5" />
                      </button>
                      {isClientPage && previewClientPortal && !isRestrictedStaff && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            previewClientPortal(c.id);
                          }}
                          className="p-2 text-slate-400 bg-slate-100 rounded-xl transition-colors hover:text-[#fd7414]"
                          title="Preview the client portal as this client"
                        >
                          <Eye className="w-5 h-5" />
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isRestrictedStaff}
                        onClick={() =>
                          setEditingClient({
                            ...c,
                            retainers: c.retainers || {},
                            clientEmails: c.clientEmails || [],
                            billingDay: c.billingDay || 1,
                            status: c.status || 'active',
                            carryoverResetByCategory:
                              c.carryoverResetByCategory || {},
                            logoUrl: c.logoUrl || null,
                          })
                        }
                        className={`p-2 text-slate-400 bg-slate-100 rounded-xl transition-colors ${
                          isRestrictedStaff
                            ? 'opacity-40 cursor-not-allowed'
                            : 'hover:text-[#fd7414]'
                        }`}
                        title={isRestrictedStaff ? 'Admin only' : 'Client settings'}
                      >
                        <Settings className="w-5 h-5" />
                      </button>
                    </div>
                  </div>

                  {isClientPage && (
                    <div
                      className="px-4 sm:px-6 pt-3 pb-4 mb-1 bg-white border-b border-slate-100"
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => e.stopPropagation()}
                      role="presentation"
                    >
                      {(() => {
                        const clientSectionTabs = [
                          { id: 'summary', label: 'Summary' },
                          { id: 'company', label: 'Company' },
                          { id: 'emails', label: 'Emails' },
                          { id: 'messages', label: 'Messages' },
                          { id: 'approvals', label: 'Approvals' },
                          { id: 'files', label: 'Files' },
                          { id: 'cycle_activity', label: 'Cycle activity' },
                          { id: 'tasks', label: 'Tasks' },
                          { id: 'custom_projects', label: 'Custom projects' },
                          { id: 'timesheets', label: 'Timesheets' },
                          { id: 'analytics', label: 'Analytics' },
                        ];
                        return (
                          <>
                            <label className="md:hidden block mb-2">
                              <span className="sr-only">Client section</span>
                              <select
                                value={clientDetailSubTab}
                                onChange={(e) => {
                                  const id = e.target.value;
                                  setClientDetailSubTab(id);
                                  setClientPageTab(id);
                                }}
                                className="w-full touch-target bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-black uppercase tracking-wider text-slate-800 outline-none focus:ring-2 focus:ring-[#fd7414]/40"
                                aria-label="Client sections"
                              >
                                {clientSectionTabs.map((tab) => (
                                  <option key={tab.id} value={tab.id}>
                                    {tab.label}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <nav
                              className="client-detail-tabs hidden md:flex gap-2 pb-1 overflow-x-auto"
                              aria-label="Client sections"
                            >
                              {clientSectionTabs.map((tab) => (
                                <button
                                  key={tab.id}
                                  type="button"
                                  onClick={() => {
                                    setClientDetailSubTab(tab.id);
                                    setClientPageTab(tab.id);
                                  }}
                                  className={`shrink-0 px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                                    clientDetailSubTab === tab.id
                                      ? 'bg-[#fd7414] text-white shadow-sm'
                                      : 'bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-700'
                                  }`}
                                >
                                  {tab.label}
                                </button>
                              ))}
                            </nav>
                          </>
                        );
                      })()}
                    </div>
                  )}

                  <div
                    className={`p-4 sm:p-6 flex-1 bg-white space-y-6 min-w-0 max-w-full ${
                      isClientPage && showClientTasks && assigneePickerOpenKey
                        ? 'pb-80'
                        : ''
                    }`}
                  >
                    {isClientPage && showClientTasks && (
                      <div className="flex flex-wrap gap-3 items-end rounded-2xl border border-slate-100 bg-slate-50 p-4">
                        <div className="min-w-[140px]">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1 block">
                            Status
                          </label>
                          <select
                            value={clientTaskStatusFilter}
                            onChange={(e) => setClientTaskStatusFilter(e.target.value)}
                            className="w-full bg-white border border-slate-200 p-2.5 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-[#fd7414]/40"
                          >
                            <option value="open">Open</option>
                            <option value="pending_approval">Pending approval</option>
                            <option value="completed">Completed</option>
                          </select>
                        </div>
                        <div className="min-w-[160px]">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1 block">
                            Due
                          </label>
                          <select
                            value={clientTaskDueFilter}
                            onChange={(e) => setClientTaskDueFilter(e.target.value)}
                            className="w-full bg-white border border-slate-200 p-2.5 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-[#fd7414]/40"
                          >
                            <option value="next7">Next 7 days</option>
                            <option value="next14">Next 14 days</option>
                            <option value="next30">Next 30 days</option>
                            <option value="all_future">All future</option>
                          </select>
                        </div>
                      </div>
                    )}
                    {isClientPage && showClientSummary && (
                      <div className="space-y-4">
                        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                          <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                            Company profile
                          </h5>
                          <ClientProfileSummary
                            client={c}
                            onComposeEmail={
                              canBilling
                                ? () => {
                                    setEmailComposeDraft(null);
                                    setEmailComposeClient(c);
                                  }
                                : null
                            }
                          />
                        </div>
                        <ClientActivityTimeline
                          client={c}
                          logClientActivity={logClientActivity}
                          canCompose={!isRestrictedStaff}
                        />
                        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                          <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                            Client notes
                          </h5>
                          {isRestrictedStaff ? (
                            <div className="w-full bg-white border border-slate-200 p-4 rounded-2xl font-medium text-sm text-slate-600 min-h-[110px] whitespace-pre-wrap break-words">
                              {c.generalNotes?.trim()
                                ? c.generalNotes
                                : 'No client notes.'}
                            </div>
                          ) : (
                            <>
                              <MentionTextarea
                                value={
                                  clientNotesDraft[c.id] !== undefined
                                    ? clientNotesDraft[c.id]
                                    : c.generalNotes || ''
                                }
                                onChange={(next) =>
                                  setClientNotesDraft((prev) => ({
                                    ...prev,
                                    [c.id]: next,
                                  }))
                                }
                                staffEmails={staffEmails.length ? staffEmails : assignableEmails}
                                adminUsers={adminUsers}
                                rows={5}
                                textareaClassName="w-full bg-white border border-slate-200 p-4 rounded-2xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414] min-h-[110px] break-words"
                                placeholder="Brand voice, important links, access details, preferences, etc. Use @name to tag a teammate."
                              />
                              <div className="flex justify-end">
                                <button
                                  onClick={async () => {
                                    setClientNotesSaving((prev) => ({
                                      ...prev,
                                      [c.id]: true,
                                    }));
                                    try {
                                      // Staff-only collection; never on the
                                      // portal-readable client doc.
                                      await setDoc(
                                        doc('clientNotes', c.id),
                                        {
                                          generalNotes:
                                            clientNotesDraft[c.id] ?? '',
                                        },
                                        { merge: true },
                                      );
                                      notifyTextMentions?.({
                                        text: clientNotesDraft[c.id] ?? '',
                                        prevText: c.generalNotes || '',
                                        title: `Client notes · ${c.name}`,
                                        clientId: c.id,
                                        clientName: c.name,
                                      });
                                      logAudit?.({
                                        type: 'client_notes_saved',
                                        entityType: 'client',
                                        entityId: c.id,
                                        clientId: c.id,
                                      });
                                      const noteText = String(
                                        clientNotesDraft[c.id] ?? '',
                                      ).trim();
                                      logClientActivity?.({
                                        clientId: c.id,
                                        clientName: c.name || '',
                                        type: 'client_note_saved',
                                        title: 'Internal client notes updated',
                                        body: noteText.slice(0, 500),
                                        source: 'system',
                                      });
                                    } catch (err) {
                                      window.alert(
                                        `Could not save client notes: ${
                                          err?.message || String(err)
                                        }`,
                                      );
                                    } finally {
                                      setClientNotesSaving((prev) => ({
                                        ...prev,
                                        [c.id]: false,
                                      }));
                                    }
                                  }}
                                  disabled={!!clientNotesSaving[c.id]}
                                  className="bg-black hover:bg-slate-800 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all disabled:opacity-30"
                                >
                                  Save Notes
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                    <div>
                      <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <span>Global Retainer Progress</span>
                        <div className="client-action-toolbar flex flex-wrap items-center gap-2">
                          <span className="bg-slate-100 text-slate-500 px-2 py-0.5 rounded-md">
                            {new Date(mStart).toLocaleDateString()} -{' '}
                            {new Date(mEnd).toLocaleDateString()}
                            {offset === 0 && computeRetainerDaysLeft(mEnd) != null && (
                              <span className="ml-2 text-slate-400">
                                · {computeRetainerDaysLeft(mEnd)} day
                                {computeRetainerDaysLeft(mEnd) === 1 ? '' : 's'} left
                              </span>
                            )}
                          </span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              const newOffset = offset - 1;
                              const p = getBillingPeriod(
                                c.billingDay || 1,
                                newOffset,
                              );
                              if (
                                c.clientStartDate &&
                                p.end < c.clientStartDate
                              ) {
                                return;
                              }
                              if (isClientPage) {
                                mergeClientSearchParams({ cycle: p.start });
                              }
                              setClientCycleOffsets((prev) => ({
                                ...prev,
                                [c.id]: newOffset,
                              }));
                            }}
                            disabled={effectiveOffset <= minCycleOffset}
                            className={`p-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors ${effectiveOffset <= minCycleOffset ? 'opacity-30 cursor-not-allowed' : 'hover:bg-slate-50'}`}
                            title="Previous billing cycle"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              const newOffset = Math.min(0, offset + 1);
                              const p = getBillingPeriod(
                                c.billingDay || 1,
                                newOffset,
                              );
                              if (isClientPage) {
                                mergeClientSearchParams({ cycle: p.start });
                              }
                              setClientCycleOffsets((prev) => ({
                                ...prev,
                                [c.id]: newOffset,
                              }));
                            }}
                            disabled={offset >= 0}
                            className={`p-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors ${
                              offset >= 0 ? 'opacity-30' : 'hover:bg-slate-50'
                            }`}
                            title="Next billing cycle"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                          {isCycleLocked(c, mStart) && (
                            <span className="inline-flex items-center px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest bg-red-50 text-red-600 border border-red-100">
                              Cycle Locked
                            </span>
                          )}
                          {isClientPage && (
                            <>
                              <button
                                type="button"
                                disabled={isRestrictedStaff}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  exportClientCyclePDF({
                                    client: c,
                                    mStart,
                                    mEnd,
                                    stats,
                                    periodTasks,
                                    periodExps,
                                    periodProjectTasks,
                                    periodProjectExps,
                                    clientProjects,
                                    taskLogs,
                                    expenses,
                                  });
                                }}
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest bg-white border border-slate-200 text-slate-600 transition-colors ${
                                  isRestrictedStaff
                                    ? 'opacity-40 cursor-not-allowed'
                                    : 'hover:bg-slate-50'
                                }`}
                                title={
                                  isRestrictedStaff
                                    ? 'Admin only'
                                    : 'Export this billing cycle to PDF'
                                }
                              >
                                <FileText className="w-3 h-3" />
                                Export PDF
                              </button>
                              <button
                                type="button"
                                disabled={isRestrictedStaff}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  exportClientInvoicePDF({
                                    client: c,
                                    mStart,
                                    mEnd,
                                    stats,
                                    periodExps,
                                    periodProjectTasks,
                                    periodProjectExps,
                                    clientProjects,
                                    addons,
                                  });
                                }}
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest bg-white border border-orange-200 text-[#fd7414] transition-colors ${
                                  isRestrictedStaff
                                    ? 'opacity-40 cursor-not-allowed'
                                    : 'hover:bg-orange-50'
                                }`}
                                title={
                                  isRestrictedStaff
                                    ? 'Admin only'
                                    : 'Invoice-style summary (reference for QuickBooks)'
                                }
                              >
                                <FileText className="w-3 h-3" />
                                Invoice PDF
                              </button>
                              <button
                                type="button"
                                disabled={isRestrictedStaff}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  exportClientCycleCSV({
                                    client: c,
                                    mStart,
                                    mEnd,
                                    stats,
                                    periodTasks,
                                    periodExps,
                                    periodProjectTasks,
                                    periodProjectExps,
                                    clientProjects,
                                    taskLogs,
                                    expenses,
                                    addons,
                                  });
                                }}
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest bg-white border border-slate-200 text-slate-600 transition-colors ${
                                  isRestrictedStaff
                                    ? 'opacity-40 cursor-not-allowed'
                                    : 'hover:bg-slate-50'
                                }`}
                                title={
                                  isRestrictedStaff
                                    ? 'Admin only'
                                    : 'Export this billing cycle to CSV'
                                }
                              >
                                <FileDown className="w-3 h-3" />
                                Export CSV
                              </button>
                              <button
                                type="button"
                                disabled={isRestrictedStaff}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  exportClientCyclePDF({
                                    client: c,
                                    mStart,
                                    mEnd,
                                    stats,
                                    periodTasks,
                                    periodExps,
                                    periodProjectTasks,
                                    periodProjectExps,
                                    clientProjects,
                                    taskLogs,
                                    expenses,
                                  });
                                  exportClientCycleCSV({
                                    client: c,
                                    mStart,
                                    mEnd,
                                    stats,
                                    periodTasks,
                                    periodExps,
                                    periodProjectTasks,
                                    periodProjectExps,
                                    clientProjects,
                                    taskLogs,
                                    expenses,
                                    addons,
                                  });
                                }}
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest bg-black text-white transition-colors ${
                                  isRestrictedStaff
                                    ? 'opacity-40 cursor-not-allowed'
                                    : 'hover:bg-slate-800'
                                }`}
                                title={
                                  isRestrictedStaff
                                    ? 'Admin only'
                                    : 'Export PDF + CSV for this cycle'
                                }
                              >
                                <FileText className="w-3 h-3" />
                                Invoice Pack
                              </button>
                              <button
                                type="button"
                                disabled={isRestrictedStaff}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const u = new URL(
                                    `${window.location.origin}/clients/${c.id}`,
                                  );
                                  u.searchParams.set('tab', 'timesheets');
                                  u.searchParams.set('cycle', String(mStart));
                                  const text = u.toString();
                                  if (navigator.clipboard?.writeText) {
                                    navigator.clipboard
                                      .writeText(text)
                                      .then(() =>
                                        window.alert(
                                          'Link copied — opens this client on Timesheets for this billing cycle.',
                                        ),
                                      )
                                      .catch(() => window.alert(text));
                                  } else {
                                    window.prompt('Copy this link:', text);
                                  }
                                }}
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest bg-white border border-slate-200 text-slate-600 transition-colors ${
                                  isRestrictedStaff
                                    ? 'opacity-40 cursor-not-allowed'
                                    : 'hover:bg-slate-50'
                                }`}
                                title={
                                  isRestrictedStaff
                                    ? 'Admin only'
                                    : 'Copy shareable link (tab + billing cycle)'
                                }
                              >
                                <Copy className="w-3 h-3" />
                                Copy cycle link
                              </button>
                              <button
                                type="button"
                                onClick={async (e) => {
                                  e.stopPropagation();
                                  if (isRestrictedStaff) return;
                                  const locked = isCycleLocked(c, mStart);
                                  if (locked && !isAdmin) return;
                                  await updateDoc(doc('clients', c.id), {
                                    [`cycleLocks.${mStart}`]: locked
                                      ? null
                                      : {
                                          locked: true,
                                          lockedAt: Date.now(),
                                          lockedByEmail: user?.email || '',
                                        },
                                  });
                                  logAudit?.({
                                    type: locked ? 'cycle_unlocked' : 'cycle_locked',
                                    entityType: 'client',
                                    entityId: c.id,
                                    clientId: c.id,
                                    cycleStart: mStart,
                                  });
                                }}
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest transition-colors border ${
                                  isRestrictedStaff
                                    ? 'opacity-40 cursor-not-allowed border-slate-100 text-slate-300 bg-slate-50'
                                    : isCycleLocked(c, mStart)
                                      ? isAdmin
                                        ? 'bg-red-50 text-red-600 border-red-200 hover:bg-red-100'
                                        : 'bg-red-50 text-red-300 border-red-100 opacity-60 cursor-not-allowed'
                                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                }`}
                                title={
                                  isRestrictedStaff
                                    ? 'Admin only'
                                    : isCycleLocked(c, mStart)
                                      ? isAdmin
                                        ? 'Unlock this billing cycle'
                                        : 'Only Admin can unlock'
                                      : 'Lock this billing cycle'
                                }
                                disabled={
                                  isRestrictedStaff ||
                                  (isCycleLocked(c, mStart) && !isAdmin)
                                }
                              >
                                <Lock className="w-3 h-3" />
                                {isCycleLocked(c, mStart) ? 'Unlock' : 'Lock'}
                              </button>
                              <button
                                type="button"
                                disabled={isRestrictedStaff}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (isRestrictedStaff) return;
                                  if (isCycleLocked(c, mStart)) {
                                    window.alert(
                                      'This billing cycle is locked. Unlock to add hours.',
                                    );
                                    return;
                                  }
                                  setAddonModal(c);
                                }}
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest bg-emerald-50 text-emerald-600 transition-colors ${
                                  isRestrictedStaff
                                    ? 'opacity-40 cursor-not-allowed'
                                    : 'hover:bg-emerald-100'
                                }`}
                                title={isRestrictedStaff ? 'Admin only' : undefined}
                              >
                                <CheckSquare className="w-3 h-3" />
                                Add Hours
                              </button>
                              {canBilling && (
                                <button
                                  type="button"
                                  disabled={isRestrictedStaff}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (isRestrictedStaff) return;
                                    if (isCycleLocked(c, mStart)) {
                                      window.alert(
                                        'This billing cycle is locked. Unlock it to move hours between categories.',
                                      );
                                      return;
                                    }
                                    setRetainerMoveModal({
                                      client: c,
                                      mStart,
                                      mEnd: period.end,
                                      from: '',
                                      to: '',
                                      hours: '',
                                    });
                                  }}
                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest bg-slate-50 text-slate-700 border border-slate-200 transition-colors ${
                                    isRestrictedStaff
                                      ? 'opacity-40 cursor-not-allowed'
                                      : 'hover:bg-slate-100'
                                  }`}
                                  title="Shift hour budget between retainer lines (this cycle only)"
                                >
                                  Move hours
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </h5>

                      {!stats || stats.base === 0 ? (
                        <p className="text-xs italic text-slate-400">
                          No active retainers configured for this period.
                        </p>
                      ) : (
                        <div className="text-[10px] text-slate-500 font-bold leading-relaxed">
                          <span className="font-black text-slate-600">
                            Hour retainers (per category)
                          </span>
                          : budgets and usage are tracked per line below. Roll up
                          for this cycle:{' '}
                          <span className="text-slate-800">
                            {stats.currentUsed.toFixed(2)}h used /{' '}
                            {stats.adjustedAllotted.toFixed(2)}h budget
                          </span>{' '}
                          (base {stats.base.toFixed(2)}h + carryover{' '}
                          {stats.carryover > 0 ? '+' : ''}
                          {stats.carryover.toFixed(2)}h
                          {stats.currentAddons > 0
                            ? ` + add-ons ${stats.currentAddons.toFixed(2)}h`
                            : ''}
                          , before category-to-category moves). Use{' '}
                          <span className="text-[#fd7414]">Move hours</span> to
                          shift spare allowance between hour categories this cycle.
                        </div>
                      )}
                    </div>
                      </div>
                    )}

                    {showClientEmails && (
                      <div className="space-y-4">
                        {canBilling ? (
                          <ClientEmailHistory
                            client={c}
                            canCompose
                            onCompose={(client) => {
                              setEmailComposeDraft(null);
                              setEmailComposeClient(client);
                            }}
                            onExtractTasks={({ text, message }) => {
                              if (!clientHasEnabledRetainers(c)) {
                                window.alert(
                                  'Enable at least one retainer category before extracting tasks. Unclassified tasks have no retainer balance.',
                                );
                                return;
                              }
                              setAiTodoSource('email');
                              setAiTodoTranscript(String(text || '').trim());
                              setAiTodoSourceMessage(message || null);
                              setAiTodoCandidates([]);
                              setAiTodoSelected({});
                              setAiTodoModalOpen(true);
                            }}
                            onReply={(msg) => {
                              const inbound = msg.direction === 'inbound';
                              const replyTo = inbound
                                ? [
                                    String(msg.from || msg.actorEmail || '')
                                      .trim()
                                      .toLowerCase(),
                                  ].filter((e) => e.includes('@'))
                                : Array.isArray(msg.to)
                                  ? msg.to
                                  : [];
                              setEmailComposeDraft({
                                initialSubject: replySubject(msg.subject),
                                initialTo: replyTo,
                                initialBody: `\n\n---\nOn ${new Date(
                                  Number(msg.sentAt || 0),
                                ).toLocaleString()}, ${
                                  inbound
                                    ? msg.from || msg.actorEmail || 'client'
                                    : msg.actorEmail || 'staff'
                                } wrote:\n${String(msg.body || '').slice(0, 2000)}`,
                                inReplyToId: msg.id,
                              });
                              setEmailComposeClient(c);
                            }}
                          />
                        ) : (
                          <p className="text-sm font-bold text-slate-500 bg-slate-50 border border-slate-200 rounded-2xl p-4">
                            Email history is available to billing and admin roles.
                          </p>
                        )}
                      </div>
                    )}

                    {showClientMessages && (
                      <>
                        <ClientMessagesPanel
                          client={c}
                          mode="staff"
                          userEmail={user?.email || ''}
                          userName={user?.displayName || user?.email || ''}
                          staffEmails={staffEmails}
                          adminUsers={adminUsers}
                        />
                        <div className="mt-8">
                          <PortalFeedbackPanel client={c} />
                        </div>
                      </>
                    )}

                    {showClientApprovals && (
                      <div className="space-y-8">
                        <ClientTaskApprovalsPanel
                          client={c}
                          getBillingPeriod={getBillingPeriod}
                          getTodoStateForCycle={getTodoStateForCycle}
                          todoCategoryKey={todoCategoryKey}
                          projects={projects}
                          currentCycleStart={mStart}
                          onOpenApproval={openTaskApprovalForItem}
                          onResendApproval={resendTodoApprovalEmail}
                          resendBusyKey={approvalResendBusy}
                          currentUserEmail={user?.email || ''}
                        />
                        <ClientReviewsPanel client={c} mode="staff" />
                      </div>
                    )}

                    {showClientFiles && (
                      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
                        <ClientFilesPanel
                          client={c}
                          disabled={isCycleLocked(c, mStart)}
                          canShare={!isRestrictedStaff}
                        />
                      </div>
                    )}

                    {isClientPage && showClientCompany && (
                      <CompanyWorkspace
                        client={c}
                        user={user}
                        mode="staff"
                        readOnly={isRestrictedStaff}
                        profile={
                          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                            <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                              Company profile
                            </h5>
                            <ClientProfileSummary client={c} />
                          </div>
                        }
                      />
                    )}

                    {isClientPage && showClientAnalytics && (
                      <ClientPortalAnalyticsPanel
                        client={c}
                        dateFromMs={mStart}
                        dateToMs={mEnd}
                        variant="staff"
                      />
                    )}

                    {isClientPage && showClientCycleActivity && (
                      <ClientCycleActivityPanel
                        client={c}
                        cycleStart={mStart}
                        cycleEnd={mEnd}
                        stats={stats}
                        periodTasks={periodTasks}
                        periodExps={periodExps}
                        periodProjectTasks={periodProjectTasks}
                        periodProjectExps={periodProjectExps}
                        getTodoStateForCycle={getTodoStateForCycle}
                        todoCategoryKey={todoCategoryKey}
                        getBillingPeriod={getBillingPeriod}
                        projects={projects}
                        formatTime={formatTime}
                        getTaskDuration={getTaskDuration}
                        timesheets={timesheets}
                        startEditing={startEditing}
                        isRestrictedStaff={isRestrictedStaff}
                        onDeleteTask={(task) =>
                          setDeleteConfirm({
                            collection: 'taskLogs',
                            id: task.id,
                            title: 'this task record',
                          })
                        }
                        canGoPrev={effectiveOffset > minCycleOffset}
                        canGoNext={offset < 0}
                        isCycleLocked={isCycleLocked(c, mStart)}
                        onPrevCycle={() => {
                          const newOffset = offset - 1;
                          const p = getBillingPeriod(c.billingDay || 1, newOffset);
                          if (c.clientStartDate && p.end < c.clientStartDate) return;
                          mergeClientSearchParams({ cycle: p.start });
                          setClientCycleOffsets((prev) => ({
                            ...prev,
                            [c.id]: newOffset,
                          }));
                        }}
                        onNextCycle={() => {
                          const newOffset = Math.min(0, offset + 1);
                          const p = getBillingPeriod(c.billingDay || 1, newOffset);
                          mergeClientSearchParams({ cycle: p.start });
                          setClientCycleOffsets((prev) => ({
                            ...prev,
                            [c.id]: newOffset,
                          }));
                        }}
                      />
                    )}

                    {isClientPage && showClientTimesheets && (
                      <div className="space-y-4 pb-2 border-b border-slate-100">
                        <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                          Timesheets — this billing cycle
                        </h5>
                        <p className="text-xs text-slate-500">
                          Retainer and custom-project clock-ins and expenses for{' '}
                          {new Date(mStart).toLocaleDateString()} –{' '}
                          {new Date(mEnd).toLocaleDateString()}. Use the pencil on a time entry to
                          move hours between a retainer category and a custom project. Expand each
                          retainer category below for per-category detail.
                        </p>
                        {periodTasks.length === 0 &&
                        periodExps.length === 0 &&
                        periodProjectTasks.length === 0 &&
                        periodProjectExps.length === 0 ? (
                          <p className="text-xs italic text-slate-400">
                            No time or expenses logged this cycle.
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            {periodTasks.length > 0 && (
                              <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4 max-h-[32rem] overflow-y-auto">
                                <h6 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">
                                  All retainer tasks ({periodTasks.length})
                                </h6>
                                <div className="space-y-2">
                                  {[...periodTasks]
                                    .sort((a, b) => a.clockInTime - b.clockInTime)
                                    .map((task) => (
                                      <TaskLogTimesheetRow
                                        key={task.id}
                                        task={task}
                                        client={c}
                                        timesheets={timesheets}
                                        getTodoStateForCycle={getTodoStateForCycle}
                                        getBillingPeriod={getBillingPeriod}
                                        todoCategoryKey={todoCategoryKey}
                                        formatTime={formatTime}
                                        getTaskDuration={getTaskDuration}
                                        canEdit={!isRestrictedStaff}
                                        canDelete={!isRestrictedStaff}
                                        onEdit={
                                          !isRestrictedStaff
                                            ? (t) => startEditing('task', t)
                                            : undefined
                                        }
                                        onDelete={
                                          !isRestrictedStaff
                                            ? (t) =>
                                                setDeleteConfirm({
                                                  collection: 'taskLogs',
                                                  id: t.id,
                                                  title: 'this task record',
                                                })
                                            : undefined
                                        }
                                      />
                                    ))}
                                </div>
                              </div>
                            )}
                            {periodExps.length > 0 && (
                              <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4 max-h-[32rem] overflow-y-auto">
                                <h6 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">
                                  All retainer expenses ({periodExps.length})
                                </h6>
                                <div className="space-y-2">
                                  {[...periodExps]
                                    .sort((a, b) => a.date - b.date)
                                    .map((exp) => (
                                      <div
                                        key={exp.id}
                                        className="bg-white p-3 rounded-xl border border-slate-100 border-l-4 border-l-blue-400 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2"
                                      >
                                        <div className="flex-1 min-w-0">
                                          <span className="text-[10px] text-slate-400 font-bold">
                                            {new Date(exp.date).toLocaleDateString()}{' '}
                                            • {exp.category || '—'}
                                          </span>
                                          {exp.description && (
                                            <p className="text-xs text-slate-600 italic line-clamp-2 mt-0.5">
                                              &quot;{exp.description}&quot;
                                            </p>
                                          )}
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                          <span className="font-black text-sm text-blue-500">
                                            ${exp.finalCost.toFixed(2)}
                                          </span>
                                          {!isRestrictedStaff && (
                                          <button
                                            onClick={() =>
                                              setDeleteConfirm({
                                                collection: 'expenses',
                                                id: exp.id,
                                                title: 'this expense',
                                              })
                                            }
                                            className="p-1.5 text-slate-300 hover:text-red-500 transition-colors"
                                            type="button"
                                          >
                                            <Trash2 className="w-4 h-4" />
                                          </button>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                </div>
                              </div>
                            )}
                            {periodProjectTasks.length > 0 && (
                              <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4 max-h-72 overflow-y-auto lg:col-span-2">
                                <h6 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">
                                  Custom project tasks ({periodProjectTasks.length})
                                </h6>
                                <div className="space-y-2">
                                  {[...periodProjectTasks]
                                    .sort((a, b) => a.clockInTime - b.clockInTime)
                                    .map((task) => {
                                      const projTitle =
                                        clientProjects.find(
                                          (p) => p.id === task.projectId,
                                        )?.title || 'Project';
                                      return (
                                        <TaskLogTimesheetRow
                                          key={task.id}
                                          task={task}
                                          client={c}
                                          timesheets={timesheets}
                                          getTodoStateForCycle={getTodoStateForCycle}
                                          getBillingPeriod={getBillingPeriod}
                                          todoCategoryKey={todoCategoryKey}
                                          formatTime={formatTime}
                                          getTaskDuration={getTaskDuration}
                                          headerLine={`${new Date(task.clockInTime).toLocaleDateString()} • ${projTitle}`}
                                          borderAccent="border-l-4 border-l-violet-300"
                                          canEdit={!isRestrictedStaff}
                                          canDelete={!isRestrictedStaff}
                                          onEdit={
                                            !isRestrictedStaff
                                              ? (t) => startEditing('task', t)
                                              : undefined
                                          }
                                          onDelete={
                                            !isRestrictedStaff
                                              ? (t) =>
                                                  setDeleteConfirm({
                                                    collection: 'taskLogs',
                                                    id: t.id,
                                                    title: 'this task record',
                                                  })
                                              : undefined
                                          }
                                        />
                                      );
                                    })}
                                </div>
                              </div>
                            )}
                            {periodProjectExps.length > 0 && (
                              <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4 max-h-72 overflow-y-auto lg:col-span-2">
                                <h6 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">
                                  Custom project expenses ({periodProjectExps.length})
                                </h6>
                                <div className="space-y-2">
                                  {[...periodProjectExps]
                                    .sort((a, b) => a.date - b.date)
                                    .map((exp) => {
                                      const projTitle =
                                        clientProjects.find(
                                          (p) => p.id === exp.projectId,
                                        )?.title || 'Project';
                                      return (
                                        <div
                                          key={exp.id}
                                          className="bg-white p-3 rounded-xl border border-slate-100 border-l-4 border-l-violet-400 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2"
                                        >
                                          <div className="flex-1 min-w-0">
                                            <span className="text-[10px] text-slate-400 font-bold">
                                              {new Date(exp.date).toLocaleDateString()}{' '}
                                              • {projTitle}
                                            </span>
                                            {exp.description && (
                                              <p className="text-xs text-slate-600 italic line-clamp-2 mt-0.5">
                                                &quot;{exp.description}&quot;
                                              </p>
                                            )}
                                          </div>
                                          <div className="flex items-center gap-2 shrink-0">
                                            <span className="font-black text-sm text-blue-500">
                                              ${exp.finalCost.toFixed(2)}
                                            </span>
                                            {!isRestrictedStaff && (
                                            <button
                                              onClick={() =>
                                                setDeleteConfirm({
                                                  collection: 'expenses',
                                                  id: exp.id,
                                                  title: 'this expense',
                                                })
                                              }
                                              className="p-1.5 text-slate-300 hover:text-red-500 transition-colors"
                                              type="button"
                                            >
                                              <Trash2 className="w-4 h-4" />
                                            </button>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Tasks tab: AI extract into retainer categories only */}
                    {isClientPage && showClientTasks && getTodoStateForCycle && updateClientTodo && (
                      <div className="pt-2 border-t border-slate-100 space-y-3">
                        <button
                          type="button"
                          onClick={() => {
                            if (!clientHasEnabledRetainers(c)) {
                              window.alert(
                                'Enable at least one retainer category before extracting to-dos. Unclassified tasks have no retainer balance.',
                              );
                              return;
                            }
                            setAiTodoSource('transcript');
                            setAiTodoTranscript('');
                            setAiTodoSourceMessage(null);
                            setAiTodoCandidates([]);
                            setAiTodoSelected({});
                            setAiTodoModalOpen(true);
                          }}
                          className="w-full px-4 py-2 rounded-2xl bg-slate-900 text-white font-black text-[10px] uppercase tracking-widest hover:bg-black transition-colors"
                          title="Extract action items from a meeting transcript into a retainer category"
                        >
                          AI Extract to-dos from transcript
                        </button>
                        {(() => {
                          const legacyKey = todoCategoryKey('General / Unclassified');
                          const legacyItems =
                            getTodoStateForCycle(c, mStart)?.[legacyKey]?.items || [];
                          if (!legacyItems.length) return null;
                          const openCount = legacyItems.filter((i) => !i.done).length;
                          return (
                            <p className="text-xs text-amber-900 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
                              {legacyItems.length} legacy unclassified task
                              {legacyItems.length === 1 ? '' : 's'}
                              {openCount ? ` (${openCount} open)` : ''} still on this cycle.
                              Move them into a retainer category from Tasks — unclassified has no retainer balance.
                            </p>
                          );
                        })()}
                      </div>
                    )}

                    {isClientPage && aiTodoModalOpen && (
                      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 z-[200] animate-in fade-in safe-pb">
                        <div className="bg-white rounded-t-3xl sm:rounded-[32px] w-full max-w-3xl shadow-2xl mobile-safe-dialog">
                          <div className="shrink-0 p-4 sm:p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                            <div>
                              <h3 className="font-black text-xl sm:text-2xl text-slate-900">
                                {aiTodoSource === 'email'
                                  ? 'AI Extract tasks from email'
                                  : 'AI Extract to-dos'}
                              </h3>
                              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                                {aiTodoSource === 'email'
                                  ? 'Review the email text, extract, then add selected tasks'
                                  : 'Upload/paste meeting transcript, then review'}
                              </p>
                            </div>
                            <button
                              onClick={() => {
                                setAiTodoModalOpen(false);
                                setAiTodoSourceMessage(null);
                              }}
                              className="touch-target p-2 bg-white rounded-full hover:bg-slate-100 border border-slate-200"
                              title="Close"
                            >
                              <X className="w-5 h-5 text-slate-500" />
                            </button>
                          </div>

                          <div className="mobile-safe-dialog-body p-4 sm:p-6 space-y-5">
                            {aiTodoSourceMessage ? (
                              <div className="inline-flex items-center gap-2 max-w-full rounded-xl border border-sky-100 bg-sky-50 px-3 py-2 text-xs font-bold text-sky-900">
                                <Mail className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                                <span className="truncate">
                                  Will attach:{' '}
                                  {aiTodoSourceMessage.subject || '(no subject)'}
                                </span>
                              </div>
                            ) : null}
                            <div className="space-y-2">
                              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                                {aiTodoSource === 'email'
                                  ? 'Email content'
                                  : 'Meeting transcript (plain text)'}
                              </label>
                              <textarea
                                value={aiTodoTranscript}
                                onChange={(e) => setAiTodoTranscript(e.target.value)}
                                className="w-full bg-white border border-slate-200 p-4 rounded-2xl outline-none focus:ring-2 focus:ring-[#fd7414] min-h-[140px] sm:min-h-[220px] font-medium text-sm"
                                placeholder={
                                  aiTodoSource === 'email'
                                    ? 'Email subject and body…'
                                    : 'Paste the transcript or notes here. Gemini will extract action items and map them to retainer categories.'
                                }
                              />
                              <p className="text-[11px] text-slate-400 font-bold">
                                Note: very large text may be trimmed by the server cap before AI
                                extraction. Related steps are grouped as primary tasks with
                                sub-tasks when possible.
                              </p>
                            </div>

                            <div className="flex justify-between items-center gap-3">
                              <button
                                type="button"
                                disabled={aiTodoLoading}
                                onClick={async () => {
                                  const transcript = (aiTodoTranscript || '').trim();
                                  if (!transcript) {
                                    window.alert(
                                      aiTodoSource === 'email'
                                        ? 'Email content is empty.'
                                        : 'Paste meeting transcript first.',
                                    );
                                    return;
                                  }

                                  setAiTodoLoading(true);
                                  try {
                                    const retainerCategories =
                                      getEnabledRetainerCategoryNames(c);
                                    if (!retainerCategories.length) {
                                      throw new Error(
                                        'Enable at least one retainer category before extracting to-dos.',
                                      );
                                    }
                                    const defaultCategory = retainerCategories[0];
                                    const res = await authedFetch(
                                      '/.netlify/functions/gemini-extract-todos',
                                      {
                                        transcript,
                                        sourceType: aiTodoSource,
                                        clientName: c.name,
                                        retainerCategories,
                                      },
                                    );
                                    const data = await res.json().catch(() => null);
                                    if (!res.ok) {
                                      throw new Error(data?.error || 'AI extract failed.');
                                    }
                                    const todos = Array.isArray(data?.todos)
                                      ? data.todos
                                      : [];
                                    const normalized = todos.map((t, idx) => {
                                      const est = normalizeTodoEstimatedHours(
                                        t.estimatedHours ?? t.estimated_hours,
                                      );
                                      const rawSubs = Array.isArray(t.subtasks)
                                        ? t.subtasks
                                        : Array.isArray(t.subTasks)
                                          ? t.subTasks
                                          : [];
                                      const subtasks = rawSubs
                                        .map((s, sIdx) => {
                                          const subEst = normalizeTodoEstimatedHours(
                                            s?.estimatedHours ?? s?.estimated_hours,
                                          );
                                          const text = String(
                                            s?.text || s?.todo || s?.task || '',
                                          ).trim();
                                          if (!text) return null;
                                          return {
                                            id: `ai_sub_${Date.now()}_${idx}_${sIdx}`,
                                            text,
                                            estimatedHoursInput:
                                              subEst == null ? '' : String(subEst),
                                            notes: String(
                                              s?.notes || s?.note || s?.context || '',
                                            ).trim(),
                                          };
                                        })
                                        .filter(Boolean);
                                      return {
                                        id: String(t.id || `ai_${Date.now()}_${idx}`),
                                        text: String(t.text || '').trim(),
                                        category: String(
                                          t.category || defaultCategory,
                                        ),
                                        assigneeEmails: [
                                          String(user?.email || '').trim().toLowerCase(),
                                        ].filter(Boolean),
                                        dueDateInput: '',
                                        estimatedHoursInput:
                                          est == null ? '' : String(est),
                                        notes: String(
                                          t.notes || t.note || t.context || '',
                                        ).trim(),
                                        subtasks,
                                      };
                                    }).filter((t) => t.text);

                                    setAiTodoCandidates(normalized);
                                    const selected = {};
                                    normalized.forEach((t) => {
                                      selected[t.id] = true;
                                    });
                                    setAiTodoSelected(selected);
                                    if (!normalized.length) {
                                      window.alert('No action items found in this content.');
                                    }
                                  } catch (err) {
                                    console.error(err);
                                    window.alert(
                                      (aiTodoSource === 'email'
                                        ? 'Could not extract tasks from email.\n\n'
                                        : 'Could not extract to-dos from transcript.\n\n') +
                                        (err?.message || String(err)),
                                    );
                                  } finally {
                                    setAiTodoLoading(false);
                                  }
                                }}
                                className="bg-black text-white px-8 py-3 rounded-2xl font-black shadow-lg active:scale-95 transition-all disabled:opacity-50"
                              >
                                {aiTodoLoading ? 'Extracting…' : 'Extract to-dos'}
                              </button>

                              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                Review + select what to add
                              </div>
                            </div>

                            {aiTodoCandidates.length > 0 && (
                              <div className="space-y-3">
                                <div className="flex items-center justify-between gap-3">
                                  <h4 className="text-[12px] font-black text-slate-900">
                                    Proposed items ({aiTodoCandidates.length})
                                  </h4>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const allChecked = aiTodoCandidates.every(
                                        (t) => aiTodoSelected[t.id],
                                      );
                                      const next = {};
                                      aiTodoCandidates.forEach((t) => {
                                        next[t.id] = !allChecked;
                                      });
                                      setAiTodoSelected(next);
                                    }}
                                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-[10px] uppercase tracking-widest"
                                  >
                                    Toggle select all
                                  </button>
                                </div>

                                <div className="max-h-[360px] overflow-y-auto space-y-2 pr-2">
                                  {aiTodoCandidates.map((t) => {
                                    const categoryOptions = Array.from(
                                      new Set([
                                        ...getEnabledRetainerCategoryNames(c),
                                        t.category,
                                      ].filter(Boolean)),
                                    );
                                    return (
                                    <div
                                      key={t.id}
                                      className="flex items-start gap-3 bg-slate-50 border border-slate-200 rounded-2xl p-3 hover:bg-slate-100 transition-colors"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={!!aiTodoSelected[t.id]}
                                        onChange={() =>
                                          setAiTodoSelected((prev) => ({
                                            ...prev,
                                            [t.id]: !prev[t.id],
                                          }))
                                        }
                                        className="mt-1 shrink-0"
                                      />
                                      <div className="flex-1 min-w-0 space-y-2">
                                        <div className="text-sm font-black text-slate-900">
                                          {t.text}
                                        </div>
                                        {Array.isArray(t.subtasks) && t.subtasks.length > 0 ? (
                                          <ul className="ml-1 border-l border-slate-200 pl-3 space-y-1">
                                            {t.subtasks.map((sub) => (
                                              <li
                                                key={sub.id}
                                                className="text-xs font-bold text-slate-600 flex flex-col gap-1"
                                              >
                                                <div className="flex items-start gap-2">
                                                  <span className="text-slate-300 shrink-0">↳</span>
                                                  <span className="min-w-0 flex-1">{sub.text}</span>
                                                  {sub.estimatedHoursInput ? (
                                                    <span className="shrink-0 text-[10px] font-black text-slate-400">
                                                      {sub.estimatedHoursInput}h
                                                    </span>
                                                  ) : null}
                                                </div>
                                                {sub.notes ? (
                                                  <p className="pl-4 text-[11px] font-medium text-slate-500 whitespace-pre-wrap">
                                                    {sub.notes}
                                                  </p>
                                                ) : null}
                                              </li>
                                            ))}
                                          </ul>
                                        ) : null}
                                        <div className="space-y-1">
                                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                            Task notes
                                          </label>
                                          <textarea
                                            value={t.notes || ''}
                                            onChange={(e) =>
                                              setAiTodoCandidates((prev) =>
                                                prev.map((row) =>
                                                  row.id === t.id
                                                    ? { ...row, notes: e.target.value }
                                                    : row,
                                                ),
                                              )
                                            }
                                            rows={3}
                                            placeholder="Context needed to complete this task without re-reading the source…"
                                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:ring-2 focus:ring-[#fd7414] resize-y min-h-[64px]"
                                          />
                                        </div>
                                        <div className="space-y-1">
                                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                            Retainer category
                                          </label>
                                          <select
                                            value={t.category}
                                            onChange={(e) =>
                                              setAiTodoCandidates((prev) =>
                                                prev.map((row) =>
                                                  row.id === t.id
                                                    ? {
                                                        ...row,
                                                        category: e.target.value,
                                                      }
                                                    : row,
                                                ),
                                              )
                                            }
                                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-[#fd7414]"
                                          >
                                            {categoryOptions.map((cat) => (
                                              <option key={cat} value={cat}>
                                                {cat}
                                              </option>
                                            ))}
                                          </select>
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                                          <div className="space-y-1">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                              Due date
                                            </label>
                                            <input
                                              type="date"
                                              value={t.dueDateInput || ''}
                                              onChange={(e) =>
                                                setAiTodoCandidates((prev) =>
                                                  prev.map((row) =>
                                                    row.id === t.id
                                                      ? {
                                                          ...row,
                                                          dueDateInput: e.target.value,
                                                        }
                                                      : row,
                                                  ),
                                                )
                                              }
                                              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-[#fd7414]"
                                            />
                                          </div>
                                          <div className="space-y-1">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                              Assign to
                                            </label>
                                            {renderAssigneeMultiSelect({
                                              openKey: `ai_todo__${t.id}`,
                                              client: c,
                                              value: t.assigneeEmails || [],
                                              tone: 'light',
                                              onChange: (emails) =>
                                                setAiTodoCandidates((prev) =>
                                                  prev.map((row) =>
                                                    row.id === t.id
                                                      ? { ...row, assigneeEmails: emails }
                                                      : row,
                                                  ),
                                                ),
                                            })}
                                          </div>
                                        </div>
                                        <div className="pt-1">
                                          <TodoEstimateHoursSlider
                                            compact
                                            value={
                                              t.estimatedHoursInput === '' ||
                                              t.estimatedHoursInput == null
                                                ? 0
                                                : Number(t.estimatedHoursInput) || 0
                                            }
                                            categoryHours={
                                              Number(c?.retainers?.[t.category] || 0) ||
                                              null
                                            }
                                            onChange={(hrs) =>
                                              setAiTodoCandidates((prev) =>
                                                prev.map((row) =>
                                                  row.id === t.id
                                                    ? {
                                                        ...row,
                                                        estimatedHoursInput:
                                                          hrs <= 0 ? '' : String(hrs),
                                                      }
                                                    : row,
                                                ),
                                              )
                                            }
                                          />
                                        </div>
                                      </div>
                                    </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            <div className="flex justify-end gap-3 pt-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setAiTodoModalOpen(false);
                                  setAiTodoSourceMessage(null);
                                }}
                                className="px-5 py-3 rounded-2xl font-black text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 transition-colors"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={
                                  aiTodoLoading ||
                                  aiTodoCandidates.filter((t) => aiTodoSelected[t.id])
                                    .length === 0
                                }
                                onClick={async () => {
                                  const selected = aiTodoCandidates.filter(
                                    (t) => aiTodoSelected[t.id],
                                  );
                                  if (!selected.length) return;

                                  const cycleStart = mStart;
                                  const todoState = getTodoStateForCycle(
                                    c,
                                    cycleStart,
                                  );
                                  const hasSourceEmail = !!aiTodoSourceMessage?.id;

                                  // Build next todoCycles updates in-memory,
                                  // then write everything in one Firestore update.
                                  const categoryKeyToNext = {};
                                  const byCategory = {};
                                  selected.forEach((t) => {
                                    const key = todoCategoryKey(t.category);
                                    if (!byCategory[key]) {
                                      byCategory[key] = [];
                                    }
                                    byCategory[key].push(t);
                                  });

                                  Object.entries(byCategory).forEach(
                                    ([catKey, proposals]) => {
                                      const existing = todoState[catKey]
                                        ? todoState[catKey].items || []
                                        : [];
                                      const existingTextSet = new Set(
                                        existing.map((i) =>
                                          String(i.text || '')
                                            .trim()
                                            .toLowerCase(),
                                        ),
                                      );
                                      const newItems = proposals
                                        .map((p) => {
                                          const text = String(p.text || '').trim();
                                          if (!text) return null;
                                          const norm = text.toLowerCase();
                                          if (existingTextSet.has(norm))
                                            return null;
                                          const assigneeEmails = Array.isArray(
                                            p.assigneeEmails,
                                          )
                                            ? p.assigneeEmails
                                                .map((e) =>
                                                  String(e || '').trim().toLowerCase(),
                                                )
                                                .filter(Boolean)
                                            : [];
                                          const dueDate = parseDateInputToMs(
                                            p.dueDateInput,
                                          );
                                          const makeAiNoteComment = (notesText) =>
                                            buildTaskComment({
                                              text: String(notesText || '').trim(),
                                              authorEmail: user?.email,
                                              authorName:
                                                user?.displayName || user?.email || 'AI Extract',
                                              staffEmails: assignableEmails,
                                              adminUsers,
                                            });
                                          const subtasks = (
                                            Array.isArray(p.subtasks) ? p.subtasks : []
                                          )
                                            .map((s) => {
                                              const subText = String(s?.text || '').trim();
                                              if (!subText) return null;
                                              const subNote = makeAiNoteComment(s.notes);
                                              return newSubtaskTemplate({
                                                text: subText,
                                                assigneeEmails: [],
                                                dueDate: null,
                                                estimatedHours:
                                                  normalizeTodoEstimatedHours(
                                                    s.estimatedHoursInput,
                                                  ),
                                                ...(subNote
                                                  ? { comments: [subNote] }
                                                  : {}),
                                              });
                                            })
                                            .filter(Boolean);
                                          const primaryNote = makeAiNoteComment(p.notes);
                                          return {
                                            id: `todo_${Date.now()}_${Math.random().toString(36).slice(2)}`,
                                            text,
                                            done: false,
                                            doneAt: null,
                                            pinned: false,
                                            recurring: false,
                                            recurringId: null,
                                            dueDate,
                                            assigneeEmails,
                                            recurrence: null,
                                            estimatedHours: normalizeTodoEstimatedHours(
                                              p.estimatedHoursInput,
                                            ),
                                            subtasks,
                                            comments: primaryNote ? [primaryNote] : [],
                                            emailAttachments: hasSourceEmail
                                              ? [
                                                  buildEmailAttachmentRecord(
                                                    aiTodoSourceMessage,
                                                  ),
                                                ].filter(Boolean)
                                              : [],
                                          };
                                        })
                                        .filter(Boolean);

                                      const baseCatTodo = todoState[catKey] || {
                                        closed: false,
                                        items: [],
                                      };
                                      categoryKeyToNext[catKey] = {
                                        ...baseCatTodo,
                                        closed: false,
                                        items: [...existing, ...newItems],
                                      };
                                    },
                                  );

                                  setAiTodoLoading(true);
                                  try {
                                    await updateClientTodosBatch(
                                      c,
                                      cycleStart,
                                      categoryKeyToNext,
                                    );
                                    setAiTodoModalOpen(false);
                                    setAiTodoTranscript('');
                                    setAiTodoSourceMessage(null);
                                    setAiTodoCandidates([]);
                                    setAiTodoSelected({});
                                  } finally {
                                    setAiTodoLoading(false);
                                  }
                                }}
                                className="bg-[#fd7414] text-white px-8 py-3 rounded-2xl font-black shadow-lg active:scale-95 transition-all disabled:opacity-50"
                              >
                                Add to Categories
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {clientHasEnabledRetainers(c) &&
                      stats &&
                      stats.categoryBreakdown &&
                      (showClientSummary ||
                        showClientTasks ||
                        showClientTimesheets) && (
                        <div className="pt-2 border-t border-slate-100 min-w-0 max-w-full">
                          <h5 className="text-sm sm:text-base font-black text-slate-700 uppercase tracking-widest mb-3">
                            Retainer Categories
                          </h5>
                          <div
                            className={
                              showClientSummary
                                ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 min-w-0 max-w-full items-stretch'
                                : 'space-y-2 min-w-0 max-w-full'
                            }
                          >
                            {getEnabledRetainerCategoryEntries(c)
                              .sort((a, b) => {
                                const ai = getRetainerCategorySortIndex(a[0]);
                                const bi = getRetainerCategorySortIndex(b[0]);
                                if (ai !== bi) return ai - bi;
                                return String(a[0]).localeCompare(String(b[0]));
                              })
                              .map(([cat, base]) => {
                              const cycleStart = mStart;
                              const catKey = safeCategoryKey(cat);
                              const noteKey = getCycleNoteKey(c.id, cycleStart, catKey);
                              const existingNote =
                                c.cycleNotes?.[String(cycleStart)]?.[catKey] || '';
                              const used =
                                stats.categoryBreakdown[cat] || 0;
                              const baseNum = Number(base) || 0;
                              const isDollarCategory = isRetainerCategoryDollar(c, cat);
                              const catStats = stats?.perCategory?.[cat] || null;
                              const categoryTasks = periodTasks.filter(
                                (t) => t.projectName === cat,
                              );
                              const categoryExps = periodExps.filter(
                                (e) => e.category === cat,
                              );
                              const hasLogged =
                                categoryTasks.length > 0 ||
                                categoryExps.length > 0;

                              return (
                                <div
                                  key={cat}
                                  className={[
                                    'min-w-0 max-w-full w-full',
                                    isClientPage && showClientSummary
                                      ? 'rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:p-4 space-y-2 h-full flex flex-col'
                                      : '',
                                    isClientPage && showClientTasks
                                      ? 'border-b border-slate-200 pb-5 mb-5 last:border-b-0 last:pb-0 last:mb-0'
                                      : '',
                                  ]
                                    .filter(Boolean)
                                    .join(' ')}
                                >
                                  {(showClientSummary ||
                                    showClientTasks ||
                                    showClientTimesheets) && (
                                  <div className="flex items-start justify-between gap-3 mb-1">
                                    <div className="min-w-0">
                                      <div
                                        className={`truncate font-black ${
                                          isClientPage && showClientTasks
                                            ? 'text-sm sm:text-base text-slate-900 tracking-tight'
                                            : 'text-sm sm:text-base text-slate-700 tracking-tight'
                                        }`}
                                      >
                                        {cat}
                                      </div>
                                      {(showClientSummary ||
                                        showClientTasks ||
                                        showClientTimesheets) && (
                                      <div className="mt-1">
                                        <RetainerCategoryStats
                                          client={c}
                                          categoryName={cat}
                                          catStats={catStats}
                                          baseFallback={baseNum}
                                          cycleStart={cycleStart}
                                          cycleEnd={period.end}
                                          variant={
                                            showClientSummary ? 'detailed' : 'compact'
                                          }
                                          showProgressBar
                                          showDaysLeft={offset === 0}
                                          showCycleDates={showClientSummary}
                                        />
                                      </div>
                                      )}
                                    </div>

                                    {isClientPage && showClientSummary && canBilling && !isDollarCategory && (
                                      <button
                                        type="button"
                                        disabled={isRestrictedStaff}
                                        onClick={() => {
                                          if (isRestrictedStaff) return;
                                          if (isCycleLocked(c, cycleStart)) {
                                            window.alert(
                                              'This billing cycle is locked. Unlock it to move hours between categories.',
                                            );
                                            return;
                                          }
                                          setRetainerMoveModal({
                                            client: c,
                                            mStart,
                                            mEnd: period.end,
                                            from: cat,
                                            to: '',
                                            hours: '',
                                          });
                                        }}
                                        className={`shrink-0 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-[9px] font-black uppercase tracking-widest text-slate-700 transition-colors ${
                                          isRestrictedStaff
                                            ? 'opacity-40 cursor-not-allowed'
                                            : 'hover:bg-slate-50'
                                        }`}
                                        title={`Move hours involving ${cat}`}
                                      >
                                        Move
                                      </button>
                                    )}

                                    {isClientPage && showClientTimesheets &&
                                      (hasLogged ? (
                                      <button
                                        type="button"
                                        aria-label="Toggle logged tasks and expenses"
                                        onClick={() =>
                                          setRetainerCategoryOpen((prev) => ({
                                            ...prev,
                                            [`${c.id}__${cycleStart}__${catKey}`]:
                                              !prev[
                                                `${c.id}__${cycleStart}__${catKey}`
                                              ],
                                          }))
                                        }
                                        className="shrink-0 px-3 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-[10px] uppercase tracking-widest flex items-center gap-2 transition-colors"
                                        title="Toggle logged tasks and expenses"
                                      >
                                        {retainerCategoryOpen[
                                          `${c.id}__${cycleStart}__${catKey}`
                                        ] ? (
                                          <ChevronUp className="w-4 h-4" />
                                        ) : (
                                          <ChevronDown className="w-4 h-4" />
                                        )}
                                      </button>
                                    ) : (
                                      <div className="shrink-0 px-3 py-2 rounded-2xl bg-slate-50 text-slate-300 font-black text-[10px] uppercase tracking-widest border border-slate-100">
                                        No logged tasks/expenses
                                      </div>
                                    ))}
                                  </div>
                                  )}

                                  {(showClientTasks || showClientTimesheets) && (
                                  <div className="mt-2 flex flex-col space-y-4">
                                      {(() => {
                                        const catIsDollar = cat === 'Social Ad Budget' || c?.retainerUnits?.[cat] === 'dollar';
                                        return (
                                          <>
                                            {isClientPage && showClientTimesheets &&
                                              retainerCategoryOpen[
                                                `${c.id}__${cycleStart}__${catKey}`
                                              ] && (<div style={{ order: 30 }}>
                                              <h6 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                                                Logged tasks ({categoryTasks.length})
                                              </h6>
                                              {categoryTasks.length === 0 ? (
                                                <p className="text-xs italic text-slate-400">No tasks this period.</p>
                                              ) : (
                                                <div className="space-y-2">
                                                  {categoryTasks.map((task) => (
                                                    <TaskLogTimesheetRow
                                                      key={task.id}
                                                      task={task}
                                                      client={c}
                                                      timesheets={timesheets}
                                                      getTodoStateForCycle={getTodoStateForCycle}
                                                      getBillingPeriod={getBillingPeriod}
                                                      todoCategoryKey={todoCategoryKey}
                                                      formatTime={formatTime}
                                                      getTaskDuration={getTaskDuration}
                                                      headerLine={new Date(task.clockInTime).toLocaleDateString()}
                                                      canEdit={!isRestrictedStaff}
                                                      canDelete={!isRestrictedStaff}
                                                      onEdit={
                                                        !isRestrictedStaff
                                                          ? (t) => startEditing('task', t)
                                                          : undefined
                                                      }
                                                      onDelete={
                                                        !isRestrictedStaff
                                                          ? (t) =>
                                                              setDeleteConfirm({
                                                                collection: 'taskLogs',
                                                                id: t.id,
                                                                title: 'this task record',
                                                              })
                                                          : undefined
                                                      }
                                                    />
                                                  ))}
                                                </div>
                                              )}
                                            </div>)}
                                            {isClientPage && showClientTimesheets &&
                                              retainerCategoryOpen[
                                                `${c.id}__${cycleStart}__${catKey}`
                                              ] && (<div style={{ order: 40 }}>
                                              <h6 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                                                Logged expenses ({categoryExps.length})
                                              </h6>
                                              {categoryExps.length === 0 ? (
                                                <p className="text-xs italic text-slate-400">No expenses this period.</p>
                                              ) : (
                                                <div className="space-y-2">
                                                  {categoryExps.map((exp) => (
                                                    <div
                                                      key={exp.id}
                                                      className="bg-white p-3 rounded-xl border border-slate-100 border-l-4 border-l-blue-400 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2"
                                                    >
                                                      <div className="flex-1 min-w-0">
                                                        <span className="text-[10px] text-slate-400 font-bold">
                                                          {new Date(exp.date).toLocaleDateString()}
                                                        </span>
                                                        {exp.description && (
                                                          <p className="text-xs text-slate-600 italic line-clamp-1 mt-0.5">
                                                            &quot;{exp.description}&quot;
                                                          </p>
                                                        )}
                                                      </div>
                                                      <div className="flex items-center gap-2 shrink-0">
                                                        <span className="font-black text-sm text-blue-500">
                                                          ${exp.finalCost.toFixed(2)}
                                                        </span>
                                                        {!catIsDollar && (
                                                          <span className="text-[10px] text-slate-400">
                                                            {resolveExpenseEquivalentHours(c, exp, cat).toFixed(2)}h
                                                          </span>
                                                        )}
                                                        <button
                                                          onClick={() =>
                                                            setDeleteConfirm({
                                                              collection: 'expenses',
                                                              id: exp.id,
                                                              title: 'this expense',
                                                            })
                                                          }
                                                          className="p-1.5 text-slate-300 hover:text-red-500 transition-colors"
                                                        >
                                                          <Trash2 className="w-4 h-4" />
                                                        </button>
                                                      </div>
                                                    </div>
                                                  ))}
                                                </div>
                                              )}
                                            </div>)}
                                            {isClientPage &&
                                              showClientTasks &&
                                              getTodoStateForCycle &&
                                              updateClientTodo &&
                                              (() => {
                                              const todoState = getTodoStateForCycle(c, cycleStart);
                                              const catTodo = todoState[catKey] || { closed: false, items: [] };
                                              const items = catTodo.items || [];
                                              const displayItems = orderTodosForDisplay(items).filter(
                                                (item) =>
                                                  taskMatchesStatus(item, clientTaskStatusFilter) &&
                                                  itemMatchesDueWindowWithSubtasks(
                                                    item,
                                                    clientTaskDueFilter,
                                                  ),
                                              );
                                              const allDone = items.length > 0 && items.every((i) => i.done);
                                              return (
                                                <div style={{ order: 10 }} className="flex flex-col">
                                                  <h6 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-2 flex-wrap">
                                                    To-do
                                                    {catTodo.closed && (
                                                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[9px] font-bold uppercase">
                                                        Closed for cycle
                                                      </span>
                                                    )}
                                                  </h6>
                                                  {!catTodo.closed && items.length > 0 && clientTodoFiltersAllowReorder && (
                                                    <p className="text-[10px] text-slate-400 mb-2">
                                                      Drag the grip to reorder. Pin keeps tasks at the top.
                                                    </p>
                                                  )}
                                                  {!catTodo.closed && items.length > 0 && !clientTodoFiltersAllowReorder && (
                                                    <p className="text-[10px] text-amber-800/90 mb-2">
                                                      Switch filters to Open + Next 7 days to drag-reorder.
                                                    </p>
                                                  )}
                                                  {catTodo.closed ? (
                                                    <button
                                                      type="button"
                                                      onClick={async () => {
                                                        if (isCycleLocked(c, cycleStart)) return;
                                                        setTodoSaving(true);
                                                        try {
                                                          await updateClientTodo(c, cycleStart, catKey, { ...catTodo, closed: false });
                                                        } finally {
                                                          setTodoSaving(false);
                                                        }
                                                      }}
                                                      disabled={todoSaving}
                                                      className="text-xs font-bold text-slate-600 hover:text-slate-900"
                                                    >
                                                      Re-open category
                                                    </button>
                                                  ) : (
                                                    <>
                                                      {items.length === 0 ? (
                                                        <p className="order-2 text-xs italic text-slate-400 mb-2">No to-do items yet.</p>
                                                      ) : (
                                                        <ul className="order-2 space-y-2 mb-2">
                                                          {displayItems.map((item) => {
                                                            const urgency = getTodoUrgencyStyles(item);
                                                            const assignees = normalizeTodoAssignees(item);
                                                            const subs = getSubtasks(item);
                                                            const clientComposerMatch =
                                                              !!clientSubtaskComposer &&
                                                              String(clientSubtaskComposer.clientId) === String(c.id) &&
                                                              Number(clientSubtaskComposer.cycleStart) === Number(cycleStart) &&
                                                              String(clientSubtaskComposer.categoryKey) === String(catKey) &&
                                                              String(clientSubtaskComposer.parentId) === String(item.id);
                                                            return (
                                                            <li
                                                              key={item.id}
                                                              className={`client-task-row flex flex-col gap-2 rounded-lg p-2 min-w-0 max-w-full ${urgency.rowClass}`}
                                                            >
                                                              <div
                                                                className="flex flex-col gap-2 w-full min-w-0 max-w-full"
                                                                onDragOver={(e) => {
                                                                  if (todoSaving || isCycleLocked(c, cycleStart) || !clientTodoFiltersAllowReorder) return;
                                                                  e.preventDefault();
                                                                  e.dataTransfer.dropEffect = 'move';
                                                                }}
                                                                onDrop={(e) => {
                                                                  e.preventDefault();
                                                                  if (todoSaving || isCycleLocked(c, cycleStart) || !clientTodoFiltersAllowReorder) return;
                                                                  const drag = readTodoDragPayload(e.dataTransfer);
                                                                  if (!drag) return;
                                                                  const result = applyTodoListDragDrop(items, drag, {
                                                                    type: 'before-primary',
                                                                    primaryId: item.id,
                                                                  });
                                                                  if (result.error) {
                                                                    window.alert(result.error);
                                                                    return;
                                                                  }
                                                                  if (!result.ok) return;
                                                                  setTodoSaving(true);
                                                                  updateClientTodo(c, cycleStart, catKey, {
                                                                    ...catTodo,
                                                                    items: result.items,
                                                                  }).finally(() => setTodoSaving(false));
                                                                }}
                                                              >
                                                              <div className="flex items-start gap-2 w-full min-w-0">
                                                              <span
                                                                draggable={!(todoSaving || isCycleLocked(c, cycleStart)) && clientTodoFiltersAllowReorder}
                                                                onDragStart={(e) => {
                                                                  writeTodoDragPayload(e.dataTransfer, {
                                                                    kind: 'primary',
                                                                    id: item.id,
                                                                  });
                                                                }}
                                                                className="cursor-grab active:cursor-grabbing text-slate-300 hover:text-slate-500 shrink-0 select-none touch-none mt-0.5"
                                                                title="Drag to reorder"
                                                              >
                                                                <GripVertical className="w-4 h-4" aria-hidden />
                                                              </span>
                                                              <button
                                                                type="button"
                                                                disabled={todoSaving || isCycleLocked(c, cycleStart)}
                                                                title={item.pinned ? 'Unpin from top' : 'Pin to top'}
                                                                onClick={async () => {
                                                                  if (isCycleLocked(c, cycleStart)) return;
                                                                  setTodoSaving(true);
                                                                  try {
                                                                    const next = toggleTodoPinnedById(items, item.id);
                                                                    await updateClientTodo(c, cycleStart, catKey, {
                                                                      ...catTodo,
                                                                      items: next,
                                                                    });
                                                                  } finally {
                                                                    setTodoSaving(false);
                                                                  }
                                                                }}
                                                                className={`shrink-0 p-1.5 rounded-lg border transition-colors ${
                                                                  item.pinned
                                                                    ? 'border-amber-200 bg-amber-50 text-amber-700'
                                                                    : 'border-transparent text-slate-300 hover:text-amber-600 hover:bg-amber-50/80'
                                                                }`}
                                                              >
                                                                <Pin className="w-4 h-4" />
                                                              </button>
                                                              <input
                                                                type="checkbox"
                                                                checked={!!item.done}
                                                                onChange={async () => {
                                                                  if (isCycleLocked(c, cycleStart)) return;
                                                                  await handleTodoCompleteClick(
                                                                    c,
                                                                    cycleStart,
                                                                    catKey,
                                                                    item,
                                                                    catTodo,
                                                                  );
                                                                }}
                                                                disabled={todoSaving}
                                                                className="rounded border-slate-300 text-[#fd7414] focus:ring-[#fd7414] shrink-0 mt-1"
                                                              />
                                                              {todoEditId === item.id ? (
                                                                <input
                                                                  value={todoEditText}
                                                                  onChange={(e) => setTodoEditText(e.target.value)}
                                                                  onBlur={async () => {
                                                                    if (todoEditText.trim() === '' || todoEditText === item.text) {
                                                                      setTodoEditId(null);
                                                                      return;
                                                                    }
                                                                    setTodoSaving(true);
                                                                    try {
                                                                      const next = items.map((i) =>
                                                                        i.id === item.id ? { ...i, text: todoEditText.trim() } : i
                                                                      );
                                                                      await updateClientTodo(c, cycleStart, catKey, { ...catTodo, items: next });
                                                                    } finally {
                                                                      setTodoSaving(false);
                                                                      setTodoEditId(null);
                                                                    }
                                                                  }}
                                                                  onKeyDown={(e) => {
                                                                    if (e.key === 'Enter') e.target.blur();
                                                                    if (e.key === 'Escape') setTodoEditId(null);
                                                                  }}
                                                                  autoFocus
                                                                  className="flex-1 min-w-0 text-sm border border-slate-200 rounded px-2 py-1 outline-none focus:ring-2 focus:ring-[#fd7414]"
                                                                />
                                                              ) : (
                                                                <span
                                                                  className={`flex-1 min-w-0 text-sm break-words [overflow-wrap:anywhere] leading-snug ${urgency.textClass}`}
                                                                  onDoubleClick={() => {
                                                                    if (isCycleLocked(c, cycleStart)) return;
                                                                    setTodoEditId(item.id);
                                                                    setTodoEditText(item.text || '');
                                                                  }}
                                                                >
                                                                  <span className="flex items-center gap-2 flex-wrap">
                                                                    <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                                                                      {item.text || '(no text)'}
                                                                    </span>
                                                                    <TodoApprovalBadge item={item} />
                                                                    {item.recurring && (
                                                                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-widest ${urgency.metaClass}`}>
                                                                        Recurring
                                                                      </span>
                                                                    )}
                                                                    {item.dueDate && (
                                                                      <span className={`text-[10px] font-black uppercase tracking-widest ${urgency.metaClass}`}>
                                                                        Due {new Date(item.dueDate).toLocaleDateString()}
                                                                      </span>
                                                                    )}
                                                                  </span>
                                                                </span>
                                                              )}
                                                              </div>
                                                              <div className="flex flex-wrap items-center gap-2 w-full min-w-0 pl-8 sm:pl-10">
                                                              {renderAssigneeMultiSelect({
                                                                openKey: `todo_item__${c.id}__${cycleStart}__${catKey}__${item.id}`,
                                                                client: c,
                                                                value: assignees,
                                                                className: 'w-full min-w-0 sm:w-auto',
                                                                disabled: todoSaving || isCycleLocked(c, cycleStart),
                                                                onChange: async (nextAssignees) => {
                                                                  if (isCycleLocked(c, cycleStart)) return;
                                                                  setTodoSaving(true);
                                                                  try {
                                                                    const next = items.map((i) =>
                                                                      i.id === item.id
                                                                        ? { ...i, assigneeEmails: nextAssignees }
                                                                        : i
                                                                    );
                                                                    await updateClientTodo(c, cycleStart, catKey, {
                                                                      ...catTodo,
                                                                      items: next,
                                                                    });
                                                                  } finally {
                                                                    setTodoSaving(false);
                                                                  }
                                                                },
                                                              })}
                                                              <button
                                                                type="button"
                                                                disabled={todoSaving}
                                                                onClick={() => {
                                                                  setTodoAddOptionsModalCatKey(null);
                                                                  openTodoEditOptionsModal(c, cycleStart, catKey, item);
                                                                }}
                                                                className="px-3 py-2 rounded-xl bg-white/90 border border-slate-200 text-xs font-black text-slate-600 uppercase tracking-widest hover:bg-white transition-all shrink-0"
                                                                title="Due date and recurrence"
                                                              >
                                                                Options
                                                              </button>
                                                              {!item.done && (
                                                                <button
                                                                  type="button"
                                                                  onClick={() => {
                                                                    const row = {
                                                                      categoryKey: catKey,
                                                                      categoryLabel: cat,
                                                                      item,
                                                                    };
                                                                    const target = buildKioskBillingTargetFromTodoRow(
                                                                      row,
                                                                      c,
                                                                      projects,
                                                                      todoCategoryKey,
                                                                      'General / Unclassified',
                                                                    );
                                                                    navigateToKioskWithTask(c.name, target);
                                                                  }}
                                                                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-[#fd7414] text-white text-[10px] font-black uppercase tracking-widest hover:bg-[#e66a12] shrink-0"
                                                                  title="Start timer on kiosk"
                                                                >
                                                                  <Play className="w-3.5 h-3.5" aria-hidden />
                                                                  Start
                                                                </button>
                                                              )}
                                                              <button
                                                                type="button"
                                                                onClick={async () => {
                                                                  if (isCycleLocked(c, cycleStart)) return;
                                                                  setTodoSaving(true);
                                                                  try {
                                                                    const next = items.filter((i) => i.id !== item.id);
                                                                    await updateClientTodo(c, cycleStart, catKey, { ...catTodo, items: next });
                                                                  } finally {
                                                                    setTodoSaving(false);
                                                                  }
                                                                }}
                                                                disabled={todoSaving}
                                                                className="p-1 text-slate-300 hover:text-red-500"
                                                              >
                                                                <Trash2 className="w-4 h-4" />
                                                              </button>
                                                              </div>
                                                              </div>
                                                              {!isCycleLocked(c, cycleStart) ? (
                                                                <div className="pl-8 pr-1 pt-1 pb-0.5">
                                                                  <TodoEstimateHoursSlider
                                                                    compact
                                                                    value={Number(item.estimatedHours) || 0}
                                                                    categoryHours={
                                                                      Number(c?.retainers?.[cat] || 0) ||
                                                                      null
                                                                    }
                                                                    disabled={todoSaving}
                                                                    onCommit={async (hrs) => {
                                                                      const estimatedHours =
                                                                        normalizeTodoEstimatedHours(hrs);
                                                                      if (
                                                                        estimatedHours ===
                                                                          (item.estimatedHours ?? null) ||
                                                                        (estimatedHours === null &&
                                                                          !item.estimatedHours)
                                                                      ) {
                                                                        return;
                                                                      }
                                                                      setTodoSaving(true);
                                                                      try {
                                                                        const next = items.map((i) =>
                                                                          i.id === item.id
                                                                            ? { ...i, estimatedHours }
                                                                            : i,
                                                                        );
                                                                        await updateClientTodo(
                                                                          c,
                                                                          cycleStart,
                                                                          catKey,
                                                                          { ...catTodo, items: next },
                                                                        );
                                                                      } finally {
                                                                        setTodoSaving(false);
                                                                      }
                                                                    }}
                                                                  />
                                                                </div>
                                                              ) : null}
                                                              {attachClientDriveFile && (
                                                                <TodoItemAttachments
                                                                  item={item}
                                                                  client={c}
                                                                  cycleStart={cycleStart}
                                                                  categoryKey={catKey}
                                                                  disabled={
                                                                    todoSaving || isCycleLocked(c, cycleStart)
                                                                  }
                                                                  onAttachDriveFile={attachClientDriveFile}
                                                                  onRemove={removeClientDocument}
                                                                />
                                                              )}
                                                              {updateClientTodo ? (
                                                                <TodoItemEmailAttachments
                                                                  item={item}
                                                                  client={c}
                                                                  disabled={
                                                                    todoSaving ||
                                                                    isCycleLocked(c, cycleStart)
                                                                  }
                                                                  onAttach={async (record) => {
                                                                    const next = items.map((i) =>
                                                                      i.id === item.id
                                                                        ? addEmailAttachmentToItem(
                                                                            i,
                                                                            record,
                                                                          )
                                                                        : i,
                                                                    );
                                                                    await updateClientTodo(
                                                                      c,
                                                                      cycleStart,
                                                                      catKey,
                                                                      {
                                                                        ...catTodo,
                                                                        items: next,
                                                                      },
                                                                    );
                                                                  }}
                                                                  onRemove={async (attachmentId) => {
                                                                    const next = items.map((i) =>
                                                                      i.id === item.id
                                                                        ? removeEmailAttachmentFromItem(
                                                                            i,
                                                                            attachmentId,
                                                                          )
                                                                        : i,
                                                                    );
                                                                    await updateClientTodo(
                                                                      c,
                                                                      cycleStart,
                                                                      catKey,
                                                                      {
                                                                        ...catTodo,
                                                                        items: next,
                                                                      },
                                                                    );
                                                                  }}
                                                                />
                                                              ) : null}
                                                              <TaskNotesSection
                                                                item={item}
                                                                allItems={catTodo?.items || [item]}
                                                                onPersistItems={(nextItems) =>
                                                                  updateClientTodo(c, cycleStart, catKey, {
                                                                    ...catTodo,
                                                                    items: nextItems,
                                                                  })
                                                                }
                                                                user={user}
                                                                staffEmails={assignableEmails}
                                                                adminUsers={adminUsers}
                                                                client={c}
                                                                cycleStart={cycleStart}
                                                                categoryKey={catKey}
                                                                disabled={
                                                                  todoSaving || isCycleLocked(c, cycleStart)
                                                                }
                                                                compact
                                                              />
                                                              {subs.length > 0 && (
                                                                <ul className="ml-3 border-l border-slate-200 pl-3 space-y-2 w-full min-w-0 max-w-full overflow-x-hidden">
                                                                  {subs.map((sub) => {
                                                                    const su = getTodoUrgencyStyles(sub);
                                                                    const subAs = Array.isArray(sub.assigneeEmails)
                                                                      ? sub.assigneeEmails
                                                                          .map((e) => String(e || '').trim().toLowerCase())
                                                                          .filter(Boolean)
                                                                      : [];
                                                                    return (
                                                                      <li
                                                                        key={sub.id}
                                                                        className={`flex flex-col gap-2 rounded-lg px-2 py-2 min-w-0 max-w-full w-full overflow-hidden ${su.rowClass}`}
                                                                      >
                                                                        <div className="flex items-start gap-2 w-full min-w-0">
                                                                        <input
                                                                          type="checkbox"
                                                                          checked={!!sub.done}
                                                                          onChange={async () => {
                                                                            if (isCycleLocked(c, cycleStart)) return;
                                                                            setTodoSaving(true);
                                                                            try {
                                                                              const next = items.map((i) =>
                                                                                i.id === item.id
                                                                                  ? mapItemSubtasks(i, (s) =>
                                                                                      s.id === sub.id
                                                                                        ? {
                                                                                            ...s,
                                                                                            done: !s.done,
                                                                                            doneAt: !s.done ? Date.now() : null,
                                                                                          }
                                                                                        : s,
                                                                                    )
                                                                                  : i,
                                                                              );
                                                                              await updateClientTodo(c, cycleStart, catKey, {
                                                                                ...catTodo,
                                                                                items: next,
                                                                              });
                                                                            } finally {
                                                                              setTodoSaving(false);
                                                                            }
                                                                          }}
                                                                          disabled={todoSaving}
                                                                          className="rounded border-slate-300 text-[#fd7414] w-4 h-4 shrink-0 mt-0.5"
                                                                        />
                                                                        <span className={`flex-1 min-w-0 text-sm font-bold break-words [overflow-wrap:anywhere] leading-snug ${su.textClass}`}>
                                                                          {safeDisplayForReact(sub.text) || '(sub-task)'}
                                                                        </span>
                                                                        </div>
                                                                        <div className="flex flex-wrap items-center gap-2 w-full min-w-0 pl-6">
                                                                        {renderAssigneeMultiSelect({
                                                                          openKey: `client_sub__${c.id}__${cycleStart}__${catKey}__${item.id}__${sub.id}`,
                                                                          client: c,
                                                                          value: subAs,
                                                                          className: 'w-full min-w-0 sm:w-auto',
                                                                          disabled: todoSaving || isCycleLocked(c, cycleStart),
                                                                          onChange: async (nextAssignees) => {
                                                                            if (isCycleLocked(c, cycleStart)) return;
                                                                            setTodoSaving(true);
                                                                            try {
                                                                              const next = items.map((i) =>
                                                                                i.id === item.id
                                                                                  ? mapItemSubtasks(i, (s) =>
                                                                                      s.id === sub.id
                                                                                        ? { ...s, assigneeEmails: nextAssignees }
                                                                                        : s,
                                                                                    )
                                                                                  : i,
                                                                              );
                                                                              await updateClientTodo(c, cycleStart, catKey, {
                                                                                ...catTodo,
                                                                                items: next,
                                                                              });
                                                                            } finally {
                                                                              setTodoSaving(false);
                                                                              setAssigneePickerOpenKey(null);
                                                                            }
                                                                          },
                                                                        })}
                                                                        <button
                                                                          type="button"
                                                                          disabled={todoSaving || isCycleLocked(c, cycleStart)}
                                                                          onClick={() =>
                                                                            openTodoEditOptionsModal(c, cycleStart, catKey, item, sub)
                                                                          }
                                                                          className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-[9px] font-black uppercase text-slate-700"
                                                                        >
                                                                          Due
                                                                        </button>
                                                                        <button
                                                                          type="button"
                                                                          disabled={todoSaving || isCycleLocked(c, cycleStart)}
                                                                          onClick={async () => {
                                                                            if (isCycleLocked(c, cycleStart)) return;
                                                                            if (!window.confirm('Remove this sub-task?')) return;
                                                                            setTodoSaving(true);
                                                                            try {
                                                                              const next = removeSubtaskFromItems(
                                                                                items,
                                                                                item.id,
                                                                                sub.id,
                                                                              );
                                                                              await updateClientTodo(c, cycleStart, catKey, {
                                                                                ...catTodo,
                                                                                items: next,
                                                                              });
                                                                            } finally {
                                                                              setTodoSaving(false);
                                                                            }
                                                                          }}
                                                                          className="p-1 text-slate-300 hover:text-red-500"
                                                                        >
                                                                          <Trash2 className="w-4 h-4" />
                                                                        </button>
                                                                        </div>
                                                                      </li>
                                                                    );
                                                                  })}
                                                                </ul>
                                                              )}
                                                              <div className="pl-1 w-full">
                                                                {!clientComposerMatch ? (
                                                                  <button
                                                                    type="button"
                                                                    disabled={todoSaving || isCycleLocked(c, cycleStart)}
                                                                    onClick={() => {
                                                                      setClientSubtaskComposer({
                                                                        clientId: c.id,
                                                                        cycleStart,
                                                                        categoryKey: catKey,
                                                                        parentId: item.id,
                                                                      });
                                                                      setClientSubtaskText('');
                                                                      setClientSubtaskDue('');
                                                                      setClientSubtaskAssignees([]);
                                                                    }}
                                                                    className="text-[10px] font-black uppercase tracking-widest text-[#fd7414] hover:underline disabled:opacity-40"
                                                                  >
                                                                    + Add sub-task
                                                                  </button>
                                                                ) : (
                                                                  <div className="flex flex-col sm:flex-row flex-wrap gap-2 items-start sm:items-end bg-white rounded-xl p-3 border border-slate-200">
                                                                    <input
                                                                      type="text"
                                                                      value={clientSubtaskText}
                                                                      onChange={(e) => setClientSubtaskText(e.target.value)}
                                                                      placeholder="Sub-task description"
                                                                      className="flex-1 min-w-[140px] border border-slate-200 rounded-lg px-2 py-2 text-sm"
                                                                    />
                                                                    <input
                                                                      type="date"
                                                                      value={clientSubtaskDue}
                                                                      max={item.dueDate ? asDateInput(item.dueDate) : undefined}
                                                                      onChange={(e) => setClientSubtaskDue(e.target.value)}
                                                                      className="border border-slate-200 rounded-lg px-2 py-2 text-sm"
                                                                    />
                                                                    {renderAssigneeMultiSelect({
                                                                      openKey: `client_sub_add__${c.id}__${cycleStart}__${catKey}__${item.id}`,
                                                                      client: c,
                                                                      value: clientSubtaskAssignees,
                                                                      disabled: todoSaving,
                                                                      onChange: (next) => setClientSubtaskAssignees(next),
                                                                    })}
                                                                    <div className="flex gap-2">
                                                                      <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                          setClientSubtaskComposer(null);
                                                                          setClientSubtaskText('');
                                                                          setClientSubtaskDue('');
                                                                          setClientSubtaskAssignees([]);
                                                                        }}
                                                                        className="px-3 py-2 rounded-lg text-xs font-bold text-slate-600 bg-slate-100"
                                                                      >
                                                                        Cancel
                                                                      </button>
                                                                      <button
                                                                        type="button"
                                                                        disabled={todoSaving || !clientSubtaskText.trim()}
                                                                        onClick={async () => {
                                                                          if (!clientSubtaskText.trim()) return;
                                                                          const rawDue = parseDateInputToMs(clientSubtaskDue);
                                                                          if (
                                                                            parentDueCapMs(item) &&
                                                                            rawDue &&
                                                                            rawDue > parentDueCapMs(item)
                                                                          ) {
                                                                            window.alert(
                                                                              'Sub-task due cannot be after the primary task due date.',
                                                                            );
                                                                            return;
                                                                          }
                                                                          const dueDate = clampSubtaskDueToParent(item, rawDue);
                                                                          const sub = newSubtaskTemplate({
                                                                            text: clientSubtaskText.trim(),
                                                                            dueDate,
                                                                            assigneeEmails: clientSubtaskAssignees,
                                                                          });
                                                                          setTodoSaving(true);
                                                                          try {
                                                                            const next = addSubtaskToItems(items, item.id, sub);
                                                                            await updateClientTodo(c, cycleStart, catKey, {
                                                                              ...catTodo,
                                                                              items: next,
                                                                            });
                                                                            setClientSubtaskComposer(null);
                                                                            setClientSubtaskText('');
                                                                            setClientSubtaskDue('');
                                                                            setClientSubtaskAssignees([]);
                                                                          } finally {
                                                                            setTodoSaving(false);
                                                                          }
                                                                        }}
                                                                        className="px-3 py-2 rounded-lg text-xs font-black uppercase bg-[#fd7414] text-white disabled:opacity-40"
                                                                      >
                                                                        Save
                                                                      </button>
                                                                    </div>
                                                                  </div>
                                                                )}
                                                              </div>
                                                            </li>
                                                          )})}
                                                        </ul>
                                                      )}
                                                      <div className="order-1 space-y-2 mb-3">
                                                        <div className="flex flex-wrap gap-2 items-center">
                                                          <input
                                                            type="text"
                                                            value={todoAddTextDraft[catKey] || ''}
                                                            onChange={(e) =>
                                                              setTodoAddTextDraft((prev) => ({
                                                                ...prev,
                                                                [catKey]: e.target.value,
                                                              }))
                                                            }
                                                            placeholder="New to-do..."
                                                            className="flex-1 min-w-[160px] bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                                                            onKeyDown={(e) => {
                                                              if (e.key !== 'Enter') return;
                                                              e.preventDefault();
                                                              (async () => {
                                                                if (isCycleLocked(c, cycleStart)) return;
                                                                const text = (todoAddTextDraft[catKey] || '').trim();
                                                                if (!text) return;
                                                                setTodoSaving(true);
                                                                try {
                                                                  const dueDate = parseDateInputToMs(todoAddDueDraft[catKey] || '');
                                                                  const recurrence = getDraftRecurrence(catKey, dueDate);
                                                                  const nid = `todo_${Date.now()}_${Math.random().toString(36).slice(2)}`;
                                                                  const newItem = {
                                                                    id: nid,
                                                                    text,
                                                                    done: false,
                                                                    doneAt: null,
                                                                    pinned: false,
                                                                    recurring: !!recurrence,
                                                                    recurringId: recurrence ? nid : null,
                                                                    dueDate,
                                                                    assigneeEmails: getDraftAssigneeEmails(catKey),
                                                                    recurrence,
                                                                    estimatedHours: getDraftEstimatedHours(catKey),
                                                                    ...getDraftExpenseFields(catKey),
                                                                  };
                                                                  await updateClientTodo(c, cycleStart, catKey, {
                                                                    ...catTodo,
                                                                    closed: false,
                                                                    items: [...items, newItem],
                                                                  });
                                                                  setTodoAddTextDraft((prev) => ({
                                                                    ...prev,
                                                                    [catKey]: '',
                                                                  }));
                                                                  resetTodoAddDraftOptionsForCategory(catKey);
                                                                } finally {
                                                                  setTodoSaving(false);
                                                                }
                                                              })();
                                                            }}
                                                          />
                                                          {renderAssigneeMultiSelect({
                                                            openKey: `todo_add__${c.id}__${cycleStart}__${catKey}`,
                                                            client: c,
                                                            value: getDraftAssigneeEmails(catKey),
                                                            disabled: todoSaving || isCycleLocked(c, cycleStart),
                                                            onChange: (nextAssignees) =>
                                                              setTodoAddAssigneesDraft((prev) => ({
                                                                ...prev,
                                                                [catKey]: nextAssignees,
                                                              })),
                                                          })}
                                                          <button
                                                            type="button"
                                                            onClick={() => {
                                                              setTodoEditOptionsTarget(null);
                                                              setTodoAddOptionsModalCatKey(catKey);
                                                            }}
                                                            className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-black text-slate-600 uppercase tracking-widest hover:bg-slate-50 transition-all shrink-0"
                                                            title="Due date, estimate, and recurrence"
                                                          >
                                                            Options
                                                          </button>
                                                          <button
                                                            type="button"
                                                            disabled={
                                                              todoSaving ||
                                                              !String(todoAddTextDraft[catKey] || '').trim()
                                                            }
                                                            onClick={async () => {
                                                              if (isCycleLocked(c, cycleStart)) return;
                                                              const text = (todoAddTextDraft[catKey] || '').trim();
                                                              if (!text) return;
                                                              setTodoSaving(true);
                                                              try {
                                                                const dueDate = parseDateInputToMs(todoAddDueDraft[catKey] || '');
                                                                const recurrence = getDraftRecurrence(catKey, dueDate);
                                                                const nid = `todo_${Date.now()}_${Math.random().toString(36).slice(2)}`;
                                                                const newItem = {
                                                                  id: nid,
                                                                  text,
                                                                  done: false,
                                                                  doneAt: null,
                                                                  pinned: false,
                                                                  recurring: !!recurrence,
                                                                  recurringId: recurrence ? nid : null,
                                                                  dueDate,
                                                                  assigneeEmails: getDraftAssigneeEmails(catKey),
                                                                  recurrence,
                                                                  estimatedHours: getDraftEstimatedHours(catKey),
                                                                  ...getDraftExpenseFields(catKey),
                                                                };
                                                                await updateClientTodo(c, cycleStart, catKey, {
                                                                  ...catTodo,
                                                                  closed: false,
                                                                  items: [...items, newItem],
                                                                });
                                                                setTodoAddTextDraft((prev) => ({
                                                                  ...prev,
                                                                  [catKey]: '',
                                                                }));
                                                                resetTodoAddDraftOptionsForCategory(catKey);
                                                              } finally {
                                                                setTodoSaving(false);
                                                              }
                                                            }}
                                                            className="px-4 py-2 rounded-xl bg-[#fd7414] text-white font-bold text-sm disabled:opacity-40 shrink-0"
                                                          >
                                                            Add
                                                          </button>
                                                        </div>
                                                      </div>
                                                    </>
                                                  )}
                                                </div>
                                              );
                                            })()}
                                            {isClientPage && showClientTasks && (
                                            <div style={{ order: 20 }}>
                                              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                                                Cycle note
                                              </label>
                                              <MentionTextarea
                                                value={
                                                  cycleNotesDraft[noteKey] ??
                                                  (existingNote || '')
                                                }
                                                onChange={(next) =>
                                                  setCycleNotesDraft((prev) => ({
                                                    ...prev,
                                                    [noteKey]: next,
                                                  }))
                                                }
                                                staffEmails={staffEmails.length ? staffEmails : assignableEmails}
                                                adminUsers={adminUsers}
                                                rows={3}
                                                textareaClassName="w-full bg-white border border-slate-200 p-3 rounded-xl font-medium text-xs outline-none focus:ring-2 focus:ring-[#fd7414] min-h-[70px]"
                                                placeholder="Cycle note for this category. Use @name to tag a teammate."
                                              />
                                              <div className="flex justify-end mt-2">
                                                <button
                                                  onClick={async () => {
                                                    const value =
                                                      cycleNotesDraft[noteKey] ??
                                                      existingNote ??
                                                      '';
                                                    if (isCycleLocked(c, cycleStart)) {
                                                      window.alert(
                                                        'This billing cycle is locked. Unlock to edit cycle notes.',
                                                      );
                                                      return;
                                                    }
                                                    setCycleNotesSaving((prev) => ({
                                                      ...prev,
                                                      [noteKey]: true,
                                                    }));
                                                    try {
                                                      await setDoc(
                                                        doc('clientNotes', c.id),
                                                        {
                                                          cycleNotes: {
                                                            [String(cycleStart)]: {
                                                              [catKey]: value,
                                                            },
                                                          },
                                                        },
                                                        { merge: true },
                                                      );
                                                      notifyTextMentions?.({
                                                        text: value,
                                                        prevText: existingNote || '',
                                                        title: `Cycle note · ${c.name} · ${cat}`,
                                                        clientId: c.id,
                                                        clientName: c.name,
                                                        categoryKey: catKey,
                                                      });
                                                      logAudit?.({
                                                        type: 'retainer_cycle_note_saved',
                                                        entityType: 'client',
                                                        entityId: c.id,
                                                        clientId: c.id,
                                                        cycleStart,
                                                        meta: { category: cat },
                                                      });
                                                    } catch (err) {
                                                      window.alert(
                                                        `Could not save cycle note (${cat}): ${
                                                          err?.message || String(err)
                                                        }`,
                                                        );
                                                      } finally {
                                                        setCycleNotesSaving((prev) => ({
                                                          ...prev,
                                                          [noteKey]: false,
                                                        }));
                                                      }
                                                    }}
                                                    disabled={!!cycleNotesSaving[noteKey]}
                                                    className="px-3 py-1 rounded-xl bg-slate-100 text-slate-600 text-[10px] font-black uppercase tracking-widest hover:bg-slate-200 transition-all disabled:opacity-30"
                                                  >
                                                    Save Note
                                                  </button>
                                                </div>
                                            </div>
                                            )}
                                            {isClientPage && showClientTimesheets && (
                                              <div style={{ order: 25, marginTop: 10 }}>
                                                {hasLogged ? (
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      setRetainerCategoryOpen((prev) => ({
                                                        ...prev,
                                                        [`${c.id}__${cycleStart}__${catKey}`]:
                                                          !prev[
                                                            `${c.id}__${cycleStart}__${catKey}`
                                                          ],
                                                      }))
                                                    }
                                                    className="w-full sm:w-auto px-3 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-[10px] uppercase tracking-widest flex items-center justify-between gap-3 transition-colors text-left"
                                                    title="Toggle logged tasks and expenses"
                                                  >
                                                    <span>Logged tasks &amp; expenses</span>
                                                    {retainerCategoryOpen[
                                                      `${c.id}__${cycleStart}__${catKey}`
                                                    ] ? (
                                                      <ChevronUp className="w-4 h-4 shrink-0" />
                                                    ) : (
                                                      <ChevronDown className="w-4 h-4 shrink-0" />
                                                    )}
                                                  </button>
                                                ) : (
                                                  <div className="w-full sm:w-auto px-3 py-2 rounded-2xl bg-slate-50 text-slate-300 font-black text-[10px] uppercase tracking-widest border border-slate-100">
                                                    No logged tasks/expenses
                                                  </div>
                                                )}
                                              </div>
                                            )}
                                          </>
                                        );
                                      })()}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                  {isClientPage && showClientProjectsTab && (
                    <ClientCustomProjectsPanel
                      client={c}
                      clientProjects={clientProjects}
                      taskLogs={taskLogs}
                      cycleStartMs={mStart}
                      getTaskDuration={getTaskDuration}
                      getTodoStateForCycle={getTodoStateForCycle}
                      updateClientTodo={updateClientTodo}
                      todoCategoryKey={todoCategoryKey}
                      assignableEmails={assignableEmails}
                      isCycleLocked={isCycleLocked}
                      setProjectModal={setProjectModal}
                      setProjectValues={setProjectValues}
                      setProjectEditError={setProjectEditError}
                      setProjectEditModal={setProjectEditModal}
                      setProjectEditValues={setProjectEditValues}
                      setDeleteConfirm={setDeleteConfirm}
                      updateDoc={updateDoc}
                      firestoreDoc={doc}
                      logAudit={logAudit}
                      readOnly={isRestrictedStaff}
                      setManualTaskModal={setManualTaskModal}
                      setManualTaskValues={setManualTaskValues}
                      user={user}
                      onOpenTodoItemOptions={openTodoEditOptionsModal}
                      attachProjectDriveFile={attachProjectDriveFile}
                      removeProjectAttachment={removeProjectAttachment}
                      attachClientDriveFile={attachClientDriveFile}
                      removeClientDocument={removeClientDocument}
                    />
                  )}
                  </div>

                  {legacyProjectsEnabled && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedProjectsExpenses((prev) => ({
                          ...prev,
                          [c.id]: !prev[c.id],
                        }))
                      }
                      className="w-full flex items-center justify-between gap-2 p-4 border-t border-slate-200 bg-slate-50/80 hover:bg-slate-100/80 transition-colors text-left"
                    >
                      <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                        Custom Projects and Expenses
                      </span>
                      <span className="text-slate-400" aria-hidden>
                        {expandedProjectsExpenses[c.id] ? (
                          <ChevronUp className="w-5 h-5" />
                        ) : (
                          <ChevronDown className="w-5 h-5" />
                        )}
                      </span>
                    </button>
                    {expandedProjectsExpenses[c.id] && (
                    <ClientCustomProjectsPanel
                      client={c}
                      clientProjects={clientProjects}
                      taskLogs={taskLogs}
                      cycleStartMs={mStart}
                      getTaskDuration={getTaskDuration}
                      getTodoStateForCycle={getTodoStateForCycle}
                      updateClientTodo={updateClientTodo}
                      todoCategoryKey={todoCategoryKey}
                      assignableEmails={assignableEmails}
                      isCycleLocked={isCycleLocked}
                      setProjectModal={setProjectModal}
                      setProjectValues={setProjectValues}
                      setProjectEditError={setProjectEditError}
                      setProjectEditModal={setProjectEditModal}
                      setProjectEditValues={setProjectEditValues}
                      setDeleteConfirm={setDeleteConfirm}
                      updateDoc={updateDoc}
                      firestoreDoc={doc}
                      logAudit={logAudit}
                      readOnly={isRestrictedStaff}
                      onOpenTodoItemOptions={openTodoEditOptionsModal}
                      attachProjectDriveFile={attachProjectDriveFile}
                      removeProjectAttachment={removeProjectAttachment}
                      attachClientDriveFile={attachClientDriveFile}
                      removeClientDocument={removeClientDocument}
                    />
                    )}
                  </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Billing Tab */}
      {adminTab === 'billing' && (
        <div className="space-y-6">
          <div className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-sm space-y-6">
            <div className="border-b border-slate-50 pb-6 flex justify-between items-center">
              <h3 className="font-black text-xl text-slate-900 tracking-tight flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-[#fd7414]" /> Additional
                Retainer Hours
              </h3>
              {addonNeedsInvoiceCount > 0 && (
                <span className="bg-red-100 text-red-600 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">
                  {addonNeedsInvoiceCount} need invoicing
                </span>
              )}
                            {/* Global manual add moved to per-client controls */}
            </div>

            <div className="space-y-3">
              {addons.length === 0 ? (
                <p className="text-sm italic text-slate-400">
                  No add-on requests.
                </p>
              ) : (
                addons.map((a) => (
                  <div
                    key={a.id}
                    className={`p-5 rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border ${
                      a.status === 'pending'
                        ? 'bg-orange-50 border-orange-100'
                        : 'bg-slate-50 border-slate-100'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-black text-slate-800">
                          {a.clientName}
                        </span>
                        <span className="text-[10px] text-slate-400 font-bold">
                          {new Date(a.date).toLocaleDateString()}
                        </span>
                        {a.status === 'pending' && (
                          <span className="bg-orange-200 text-orange-700 px-2 py-0.5 rounded text-[8px] font-black uppercase">
                            Pending Billing
                          </span>
                        )}
                        {a.notificationState?.adminNeedsInvoice && (
                          <span className="bg-red-100 text-red-600 px-2 py-0.5 rounded text-[8px] font-black uppercase">
                            Invoice Next Cycle
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-600 font-black">
                        +{a.hours} hours requested
                      </p>
                      {a.notes && (
                        <p className="text-xs text-slate-500 italic mt-1">
                          &quot;{a.notes}&quot;
                        </p>
                      )}
                    </div>
                    <div className="flex gap-2">
                      {a.status === 'pending' && (
                        <button
                          onClick={() =>
                            updateDoc(doc('addons', a.id), {
                              status: 'invoiced',
                              notificationState: {
                                ...(a.notificationState || {}),
                                adminNeedsInvoice: false,
                              },
                            })
                              .then(() =>
                                logAudit?.({
                                  type: 'addon_marked_invoiced',
                                  entityType: 'addon',
                                  entityId: a.id,
                                  clientId: a.clientId,
                                  cycleStart: a.billingCycleStart || null,
                                }),
                              )
                          }
                          className="bg-black hover:bg-slate-800 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2"
                        >
                          <CheckSquare className="w-3 h-3" /> Mark Invoiced
                        </button>
                      )}
                      <button
                        onClick={() =>
                          setDeleteConfirm({
                            collection: 'addons',
                            id: a.id,
                            title: 'this add-on request',
                          })
                        }
                        className="p-2 text-slate-300 hover:text-red-500 bg-white rounded-xl transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-sm space-y-6">
            <div className="border-b border-slate-50 pb-6 flex justify-between items-center">
              <h3 className="font-black text-xl text-slate-900 tracking-tight flex items-center gap-2">
                <FolderGit2 className="w-5 h-5 text-[#fd7414]" /> Custom
                Projects
              </h3>
              <div className="flex items-center gap-2">
                {projectNeedsReviewCount > 0 && (
                  <span className="bg-orange-100 text-orange-700 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">
                    {projectNeedsReviewCount} to review
                  </span>
                )}
                {projectApprovedCount > 0 && (
                  <span className="bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">
                    {projectApprovedCount} approved
                  </span>
                )}
              </div>
              <button
                onClick={() => clients[0] && setProjectModal(clients[0])}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center gap-2"
              >
                <CheckSquare className="w-3 h-3" /> Manually Add
              </button>
            </div>

            <div className="space-y-4">
              {projects.length === 0 ? (
                <p className="text-sm italic text-slate-400">
                  No custom projects.
                </p>
              ) : (
                projects.map((p) => {
                  const pTasks = taskLogs.filter(
                    (t) => t.projectId === p.id,
                  );
                  const pExps = expenses.filter(
                    (e) => e.projectId === p.id,
                  );
                  const totalHours =
                    pTasks.reduce(
                      (a, b) => a + getTaskDuration(b),
                      0,
                    ) / 3600000;
                  const totalCost = pExps.reduce(
                    (a, b) => a + b.finalCost,
                    0,
                  );

                  return (
                    <div
                      key={p.id}
                      className="p-6 rounded-3xl border border-slate-100 bg-slate-50"
                    >
                      <div className="flex flex-col sm:flex-row justify-between items-start mb-4 gap-4">
                        <div>
                          <div className="flex items-center gap-3 mb-1">
                            <span className="font-black text-lg text-slate-800">
                              {p.title}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest ${
                                p.status === 'requested'
                                  ? 'bg-orange-100 text-orange-600'
                                  : p.status === 'active'
                                  ? 'bg-emerald-100 text-emerald-600'
                                  : p.status === 'closed'
                                  ? 'bg-slate-800 text-white'
                                  : 'bg-slate-200 text-slate-500'
                              }`}
                            >
                              {p.status === 'closed' ? 'Completed' : p.status}
                            </span>
                            {p.notificationState?.adminNeedsReview && (
                              <span className="bg-orange-100 text-orange-700 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest">
                                Needs Review
                              </span>
                            )}
                            {p.notificationState?.adminApproved && (
                              <span className="bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest">
                                Approved
                              </span>
                            )}
                            {p.invoiced && (
                              <span className="bg-blue-100 text-blue-600 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest">
                                Invoiced
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-bold text-slate-500">
                            {p.clientName} • Requested{' '}
                            {new Date(
                              p.createdAt,
                            ).toLocaleDateString()}
                          </div>
                        </div>
                        <div className="flex gap-2 flex-wrap">
                          {p.status === 'requested' &&
                            p.requestDescription &&
                            !p.estimate && (
                              <button
                                onClick={() => {
                                  setEstimateModal(p);
                                  setEstimateValues({
                                    hours: String(p.estimatedHours ?? ''),
                                    cost: String(p.estimatedBudget ?? ''),
                                    notes: String(p.estimate?.notes ?? ''),
                                  });
                                }}
                                className="bg-black hover:bg-slate-800 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"
                              >
                                Send Estimate
                              </button>
                            )}
                          {(p.status === 'approved' ||
                            (p.status === 'requested' && !p.requestDescription)) && (
                            <button
                              onClick={() =>
                                updateDoc(doc('projects', p.id), {
                                  status: 'active',
                                  notificationState: {
                                    ...(p.notificationState || {}),
                                    adminApproved: false,
                                  },
                                })
                              }
                              className="bg-black hover:bg-slate-800 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"
                            >
                              Start Project
                            </button>
                          )}
                          {p.status === 'active' && (
                            <button
                              onClick={() =>
                                updateDoc(doc('projects', p.id), {
                                  status: 'closed',
                                })
                              }
                              className="bg-slate-800 hover:bg-black text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"
                            >
                              Close Project
                            </button>
                          )}
                          {p.status === 'closed' && !p.invoiced && (
                            <button
                              onClick={() =>
                                updateDoc(doc('projects', p.id), {
                                  invoiced: true,
                                })
                              }
                              className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1"
                            >
                              <CheckSquare className="w-3 h-3" /> Mark
                              Invoiced
                            </button>
                          )}
                          <button
                            onClick={() =>
                              setDeleteConfirm({
                                collection: 'projects',
                                id: p.id,
                                title: 'this project',
                              })
                            }
                            className="p-2 text-slate-300 hover:text-red-500 bg-white rounded-xl transition-colors border border-slate-200"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() =>
                              updateDoc(doc('projects', p.id), {
                                archived: !p.archived,
                              })
                            }
                            className="p-2 text-slate-400 hover:text-black bg-white rounded-xl transition-colors border border-slate-200"
                            title={p.archived ? 'Unarchive project' : 'Archive project'}
                          >
                            <FolderGit2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <p className="text-sm text-slate-600 mb-4 bg-white p-4 rounded-2xl italic border border-slate-100">
                        &quot;{p.description}&quot;
                      </p>

                      {p.estimate && (
                        <div className="bg-white border border-slate-100 rounded-2xl p-4 mb-4">
                          <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                            Estimate
                          </div>
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                            <div className="text-sm font-black text-slate-800">
                              {Number(p.estimate.hours || 0).toFixed(1)} hours
                            </div>
                            <div className="text-sm font-black text-[#fd7414]">
                              ${Number(p.estimate.cost || 0).toFixed(2)}
                            </div>
                          </div>
                          {p.estimate.notes && (
                            <div className="text-xs text-slate-500 font-medium italic mt-2">
                              &quot;{p.estimate.notes}&quot;
                            </div>
                          )}
                        </div>
                      )}

                      <div className="bg-white border border-slate-100 rounded-2xl p-4 mb-4">
                        <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                          Timeline
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-bold text-slate-600">
                          <div>
                            Requested:{' '}
                            <span className="text-slate-500">
                              {p.createdAt
                                ? new Date(p.createdAt).toLocaleString()
                                : '—'}
                            </span>
                          </div>
                          <div>
                            Estimate Sent:{' '}
                            <span className="text-slate-500">
                              {p.estimate?.sentAt
                                ? new Date(p.estimate.sentAt).toLocaleString()
                                : '—'}
                            </span>
                          </div>
                          <div>
                            Client Decision:{' '}
                            <span className="text-slate-500">
                              {p.clientDecision?.decidedAt
                                ? new Date(
                                    p.clientDecision.decidedAt,
                                  ).toLocaleString()
                                : '—'}
                            </span>
                          </div>
                          <div>
                            Started:{' '}
                            <span className="text-slate-500">
                              {p.startedAt
                                ? new Date(p.startedAt).toLocaleString()
                                : '—'}
                            </span>
                          </div>
                          <div>
                            Closed:{' '}
                            <span className="text-slate-500">
                              {p.closedAt
                                ? new Date(p.closedAt).toLocaleString()
                                : '—'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="bg-white border border-slate-100 rounded-2xl p-4 mb-4">
                        <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                          Budget Burn
                        </div>
                        <div className="space-y-3">
                          {Number(p.estimatedHours || 0) > 0 && (
                            <div>
                              <div className="flex justify-between text-xs font-bold text-slate-600 mb-1">
                                <span>Hours</span>
                                <span>
                                  {totalHours.toFixed(2)}h /{' '}
                                  {Number(p.estimatedHours || 0).toFixed(2)}h
                                </span>
                              </div>
                              <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                                <div
                                  className="h-2 rounded-full bg-[#fd7414]"
                                  style={{
                                    width: `${Math.min(
                                      100,
                                      (totalHours /
                                        Number(p.estimatedHours || 1)) *
                                        100,
                                    )}%`,
                                  }}
                                />
                              </div>
                            </div>
                          )}
                          {Number(p.estimatedBudget || 0) > 0 && (
                            <div>
                              <div className="flex justify-between text-xs font-bold text-slate-600 mb-1">
                                <span>Cost</span>
                                <span>
                                  ${totalCost.toFixed(2)} / $
                                  {Number(p.estimatedBudget || 0).toFixed(2)}
                                </span>
                              </div>
                              <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                                <div
                                  className="h-2 rounded-full bg-blue-500"
                                  style={{
                                    width: `${Math.min(
                                      100,
                                      (totalCost /
                                        Number(p.estimatedBudget || 1)) *
                                        100,
                                    )}%`,
                                  }}
                                />
                              </div>
                            </div>
                          )}
                          {Number(p.estimatedHours || 0) === 0 &&
                            Number(p.estimatedBudget || 0) === 0 && (
                              <div className="text-xs italic text-slate-400">
                                No estimates set yet.
                              </div>
                            )}
                        </div>
                      </div>

                      <div className="flex gap-6 pt-4 border-t border-slate-200">
                        <div>
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                            Time Tracked
                          </span>
                          <span className="font-black text-[#fd7414] text-lg">
                            {totalHours.toFixed(2)}h
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                            Expenses
                          </span>
                          <span className="font-black text-blue-500 text-lg">
                            ${totalCost.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tasks Tab */}
      {adminTab === 'tasks' && (
        <div className="bg-white p-10 rounded-[40px] border border-slate-100 shadow-sm space-y-10 animate-in fade-in duration-500">
          <div className="bg-slate-50 border border-slate-100 rounded-[32px] p-8 text-left">
            <h3 className="font-black text-xl mb-2">Kiosk Policies</h3>
            <p className="text-slate-400 text-sm font-medium mb-6">
              Changes save automatically and apply to every kiosk device.
            </p>
            <div className="space-y-4">
              <label className="flex items-center gap-3 font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={!!policy?.requireClockOutNote}
                  onChange={(e) =>
                    updatePolicy?.({ requireClockOutNote: e.target.checked })
                  }
                />
                Require a note before clock-out
              </label>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                  Idle reminder (minutes, 0 = off)
                </label>
                <input
                  type="number"
                  min="0"
                  value={policy?.idleReminderMinutes || 0}
                  onChange={(e) =>
                    updatePolicy?.({
                      idleReminderMinutes: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full bg-white border border-slate-200 p-4 rounded-2xl font-black outline-none focus:ring-2 focus:ring-[#fd7414]"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                  Idle failsafe — prompt after no activity (minutes, 0 = off)
                </label>
                <p className="text-xs text-slate-500 font-medium">
                  After this many minutes without keyboard, mouse, or scroll anywhere in the app, staff are asked if they are still working. If they do not respond in time, the shift and any running task end automatically (hours freeze at that moment). A server check also stops abandoned shifts when the browser was closed.
                </p>
                <input
                  type="number"
                  min="0"
                  value={policy?.idleFailsafeMinutes || 0}
                  onChange={(e) =>
                    updatePolicy?.({
                      idleFailsafeMinutes: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full bg-white border border-slate-200 p-4 rounded-2xl font-black outline-none focus:ring-2 focus:ring-[#fd7414]"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                  Idle failsafe — seconds to respond
                </label>
                <p className="text-xs text-slate-500 font-medium">
                  Countdown on the &quot;Still working?&quot; popup. Default 300 (5 minutes) so people have time to notice before hours are frozen.
                </p>
                <input
                  type="number"
                  min="10"
                  value={policy?.idleFailsafeConfirmSeconds ?? 300}
                  onChange={(e) =>
                    updatePolicy?.({
                      idleFailsafeConfirmSeconds: Math.max(
                        10,
                        Number(e.target.value) || 300,
                      ),
                    })
                  }
                  className="w-full bg-white border border-slate-200 p-4 rounded-2xl font-black outline-none focus:ring-2 focus:ring-[#fd7414]"
                />
              </div>
            </div>
          </div>

          <SlackNotificationsCard
            notifySettings={notifySettings}
            updateNotifySettings={updateNotifySettings}
          />

          <EmailDigestCard
            notifySettings={notifySettings}
            updateNotifySettings={updateNotifySettings}
          />

          <StrategySessionRemindersCard
            notifySettings={notifySettings}
            updateNotifySettings={updateNotifySettings}
          />

          <GmailConnectCard
            canManage={canBilling}
            onTabFocus={() => setAdminTab?.('tasks')}
          />

          <DriveConnectCard
            canManage={canBilling}
            onTabFocus={() => setAdminTab?.('tasks')}
          />

          <Ga4ConnectCard
            canManage={canBilling}
            onTabFocus={() => setAdminTab?.('tasks')}
          />

          <SeRankingLocalConnectCard canManage={canBilling} />

          <GoogleAdsConnectCard
            canManage={canBilling}
            onTabFocus={() => setAdminTab?.('tasks')}
          />

          <QuickBooksConnectCard
            canManage={canBilling}
            onTabFocus={() => setAdminTab?.('tasks')}
          />

          <FxRatesCard
            fxRatesDoc={fxRatesDoc}
            canRefresh={canBilling}
          />

          <div className="flex flex-col sm:flex-row gap-4">
            <input
              type="text"
              value={newTaskType}
              onChange={(e) => setNewTaskType(e.target.value)}
              className="flex-1 bg-slate-50 border-slate-200 border p-5 rounded-3xl font-bold outline-none placeholder:text-slate-300"
              placeholder="New Category"
            />
            <button
              onClick={async () => {
                if (newTaskType) {
                  await addDoc(collection('taskTypes'), {
                    name: newTaskType,
                  });
                  setNewTaskType('');
                }
              }}
              className="bg-black text-white px-10 py-5 rounded-3xl font-black shadow-2xl active:scale-95 transition-all"
            >
              Add Category
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-4 text-left">
            {activeTaskTypes.map((t, i) => {
              const typeRecord = taskTypes?.find((type) => type.name === t);
              return (
                <div
                  key={i}
                  className="flex justify-between items-center p-6 bg-slate-50 rounded-3xl group border-2 border-transparent hover:border-slate-200 transition-all"
                >
                  <span className="font-black text-slate-700">
                    {t}
                  </span>
                  {typeRecord && (
                    <button
                      onClick={() =>
                        setDeleteConfirm({
                          collection: 'taskTypes',
                          id: typeRecord.id,
                          title: `the category "${t}"`,
                        })
                      }
                      className="text-slate-300 hover:text-red-500 transition-all p-2"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Users Tab */}
      {adminTab === 'users' && (
        <div className="bg-white p-10 rounded-[40px] border border-slate-100 shadow-sm space-y-10 animate-in fade-in duration-500">
          <div>
            <h3 className="font-black text-xl mb-2">Manage staff users</h3>
            <p className="text-slate-400 text-sm font-medium mb-6">
              Invite anyone by email (any domain). They get a set-password link and can sign in with email + password — Google is optional.
              When someone leaves, use <span className="text-slate-600 font-bold">Transfer work</span> to move their tasks and clients to a replacement, then deactivate them — notes and history stay under their name.
            </p>
            <div className="flex flex-col gap-3">
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="email"
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  className="flex-1 bg-slate-50 border-slate-200 border p-5 rounded-3xl font-bold outline-none placeholder:text-slate-300"
                  placeholder="name@company.com"
                />
                <select
                  value={newAdminRole}
                  onChange={(e) => setNewAdminRole(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-3xl px-4 py-4 text-sm font-black text-slate-700 outline-none focus:ring-2 focus:ring-[#fd7414]"
                >
                  <option value="kiosk">Kiosk-only</option>
                  <option value="billing">Billing</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <button
                type="button"
                disabled={
                  !String(newAdminEmail || '').trim() ||
                  staffInviteBusyEmail ===
                    String(newAdminEmail || '').trim().toLowerCase()
                }
                onClick={async () => {
                  const emailKey = String(newAdminEmail || '')
                    .trim()
                    .toLowerCase();
                  if (!emailKey) return;
                  setStaffInviteBusyEmail(emailKey);
                  try {
                    await ensureStaffAdminDoc(emailKey, { role: newAdminRole });
                    const resp = await authedFetch(
                      '/.netlify/functions/staff-invite',
                      {
                        action: 'invite',
                        email: emailKey,
                        role: newAdminRole,
                      },
                    );
                    const data = await resp.json().catch(() => ({}));
                    if (!resp.ok) {
                      throw new Error(data.error || 'Invite failed');
                    }
                    setNewAdminEmail('');
                    window.alert(
                      data.legacyFirebaseFallback
                        ? `Invite started for ${emailKey}. They’ll get a Firebase set-password email.`
                        : `Invite sent to ${emailKey}. They’ll get an email with a Set password button.`,
                    );
                  } catch (err) {
                    window.alert(
                      `Could not invite "${emailKey}".\n\n${
                        err?.message || String(err)
                      }`,
                    );
                  } finally {
                    setStaffInviteBusyEmail('');
                  }
                }}
                className="bg-black text-white px-10 py-5 rounded-3xl font-black shadow-2xl active:scale-95 transition-all disabled:opacity-40 w-full sm:w-auto"
              >
                {staffInviteBusyEmail &&
                staffInviteBusyEmail ===
                  String(newAdminEmail || '').trim().toLowerCase()
                  ? 'Sending…'
                  : 'Invite & send set-password email'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
            <div className="flex justify-between items-center p-6 bg-blue-50 border border-blue-100 rounded-3xl">
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-3">
                  <Users className="w-5 h-5 text-blue-500" />
                  <span className="font-black text-blue-900">
                    chris@ignitepm.com
                  </span>
                </div>
                <label className="flex items-center gap-2 text-[10px] font-black text-blue-700/80 uppercase tracking-wider ml-8">
                  <input
                    type="checkbox"
                    checked={!!(
                      (adminUsers || []).find(
                        (u) =>
                          String(u.email || u.id || '')
                            .trim()
                            .toLowerCase() === 'chris@ignitepm.com',
                      )?.features?.salesFunnel
                    )}
                    onChange={async (e) => {
                      const enabled = e.target.checked;
                      try {
                        const existing =
                          (adminUsers || []).find(
                            (u) =>
                              String(u.email || u.id || '')
                                .trim()
                                .toLowerCase() === 'chris@ignitepm.com',
                          )?.features || {};
                        await setDoc(
                          doc('admins', 'chris@ignitepm.com'),
                          {
                            email: 'chris@ignitepm.com',
                            role: 'admin',
                            features: { ...existing, salesFunnel: enabled },
                          },
                          { merge: true },
                        );
                      } catch (err) {
                        window.alert(
                          `Could not update Sales Funnel access.\n\n${
                            err?.message || String(err)
                          }`,
                        );
                      }
                    }}
                  />
                  Sales Funnel
                </label>
              </div>
              <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest">
                Super Admin
              </span>
            </div>
            {dedupedAdminUsers.map((a) => {
              const emailKey = String(a.email || '')
                .trim()
                .toLowerCase();
              const invite = staffInvitesByEmail[emailKey];
              const inviteStatus = portalInviteStatusLabel(invite);
              const inviteBusy = staffInviteBusyEmail === emailKey;
              const pending = String(invite?.status || '').toLowerCase() === 'pending';
              const accepted =
                String(invite?.status || '').toLowerCase() === 'accepted';
              const isDisabled = !!a.disabled;
              return (
              <div
                key={a.email}
                className={`flex flex-col gap-3 p-6 rounded-3xl group border-2 transition-all ${
                  isDisabled
                    ? 'bg-slate-100/80 border-slate-200 opacity-90'
                    : 'bg-slate-50 border-transparent hover:border-slate-200'
                }`}
              >
                <div className="flex justify-between items-start gap-3">
                <div className="flex flex-col gap-2 flex-1 min-w-0 pr-2">
                  <span className="font-black text-slate-700">
                    {a.displayName ? (
                      <>
                        {a.displayName}{' '}
                        <span className="text-slate-400 font-bold text-xs">
                          ({a.email})
                        </span>
                      </>
                    ) : (
                      a.email
                    )}
                    {isDisabled ? (
                      <span className="ml-2 inline-flex align-middle text-[9px] font-black uppercase tracking-widest text-amber-700 bg-amber-100 px-2 py-0.5 rounded-lg">
                        Inactive
                      </span>
                    ) : null}
                  </span>
                  <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                    {isDisabled
                      ? 'Deactivated — notes & history kept'
                      : `Invite: ${inviteStatus}`}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                      Name
                      <input
                        type="text"
                        key={`${emailKey}__name__${a.displayName || ''}`}
                        defaultValue={a.displayName || ''}
                        placeholder="Display name"
                        onBlur={async (e) => {
                          const next = String(e.target.value || '').trim();
                          if (next === String(a.displayName || '').trim()) return;
                          try {
                            await Promise.all(
                              (a.ids || []).map((id) =>
                                updateDoc(doc('admins', id), {
                                  displayName: next || '',
                                }),
                              ),
                            );
                            await setDoc(
                              doc('admins', emailKey),
                              {
                                email: a.email,
                                displayName: next || '',
                              },
                              { merge: true },
                            );
                          } catch (err) {
                            window.alert(
                              `Could not save name for ${a.email}.\n\n${
                                err?.message || String(err)
                              }`,
                            );
                          }
                        }}
                        className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-[#fd7414] normal-case tracking-normal min-w-[8rem]"
                      />
                    </label>
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                      Role
                    </span>
                    <select
                      value={a.role || 'billing'}
                      onChange={async (e) => {
                        const nextRole = e.target.value;
                        try {
                          await Promise.all(
                            (a.ids || []).map((id) =>
                              updateDoc(doc('admins', id), { role: nextRole })
                            )
                          );
                          // Ensure canonical email-keyed doc exists/updated for security rules
                          await setDoc(
                            doc('admins', String(a.email).toLowerCase()),
                            { email: a.email, role: nextRole },
                            { merge: true }
                          );
                        } catch (err) {
                          // Surface failure — the dropdown shows the new role
                          // optimistically even when the write was rejected.
                          window.alert(
                            `Could not change the role for ${a.email}.\n\n` +
                              (err?.message || String(err)),
                          );
                        }
                      }}
                      className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-black text-slate-700 outline-none focus:ring-2 focus:ring-[#fd7414]"
                    >
                      <option value="admin">Admin</option>
                      <option value="billing">Billing</option>
                      <option value="kiosk">Kiosk-only</option>
                    </select>
                    <label className="flex items-center gap-2 text-[10px] font-black text-slate-500 uppercase tracking-wider">
                      <input
                        type="checkbox"
                        checked={!!a.features?.salesFunnel}
                        onChange={async (e) => {
                          const enabled = e.target.checked;
                          const nextFeatures = {
                            ...(a.features || {}),
                            salesFunnel: enabled,
                          };
                          try {
                            await Promise.all(
                              (a.ids || []).map((id) =>
                                updateDoc(doc('admins', id), {
                                  features: nextFeatures,
                                }),
                              ),
                            );
                            await setDoc(
                              doc('admins', String(a.email).toLowerCase()),
                              {
                                email: a.email,
                                features: nextFeatures,
                              },
                              { merge: true },
                            );
                          } catch (err) {
                            window.alert(
                              `Could not update Sales Funnel access for ${a.email}.\n\n` +
                                (err?.message || String(err)),
                            );
                          }
                        }}
                      />
                      Sales Funnel
                    </label>
                  </div>
                </div>
                {!isDisabled ? (
                  <button
                    type="button"
                    title="Deactivate user (keeps notes & history)"
                    onClick={() =>
                      setDeleteConfirm({
                        collection: 'admins',
                        mode: 'deactivate',
                        ids: a.ids,
                        id: a.ids?.[0],
                        email: emailKey,
                        title: a.displayName
                          ? `${a.displayName} (${a.email})`
                          : a.email,
                      })
                    }
                    className="text-slate-300 hover:text-amber-600 transition-all p-2 shrink-0"
                  >
                    <UserMinus className="w-5 h-5" />
                  </button>
                ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  {!isDisabled ? (
                  <button
                    type="button"
                    onClick={() => setStaffTransferFrom(a)}
                    className="px-3 py-1.5 rounded-lg text-xs font-black border border-orange-200 bg-orange-50 text-[#fd7414]"
                  >
                    Transfer work
                  </button>
                  ) : (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const now = Date.now();
                        await Promise.all(
                          (a.ids || []).map((id) =>
                            updateDoc(doc('admins', id), {
                              disabled: false,
                              disabledAt: null,
                              reactivatedAt: now,
                              updatedAt: now,
                            }),
                          ),
                        );
                        await setDoc(
                          doc('admins', emailKey),
                          {
                            email: emailKey,
                            disabled: false,
                            disabledAt: null,
                            reactivatedAt: now,
                            updatedAt: now,
                          },
                          { merge: true },
                        );
                        logAudit?.({
                          action: 'staff_reactivate',
                          email: emailKey,
                        });
                      } catch (err) {
                        window.alert(
                          `Could not reactivate ${emailKey}.\n\n${
                            err?.message || String(err)
                          }`,
                        );
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-black bg-emerald-600 text-white"
                  >
                    Reactivate
                  </button>
                  )}
                  {!isDisabled ? (
                    <>
                  <button
                    type="button"
                    disabled={inviteBusy}
                    onClick={async () => {
                      setStaffInviteBusyEmail(emailKey);
                      try {
                        await ensureStaffAdminDoc(emailKey, {
                          role: a.role || 'kiosk',
                          displayName: a.displayName || '',
                        });
                        const resp = await authedFetch(
                          '/.netlify/functions/staff-invite',
                          {
                            action: pending || accepted ? 'resend' : 'invite',
                            email: emailKey,
                            role: a.role || 'kiosk',
                            displayName: a.displayName || '',
                          },
                        );
                        const data = await resp.json().catch(() => ({}));
                        if (!resp.ok) {
                          throw new Error(data.error || 'Invite failed');
                        }
                        window.alert(
                          pending || accepted
                            ? `Resent set-password link to ${emailKey}.`
                            : `Invite sent to ${emailKey}.`,
                        );
                      } catch (err) {
                        window.alert(err?.message || String(err));
                      } finally {
                        setStaffInviteBusyEmail('');
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-black bg-black text-white disabled:opacity-40"
                  >
                    {inviteBusy
                      ? '…'
                      : pending || accepted
                        ? 'Resend invite'
                        : 'Send invite'}
                  </button>
                  <button
                    type="button"
                    disabled={inviteBusy}
                    onClick={async () => {
                      setStaffInviteBusyEmail(emailKey);
                      try {
                        await ensureStaffAdminDoc(emailKey, {
                          role: a.role || 'kiosk',
                          displayName: a.displayName || '',
                        });
                        const resp = await authedFetch(
                          '/.netlify/functions/staff-invite',
                          {
                            action: 'reset',
                            email: emailKey,
                            role: a.role || 'kiosk',
                            displayName: a.displayName || '',
                          },
                        );
                        const data = await resp.json().catch(() => ({}));
                        if (!resp.ok) {
                          throw new Error(data.error || 'Reset failed');
                        }
                        window.alert(
                          data.legacyFirebaseFallback
                            ? `Password reset email sent to ${emailKey} (Firebase).`
                            : `Password reset link sent to ${emailKey}.`,
                        );
                      } catch (err) {
                        window.alert(err?.message || String(err));
                      } finally {
                        setStaffInviteBusyEmail('');
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-black border border-slate-200 bg-white text-slate-700 disabled:opacity-40"
                  >
                    Reset password
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setUserClientAccessOpen((prev) => ({
                        ...prev,
                        [emailKey]: !prev[emailKey],
                      }))
                    }
                    className="px-3 py-1.5 rounded-lg text-xs font-black border border-slate-200 bg-white text-slate-700"
                  >
                    {userClientAccessOpen[emailKey]
                      ? 'Hide client access'
                      : 'Client access'}
                  </button>
                    </>
                  ) : null}
                </div>
                {userClientAccessOpen[emailKey] && !isDisabled ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2">
                    <p className="text-[10px] font-bold text-slate-400 leading-snug">
                      Workspace / kiosk visibility. Applies when this user&apos;s
                      role is <span className="text-slate-600">Kiosk-only</span>.
                      Admin and Billing already see every client.
                      {a.role !== 'kiosk'
                        ? ' Switch their role to Kiosk-only for this list to take effect.'
                        : ''}
                    </p>
                    {clientsSortedForAccess.length === 0 ? (
                      <p className="text-xs italic text-slate-400">
                        No clients yet.
                      </p>
                    ) : (
                      <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                        {clientsSortedForAccess.map((c) => {
                          const raw = c.teamMemberAccessEmails;
                          const legacyOpen = raw == null;
                          const selected = legacyOpen
                            ? true
                            : Array.isArray(raw)
                              ? raw.map(adminEmailKey).includes(emailKey)
                              : adminEmailKey(raw) === emailKey;
                          const busyKey = `${emailKey}__${c.id}`;
                          return (
                            <label
                              key={c.id}
                              className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={selected}
                                disabled={userClientAccessBusy === busyKey}
                                onChange={() =>
                                  toggleUserClientAccess(emailKey, c)
                                }
                                className="rounded border-slate-300"
                              />
                              <span className="min-w-0 truncate">
                                {c.name || '(unnamed client)'}
                              </span>
                              {legacyOpen ? (
                                <span className="shrink-0 text-[9px] font-black uppercase tracking-widest text-slate-400">
                                  Open to all
                                </span>
                              ) : null}
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
              );
            })}
          </div>

          <StaffTransferModal
            open={!!staffTransferFrom}
            onClose={() => setStaffTransferFrom(null)}
            fromUser={staffTransferFrom}
            targetOptions={activeTransferTargets}
            clients={clients}
            leads={salesLeads}
            deals={salesDeals}
            notifySettings={notifySettings}
            updateNotifySettings={updateNotifySettings}
            updateDoc={updateDoc}
            doc={doc}
            logAudit={logAudit}
          />
        </div>
      )}

      {estimateModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[120] animate-in fade-in duration-200">
          <div className="bg-white rounded-[32px] w-full max-w-sm shadow-2xl overflow-hidden animate-in zoom-in-95">
            <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 text-left">
              <div>
                <h3 className="font-black text-2xl text-slate-900">
                  Send Estimate
                </h3>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                  {estimateModal.clientName}
                </p>
              </div>
              <button
                onClick={() => setEstimateModal(null)}
                className="p-2 bg-white rounded-full hover:bg-slate-100 border border-slate-200"
              >
                <ChevronDown className="w-5 h-5 rotate-180" />
              </button>
            </div>
            <div className="p-8 space-y-5 text-left">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">
                  Estimated Hours
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={estimateValues.hours}
                  onChange={(e) =>
                    setEstimateValues({ ...estimateValues, hours: e.target.value })
                  }
                  className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-black outline-none focus:ring-2 focus:ring-[#fd7414]"
                  placeholder="e.g. 12"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">
                  Estimated Cost ($)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={estimateValues.cost}
                  onChange={(e) =>
                    setEstimateValues({ ...estimateValues, cost: e.target.value })
                  }
                  className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-black outline-none focus:ring-2 focus:ring-[#fd7414]"
                  placeholder="e.g. 1500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">
                  Notes (Optional)
                </label>
                <textarea
                  value={estimateValues.notes}
                  onChange={(e) =>
                    setEstimateValues({ ...estimateValues, notes: e.target.value })
                  }
                  className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414] min-h-[100px]"
                  placeholder="Anything the client should know..."
                />
              </div>
              <button
                onClick={async () => {
                  try {
                    setEstimateError('');
                    const hours = Number(estimateValues.hours) || 0;
                    const cost = Number(estimateValues.cost) || 0;
                    await updateDoc(doc('projects', estimateModal.id), {
                      status: 'estimate_sent',
                      estimate: {
                        hours,
                        cost,
                        notes: estimateValues.notes || '',
                        sentAt: Date.now(),
                      },
                      notificationState: {
                        ...(estimateModal.notificationState || {}),
                        adminNeedsReview: false,
                        clientNeedsDecision: true,
                      },
                    });
                    logAudit?.({
                      type: 'estimate_sent',
                      entityType: 'project',
                      entityId: estimateModal.id,
                      clientId: estimateModal.clientId,
                      cycleStart: null,
                    });
                    logClientActivity?.({
                      clientId: estimateModal.clientId,
                      clientName: estimateModal.clientName || '',
                      type: 'estimate_sent',
                      title: `Estimate sent: ${estimateModal.title || 'Untitled'}`,
                      body: `${hours.toFixed(1)}h / $${cost.toFixed(2)}${
                        estimateValues.notes
                          ? ` — ${String(estimateValues.notes).slice(0, 300)}`
                          : ''
                      }`,
                      source: 'system',
                      meta: {
                        projectId: estimateModal.id,
                        hours,
                        cost,
                      },
                    });
                    try {
                      await authedFetch('/.netlify/functions/notify-client-slack', {
                        clientId: estimateModal.clientId,
                        alsoGlobal: true,
                        text:
                          `:clipboard: *Estimate sent* to *${estimateModal.clientName || 'client'}*: ${estimateModal.title || 'Untitled'}\n` +
                          `${hours.toFixed(1)}h / $${cost.toFixed(2)} — awaiting client decision.`,
                      });
                    } catch {
                      /* Slack is best-effort */
                    }
                    setEstimateModal(null);
                    setEstimateValues({ hours: '', cost: '', notes: '' });
                  } catch (err) {
                    setEstimateError(err?.message || String(err));
                  }
                }}
                disabled={!estimateValues.hours || !estimateValues.cost}
                className="w-full bg-black text-white p-5 rounded-2xl font-black text-lg shadow-xl active:scale-95 transition-all disabled:opacity-30 mt-2"
              >
                Send to Client
              </button>
              {estimateError && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm font-bold p-4 rounded-2xl">
                  {estimateError}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {emailComposeClient && (
        <ClientEmailComposeModal
          client={emailComposeClient}
          initialSubject={emailComposeDraft?.initialSubject || ''}
          initialTo={emailComposeDraft?.initialTo || null}
          initialBody={emailComposeDraft?.initialBody || ''}
          inReplyToId={emailComposeDraft?.inReplyToId || null}
          onClose={() => {
            setEmailComposeClient(null);
            setEmailComposeDraft(null);
          }}
        />
      )}

      {projectEditModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[120] animate-in fade-in duration-200">
          <div className="bg-white rounded-[32px] w-full max-w-sm shadow-2xl overflow-hidden animate-in zoom-in-95">
            <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 text-left">
              <div>
                <h3 className="font-black text-2xl text-slate-900">
                  Edit Project
                </h3>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                  {projectEditModal?.client?.name}
                </p>
              </div>
              <button
                onClick={() => setProjectEditModal(null)}
                className="p-2 bg-white rounded-full hover:bg-slate-100 border border-slate-200"
              >
                <ChevronDown className="w-5 h-5 rotate-180" />
              </button>
            </div>
            <div className="p-8 space-y-5 text-left">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">
                  Estimated Budget ($)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={projectEditValues.estimatedBudget}
                  onChange={(e) =>
                    setProjectEditValues({
                      ...projectEditValues,
                      estimatedBudget: e.target.value,
                    })
                  }
                  className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-black outline-none focus:ring-2 focus:ring-[#fd7414]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">
                  Estimated Hours
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={projectEditValues.estimatedHours}
                  onChange={(e) =>
                    setProjectEditValues({
                      ...projectEditValues,
                      estimatedHours: e.target.value,
                    })
                  }
                  className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-black outline-none focus:ring-2 focus:ring-[#fd7414]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">
                  Project deadline
                </label>
                <input
                  type="date"
                  value={projectEditValues.deadline || ''}
                  onChange={(e) =>
                    setProjectEditValues({
                      ...projectEditValues,
                      deadline: e.target.value,
                    })
                  }
                  className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl font-black outline-none focus:ring-2 focus:ring-[#fd7414]"
                />
              </div>
              <button
                onClick={async () => {
                  try {
                    setProjectEditError('');
                    const deadlineMs = parseDateInputToMs(projectEditValues.deadline);
                    await updateDoc(
                      doc('projects', projectEditModal.project.id),
                      {
                        estimatedBudget:
                          Number(projectEditValues.estimatedBudget) || 0,
                        estimatedHours:
                          Number(projectEditValues.estimatedHours) || 0,
                        dueDate: deadlineMs || null,
                      },
                    );
                    setProjectEditModal(null);
                  } catch (err) {
                    setProjectEditError(err?.message || String(err));
                  }
                }}
                className="w-full bg-black text-white p-5 rounded-2xl font-black text-lg shadow-xl active:scale-95 transition-all mt-2"
              >
                Save Changes
              </button>
              {projectEditError && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm font-bold p-4 rounded-2xl">
                  {projectEditError}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {todoEditOptionsTarget && (
        <div className="fixed inset-0 z-[151] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 p-5 space-y-4 max-h-[min(90dvh,100%)] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black text-slate-900 uppercase tracking-widest">
                {todoEditOptionsTarget.subtaskId
                  ? 'Edit sub-task'
                  : 'Edit to-do options'}
              </h4>
              <button
                type="button"
                onClick={() => setTodoEditOptionsTarget(null)}
                className="px-2 py-1 rounded-lg text-xs font-bold text-slate-500 hover:bg-slate-100"
              >
                Close
              </button>
            </div>
            <p className="text-[11px] font-bold text-slate-400">
              {todoEditOptionsTarget.subtaskId
                ? 'Sub-task due cannot be after the primary task due date. Estimated hours are optional.'
                : 'Set due date, estimate, and recurrence, then click Save to apply.'}
            </p>
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                Title
              </label>
              <input
                type="text"
                value={todoEditOptionsTitle}
                onChange={(e) => setTodoEditOptionsTitle(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
                placeholder={todoEditOptionsTarget.subtaskId ? 'Sub-task title' : 'Task title'}
              />
            </div>
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                Due date
              </label>
              <input
                type="date"
                value={todoEditOptionsDue}
                max={(() => {
                  if (!todoEditOptionsTarget.subtaskId || !getTodoStateForCycle) return undefined;
                  const cl = clients.find((x) => x.id === todoEditOptionsTarget.clientId);
                  if (!cl) return undefined;
                  const st = getTodoStateForCycle(cl, todoEditOptionsTarget.cycleStart);
                  const cat = st[todoEditOptionsTarget.categoryKey] || { items: [] };
                  const parent = (cat.items || []).find((i) => i.id === todoEditOptionsTarget.itemId);
                  return parent?.dueDate ? asDateInput(parent.dueDate) : undefined;
                })()}
                onChange={(e) => setTodoEditOptionsDue(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
              />
            </div>
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                {todoEditOptionsTarget.subtaskId ? 'Step recurrence' : 'Recurrence'}
              </label>
              <select
                value={todoEditOptionsRecurrence}
                onChange={(e) => setTodoEditOptionsRecurrence(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
              >
                <option value="none">
                  {todoEditOptionsTarget.subtaskId ? 'One-time step' : 'No repeat'}
                </option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly (same weekday)</option>
                <option value="biweekly">Bi-weekly (same weekday)</option>
                <option value="monthly">Monthly (same day of month)</option>
                <option value="annual">Annually (same calendar date)</option>
              </select>
              {todoEditOptionsTarget.subtaskId && (
                <p className="mt-1 text-[10px] font-bold text-slate-500">
                  Recurring steps respawn under this primary task each billing cycle.
                </p>
              )}
            </div>
            <div>
                {(() => {
                  const cl = clients.find((x) => x.id === todoEditOptionsTarget.clientId);
                  const catName =
                    getEnabledRetainerCategoryNames(cl || {}).find(
                      (n) => todoCategoryKey(n) === todoEditOptionsTarget.categoryKey,
                    ) || null;
                  const catHours = catName
                    ? Number(cl?.retainers?.[catName] || 0)
                    : 0;
                  return (
                    <TodoEstimateHoursSlider
                      value={todoEditOptionsEstimate === '' ? 0 : Number(todoEditOptionsEstimate) || 0}
                      onChange={(hrs) =>
                        setTodoEditOptionsEstimate(hrs <= 0 ? '' : String(hrs))
                      }
                      categoryHours={
                        !todoEditOptionsTarget.subtaskId && catHours > 0
                          ? catHours
                          : null
                      }
                      disabled={todoSaving}
                      compact={!!todoEditOptionsTarget.subtaskId}
                    />
                  );
                })()}
              </div>
            <TodoExpenseEstimateFields
              amount={todoEditOptionsExpense}
              markup={todoEditOptionsMarkup}
              onAmountChange={setTodoEditOptionsExpense}
              onMarkupChange={setTodoEditOptionsMarkup}
              disabled={todoSaving}
            />
            {!todoEditOptionsTarget.subtaskId && (() => {
              const cl = clients.find((x) => x.id === todoEditOptionsTarget.clientId);
              if (!cl || !getTodoStateForCycle) return null;
              const st = getTodoStateForCycle(cl, todoEditOptionsTarget.cycleStart);
              const cat = st[todoEditOptionsTarget.categoryKey] || { items: [] };
              const item = (cat.items || []).find(
                (i) => i.id === todoEditOptionsTarget.itemId,
              );
              if (!item || item.done) return null;
              const me = String(user?.email || '').trim().toLowerCase();
              const pending = isTodoPendingApproval(item);
              const canDecide = canCurrentUserDecideStaffApproval(item, me);
              return (
                <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 space-y-2">
                  <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                    Approval
                  </div>
                  <TodoApprovalBadge item={item} />
                  {pending && canDecide ? (
                    <button
                      type="button"
                      disabled={todoSaving}
                      onClick={() => {
                        setTodoEditOptionsTarget(null);
                        openTaskApprovalForItem(
                          cl,
                          todoEditOptionsTarget.cycleStart,
                          todoEditOptionsTarget.categoryKey,
                          item,
                          'decide',
                        );
                      }}
                      className="w-full px-3 py-2 rounded-xl text-xs font-black uppercase tracking-widest text-violet-800 bg-violet-50 hover:bg-violet-100 disabled:opacity-50"
                    >
                      Review approval
                    </button>
                  ) : !pending ? (
                    <button
                      type="button"
                      disabled={todoSaving}
                      onClick={() => {
                        setTodoEditOptionsTarget(null);
                        openTaskApprovalForItem(
                          cl,
                          todoEditOptionsTarget.cycleStart,
                          todoEditOptionsTarget.categoryKey,
                          item,
                          'send',
                        );
                      }}
                      className="w-full px-3 py-2 rounded-xl text-xs font-black uppercase tracking-widest text-white bg-[#fd7414] hover:brightness-95 disabled:opacity-50"
                    >
                      Send for approval
                    </button>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-[11px] font-medium text-slate-500">
                        Waiting on{' '}
                        {item.approvalTarget === 'staff' ? 'staff' : 'client'}{' '}
                        review.
                      </p>
                      <button
                        type="button"
                        disabled={
                          todoSaving ||
                          approvalResendBusy ===
                            `${cl.id}__${todoEditOptionsTarget.categoryKey}__${item.id}`
                        }
                        onClick={() =>
                          resendTodoApprovalEmail(
                            cl,
                            todoEditOptionsTarget.cycleStart,
                            todoEditOptionsTarget.categoryKey,
                            item,
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl text-xs font-black uppercase tracking-widest text-[#fd7414] bg-orange-50 hover:bg-orange-100 border border-orange-100 disabled:opacity-50"
                      >
                        {approvalResendBusy ===
                        `${cl.id}__${todoEditOptionsTarget.categoryKey}__${item.id}`
                          ? 'Resending…'
                          : 'Resend approval email'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={todoSaving}
                onClick={() => deleteTodoEditOptionsTarget()}
                className="px-3 py-2 rounded-xl text-xs font-black text-red-600 bg-red-50 hover:bg-red-100 uppercase tracking-widest disabled:opacity-50 mr-auto"
              >
                Delete
              </button>
              <button
                type="button"
                onClick={() => {
                  setTodoEditOptionsTitle('');
                  setTodoEditOptionsDue('');
                  setTodoEditOptionsRecurrence('none');
                }}
                className="px-3 py-2 rounded-xl text-xs font-black text-slate-500 bg-slate-100 hover:bg-slate-200 uppercase tracking-widest"
              >
                Clear
              </button>
              <button
                type="button"
                disabled={todoSaving}
                onClick={() => applyTodoEditOptionsModal()}
                className="px-3 py-2 rounded-xl text-xs font-black text-white bg-[#fd7414] hover:brightness-95 uppercase tracking-widest disabled:opacity-50"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      <TodoDeleteConfirmModal
        open={!!todoDeletePrompt}
        onClose={() => setTodoDeletePrompt(null)}
        onConfirm={confirmTodoDelete}
        isRecurring={!!todoDeletePrompt?.isRecurring}
        isSubtask={!!todoDeletePrompt?.subtaskId}
        taskTitle={todoDeletePrompt?.taskTitle || ''}
        saving={todoSaving}
      />

      {taskApprovalModal ? (
        <TaskApprovalModal
          key={`${taskApprovalModal.mode}-${taskApprovalModal.item?.id}`}
          mode={taskApprovalModal.mode}
          client={taskApprovalModal.client}
          cycleStart={taskApprovalModal.cycleStart}
          categoryKey={taskApprovalModal.categoryKey}
          item={taskApprovalModal.item}
          staffEmails={staffEmails}
          currentUserEmail={user?.email || ''}
          onClose={() => setTaskApprovalModal(null)}
          onMarkComplete={() =>
            markClientTodoCompleteNow(
              taskApprovalModal.client,
              taskApprovalModal.cycleStart,
              taskApprovalModal.categoryKey,
              taskApprovalModal.item,
            )
          }
        />
      ) : null}

      {todoAddOptionsModalCatKey && (
        <div className="fixed inset-0 z-[150] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 p-5 space-y-4 max-h-[min(90dvh,100%)] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black text-slate-900 uppercase tracking-widest">
                To-do options
              </h4>
              <button
                type="button"
                onClick={() => setTodoAddOptionsModalCatKey(null)}
                className="px-2 py-1 rounded-lg text-xs font-bold text-slate-500 hover:bg-slate-100"
              >
                Close
              </button>
            </div>
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                Due date
              </label>
              <input
                type="date"
                value={todoAddDueDraft[todoAddOptionsModalCatKey] || ''}
                onChange={(e) =>
                  setTodoAddDueDraft((prev) => ({
                    ...prev,
                    [todoAddOptionsModalCatKey]: e.target.value,
                  }))
                }
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
              />
            </div>
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                Recurrence
              </label>
              <select
                value={todoAddRecurrenceDraft[todoAddOptionsModalCatKey] || 'none'}
                onChange={(e) =>
                  setTodoAddRecurrenceDraft((prev) => ({
                    ...prev,
                    [todoAddOptionsModalCatKey]: e.target.value,
                  }))
                }
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#fd7414]"
              >
                <option value="none">No repeat</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly (same weekday)</option>
                <option value="biweekly">Bi-weekly (same weekday)</option>
                <option value="monthly">Monthly (same day of month)</option>
                <option value="annual">Annually (same calendar date)</option>
              </select>
            </div>
            <div>
              {(() => {
                const catKey = todoAddOptionsModalCatKey;
                const cl =
                  (clientId &&
                    (clients || []).find((x) => String(x.id) === String(clientId))) ||
                  null;
                const catName =
                  getEnabledRetainerCategoryNames(cl || {}).find(
                    (n) => todoCategoryKey(n) === catKey,
                  ) || null;
                const catHours =
                  catName && cl?.retainers
                    ? Number(cl.retainers[catName] || 0)
                    : 0;
                const draftRaw = todoAddEstimateDraft[catKey];
                return (
                  <TodoEstimateHoursSlider
                    value={
                      draftRaw === '' || draftRaw == null
                        ? 0
                        : Number(draftRaw) || 0
                    }
                    onChange={(hrs) =>
                      setTodoAddEstimateDraft((prev) => ({
                        ...prev,
                        [catKey]: hrs <= 0 ? '' : String(hrs),
                      }))
                    }
                    categoryHours={catHours > 0 ? catHours : null}
                  />
                );
              })()}
            </div>
            <TodoExpenseEstimateFields
              amount={todoAddExpenseDraft[todoAddOptionsModalCatKey] || ''}
              markup={
                todoAddMarkupDraft[todoAddOptionsModalCatKey] ??
                String(DEFAULT_EXPENSE_MARKUP_PERCENT)
              }
              onAmountChange={(value) =>
                setTodoAddExpenseDraft((prev) => ({
                  ...prev,
                  [todoAddOptionsModalCatKey]: value,
                }))
              }
              onMarkupChange={(value) =>
                setTodoAddMarkupDraft((prev) => ({
                  ...prev,
                  [todoAddOptionsModalCatKey]: value,
                }))
              }
            />
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  resetTodoAddDraftOptionsForCategory(todoAddOptionsModalCatKey)
                }
                className="px-3 py-2 rounded-xl text-xs font-black text-slate-500 bg-slate-100 hover:bg-slate-200 uppercase tracking-widest"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setTodoAddOptionsModalCatKey(null)}
                className="px-3 py-2 rounded-xl text-xs font-black text-white bg-[#fd7414] hover:brightness-95 uppercase tracking-widest"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {retainerMoveModal?.client && (
        <div className="fixed inset-0 z-[160] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 p-6 space-y-4 text-left max-h-[min(90dvh,100%)] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="text-sm font-black text-slate-900 uppercase tracking-widest">
                  Move retainer hours
                </h4>
                <p className="text-xs text-slate-500 font-medium mt-1">
                  {retainerMoveModal.client.name} — shifts budget between hour
                  categories for this billing cycle only (does not change logged
                  time).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRetainerMoveModal(null)}
                className="px-2 py-1 rounded-lg text-xs font-bold text-slate-500 hover:bg-slate-100 shrink-0"
              >
                Close
              </button>
            </div>
            {(() => {
              const c = retainerMoveModal.client;
              const hourCats = getEnabledRetainerCategoryNames(c).filter(
                (cat) =>
                  cat !== 'Social Ad Budget' &&
                  c.retainerUnits?.[cat] !== 'dollar',
              );
              if (!hourCats.length) {
                return (
                  <p className="text-xs text-slate-500">
                    No hour-based retainer lines to move between.
                  </p>
                );
              }
              return (
                <>
                  <div className="grid grid-cols-1 gap-3">
                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                        From category (surplus)
                      </label>
                      <select
                        value={retainerMoveModal.from}
                        onChange={(e) =>
                          setRetainerMoveModal((prev) => ({
                            ...prev,
                            from: e.target.value,
                          }))
                        }
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-bold outline-none focus:ring-2 focus:ring-[#fd7414]"
                      >
                        <option value="">Select…</option>
                        {hourCats.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                        To category (needs capacity)
                      </label>
                      <select
                        value={retainerMoveModal.to}
                        onChange={(e) =>
                          setRetainerMoveModal((prev) => ({
                            ...prev,
                            to: e.target.value,
                          }))
                        }
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-bold outline-none focus:ring-2 focus:ring-[#fd7414]"
                      >
                        <option value="">Select…</option>
                        {hourCats.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                        Hours to move
                      </label>
                      <input
                        type="number"
                        min="0.25"
                        step="0.25"
                        value={retainerMoveModal.hours}
                        onChange={(e) =>
                          setRetainerMoveModal((prev) => ({
                            ...prev,
                            hours: e.target.value,
                          }))
                        }
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-black outline-none focus:ring-2 focus:ring-[#fd7414]"
                        placeholder="e.g. 2.5"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setRetainerMoveModal(null)}
                      className="px-4 py-2 rounded-xl text-xs font-black text-slate-600 bg-slate-100 hover:bg-slate-200 uppercase tracking-widest"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={!!retainerMoveModal.saving}
                      onClick={async () => {
                        if (retainerMoveModal.saving) return;
                        const from = retainerMoveModal.from;
                        const to = retainerMoveModal.to;
                        const h = Number(retainerMoveModal.hours);
                        if (!from || !to || from === to) {
                          window.alert('Pick two different categories.');
                          return;
                        }
                        if (!Number.isFinite(h) || h <= 0) {
                          window.alert('Enter a positive number of hours.');
                          return;
                        }
                        const st = getGlobalRetainerStats(
                          c,
                          retainerMoveModal.mStart,
                          retainerMoveModal.mEnd,
                        );
                        const fromRow = st.perCategory?.[from];
                        const headroom =
                          Number(fromRow?.adjustedAllotted || 0) -
                          Number(fromRow?.used || 0);
                        if (h > headroom + 0.0001) {
                          window.alert(
                            `Only about ${headroom.toFixed(2)}h can be moved from "${from}" without going under logged usage.`,
                          );
                          return;
                        }
                        const cycleKey = String(retainerMoveModal.mStart);
                        const prev = c.retainerHourMovesByCycle || {};
                        const list = [...(prev[cycleKey] || [])];
                        list.push({
                          from,
                          to,
                          hours: h,
                          movedAt: Date.now(),
                          movedBy: user?.email || user?.uid || 'unknown',
                        });
                        setRetainerMoveModal((prevModal) =>
                          prevModal ? { ...prevModal, saving: true } : prevModal,
                        );
                        try {
                          await updateDoc(doc('clients', c.id), {
                            retainerHourMovesByCycle: { ...prev, [cycleKey]: list },
                          });
                          await logAudit?.({
                            type: 'retainer_hour_move',
                            entityType: 'client',
                            entityId: c.id,
                            clientId: c.id,
                            cycleStart: retainerMoveModal.mStart,
                            from,
                            to,
                            hours: h,
                          });
                          setRetainerMoveModal(null);
                        } catch (err) {
                          window.alert(
                            err?.message || 'Could not save hour move.',
                          );
                          setRetainerMoveModal((prevModal) =>
                            prevModal ? { ...prevModal, saving: false } : prevModal,
                          );
                        }
                      }}
                      className="px-4 py-2 rounded-xl text-xs font-black text-white bg-[#fd7414] hover:brightness-95 uppercase tracking-widest disabled:opacity-50"
                    >
                      {retainerMoveModal.saving ? 'Saving…' : 'Save move'}
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;


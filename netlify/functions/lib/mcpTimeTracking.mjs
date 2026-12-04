/**
 * Read-only staff time-tracking, timesheet, and completed-work audit tools
 * for the Perplexity MCP connector.
 *
 * Designed so an AI agent can cross-reference external staff timesheets or
 * invoices against Flame's recorded shifts (timesheets), client timers
 * (taskLogs), task notes, and completed checklist items (clients.todoCycles).
 *
 * Strictly read-only — never modifies, creates, or deletes records.
 */

import {
  BILLING_TIME_ZONE,
  GENERAL_LABEL,
  getBillingPeriod,
  getLiveShiftIdSet,
  getTaskDuration,
  zonedWallTimeToUtcMs,
  zonedYmd,
} from '../../../src/utils/billingEngine.js';
import {
  describeTaskOutsideWindow,
  isTaskOutsideShiftWindow,
} from '../../../src/utils/shiftTaskAssociation.js';
import {
  isAdminDisabled,
  normalizeStaffEmail,
  staffDisplayName,
  staffHandle,
} from '../../../src/utils/staffDirectory.js';
import { getTaskComments } from '../../../src/utils/taskComments.js';
import { collectCompletedTodosDuringTaskSession } from '../../../src/utils/taskSessionActivity.js';
import { getSubtasks } from '../../../src/utils/todoSubtasks.js';
import { getRetainerCategoryNameFromKey } from '../../../src/utils/retainerCategories.js';
import {
  getTodoStateForCycle,
  todoCategoryKey,
} from './workspaceDigestContext.mjs';
import { clip } from './mcpSanitize.mjs';
import {
  fetchCollection,
  fetchDoc,
  getDigestDb,
} from './firebaseDigestClient.mjs';
import {
  DEFAULT_TIME_RANGE_DAYS,
  MAX_TIME_RANGE_DAYS,
  SHIFT_STATUS_FILTERS,
  TIME_TRACKING_TIME_ZONE,
} from './mcpTimeTrackingConstants.mjs';

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

const DEFAULT_SHIFT_LIMIT = 30;
const DEFAULT_LOG_LIMIT = 50;
const DEFAULT_TODO_LIMIT = 50;
const MAX_LIMIT = 100;

const MAX_TASK_NOTE_CHARS = 1500;
const MAX_SHIFT_NOTE_CHARS = 800;
const MAX_COMMENT_CHARS = 600;
const MAX_COMMENTS_PER_TODO = 5;

const QUERY_PAD_BEFORE_MS = 48 * HOUR_MS;
const QUERY_PAD_AFTER_MS = 24 * HOUR_MS;

function fail(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

function roundHours(ms) {
  return Number((Number(ms || 0) / HOUR_MS).toFixed(2));
}

function clampLimit(raw, fallback) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(MAX_LIMIT, Math.max(1, Math.floor(n)));
}

function formatYmd(year, monthIndex, day) {
  return `${String(year).padStart(4, '0')}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function formatTorontoYmd(ms) {
  if (!Number.isFinite(Number(ms)) || Number(ms) <= 0) return null;
  const { year, month, day } = zonedYmd(TIME_TRACKING_TIME_ZONE, Number(ms));
  return formatYmd(year, month, day);
}

function parseStrictYmd(raw, fieldName) {
  const s = String(raw ?? '').trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) {
    throw fail(
      'bad_request',
      `${fieldName} must be a calendar date in YYYY-MM-DD format.`,
    );
  }
  const year = Number(m[1]);
  const monthIndex = Number(m[2]) - 1;
  const day = Number(m[3]);
  const probe = new Date(Date.UTC(year, monthIndex, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== monthIndex ||
    probe.getUTCDate() !== day
  ) {
    throw fail('bad_request', `${fieldName} "${s}" is not a valid calendar date.`);
  }
  return { year, monthIndex, day, ymd: s };
}

function addDaysYmd({ year, monthIndex, day }, deltaDays) {
  const d = new Date(Date.UTC(year, monthIndex, day + deltaDays));
  return {
    year: d.getUTCFullYear(),
    monthIndex: d.getUTCMonth(),
    day: d.getUTCDate(),
    ymd: formatYmd(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
  };
}

/**
 * Resolve [startDate, endDate] in America/Toronto calendar days.
 * Defaults to the last 14 days ending today (Toronto time).
 */
export function resolveDateRange(
  { startDate, endDate, days } = {},
  now = Date.now(),
) {
  const tz = TIME_TRACKING_TIME_ZONE || BILLING_TIME_ZONE;
  const todayParts = zonedYmd(tz, now);
  const today = {
    year: todayParts.year,
    monthIndex: todayParts.month,
    day: todayParts.day,
    ymd: formatYmd(todayParts.year, todayParts.month, todayParts.day),
  };

  let spanDays = DEFAULT_TIME_RANGE_DAYS;
  if (days !== undefined && days !== null && days !== '') {
    const n = Number(days);
    if (!Number.isFinite(n) || n < 1 || n > MAX_TIME_RANGE_DAYS) {
      throw fail(
        'bad_request',
        `days must be between 1 and ${MAX_TIME_RANGE_DAYS}.`,
      );
    }
    spanDays = Math.floor(n);
  }

  let start;
  let end;
  const hasStart = startDate !== undefined && startDate !== null && String(startDate).trim() !== '';
  const hasEnd = endDate !== undefined && endDate !== null && String(endDate).trim() !== '';

  if (hasStart && hasEnd) {
    start = parseStrictYmd(startDate, 'startDate');
    end = parseStrictYmd(endDate, 'endDate');
  } else if (hasStart) {
    start = parseStrictYmd(startDate, 'startDate');
    const startUtc = Date.UTC(start.year, start.monthIndex, start.day);
    const todayUtc = Date.UTC(today.year, today.monthIndex, today.day);
    end = startUtc > todayUtc ? start : today;
  } else if (hasEnd) {
    end = parseStrictYmd(endDate, 'endDate');
    start = addDaysYmd(end, -(spanDays - 1));
  } else {
    end = today;
    start = addDaysYmd(today, -(spanDays - 1));
  }

  const startUtcDay = Date.UTC(start.year, start.monthIndex, start.day);
  const endUtcDay = Date.UTC(end.year, end.monthIndex, end.day);
  if (endUtcDay < startUtcDay) {
    throw fail(
      'bad_request',
      `endDate (${end.ymd}) must be on or after startDate (${start.ymd}).`,
    );
  }
  const dayCount = Math.round((endUtcDay - startUtcDay) / DAY_MS) + 1;
  if (dayCount > MAX_TIME_RANGE_DAYS) {
    throw fail(
      'bad_request',
      `Date range (${dayCount} days) exceeds the ${MAX_TIME_RANGE_DAYS}-day limit. Narrow startDate/endDate.`,
    );
  }

  const startMs = zonedWallTimeToUtcMs(
    tz,
    start.year,
    start.monthIndex,
    start.day,
    0,
    0,
    0,
    0,
  );
  const nextDay = addDaysYmd(end, 1);
  const endMs =
    zonedWallTimeToUtcMs(
      tz,
      nextDay.year,
      nextDay.monthIndex,
      nextDay.day,
      0,
      0,
      0,
      0,
    ) - 1;

  return {
    startDate: start.ymd,
    endDate: end.ymd,
    startMs,
    endMs,
    dayCount,
    timeZone: tz,
  };
}

export function computeShiftDurationMs(shift, now = Date.now()) {
  if (!shift || typeof shift !== 'object') return 0;
  if (shift.status === 'active') {
    return (
      Number(shift.totalSavedDuration || 0) +
      Math.max(0, now - Number(shift.lastResumeTime || shift.clockInTime || now))
    );
  }
  if (shift.status === 'break') {
    return Number(shift.totalSavedDuration || 0);
  }
  if (shift.status === 'completed') {
    return Number(shift.duration ?? shift.totalSavedDuration ?? 0);
  }
  const cin = Number(shift.clockInTime || 0);
  const out = Number(shift.clockOutTime || 0);
  if (out > cin) {
    return Number(shift.duration ?? shift.totalSavedDuration ?? 0);
  }
  return (
    Number(shift.totalSavedDuration || 0) +
    Math.max(0, now - Number(shift.lastResumeTime || shift.clockInTime || now))
  );
}

export function computeTaskDurationMs(task, liveShiftIds, now = Date.now()) {
  if (!task || typeof task !== 'object') return 0;
  if (task.status === 'active') {
    const shiftIsLive =
      !liveShiftIds ||
      liveShiftIds.size === 0 ||
      (task.shiftId && liveShiftIds.has(task.shiftId));
    if (!shiftIsLive) {
      return Number(task.totalSavedDuration ?? task.duration ?? 0);
    }
    return (
      Number(task.totalSavedDuration || 0) +
      Math.max(0, now - Number(task.lastResumeTime || task.clockInTime || now))
    );
  }
  return getTaskDuration(task, { liveShiftIds });
}

function computeBreakMs(shift, shiftDurationMs) {
  const cin = Number(shift?.clockInTime || 0);
  const cout = Number(shift?.clockOutTime || 0);
  if (!cin || !cout || cout <= cin) return 0;
  const gap = cout - cin - Number(shiftDurationMs || 0);
  return gap > MINUTE_MS ? gap : 0;
}

function isServiceBotEmail(email) {
  return normalizeStaffEmail(email).startsWith('digest-bot@');
}

export function buildStaffDirectory(admins = []) {
  const byEmail = new Map();
  const byName = new Map();
  const byHandle = new Map();
  const byUid = new Map();
  const list = [];

  for (const doc of admins || []) {
    if (!doc) continue;
    const email = normalizeStaffEmail(doc.email || doc.id);
    if (!email || !email.includes('@')) continue;
    const displayName = staffDisplayName(doc);
    const handle = staffHandle(email);
    const entry = {
      email,
      displayName,
      handle,
      role: String(doc.role || 'kiosk'),
      disabled: isAdminDisabled(doc),
      isServiceAccount: isServiceBotEmail(email),
      uid: String(doc.uid || '').trim() || null,
    };
    const prev = byEmail.get(email);
    if (!prev || doc.id === email) {
      byEmail.set(email, entry);
    }
  }

  for (const entry of byEmail.values()) {
    list.push(entry);
    const normName = entry.displayName.trim().toLowerCase();
    if (normName && !byName.has(normName)) byName.set(normName, entry);
    if (entry.handle && !byHandle.has(entry.handle)) byHandle.set(entry.handle, entry);
    if (entry.uid && !byUid.has(entry.uid)) byUid.set(entry.uid, entry);
  }

  list.sort((a, b) => a.displayName.localeCompare(b.displayName));
  return { list, byEmail, byName, byHandle, byUid };
}

export function resolveStaffIdentity(
  { employeeName, userId, userEmail } = {},
  directory,
  nameToUidMap = null,
) {
  const rawName = String(employeeName || '').trim();
  const rawUid = String(userId || '').trim();
  const rawEmail = normalizeStaffEmail(userEmail);

  let matched = null;
  if (rawEmail && directory?.byEmail?.has(rawEmail)) {
    matched = directory.byEmail.get(rawEmail);
  }
  if (!matched && rawName.includes('@')) {
    matched = directory?.byEmail?.get(normalizeStaffEmail(rawName)) || null;
  }
  if (!matched && rawUid && rawUid !== 'manual' && directory?.byUid?.has(rawUid)) {
    matched = directory.byUid.get(rawUid);
  }
  if (!matched && rawName) {
    const lower = rawName.toLowerCase();
    matched =
      directory?.byName?.get(lower) ||
      directory?.byHandle?.get(lower) ||
      null;
  }

  const resolvedEmail =
    matched?.email ||
    (rawEmail && rawEmail.includes('@') ? rawEmail : '') ||
    (rawName.includes('@') ? normalizeStaffEmail(rawName) : '') ||
    null;

  const displayName =
    rawName && !rawName.includes('@')
      ? rawName
      : matched?.displayName || rawName || resolvedEmail || rawUid || 'Unknown';

  const effectiveUid =
    rawUid && rawUid !== 'manual'
      ? rawUid
      : (nameToUidMap && nameToUidMap.get(displayName.toLowerCase())) ||
        matched?.uid ||
        (rawUid || null);

  let staffKey;
  if (resolvedEmail) {
    staffKey = `email:${resolvedEmail}`;
  } else if (effectiveUid && effectiveUid !== 'manual') {
    staffKey = `uid:${effectiveUid}`;
  } else {
    staffKey = `name:${displayName.trim().toLowerCase()}`;
  }

  return {
    staffKey,
    employeeName: displayName,
    matchedEmail: resolvedEmail,
    userId: effectiveUid || null,
  };
}

export function matchesStaffFilter(identity, rawFilter) {
  const q = String(rawFilter || '').trim().toLowerCase();
  if (!q) return true;
  const fields = [
    identity?.employeeName,
    identity?.matchedEmail,
    identity?.matchedEmail ? staffHandle(identity.matchedEmail) : '',
    identity?.userId,
  ]
    .filter(Boolean)
    .map((v) => String(v).toLowerCase());
  return fields.some((f) => f === q || f.includes(q));
}

function effectiveTaskEndMs(task, durationMs, now) {
  const out = Number(task?.clockOutTime || 0);
  if (out > 0) return out;
  if (task?.status === 'active' || task?.status === 'break') return now;
  const cin = Number(task?.clockInTime || 0);
  if (cin > 0 && durationMs > 0) return cin + durationMs;
  return cin || 0;
}

/**
 * Detect confirmed concurrent overlaps between task logs of the same person.
 *
 * To avoid false positives when someone pauses Task A, runs Task B, then resumes
 * Task A (whose outer wall spans overlap even though active work did not), we
 * only flag pairs where BOTH tasks ran continuously without significant pauses
 * (wallSpan - duration <= 60s) and their intervals overlap by > 60s.
 */
export function findContinuousTaskOverlaps(tasksWithDur = [], now = Date.now()) {
  const continuous = [];
  for (const item of tasksWithDur) {
    const cin = Number(item.task?.clockInTime || 0);
    const end = effectiveTaskEndMs(item.task, item.durationMs, now);
    if (!cin || !end || end <= cin) continue;
    const wallSpan = end - cin;
    const pauseMs = Math.max(0, wallSpan - Number(item.durationMs || 0));
    if (pauseMs <= MINUTE_MS) {
      continuous.push({
        id: item.task.id,
        clientName: item.task.clientName || '',
        category: item.task.projectName || '',
        start: cin,
        end,
      });
    }
  }
  continuous.sort((a, b) => a.start - b.start);

  const pairs = [];
  for (let i = 0; i < continuous.length; i++) {
    for (let j = i + 1; j < continuous.length; j++) {
      const a = continuous[i];
      const b = continuous[j];
      if (b.start >= a.end) break;
      const overlapMs = Math.min(a.end, b.end) - b.start;
      if (overlapMs > MINUTE_MS) {
        pairs.push({
          taskLogIds: [a.id, b.id],
          overlapHours: roundHours(overlapMs),
          overlapMs,
          clients: [a.clientName, b.clientName],
        });
      }
    }
  }
  return pairs;
}

function recordOverlapsRange(startMs, endMs, range) {
  if (!startMs) return false;
  const effectiveEnd = endMs && endMs >= startMs ? endMs : startMs;
  return startMs <= range.endMs && effectiveEnd >= range.startMs;
}

function isoOrNull(ms) {
  const n = Number(ms || 0);
  if (!Number.isFinite(n) || n <= 0) return null;
  return new Date(n).toISOString();
}

function buildNameToUidMap(timesheets = []) {
  const map = new Map();
  for (const s of timesheets) {
    const uid = String(s?.userId || '').trim();
    const name = String(s?.employeeName || '').trim().toLowerCase();
    if (uid && uid !== 'manual' && name && !map.has(name)) {
      map.set(name, uid);
    }
  }
  return map;
}

function resolveClientForTask(task, clientsById, clientsByNameLower) {
  if (task?.clientId && clientsById.has(task.clientId)) {
    return clientsById.get(task.clientId);
  }
  const cname = String(task?.clientName || '').trim().toLowerCase();
  if (cname && clientsByNameLower.has(cname)) {
    return clientsByNameLower.get(cname);
  }
  return null;
}

function buildClientIndexes(clients = [], projects = []) {
  const clientsById = new Map();
  const clientsByNameLower = new Map();
  for (const c of clients || []) {
    if (!c?.id) continue;
    clientsById.set(c.id, c);
    const n = String(c.name || '').trim().toLowerCase();
    if (n && !clientsByNameLower.has(n)) clientsByNameLower.set(n, c);
  }
  const projectsById = new Map();
  for (const p of projects || []) {
    if (p?.id) projectsById.set(p.id, p);
  }
  return { clientsById, clientsByNameLower, projectsById };
}

function resolveTaskCompletedTodos(task, client) {
  if (!client || !task) return [];
  try {
    return collectCompletedTodosDuringTaskSession({
      client,
      task,
      getTodoStateForCycle,
      getBillingPeriod,
      todoCategoryKey,
    }).map((r) => ({
      kind: r.kind,
      text: clip(r.text, 240),
      parentText: r.parentText ? clip(r.parentText, 240) : null,
      doneAt: isoOrNull(r.doneAt),
      doneAtMs: r.doneAt,
    }));
  } catch {
    return [];
  }
}

function formatTaskLogRow({
  task,
  durationMs,
  shift,
  identity,
  client,
  projectsById,
  includeCompletedTodos,
  now,
}) {
  const outsideShiftWindow = shift
    ? isTaskOutsideShiftWindow(task, shift, now)
    : false;
  const outsideShiftReason = outsideShiftWindow
    ? describeTaskOutsideWindow(task, shift, now)
    : null;
  const project = task.projectId ? projectsById.get(task.projectId) : null;
  const notes = clip(String(task.notes || '').trim(), MAX_TASK_NOTE_CHARS);

  const row = {
    taskLogId: task.id,
    shiftId: task.shiftId || null,
    hasValidShift: !!shift,
    employeeName: identity.employeeName,
    matchedEmail: identity.matchedEmail,
    userId: identity.userId,
    clientId: task.clientId || client?.id || null,
    clientName: client?.name || task.clientName || 'Unknown client',
    category: task.projectId
      ? project?.title || task.projectName || 'Custom Project'
      : String(task.projectName || '').trim() || GENERAL_LABEL,
    projectId: task.projectId || null,
    date: formatTorontoYmd(task.clockInTime),
    clockInTime: isoOrNull(task.clockInTime),
    clockOutTime: isoOrNull(task.clockOutTime),
    hours: roundHours(durationMs),
    status: task.status || 'completed',
    notes,
    hasNotes: notes.length > 0,
    isManual: !!task.isManual,
    source: task.source || null,
    autoStoppedReason: task.autoStoppedReason || null,
    outsideShiftWindow,
    outsideShiftReason,
  };
  if (includeCompletedTodos) {
    row.completedDuringSession = resolveTaskCompletedTodos(task, client);
  }
  return row;
}

function evaluateShiftFlags({
  shift,
  shiftHours,
  loggedClientHours,
  taskRows,
  overlaps,
}) {
  const flags = [];
  if (shift.status === 'active' || shift.status === 'break') {
    flags.push('still_open');
  }
  if (shift.autoStoppedReason === 'idle_timeout') {
    flags.push('idle_auto_clock_out');
  }
  if (shift.forcedClockOutBy || shift.forcedClockOutAt) {
    flags.push('forced_clock_out');
  }
  if (shift.isManual) {
    flags.push('manual_entry');
  }
  if (shiftHours > 10) {
    flags.push('over_10h_shift');
  }
  if (taskRows.some((t) => t.outsideShiftWindow)) {
    flags.push('tasks_outside_shift_window');
  }
  if (overlaps.length > 0) {
    flags.push('overlapping_tasks');
  }
  if (shiftHours >= 0.25 && loggedClientHours === 0) {
    flags.push('no_client_time_logged');
  } else if (shiftHours - loggedClientHours > 0.5) {
    flags.push('unlogged_shift_time');
  }
  if (loggedClientHours - shiftHours > 0.1) {
    flags.push('client_time_exceeds_shift');
  }
  if (taskRows.some((t) => !t.hasNotes && t.hours >= 0.25)) {
    flags.push('missing_task_notes');
  }
  return flags;
}

/**
 * Pure builder for get_timesheet_audit — exported for unit testing.
 */
export function buildTimesheetAudit({
  timesheets = [],
  taskLogs = [],
  clients = [],
  projects = [],
  admins = [],
  policy = null,
  range,
  staffFilter = '',
  now = Date.now(),
}) {
  const directory = buildStaffDirectory(admins);
  const nameToUidMap = buildNameToUidMap(timesheets);
  const { clientsById, clientsByNameLower } = buildClientIndexes(clients, projects);
  const liveShiftIds = getLiveShiftIdSet(timesheets);

  const shiftsById = new Map((timesheets || []).map((s) => [s.id, s]));

  // Shifts whose interval overlaps the requested date range.
  const inRangeShifts = (timesheets || []).filter((s) => {
    const cin = Number(s?.clockInTime || 0);
    const cout =
      Number(s?.clockOutTime || 0) ||
      (s?.status === 'active' || s?.status === 'break' ? now : cin);
    return recordOverlapsRange(cin, cout, range);
  });
  const inRangeShiftIds = new Set(inRangeShifts.map((s) => s.id));

  // Include all taskLogs linked to in-range shifts OR whose own timestamps overlap range.
  const relevantTaskLogs = (taskLogs || []).filter((t) => {
    if (t?.shiftId && inRangeShiftIds.has(t.shiftId)) return true;
    const cin = Number(t?.clockInTime || 0);
    const dur = computeTaskDurationMs(t, liveShiftIds, now);
    const end = effectiveTaskEndMs(t, dur, now);
    return recordOverlapsRange(cin, end, range);
  });

  const tasksByShiftId = new Map();
  for (const t of relevantTaskLogs) {
    if (t?.shiftId && shiftsById.has(t.shiftId)) {
      const list = tasksByShiftId.get(t.shiftId) || [];
      list.push(t);
      tasksByShiftId.set(t.shiftId, list);
    }
  }

  const buckets = new Map();
  const ensureBucket = (identity) => {
    let b = buckets.get(identity.staffKey);
    if (!b) {
      b = {
        staffKey: identity.staffKey,
        employeeName: identity.employeeName,
        matchedEmail: identity.matchedEmail,
        userId: identity.userId,
        shiftCount: 0,
        shiftMs: 0,
        breakMs: 0,
        loggedClientMs: 0,
        manualShiftCount: 0,
        manualTaskCount: 0,
        manualTaskMs: 0,
        autoStoppedShiftCount: 0,
        forcedClockOutCount: 0,
        openShiftCount: 0,
        over10hShiftCount: 0,
        noClientTimeShiftCount: 0,
        tasksTotal: 0,
        tasksWithoutNotesCount: 0,
        outOfWindowTaskCount: 0,
        unassignedTaskCount: 0,
        completedDuringSessionsCount: 0,
        taskEntriesForOverlap: [],
        byClient: new Map(),
      };
      buckets.set(identity.staffKey, b);
    } else {
      if (!b.matchedEmail && identity.matchedEmail) b.matchedEmail = identity.matchedEmail;
      if (!b.userId && identity.userId) b.userId = identity.userId;
    }
    return b;
  };

  const processedTaskIds = new Set();

  for (const shift of inRangeShifts) {
    const identity = resolveStaffIdentity(
      {
        employeeName: shift.employeeName,
        userId: shift.userId,
        userEmail: shift.userEmail,
      },
      directory,
      nameToUidMap,
    );
    if (!matchesStaffFilter(identity, staffFilter)) continue;

    const b = ensureBucket(identity);
    const shiftMs = computeShiftDurationMs(shift, now);
    const breakMs = computeBreakMs(shift, shiftMs);

    b.shiftCount += 1;
    b.shiftMs += shiftMs;
    b.breakMs += breakMs;
    if (shift.isManual) b.manualShiftCount += 1;
    if (shift.autoStoppedReason === 'idle_timeout') b.autoStoppedShiftCount += 1;
    if (shift.forcedClockOutBy || shift.forcedClockOutAt) b.forcedClockOutCount += 1;
    if (shift.status === 'active' || shift.status === 'break') b.openShiftCount += 1;
    if (shiftMs > 10 * HOUR_MS) b.over10hShiftCount += 1;

    const linked = tasksByShiftId.get(shift.id) || [];
    let shiftLoggedMs = 0;

    for (const task of linked) {
      processedTaskIds.add(task.id);
      const durMs = computeTaskDurationMs(task, liveShiftIds, now);
      shiftLoggedMs += durMs;
      b.loggedClientMs += durMs;
      b.tasksTotal += 1;
      if (task.isManual) {
        b.manualTaskCount += 1;
        b.manualTaskMs += durMs;
      }
      if (!String(task.notes || '').trim()) {
        b.tasksWithoutNotesCount += 1;
      }
      if (isTaskOutsideShiftWindow(task, shift, now)) {
        b.outOfWindowTaskCount += 1;
      }
      b.taskEntriesForOverlap.push({ task, durationMs: durMs });

      const client = resolveClientForTask(task, clientsById, clientsByNameLower);
      const clientKey = task.clientId || client?.id || String(task.clientName || 'unknown').toLowerCase();
      const cEntry = b.byClient.get(clientKey) || {
        clientId: task.clientId || client?.id || null,
        clientName: client?.name || task.clientName || 'Unknown client',
        ms: 0,
        entryCount: 0,
      };
      cEntry.ms += durMs;
      cEntry.entryCount += 1;
      b.byClient.set(clientKey, cEntry);

      b.completedDuringSessionsCount += resolveTaskCompletedTodos(task, client).length;
    }

    if (shiftMs >= 15 * MINUTE_MS && shiftLoggedMs === 0) {
      b.noClientTimeShiftCount += 1;
    }
  }

  // Handle remaining taskLogs in range (unassigned shiftId OR linked to a shift outside range).
  const unassignedTaskSummaries = [];
  for (const task of relevantTaskLogs) {
    if (processedTaskIds.has(task.id)) continue;
    const parentShift = task.shiftId ? shiftsById.get(task.shiftId) : null;
    const identity = resolveStaffIdentity(
      {
        employeeName: task.employeeName || parentShift?.employeeName,
        userId: task.userId || parentShift?.userId,
        userEmail: task.userEmail || parentShift?.userEmail,
      },
      directory,
      nameToUidMap,
    );
    if (!matchesStaffFilter(identity, staffFilter)) continue;

    const b = ensureBucket(identity);
    const durMs = computeTaskDurationMs(task, liveShiftIds, now);
    b.loggedClientMs += durMs;
    b.tasksTotal += 1;
    if (task.isManual) {
      b.manualTaskCount += 1;
      b.manualTaskMs += durMs;
    }
    if (!String(task.notes || '').trim()) {
      b.tasksWithoutNotesCount += 1;
    }
    b.taskEntriesForOverlap.push({ task, durationMs: durMs });

    const client = resolveClientForTask(task, clientsById, clientsByNameLower);
    const clientKey = task.clientId || client?.id || String(task.clientName || 'unknown').toLowerCase();
    const cEntry = b.byClient.get(clientKey) || {
      clientId: task.clientId || client?.id || null,
      clientName: client?.name || task.clientName || 'Unknown client',
      ms: 0,
      entryCount: 0,
    };
    cEntry.ms += durMs;
    cEntry.entryCount += 1;
    b.byClient.set(clientKey, cEntry);

    b.completedDuringSessionsCount += resolveTaskCompletedTodos(task, client).length;

    if (!parentShift) {
      b.unassignedTaskCount += 1;
      unassignedTaskSummaries.push({
        taskLogId: task.id,
        employeeName: identity.employeeName,
        clientName: client?.name || task.clientName || 'Unknown client',
        date: formatTorontoYmd(task.clockInTime),
        hours: roundHours(durMs),
        isManual: !!task.isManual,
      });
    }
  }

  const staffRows = [];
  let totalShiftMs = 0;
  let totalClientMs = 0;
  let totalManualTaskMs = 0;

  for (const b of buckets.values()) {
    totalShiftMs += b.shiftMs;
    totalClientMs += b.loggedClientMs;
    totalManualTaskMs += b.manualTaskMs;

    const overlaps = findContinuousTaskOverlaps(b.taskEntriesForOverlap, now);
    const totalOverlapMs = overlaps.reduce((acc, o) => acc + o.overlapMs, 0);

    const shiftHours = roundHours(b.shiftMs);
    const breakHours = roundHours(b.breakMs);
    const loggedClientHours = roundHours(b.loggedClientMs);
    const unallocatedShiftHours = Number((shiftHours - loggedClientHours).toFixed(2));
    const utilizationPercent =
      b.shiftMs > 0
        ? Number(((b.loggedClientMs / b.shiftMs) * 100).toFixed(1))
        : null;

    const anomalies = [];
    if (b.openShiftCount > 0) {
      anomalies.push(`${b.openShiftCount} shift(s) still open/on break (hours accumulating)`);
    }
    if (b.autoStoppedShiftCount > 0) {
      anomalies.push(
        `${b.autoStoppedShiftCount} shift(s) auto-clocked-out for inactivity — verify actual end time`,
      );
    }
    if (b.forcedClockOutCount > 0) {
      anomalies.push(`${b.forcedClockOutCount} shift(s) force-clocked-out by an admin`);
    }
    if (b.over10hShiftCount > 0) {
      anomalies.push(`${b.over10hShiftCount} shift(s) exceeded 10 hours`);
    }
    if (overlaps.length > 0) {
      anomalies.push(
        `${overlaps.length} overlapping continuous client timer pair(s) totaling ${roundHours(totalOverlapMs)}h overlap`,
      );
    }
    if (loggedClientHours - shiftHours > 0.25) {
      anomalies.push(
        `Logged client time (${loggedClientHours}h) exceeds clocked shift time (${shiftHours}h) by ${(loggedClientHours - shiftHours).toFixed(2)}h`,
      );
    }
    if (b.noClientTimeShiftCount > 0) {
      anomalies.push(
        `${b.noClientTimeShiftCount} shift(s) >= 15m had zero logged client time`,
      );
    }
    if (shiftHours >= 2 && utilizationPercent !== null && utilizationPercent < 75) {
      anomalies.push(
        `${unallocatedShiftHours}h of shift time had no client timer running (${utilizationPercent}% client utilization)`,
      );
    }
    if (b.outOfWindowTaskCount > 0) {
      anomalies.push(
        `${b.outOfWindowTaskCount} client time entry(ies) fall outside their shift clock-in/out window`,
      );
    }
    if (b.unassignedTaskCount > 0) {
      anomalies.push(
        `${b.unassignedTaskCount} client time entry(ies) have no valid parent shift`,
      );
    }
    if (b.tasksWithoutNotesCount > 0) {
      anomalies.push(
        `${b.tasksWithoutNotesCount} of ${b.tasksTotal} client time entry(ies) have no progress notes`,
      );
    }
    if (b.manualTaskCount > 0) {
      anomalies.push(
        `${b.manualTaskCount} manual client time entry(ies) (${roundHours(b.manualTaskMs)}h)`,
      );
    }

    const hoursByClient = [...b.byClient.values()]
      .sort((a, c) => c.ms - a.ms)
      .map((c) => ({
        clientId: c.clientId,
        clientName: c.clientName,
        hours: roundHours(c.ms),
        entryCount: c.entryCount,
      }));

    staffRows.push({
      employeeName: b.employeeName,
      matchedEmail: b.matchedEmail,
      userId: b.userId,
      shiftCount: b.shiftCount,
      shiftHours,
      breakHours,
      loggedClientHours,
      unallocatedShiftHours,
      utilizationPercent,
      manualShiftCount: b.manualShiftCount,
      manualTaskCount: b.manualTaskCount,
      manualTaskHours: roundHours(b.manualTaskMs),
      autoStoppedShiftCount: b.autoStoppedShiftCount,
      forcedClockOutCount: b.forcedClockOutCount,
      openShiftCount: b.openShiftCount,
      tasksTotal: b.tasksTotal,
      tasksWithoutNotesCount: b.tasksWithoutNotesCount,
      outOfWindowTaskCount: b.outOfWindowTaskCount,
      unassignedTaskCount: b.unassignedTaskCount,
      overlappingTaskPairCount: overlaps.length,
      overlappingTaskPairs: overlaps.slice(0, 10).map((o) => ({
        taskLogIds: o.taskLogIds,
        overlapHours: o.overlapHours,
        clients: o.clients,
      })),
      completedDuringSessionsCount: b.completedDuringSessionsCount,
      hoursByClient,
      anomalies,
    });
  }

  staffRows.sort((a, b) => b.shiftHours - a.shiftHours || a.employeeName.localeCompare(b.employeeName));

  const totalShiftHours = roundHours(totalShiftMs);
  const totalLoggedClientHours = roundHours(totalClientMs);

  return {
    range: {
      startDate: range.startDate,
      endDate: range.endDate,
      dayCount: range.dayCount,
      timeZone: range.timeZone,
    },
    payrollPolicy: policy
      ? {
          frequency: policy.payrollFrequency || 'biweekly',
          anchorDate: policy.payrollAnchorDate || null,
          requireClockOutNote: !!policy.requireClockOutNote,
          idleFailsafeMinutes: Number(policy.idleFailsafeMinutes || 0) || null,
        }
      : null,
    totals: {
      staffCount: staffRows.length,
      shiftCount: staffRows.reduce((acc, s) => acc + s.shiftCount, 0),
      shiftHours: totalShiftHours,
      loggedClientHours: totalLoggedClientHours,
      unallocatedShiftHours: Number((totalShiftHours - totalLoggedClientHours).toFixed(2)),
      utilizationPercent:
        totalShiftMs > 0
          ? Number(((totalClientMs / totalShiftMs) * 100).toFixed(1))
          : null,
      manualTaskHours: roundHours(totalManualTaskMs),
      unassignedTaskCount: unassignedTaskSummaries.length,
    },
    staff: staffRows,
    unassignedTasks: unassignedTaskSummaries.slice(0, 25),
  };
}

/**
 * Pure builder for list_staff_timesheets — exported for unit testing.
 */
export function buildStaffTimesheetsList({
  timesheets = [],
  taskLogs = [],
  clients = [],
  projects = [],
  admins = [],
  range,
  staffFilter = '',
  status = 'all',
  flaggedOnly = false,
  includeCompletedTodos = true,
  limit = DEFAULT_SHIFT_LIMIT,
  now = Date.now(),
}) {
  const statusNorm = String(status || 'all').trim().toLowerCase();
  if (!SHIFT_STATUS_FILTERS.includes(statusNorm)) {
    throw fail(
      'bad_request',
      `status must be one of: ${SHIFT_STATUS_FILTERS.join(', ')}.`,
    );
  }

  const directory = buildStaffDirectory(admins);
  const nameToUidMap = buildNameToUidMap(timesheets);
  const { clientsById, clientsByNameLower, projectsById } = buildClientIndexes(clients, projects);
  const liveShiftIds = getLiveShiftIdSet(timesheets);

  const tasksByShiftId = new Map();
  for (const t of taskLogs || []) {
    if (!t?.shiftId) continue;
    const list = tasksByShiftId.get(t.shiftId) || [];
    list.push(t);
    tasksByShiftId.set(t.shiftId, list);
  }

  const rows = [];
  for (const shift of timesheets || []) {
    const cin = Number(shift?.clockInTime || 0);
    const cout =
      Number(shift?.clockOutTime || 0) ||
      (shift?.status === 'active' || shift?.status === 'break' ? now : cin);
    if (!recordOverlapsRange(cin, cout, range)) continue;

    if (statusNorm !== 'all' && String(shift.status || '') !== statusNorm) continue;

    const identity = resolveStaffIdentity(
      {
        employeeName: shift.employeeName,
        userId: shift.userId,
        userEmail: shift.userEmail,
      },
      directory,
      nameToUidMap,
    );
    if (!matchesStaffFilter(identity, staffFilter)) continue;

    const shiftMs = computeShiftDurationMs(shift, now);
    const breakMs = computeBreakMs(shift, shiftMs);
    const shiftHours = roundHours(shiftMs);

    const linkedTasks = (tasksByShiftId.get(shift.id) || [])
      .slice()
      .sort((a, b) => Number(a.clockInTime || 0) - Number(b.clockInTime || 0));

    let loggedClientMs = 0;
    const overlapInput = [];
    const formattedTasks = [];
    for (const task of linkedTasks) {
      const durMs = computeTaskDurationMs(task, liveShiftIds, now);
      loggedClientMs += durMs;
      overlapInput.push({ task, durationMs: durMs });
      const client = resolveClientForTask(task, clientsById, clientsByNameLower);
      formattedTasks.push(
        formatTaskLogRow({
          task,
          durationMs: durMs,
          shift,
          identity,
          client,
          projectsById,
          includeCompletedTodos,
          now,
        }),
      );
    }

    const overlaps = findContinuousTaskOverlaps(overlapInput, now);
    const loggedClientHours = roundHours(loggedClientMs);
    const flags = evaluateShiftFlags({
      shift,
      shiftHours,
      loggedClientHours,
      taskRows: formattedTasks,
      overlaps,
    });

    if (flaggedOnly && flags.length === 0) continue;

    rows.push({
      shiftId: shift.id,
      employeeName: identity.employeeName,
      matchedEmail: identity.matchedEmail,
      userId: identity.userId,
      date: formatTorontoYmd(shift.clockInTime),
      clockInTime: isoOrNull(shift.clockInTime),
      clockOutTime: isoOrNull(shift.clockOutTime),
      status: shift.status || 'completed',
      shiftHours,
      breakHours: roundHours(breakMs),
      loggedClientHours,
      unallocatedHours: Number((shiftHours - loggedClientHours).toFixed(2)),
      isManual: !!shift.isManual,
      source: shift.source || null,
      autoStoppedReason: shift.autoStoppedReason || null,
      autoStoppedAt: isoOrNull(shift.autoStoppedAt),
      forcedClockOutBy: shift.forcedClockOutBy || null,
      forcedClockOutAt: isoOrNull(shift.forcedClockOutAt),
      shiftNote: clip(String(shift.shiftNote || '').trim(), MAX_SHIFT_NOTE_CHARS),
      flags,
      overlappingTaskPairs: overlaps.map((o) => ({
        taskLogIds: o.taskLogIds,
        overlapHours: o.overlapHours,
        clients: o.clients,
      })),
      taskLogCount: formattedTasks.length,
      taskLogs: formattedTasks,
      _sortClockIn: cin,
    });
  }

  rows.sort((a, b) => b._sortClockIn - a._sortClockIn);
  const lim = clampLimit(limit, DEFAULT_SHIFT_LIMIT);
  const sliced = rows.slice(0, lim).map(({ _sortClockIn, ...rest }) => rest);

  return {
    range: {
      startDate: range.startDate,
      endDate: range.endDate,
      dayCount: range.dayCount,
      timeZone: range.timeZone,
    },
    totalMatched: rows.length,
    truncated: rows.length > lim,
    totalShiftHours: Number(
      rows.reduce((acc, r) => acc + r.shiftHours, 0).toFixed(2),
    ),
    totalLoggedClientHours: Number(
      rows.reduce((acc, r) => acc + r.loggedClientHours, 0).toFixed(2),
    ),
    flaggedCount: rows.filter((r) => r.flags.length > 0).length,
    shifts: sliced,
  };
}

/**
 * Pure builder for list_time_logs — exported for unit testing.
 */
export function buildTimeLogsList({
  timesheets = [],
  taskLogs = [],
  clients = [],
  projects = [],
  admins = [],
  range,
  clientFilter = null,
  staffFilter = '',
  manualOnly = false,
  missingNotesOnly = false,
  includeCompletedTodos = true,
  limit = DEFAULT_LOG_LIMIT,
  now = Date.now(),
}) {
  const directory = buildStaffDirectory(admins);
  const nameToUidMap = buildNameToUidMap(timesheets);
  const { clientsById, clientsByNameLower, projectsById } = buildClientIndexes(clients, projects);
  const liveShiftIds = getLiveShiftIdSet(timesheets);
  const shiftsById = new Map((timesheets || []).map((s) => [s.id, s]));

  const wantClientId = String(clientFilter?.clientId || '').trim();
  const wantClientName = String(clientFilter?.name || '').trim().toLowerCase();

  const rows = [];
  for (const task of taskLogs || []) {
    const cin = Number(task?.clockInTime || 0);
    const durMs = computeTaskDurationMs(task, liveShiftIds, now);
    const end = effectiveTaskEndMs(task, durMs, now);
    if (!recordOverlapsRange(cin, end, range)) continue;

    const shift = task.shiftId ? shiftsById.get(task.shiftId) : null;
    const identity = resolveStaffIdentity(
      {
        employeeName: task.employeeName || shift?.employeeName,
        userId: task.userId || shift?.userId,
        userEmail: task.userEmail || shift?.userEmail,
      },
      directory,
      nameToUidMap,
    );
    if (!matchesStaffFilter(identity, staffFilter)) continue;

    const client = resolveClientForTask(task, clientsById, clientsByNameLower);
    const resolvedClientId = task.clientId || client?.id || '';
    const resolvedClientName = (client?.name || task.clientName || '').toLowerCase();

    if (wantClientId && resolvedClientId !== wantClientId) continue;
    if (!wantClientId && wantClientName && !resolvedClientName.includes(wantClientName)) {
      continue;
    }

    if (manualOnly && !task.isManual) continue;
    if (missingNotesOnly && String(task.notes || '').trim().length > 0) continue;

    rows.push({
      ...formatTaskLogRow({
        task,
        durationMs: durMs,
        shift,
        identity,
        client,
        projectsById,
        includeCompletedTodos,
        now,
      }),
      _sortClockIn: cin,
      _durMs: durMs,
    });
  }

  rows.sort((a, b) => b._sortClockIn - a._sortClockIn);
  const lim = clampLimit(limit, DEFAULT_LOG_LIMIT);
  const totalMs = rows.reduce((acc, r) => acc + r._durMs, 0);
  const manualMs = rows.reduce((acc, r) => acc + (r.isManual ? r._durMs : 0), 0);
  const missingNotesCount = rows.filter((r) => !r.hasNotes).length;
  const entries = rows
    .slice(0, lim)
    .map(({ _sortClockIn, _durMs, ...rest }) => rest);

  return {
    range: {
      startDate: range.startDate,
      endDate: range.endDate,
      dayCount: range.dayCount,
      timeZone: range.timeZone,
    },
    totalMatched: rows.length,
    truncated: rows.length > lim,
    totalHours: roundHours(totalMs),
    manualHours: roundHours(manualMs),
    missingNotesCount,
    entries,
  };
}

function resolveCategoryLabel(client, catKey, projectsById) {
  if (catKey.startsWith('project_')) {
    const pid = catKey.slice('project_'.length);
    const proj = projectsById.get(pid);
    return proj?.title || 'Custom Project';
  }
  const resolved = getRetainerCategoryNameFromKey(client, catKey, todoCategoryKey);
  if (resolved) return resolved;
  if (catKey === 'General___Unclassified') return GENERAL_LABEL;
  return catKey;
}

/**
 * Pure builder for list_completed_todos — exported for unit testing.
 */
export function buildCompletedTodosList({
  clients = [],
  projects = [],
  taskLogs = [],
  timesheets = [],
  admins = [],
  range,
  clientFilter = null,
  staffFilter = '',
  includeSubtasks = true,
  limit = DEFAULT_TODO_LIMIT,
  now = Date.now(),
}) {
  const directory = buildStaffDirectory(admins);
  const nameToUidMap = buildNameToUidMap(timesheets);
  const { clientsById, clientsByNameLower, projectsById } = buildClientIndexes(clients, projects);
  const liveShiftIds = getLiveShiftIdSet(timesheets);
  const shiftsById = new Map((timesheets || []).map((s) => [s.id, s]));

  // Index same-day time logs by `${clientId}:${ymd}` for fast cross-reference.
  const logsByClientDay = new Map();
  for (const t of taskLogs || []) {
    const cin = Number(t?.clockInTime || 0);
    if (!cin) continue;
    const durMs = computeTaskDurationMs(t, liveShiftIds, now);
    const end = effectiveTaskEndMs(t, durMs, now);
    if (!recordOverlapsRange(cin, end, range)) continue;
    const client = resolveClientForTask(t, clientsById, clientsByNameLower);
    const cid = t.clientId || client?.id;
    const ymd = formatTorontoYmd(cin);
    if (!cid || !ymd) continue;
    const shift = t.shiftId ? shiftsById.get(t.shiftId) : null;
    const identity = resolveStaffIdentity(
      {
        employeeName: t.employeeName || shift?.employeeName,
        userId: t.userId || shift?.userId,
      },
      directory,
      nameToUidMap,
    );
    const key = `${cid}:${ymd}`;
    const list = logsByClientDay.get(key) || [];
    list.push({
      taskLogId: t.id,
      employeeName: identity.employeeName,
      category: t.projectId
        ? projectsById.get(t.projectId)?.title || t.projectName || 'Custom Project'
        : String(t.projectName || '').trim() || GENERAL_LABEL,
      hours: roundHours(durMs),
      notes: clip(String(t.notes || '').trim(), 200),
      _identity: identity,
      overlapsDoneAt: (doneAtMs) => doneAtMs >= cin && doneAtMs <= end,
    });
    logsByClientDay.set(key, list);
  }

  const wantClientId = String(clientFilter?.clientId || '').trim();
  const wantClientName = String(clientFilter?.name || '').trim().toLowerCase();
  const staffQuery = String(staffFilter || '').trim().toLowerCase();

  const matchesAssignee = (assigneeEmails = []) => {
    for (const raw of assigneeEmails || []) {
      const email = normalizeStaffEmail(raw);
      if (!email) continue;
      const entry = directory.byEmail.get(email);
      const identity = {
        employeeName: entry?.displayName || staffHandle(email),
        matchedEmail: email,
        userId: entry?.uid || null,
      };
      if (matchesStaffFilter(identity, staffQuery)) return true;
    }
    return false;
  };

  const evaluateStaffMatch = (assigneeEmails, rawDayLogs, doneAtMs) => {
    if (!staffQuery) return { matched: true, matchedBy: null };
    const byAssignee = matchesAssignee(assigneeEmails);
    const byTimer = rawDayLogs.some(
      (l) => l.overlapsDoneAt(doneAtMs) && matchesStaffFilter(l._identity, staffQuery),
    );
    if (!byAssignee && !byTimer) return { matched: false, matchedBy: null };
    return {
      matched: true,
      matchedBy: byAssignee && byTimer ? 'both' : byAssignee ? 'assignee' : 'active_timer',
    };
  };

  const formatDayLogs = (rawDayLogs, doneAtMs) =>
    rawDayLogs.slice(0, 8).map(({ overlapsDoneAt, _identity, ...rest }) => ({
      ...rest,
      completedDuringTimer: overlapsDoneAt(doneAtMs),
    }));

  // Deduplicate across todoCycles (synced tasks share item.id + doneAt across cycles).
  const seen = new Map();

  for (const client of clients || []) {
    if (!client?.id) continue;
    if (wantClientId && client.id !== wantClientId) continue;
    if (
      !wantClientId &&
      wantClientName &&
      !String(client.name || '').toLowerCase().includes(wantClientName)
    ) {
      continue;
    }

    const cycles = client.todoCycles || {};
    const cycleKeys = Object.keys(cycles).sort((a, b) => Number(b) - Number(a));
    for (const cycleKey of cycleKeys) {
      const cycleData = cycles[cycleKey] || {};
      for (const [catKey, cat] of Object.entries(cycleData)) {
        const category = resolveCategoryLabel(client, catKey, projectsById);
        for (const item of cat?.items || []) {
          if (!item) continue;

          if (item.done && item.doneAt) {
            const doneAtMs = Number(item.doneAt);
            if (doneAtMs >= range.startMs && doneAtMs <= range.endMs) {
              const assignees = Array.isArray(item.assigneeEmails)
                ? item.assigneeEmails.filter(Boolean)
                : [];
              const doneYmd = formatTorontoYmd(doneAtMs);
              const rawDayLogs = logsByClientDay.get(`${client.id}:${doneYmd}`) || [];
              const staffMatch = evaluateStaffMatch(assignees, rawDayLogs, doneAtMs);
              if (staffMatch.matched) {
                const dedupKey = `${client.id}:todo:${item.id || `${catKey}:${item.text}`}:${doneAtMs}`;
                if (!seen.has(dedupKey)) {
                  const comments = getTaskComments(item)
                    .slice(-MAX_COMMENTS_PER_TODO)
                    .map((c) => ({
                      author: c.authorName || c.authorEmail || null,
                      text: clip(c.text, MAX_COMMENT_CHARS),
                      at: isoOrNull(c.createdAt),
                    }));
                  seen.set(dedupKey, {
                    kind: 'todo',
                    id: item.id || null,
                    parentTodoId: null,
                    parentText: null,
                    clientId: client.id,
                    clientName: client.name || '',
                    category,
                    categoryKey: catKey,
                    cycleStart: Number(cycleKey) || cycleKey,
                    text: clip(String(item.text || '').trim(), 400),
                    doneDate: doneYmd,
                    doneAt: isoOrNull(doneAtMs),
                    dueDate: isoOrNull(item.dueDate),
                    assignees,
                    ...(staffMatch.matchedBy ? { matchedBy: staffMatch.matchedBy } : {}),
                    estimatedHours:
                      item.estimatedHours != null ? Number(item.estimatedHours) : null,
                    comments,
                    sameDayTimeLogs: formatDayLogs(rawDayLogs, doneAtMs),
                    _doneAtMs: doneAtMs,
                  });
                }
              }
            }
          }

          if (includeSubtasks) {
            for (const sub of getSubtasks(item)) {
              if (!sub?.done || !sub?.doneAt) continue;
              const doneAtMs = Number(sub.doneAt);
              if (doneAtMs < range.startMs || doneAtMs > range.endMs) continue;
              const subAssignees = Array.isArray(sub.assigneeEmails) && sub.assigneeEmails.length > 0
                ? sub.assigneeEmails.filter(Boolean)
                : Array.isArray(item.assigneeEmails)
                  ? item.assigneeEmails.filter(Boolean)
                  : [];
              const doneYmd = formatTorontoYmd(doneAtMs);
              const rawDayLogs = logsByClientDay.get(`${client.id}:${doneYmd}`) || [];
              const staffMatch = evaluateStaffMatch(subAssignees, rawDayLogs, doneAtMs);
              if (!staffMatch.matched) continue;
              const dedupKey = `${client.id}:subtask:${item.id || ''}:${sub.id || sub.text}:${doneAtMs}`;
              if (!seen.has(dedupKey)) {
                seen.set(dedupKey, {
                  kind: 'subtask',
                  id: sub.id || null,
                  parentTodoId: item.id || null,
                  parentText: clip(String(item.text || '').trim(), 240),
                  clientId: client.id,
                  clientName: client.name || '',
                  category,
                  categoryKey: catKey,
                  cycleStart: Number(cycleKey) || cycleKey,
                  text: clip(String(sub.text || '').trim(), 400),
                  doneDate: doneYmd,
                  doneAt: isoOrNull(doneAtMs),
                  dueDate: isoOrNull(sub.dueDate),
                  assignees: subAssignees,
                  ...(staffMatch.matchedBy ? { matchedBy: staffMatch.matchedBy } : {}),
                  estimatedHours:
                    sub.estimatedHours != null ? Number(sub.estimatedHours) : null,
                  comments: [],
                  sameDayTimeLogs: formatDayLogs(rawDayLogs, doneAtMs),
                  _doneAtMs: doneAtMs,
                });
              }
            }
          }
        }
      }
    }
  }

  const all = [...seen.values()].sort((a, b) => b._doneAtMs - a._doneAtMs);
  const lim = clampLimit(limit, DEFAULT_TODO_LIMIT);
  const items = all.slice(0, lim).map(({ _doneAtMs, ...rest }) => rest);

  return {
    range: {
      startDate: range.startDate,
      endDate: range.endDate,
      dayCount: range.dayCount,
      timeZone: range.timeZone,
    },
    totalMatched: all.length,
    truncated: all.length > lim,
    primaryTodoCount: all.filter((i) => i.kind === 'todo').length,
    subtaskCount: all.filter((i) => i.kind === 'subtask').length,
    completed: items,
  };
}

function dedupeById(arrays) {
  const map = new Map();
  for (const list of arrays) {
    for (const item of list || []) {
      if (item?.id) map.set(item.id, item);
    }
  }
  return [...map.values()];
}

async function loadTimeTrackingData(db, range, { includePolicy = false } = {}) {
  const fetchStart = range.startMs - QUERY_PAD_BEFORE_MS;
  const fetchEnd = range.endMs + QUERY_PAD_AFTER_MS;

  const [
    shiftsInWindow,
    openShifts,
    tasksInWindow,
    activeTasks,
    clients,
    projects,
    admins,
    policy,
  ] = await Promise.all([
    fetchCollection(db, 'timesheets', {
      where: [
        ['clockInTime', '>=', fetchStart],
        ['clockInTime', '<=', fetchEnd],
      ],
    }),
    fetchCollection(db, 'timesheets', {
      where: [['status', 'in', ['active', 'break']]],
    }).catch(() => []),
    fetchCollection(db, 'taskLogs', {
      where: [
        ['clockInTime', '>=', fetchStart],
        ['clockInTime', '<=', fetchEnd],
      ],
    }),
    fetchCollection(db, 'taskLogs', {
      where: [['status', '==', 'active']],
    }).catch(() => []),
    fetchCollection(db, 'clients'),
    fetchCollection(db, 'projects').catch(() => []),
    fetchCollection(db, 'admins').catch(() => []),
    includePolicy ? fetchDoc(db, 'settings/policy').catch(() => null) : Promise.resolve(null),
  ]);

  return {
    timesheets: dedupeById([shiftsInWindow, openShifts]),
    taskLogs: dedupeById([tasksInWindow, activeTasks]),
    clients: clients || [],
    projects: projects || [],
    admins: admins || [],
    policy,
  };
}

export async function listStaff(args = {}) {
  const includeDisabled = !!args.includeDisabled;
  const includeServiceAccounts = !!args.includeServiceAccounts;
  const db = await getDigestDb();
  const admins = await fetchCollection(db, 'admins');
  const { list } = buildStaffDirectory(admins);
  const filtered = list.filter((s) => {
    if (!includeDisabled && s.disabled) return false;
    if (!includeServiceAccounts && s.isServiceAccount) return false;
    return true;
  });
  return {
    count: filtered.length,
    staff: filtered.map((s) => ({
      email: s.email,
      displayName: s.displayName,
      role: s.role,
      disabled: s.disabled,
      isServiceAccount: s.isServiceAccount,
    })),
  };
}

export async function getTimesheetAudit(args = {}) {
  const range = resolveDateRange(args);
  const db = await getDigestDb();
  const data = await loadTimeTrackingData(db, range, { includePolicy: true });
  return buildTimesheetAudit({
    ...data,
    range,
    staffFilter: args.staff || '',
  });
}

export async function listStaffTimesheets(args = {}) {
  const range = resolveDateRange(args);
  // Validate status before touching Firestore so bad inputs fail fast.
  const statusNorm = String(args.status || 'all').trim().toLowerCase();
  if (!SHIFT_STATUS_FILTERS.includes(statusNorm)) {
    throw fail(
      'bad_request',
      `status must be one of: ${SHIFT_STATUS_FILTERS.join(', ')}.`,
    );
  }
  const db = await getDigestDb();
  const data = await loadTimeTrackingData(db, range);
  return buildStaffTimesheetsList({
    ...data,
    range,
    staffFilter: args.staff || '',
    status: statusNorm,
    flaggedOnly: !!args.flaggedOnly,
    includeCompletedTodos: args.includeCompletedTodos !== false,
    limit: args.limit,
  });
}

export async function listTimeLogs(args = {}) {
  const range = resolveDateRange(args);
  const db = await getDigestDb();
  const data = await loadTimeTrackingData(db, range);
  return buildTimeLogsList({
    ...data,
    range,
    clientFilter:
      args.clientId || args.name || args.clientName
        ? { clientId: args.clientId, name: args.clientName || args.name }
        : null,
    staffFilter: args.staff || '',
    manualOnly: !!args.manualOnly,
    missingNotesOnly: !!args.missingNotesOnly,
    includeCompletedTodos: args.includeCompletedTodos !== false,
    limit: args.limit,
  });
}

export async function listCompletedTodos(args = {}) {
  const range = resolveDateRange(args);
  const db = await getDigestDb();
  const data = await loadTimeTrackingData(db, range);
  return buildCompletedTodosList({
    ...data,
    range,
    clientFilter:
      args.clientId || args.name || args.clientName
        ? { clientId: args.clientId, name: args.clientName || args.name }
        : null,
    staffFilter: args.staff || '',
    includeSubtasks: args.includeSubtasks !== false,
    limit: args.limit,
  });
}

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCompletedTodosList,
  buildStaffDirectory,
  buildStaffTimesheetsList,
  buildTimeLogsList,
  buildTimesheetAudit,
  findContinuousTaskOverlaps,
  formatTorontoYmd,
  matchesStaffFilter,
  resolveDateRange,
  resolveStaffIdentity,
} from './mcpTimeTracking.mjs';
import { getBillingPeriod } from '../../../src/utils/billingEngine.js';

const H = 60 * 60 * 1000;

// Fixed reference date: Wed Dec 2, 2026 15:00 Toronto (EST, UTC-5 = 20:00Z).
const NOW = Date.UTC(2026, 11, 2, 20, 0, 0);

function torontoMs(dayOfDec2026, hour, minute = 0) {
  // December is EST (UTC-5).
  return Date.UTC(2026, 11, dayOfDec2026, hour + 5, minute, 0, 0);
}

describe('resolveDateRange', () => {
  it('defaults to the last 14 days ending today in America/Toronto', () => {
    const r = resolveDateRange({}, NOW);
    assert.equal(r.startDate, '2026-11-19');
    assert.equal(r.endDate, '2026-12-02');
    assert.equal(r.dayCount, 14);
    assert.equal(r.timeZone, 'America/Toronto');
    // Dec 2 end-of-day in EST (UTC-5) is Dec 3 04:59:59.999Z.
    assert.equal(new Date(r.endMs).toISOString(), '2026-12-03T04:59:59.999Z');
  });

  it('respects explicit startDate and endDate', () => {
    const r = resolveDateRange({ startDate: '2026-12-01', endDate: '2026-12-02' }, NOW);
    assert.equal(r.dayCount, 2);
    assert.equal(new Date(r.startMs).toISOString(), '2026-12-01T05:00:00.000Z');
    assert.equal(new Date(r.endMs).toISOString(), '2026-12-03T04:59:59.999Z');
    assert.equal(formatTorontoYmd(r.startMs), '2026-12-01');
  });

  it('rejects invalid dates, reversed ranges, and ranges over 180 days', () => {
    assert.throws(() => resolveDateRange({ startDate: '2026-02-30' }, NOW), /valid calendar date/i);
    assert.throws(() => resolveDateRange({ startDate: '12/01/2026' }, NOW), /YYYY-MM-DD/i);
    assert.throws(
      () => resolveDateRange({ startDate: '2026-12-05', endDate: '2026-12-01' }, NOW),
      /on or after/i,
    );
    assert.throws(
      () => resolveDateRange({ startDate: '2026-01-01', endDate: '2026-12-01' }, NOW),
      /180-day limit/i,
    );
  });
});

describe('staff identity & directory matching', () => {
  const directory = buildStaffDirectory([
    { id: 'jane@ignitepm.com', email: 'jane@ignitepm.com', displayName: 'Jane Doe', role: 'kiosk' },
    { id: 'digest-bot@ignitepm.com', email: 'digest-bot@ignitepm.com', role: 'billing' },
    { id: 'old@ignitepm.com', email: 'old@ignitepm.com', displayName: 'Old Staff', role: 'kiosk', disabled: true },
  ]);

  it('flags service accounts and disabled staff', () => {
    assert.equal(directory.byEmail.get('digest-bot@ignitepm.com').isServiceAccount, true);
    assert.equal(directory.byEmail.get('old@ignitepm.com').disabled, true);
    assert.equal(directory.byEmail.get('jane@ignitepm.com').disabled, false);
  });

  it('resolves kiosk and manual entries for the same employee to one staffKey', () => {
    const kiosk = resolveStaffIdentity({ employeeName: 'Jane Doe', userId: 'uid_jane' }, directory);
    const manual = resolveStaffIdentity({ employeeName: 'Jane Doe', userId: 'manual' }, directory);
    assert.equal(kiosk.staffKey, 'email:jane@ignitepm.com');
    assert.equal(manual.staffKey, 'email:jane@ignitepm.com');
    assert.equal(matchesStaffFilter(kiosk, 'jane'), true);
    assert.equal(matchesStaffFilter(kiosk, 'jane@ignitepm.com'), true);
    assert.equal(matchesStaffFilter(kiosk, 'uid_jane'), true);
    assert.equal(matchesStaffFilter(kiosk, 'bob'), false);
  });
});

describe('findContinuousTaskOverlaps', () => {
  it('detects confirmed concurrent continuous task timers', () => {
    const t1 = {
      id: 't1',
      clientName: 'Alpha',
      clockInTime: torontoMs(2, 9, 0),
      clockOutTime: torontoMs(2, 11, 0),
    };
    const t2 = {
      id: 't2',
      clientName: 'Beta',
      clockInTime: torontoMs(2, 10, 0),
      clockOutTime: torontoMs(2, 11, 30),
    };
    const overlaps = findContinuousTaskOverlaps(
      [
        { task: t1, durationMs: 2 * H },
        { task: t2, durationMs: 1.5 * H },
      ],
      NOW,
    );
    assert.equal(overlaps.length, 1);
    assert.deepEqual(overlaps[0].taskLogIds, ['t1', 't2']);
    assert.equal(overlaps[0].overlapHours, 1);
  });

  it('does NOT falsely flag paused/resumed non-overlapping work', () => {
    // Task A ran 9-10, paused, Task B ran 10-11, Task A resumed 11-12.
    const taskA = {
      id: 'ta',
      clientName: 'Alpha',
      clockInTime: torontoMs(2, 9, 0),
      clockOutTime: torontoMs(2, 12, 0),
    };
    const taskB = {
      id: 'tb',
      clientName: 'Beta',
      clockInTime: torontoMs(2, 10, 0),
      clockOutTime: torontoMs(2, 11, 0),
    };
    const overlaps = findContinuousTaskOverlaps(
      [
        { task: taskA, durationMs: 2 * H }, // 1h pause inside 3h span
        { task: taskB, durationMs: 1 * H },
      ],
      NOW,
    );
    assert.equal(overlaps.length, 0);
  });
});

describe('time tracking audit, timesheets, time logs, and completed todos', () => {
  const range = resolveDateRange({ startDate: '2026-12-01', endDate: '2026-12-02' }, NOW);
  const period = getBillingPeriod(1, 0, torontoMs(2, 10, 0));

  const admins = [
    { id: 'jane@ignitepm.com', email: 'jane@ignitepm.com', displayName: 'Jane Doe', role: 'kiosk' },
    { id: 'bob@ignitepm.com', email: 'bob@ignitepm.com', displayName: 'Bob Smith', role: 'kiosk' },
  ];

  const clients = [
    {
      id: 'c1',
      name: 'Acme Roofing',
      billingDay: 1,
      retainers: { SEO: 10, Web: 5 },
      todoCycles: {
        [String(period.start)]: {
          SEO: {
            items: [
              {
                id: 'todo_1',
                text: 'Publish landing page',
                done: true,
                doneAt: torontoMs(2, 10, 15),
                assigneeEmails: ['jane@ignitepm.com'],
                estimatedHours: 2,
                comments: [
                  { authorName: 'Jane Doe', text: 'Live on staging and prod.', createdAt: torontoMs(2, 10, 10) },
                ],
                subtasks: [
                  {
                    id: 'sub_1',
                    text: 'Update meta tags',
                    done: true,
                    doneAt: torontoMs(2, 9, 45),
                  },
                ],
              },
              {
                id: 'todo_unassigned',
                text: 'Fix sitemap XML',
                done: true,
                doneAt: torontoMs(2, 10, 20),
                assigneeEmails: [],
              },
            ],
          },
        },
        // Duplicate synced copy in an older cycle key to verify deduplication.
        [String(period.start - 30 * 24 * H)]: {
          SEO: {
            items: [
              {
                id: 'todo_1',
                text: 'Publish landing page',
                done: true,
                doneAt: torontoMs(2, 10, 15),
                assigneeEmails: ['jane@ignitepm.com'],
              },
            ],
          },
        },
      },
    },
    {
      id: 'c2',
      name: 'Beacon Dental',
      billingDay: 1,
      retainers: { Ads: 8 },
    },
  ];

  const timesheets = [
    {
      id: 's_jane_1',
      employeeName: 'Jane Doe',
      userId: 'uid_jane',
      clockInTime: torontoMs(2, 9, 0),
      clockOutTime: torontoMs(2, 13, 30), // 4.5h wall span
      duration: 4 * H, // 30m break
      totalSavedDuration: 4 * H,
      status: 'completed',
    },
    {
      id: 's_bob_idle',
      employeeName: 'Bob Smith',
      userId: 'uid_bob',
      clockInTime: torontoMs(1, 9, 0),
      clockOutTime: torontoMs(1, 15, 0),
      duration: 6 * H,
      totalSavedDuration: 6 * H,
      status: 'completed',
      autoStoppedReason: 'idle_timeout',
      autoStoppedAt: torontoMs(1, 15, 0),
      shiftNote: 'Auto-stopped after inactivity',
    },
  ];

  const taskLogs = [
    // Jane's kiosk task (note: omits employeeName on taskLog, resolved via shift!).
    {
      id: 'tl_jane_1',
      shiftId: 's_jane_1',
      userId: 'uid_jane',
      clientId: 'c1',
      clientName: 'Acme Roofing',
      projectName: 'SEO',
      clockInTime: torontoMs(2, 9, 0),
      clockOutTime: torontoMs(2, 11, 0),
      duration: 2 * H,
      status: 'completed',
      notes: 'Built landing page and updated meta tags',
    },
    // Jane's second task — overlaps tl_jane_1 by 30 minutes and has NO notes.
    {
      id: 'tl_jane_2',
      shiftId: 's_jane_1',
      userId: 'uid_jane',
      clientId: 'c2',
      clientName: 'Beacon Dental',
      projectName: 'Ads',
      clockInTime: torontoMs(2, 10, 30),
      clockOutTime: torontoMs(2, 12, 30),
      duration: 2 * H,
      status: 'completed',
      notes: '',
    },
    // Bob's single 1h manual task with missing shiftId (unassigned) + low shift utilization.
    {
      id: 'tl_bob_orphan',
      shiftId: 'missing_shift',
      userId: 'manual',
      employeeName: 'Bob Smith',
      clientId: 'c2',
      clientName: 'Beacon Dental',
      projectName: 'Ads',
      clockInTime: torontoMs(1, 10, 0),
      clockOutTime: torontoMs(1, 11, 0),
      duration: 1 * H,
      status: 'completed',
      isManual: true,
      notes: 'Campaign review',
    },
  ];

  it('builds a cross-reference audit with anomalies, overlaps, breaks, and unassigned tasks', () => {
    const audit = buildTimesheetAudit({
      timesheets,
      taskLogs,
      clients,
      projects: [],
      admins,
      policy: { payrollFrequency: 'biweekly', payrollAnchorDate: '2026-11-23' },
      range,
      now: NOW,
    });

    assert.equal(audit.totals.staffCount, 2);
    assert.equal(audit.totals.shiftHours, 10);
    assert.equal(audit.totals.loggedClientHours, 5);
    assert.equal(audit.totals.unassignedTaskCount, 1);
    assert.equal(audit.payrollPolicy.frequency, 'biweekly');

    const jane = audit.staff.find((s) => s.matchedEmail === 'jane@ignitepm.com');
    assert.ok(jane);
    assert.equal(jane.shiftHours, 4);
    assert.equal(jane.breakHours, 0.5);
    assert.equal(jane.loggedClientHours, 4);
    assert.equal(jane.utilizationPercent, 100);
    assert.equal(jane.overlappingTaskPairCount, 1);
    assert.equal(jane.overlappingTaskPairs[0].overlapHours, 0.5);
    assert.equal(jane.tasksWithoutNotesCount, 1);
    // todo_1, sub_1, and todo_unassigned were all completed during tl_jane_1 (9:00–11:00).
    assert.equal(jane.completedDuringSessionsCount, 3);
    assert.ok(jane.anomalies.some((a) => /overlapping continuous/i.test(a)));

    const bob = audit.staff.find((s) => s.matchedEmail === 'bob@ignitepm.com');
    assert.ok(bob);
    assert.equal(bob.shiftHours, 6);
    assert.equal(bob.loggedClientHours, 1); // merged manual orphan under Bob via directory
    assert.equal(bob.unassignedTaskCount, 1);
    assert.equal(bob.autoStoppedShiftCount, 1);
    assert.equal(bob.manualTaskCount, 1);
    assert.ok(bob.anomalies.some((a) => /auto-clocked-out/i.test(a)));
    assert.ok(bob.anomalies.some((a) => /no valid parent shift/i.test(a)));
    assert.ok(bob.anomalies.some((a) => /zero logged client time/i.test(a)));
  });

  it('lists shift-by-shift timesheets with flags, notes, and completed tasks', () => {
    const res = buildStaffTimesheetsList({
      timesheets,
      taskLogs,
      clients,
      projects: [],
      admins,
      range,
      staffFilter: 'jane',
      now: NOW,
    });
    assert.equal(res.totalMatched, 1);
    const shift = res.shifts[0];
    assert.equal(shift.shiftId, 's_jane_1');
    assert.equal(shift.breakHours, 0.5);
    assert.ok(shift.flags.includes('overlapping_tasks'));
    assert.ok(shift.flags.includes('missing_task_notes'));
    assert.equal(shift.taskLogs.length, 2);
    assert.equal(shift.taskLogs[0].completedDuringSession.length, 3);
    assert.equal(shift.taskLogs[0].notes, 'Built landing page and updated meta tags');
  });

  it('filters time logs by client, missing notes, and manualOnly', () => {
    const missingNotes = buildTimeLogsList({
      timesheets,
      taskLogs,
      clients,
      projects: [],
      admins,
      range,
      missingNotesOnly: true,
      now: NOW,
    });
    assert.equal(missingNotes.totalMatched, 1);
    assert.equal(missingNotes.entries[0].taskLogId, 'tl_jane_2');
    // Employee name resolved from parent shift even though taskLog omitted it.
    assert.equal(missingNotes.entries[0].employeeName, 'Jane Doe');

    const manual = buildTimeLogsList({
      timesheets,
      taskLogs,
      clients,
      projects: [],
      admins,
      range,
      manualOnly: true,
      now: NOW,
    });
    assert.equal(manual.totalMatched, 1);
    assert.equal(manual.entries[0].hasValidShift, false);
  });

  it('lists completed todos deduplicated across cycles with comments and same-day time logs', () => {
    const res = buildCompletedTodosList({
      clients,
      projects: [],
      taskLogs,
      timesheets,
      admins,
      range,
      staffFilter: 'jane',
      now: NOW,
    });
    // todo_1 (assignee + timer), sub_1 (inherits assignee + timer), todo_unassigned (active_timer only!).
    assert.equal(res.totalMatched, 3);
    assert.equal(res.primaryTodoCount, 2);
    assert.equal(res.subtaskCount, 1);

    const mainTodo = res.completed.find((c) => c.id === 'todo_1');
    assert.ok(mainTodo);
    assert.equal(mainTodo.matchedBy, 'both');
    assert.equal(mainTodo.comments.length, 1);
    assert.match(mainTodo.comments[0].text, /staging and prod/i);
    assert.equal(mainTodo.sameDayTimeLogs.length, 1);
    assert.equal(mainTodo.sameDayTimeLogs[0].completedDuringTimer, true);

    const unassigned = res.completed.find((c) => c.id === 'todo_unassigned');
    assert.ok(unassigned);
    assert.equal(unassigned.matchedBy, 'active_timer');
  });
});

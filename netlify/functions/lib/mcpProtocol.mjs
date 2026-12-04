/**
 * Stateless MCP JSON-RPC (Streamable HTTP) — tools for staff CRM access.
 */

import {
  DEAL_STATUS_FILTERS,
  LEAD_ACTIVITY_TYPES,
  LEAD_STATUS_FILTERS,
} from './mcpSalesConstants.mjs';
import { SHIFT_STATUS_FILTERS } from './mcpTimeTrackingConstants.mjs';

export const MCP_SERVER_INFO = {
  name: 'ignite-flame',
  version: '1.5.0',
};

export const MCP_INSTRUCTIONS = [
  'Ignite Flame CRM — staff-only access to clients, retainers, todos, notes, time, expenses, document links, staff timesheet/time-tracking audits, and the sales pipeline (leads, deals, lead activity).',
  'Prefer search_clients before get_client when you only have a partial name.',
  'Use get_client_notes / create_client_note for staff internal notes (not in the client portal).',
  'Use create_todo for new tasks (assignees, dueDate, estimatedHours, estimatedExpense, pinned, recurrenceMode, subtasks).',
  'Recurrence modes match the CRM: none, daily, weekly, biweekly, monthly, annual. Recurring tasks require a dueDate.',
  'Use update_todo to change those same fields on an existing task (or subtask via subtaskId). update_todo_due_date still works for due-only edits.',
  'Use add_subtask / add_todo_comment / complete_todo for subtasks, notes, and completion (subtaskId to complete a subtask; done=false to reopen).',
  'Parents with open subtasks cannot be completed until subtasks are done.',
  'Use log_time for completed manual time entries (max 12h). Use log_expense for CAD/USD costs. Use log_perplexity_credits for Computer credit usage (stored as expenses).',
  'Use link_document to attach a Drive file id/URL or bookmark a URL on the client (no raw file upload).',
  'Retainer category is required for time/expense/create_todo writes — match an enabled category from get_client.',
  'Time tracking & timesheet audits (read-only): list_staff for the staff directory; get_timesheet_audit for per-staff shift hours vs logged client hours, utilization, overlaps, idle auto-clock-outs, missing notes, and anomalies; list_staff_timesheets for shift-by-shift details with linked client timers, notes, and completed tasks; list_time_logs for individual client time entries; list_completed_todos for completed tasks/subtasks with comments and same-day time logs. Dates use YYYY-MM-DD in America/Toronto.',
  'Sales: get_sales_pipeline for stages, totals, and follow-up hints; list_leads/get_lead and list_deals/get_deal to find records; create_lead (duplicates are rejected, use update_lead instead), update_lead, log_lead_activity, create_deal (one open deal per lead unless allowDuplicate), update_deal (stageId moves a deal), add_deal_note.',
  'Sales writes never delete or archive, and never convert a lead to a client. Those stay in the app.',
  'Never invent client, lead, or deal IDs; never delete data.',
].join(' ');

const TODO_RECURRENCE_PROP = {
  type: 'string',
  description:
    'Recurrence schedule: none | daily | weekly | biweekly | monthly | annual (requires dueDate when not none)',
  enum: ['none', 'daily', 'weekly', 'biweekly', 'monthly', 'annual'],
};

const TOOLS = [
  {
    name: 'search_clients',
    description:
      'Search active clients by name, website, or portal email. Returns compact summaries (id, retainers, open todo count).',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Name fragment, website, email, or empty for a short list',
        },
        limit: {
          type: 'number',
          description: 'Max results (1–25, default 10)',
        },
      },
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  {
    name: 'get_client',
    description:
      'Get one client by id or exact/unique name. Returns profile, retainers, portal emails, Drive/Perplexity links.',
    inputSchema: {
      type: 'object',
      properties: {
        clientId: { type: 'string', description: 'Firestore client document id' },
        name: { type: 'string', description: 'Client display name' },
      },
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  {
    name: 'get_client_notes',
    description:
      'Staff-only internal notes for a client (generalNotes + per-cycle notes). Not shown in the client portal.',
    inputSchema: {
      type: 'object',
      properties: {
        clientId: { type: 'string', description: 'Firestore client document id' },
        name: { type: 'string', description: 'Client name if id unknown' },
      },
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  {
    name: 'list_open_todos',
    description:
      'Open retainer/project tasks for a client across billing cycles (current cycle first), including recent task comments.',
    inputSchema: {
      type: 'object',
      properties: {
        clientId: { type: 'string' },
        name: { type: 'string' },
        limit: { type: 'number', description: 'Max todos (default 40)' },
      },
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  {
    name: 'get_retainer_usage',
    description:
      'Current billing-cycle retainer allotment vs used hours/dollars by category for one client.',
    inputSchema: {
      type: 'object',
      properties: {
        clientId: { type: 'string' },
        name: { type: 'string' },
      },
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  {
    name: 'create_client_note',
    description:
      'Create or update a staff-only internal note for a client (not visible in the client portal). Defaults to appending to general notes. Use scope=cycle with a retainer category for cycle notes.',
    inputSchema: {
      type: 'object',
      properties: {
        clientId: { type: 'string' },
        name: { type: 'string', description: 'Client name if id unknown' },
        text: { type: 'string', description: 'Note body to write' },
        scope: {
          type: 'string',
          description: '"general" (default) or "cycle"',
        },
        mode: {
          type: 'string',
          description: '"append" (default) or "replace"',
        },
        category: {
          type: 'string',
          description: 'Retainer category label (required when scope=cycle)',
        },
        categoryKey: {
          type: 'string',
          description: 'Retainer category key (alternative to category)',
        },
        cycleStart: {
          type: 'number',
          description: 'Billing cycle start ms (defaults to current cycle)',
        },
        actorEmail: {
          type: 'string',
          description: 'Optional attribution email for activity log',
        },
      },
      required: ['text'],
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      openWorldHint: false,
      idempotentHint: false,
    },
  },
  {
    name: 'create_todo',
    description:
      'Create an open staff task on a client’s current (or specified) billing cycle under an enabled retainer category. Supports the same Options as the CRM: assignees, due date, estimate hours/expense, pin, and recurrence (daily/weekly/biweekly/monthly/annual). Not a portal request — appears immediately as a normal CRM task.',
    inputSchema: {
      type: 'object',
      properties: {
        clientId: { type: 'string' },
        name: { type: 'string', description: 'Client name if id unknown' },
        text: { type: 'string', description: 'Task title/body' },
        category: {
          type: 'string',
          description: 'Enabled retainer category label (e.g. SEO)',
        },
        categoryKey: {
          type: 'string',
          description: 'Category key if label unknown',
        },
        cycleStart: {
          type: 'number',
          description: 'Billing cycle start ms (defaults to current)',
        },
        assigneeEmails: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional staff emails to assign',
        },
        dueDate: {
          type: 'string',
          description:
            'Optional due date (ISO string or ms). Required when recurrenceMode is not none.',
        },
        estimatedHours: {
          type: 'number',
          description: 'Optional estimate in hours',
        },
        estimatedExpense: {
          type: 'number',
          description: 'Optional estimated expense in dollars (before markup)',
        },
        expenseMarkupPercent: {
          type: 'number',
          description: 'Markup % on estimated expense (default 30)',
        },
        pinned: {
          type: 'boolean',
          description: 'Pin the task (default false)',
        },
        recurrenceMode: TODO_RECURRENCE_PROP,
        recurrence: {
          type: 'object',
          description:
            'Advanced: raw recurrence object (type daily_fixed | weekly_weekday | biweekly_weekday | monthly_fixed_day | annual_fixed). Prefer recurrenceMode.',
        },
        subtasks: {
          type: 'array',
          description:
            'Optional subtasks (text, dueDate?, assigneeEmails?, estimatedHours?, recurrenceMode?)',
          items: {
            type: 'object',
            properties: {
              text: { type: 'string' },
              dueDate: { type: 'string' },
              assigneeEmails: { type: 'array', items: { type: 'string' } },
              estimatedHours: { type: 'number' },
              recurrenceMode: TODO_RECURRENCE_PROP,
            },
          },
        },
        actorEmail: {
          type: 'string',
          description: 'Optional attribution email for activity log',
        },
      },
      required: ['text'],
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      openWorldHint: false,
      idempotentHint: false,
    },
  },
  {
    name: 'add_subtask',
    description:
      'Add a subtask (with optional due date, assignees, estimate, and recurrence) under an existing open todo.',
    inputSchema: {
      type: 'object',
      properties: {
        clientId: { type: 'string' },
        name: { type: 'string' },
        todoId: { type: 'string', description: 'Parent task id' },
        text: { type: 'string' },
        dueDate: { type: 'string' },
        assigneeEmails: { type: 'array', items: { type: 'string' } },
        estimatedHours: { type: 'number' },
        recurrenceMode: TODO_RECURRENCE_PROP,
        categoryKey: { type: 'string' },
        cycleStart: { type: 'number' },
        actorEmail: { type: 'string' },
      },
      required: ['todoId', 'text'],
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      openWorldHint: false,
      idempotentHint: false,
    },
  },
  {
    name: 'update_todo',
    description:
      'Update an existing task (or a subtask via subtaskId) with CRM Options fields: text, assignees, pinned, dueDate, estimatedHours, estimatedExpense, expenseMarkupPercent, recurrenceMode. Pass recurrenceMode "none" to clear recurrence.',
    inputSchema: {
      type: 'object',
      properties: {
        clientId: { type: 'string' },
        name: { type: 'string' },
        todoId: { type: 'string', description: 'Task id to update' },
        subtaskId: {
          type: 'string',
          description: 'Optional — update this subtask instead of the parent',
        },
        text: { type: 'string' },
        assigneeEmails: {
          type: 'array',
          items: { type: 'string' },
          description: 'Replace assignee list (empty array clears)',
        },
        pinned: { type: 'boolean' },
        dueDate: {
          type: 'string',
          description: 'ISO date/ms, or null/"clear" to remove',
        },
        estimatedHours: { type: 'number' },
        estimatedExpense: { type: 'number' },
        expenseMarkupPercent: { type: 'number' },
        recurrenceMode: TODO_RECURRENCE_PROP,
        recurrence: { type: 'object' },
        categoryKey: { type: 'string' },
        cycleStart: { type: 'number' },
        actorEmail: { type: 'string' },
      },
      required: ['todoId'],
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      openWorldHint: false,
      idempotentHint: false,
    },
  },
  {
    name: 'update_todo_due_date',
    description:
      'Set or clear a todo due date (subtask dues are clamped if the parent moves earlier). Prefer update_todo when changing multiple fields.',
    inputSchema: {
      type: 'object',
      properties: {
        clientId: { type: 'string' },
        name: { type: 'string' },
        todoId: { type: 'string' },
        dueDate: {
          type: 'string',
          description: 'ISO date/ms, or null/"clear" to remove',
        },
        categoryKey: { type: 'string' },
        cycleStart: { type: 'number' },
        actorEmail: { type: 'string' },
      },
      required: ['todoId'],
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      openWorldHint: false,
      idempotentHint: false,
    },
  },
  {
    name: 'log_time',
    description:
      'Log completed manual time against a client retainer category (creates timesheet + taskLog). Max 12 hours per entry.',
    inputSchema: {
      type: 'object',
      properties: {
        clientId: { type: 'string' },
        name: { type: 'string' },
        category: { type: 'string' },
        categoryKey: { type: 'string' },
        hours: { type: 'number' },
        minutes: { type: 'number' },
        durationMinutes: { type: 'number' },
        startTime: { type: 'string', description: 'ISO start (optional)' },
        endTime: { type: 'string', description: 'ISO end (optional)' },
        date: { type: 'string', description: 'Work date / start if startTime omitted' },
        notes: { type: 'string' },
        employeeName: { type: 'string' },
        actorEmail: { type: 'string' },
      },
      required: [],
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      openWorldHint: false,
      idempotentHint: false,
    },
  },
  {
    name: 'log_expense',
    description:
      'Log a client expense against a retainer category (CAD by default; optional USD/EUR/GBP). Applies 1.3 markup for hour categories unless applyMarkup=false.',
    inputSchema: {
      type: 'object',
      properties: {
        clientId: { type: 'string' },
        name: { type: 'string' },
        category: { type: 'string' },
        categoryKey: { type: 'string' },
        amount: { type: 'number' },
        currency: { type: 'string', description: 'CAD (default), USD, EUR, GBP' },
        description: { type: 'string' },
        date: { type: 'string' },
        applyMarkup: { type: 'boolean' },
        credits: {
          type: 'number',
          description: 'If set instead of amount, logs as Perplexity credits',
        },
        actorEmail: { type: 'string' },
      },
      required: [],
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      openWorldHint: false,
      idempotentHint: false,
    },
  },
  {
    name: 'log_perplexity_credits',
    description:
      'Log Perplexity Computer credits used on a client (1 credit = $0.01 USD → CAD + markup). Stored as an expense with originalCurrency PERPLEXITY_CREDITS.',
    inputSchema: {
      type: 'object',
      properties: {
        clientId: { type: 'string' },
        name: { type: 'string' },
        category: { type: 'string' },
        categoryKey: { type: 'string' },
        credits: { type: 'number', description: 'Number of Computer credits used' },
        description: { type: 'string' },
        date: { type: 'string' },
        applyMarkup: { type: 'boolean' },
        actorEmail: { type: 'string' },
      },
      required: ['credits'],
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      openWorldHint: false,
      idempotentHint: false,
    },
  },
  {
    name: 'link_document',
    description:
      'Link a Google Drive file (id or URL) or arbitrary document URL onto a client (and optionally a todo). Does not upload file bytes — paste a Drive link from the conversation.',
    inputSchema: {
      type: 'object',
      properties: {
        clientId: { type: 'string' },
        name: { type: 'string' },
        url: { type: 'string' },
        driveFileId: { type: 'string' },
        label: {
          type: 'string',
          description: 'Document display name (not the client name)',
        },
        fileName: { type: 'string', description: 'Alias for label' },
        mimeType: { type: 'string' },
        sizeBytes: { type: 'number' },
        todoId: { type: 'string', description: 'Optional task to attach to' },
        categoryKey: { type: 'string' },
        cycleStart: { type: 'number' },
        actorEmail: { type: 'string' },
      },
      required: [],
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      openWorldHint: false,
      idempotentHint: false,
    },
  },
  {
    name: 'add_todo_comment',
    description:
      'Add a staff comment/note on an existing task (synced across billing cycles for the same task id).',
    inputSchema: {
      type: 'object',
      properties: {
        clientId: { type: 'string' },
        name: { type: 'string' },
        todoId: { type: 'string', description: 'Task id from list_open_todos' },
        text: { type: 'string', description: 'Comment body' },
        categoryKey: { type: 'string' },
        cycleStart: { type: 'number' },
        authorName: { type: 'string' },
        actorEmail: { type: 'string' },
      },
      required: ['todoId', 'text'],
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      openWorldHint: false,
      idempotentHint: false,
    },
  },
  {
    name: 'complete_todo',
    description:
      'Mark a primary task complete across cycles (or reopen with done=false). Pass subtaskId to complete/reopen a single subtask. Primary complete requires all subtasks done.',
    inputSchema: {
      type: 'object',
      properties: {
        clientId: { type: 'string' },
        name: { type: 'string' },
        todoId: { type: 'string' },
        done: {
          type: 'boolean',
          description: 'true (default) to complete, false to reopen',
        },
        uncomplete: {
          type: 'boolean',
          description: 'Alias for done=false',
        },
        subtaskId: {
          type: 'string',
          description: 'If set, toggle only this subtask',
        },
        categoryKey: { type: 'string' },
        cycleStart: { type: 'number' },
        actorEmail: { type: 'string' },
      },
      required: ['todoId'],
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      openWorldHint: false,
      idempotentHint: false,
    },
  },
  {
    name: 'get_sales_pipeline',
    description:
      'Sales pipeline overview: stages, open deal count and amount, won/lost counts, and rule-based follow-up hints (stale deals, overdue close dates). Optional ownerEmail limits deals to one owner.',
    inputSchema: {
      type: 'object',
      properties: {
        ownerEmail: { type: 'string', description: 'Only deals owned by this staff email' },
      },
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  {
    name: 'list_leads',
    description:
      'Search sales leads by company, website, phone, or primary contact. Defaults to open leads, most recently active first. Returns compact summaries with open deal ids.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Company, website, phone, or contact fragment' },
        status: {
          type: 'string',
          enum: LEAD_STATUS_FILTERS,
          description: 'open (default), converted, archived, or all',
        },
        ownerEmail: { type: 'string', description: 'Only leads owned by this staff email' },
        limit: { type: 'number', description: 'Max results (1–50, default 20)' },
      },
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  {
    name: 'get_lead',
    description:
      'One lead by id with full profile, primary and extra contacts, notes, its deals, and the most recent activity timeline entries.',
    inputSchema: {
      type: 'object',
      properties: {
        leadId: { type: 'string', description: 'Lead document id from list_leads' },
      },
      required: ['leadId'],
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  {
    name: 'list_deals',
    description:
      'List sales deals with stage, amount, owner, close date, idle days, linked lead/client, and recent notes. Defaults to open deals, most recently active first.',
    inputSchema: {
      type: 'object',
      properties: {
        status: {
          type: 'string',
          enum: DEAL_STATUS_FILTERS,
          description: 'open (default), won, lost, closed, or all',
        },
        stage: { type: 'string', description: 'Stage id or label, e.g. proposal_sent or "Proposal Sent"' },
        ownerEmail: { type: 'string' },
        leadId: { type: 'string' },
        clientId: { type: 'string' },
        limit: { type: 'number', description: 'Max results (1–50, default 20)' },
      },
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  {
    name: 'get_deal',
    description:
      'One deal by id with stage history fields, linked lead or client contact, and its notes.',
    inputSchema: {
      type: 'object',
      properties: {
        dealId: { type: 'string', description: 'Deal document id from list_deals' },
      },
      required: ['dealId'],
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  {
    name: 'create_lead',
    description:
      'Create a new open sales lead (prospect company). Rejects a duplicate company name that is not archived; use update_lead or log_lead_activity on the existing lead instead.',
    inputSchema: {
      type: 'object',
      properties: {
        companyName: { type: 'string', description: 'Prospect company name (required)' },
        website: { type: 'string' },
        phone: { type: 'string' },
        notes: { type: 'string', description: 'Internal notes about the prospect' },
        ownerEmail: { type: 'string', description: 'Staff email who owns the lead' },
        contactName: { type: 'string', description: 'Primary contact name' },
        contactEmail: { type: 'string' },
        contactPhone: { type: 'string' },
        contactTitle: { type: 'string' },
        industry: { type: 'string' },
        companyDescription: { type: 'string' },
        address: { type: 'string' },
        city: { type: 'string' },
        region: { type: 'string' },
        postalCode: { type: 'string' },
        country: { type: 'string' },
        linkedinUrl: { type: 'string' },
        facebookUrl: { type: 'string' },
        instagramUrl: { type: 'string' },
        twitterUrl: { type: 'string' },
        googleBusinessProfileUrl: { type: 'string' },
      },
      required: ['companyName'],
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      openWorldHint: false,
      idempotentHint: false,
    },
  },
  {
    name: 'update_lead',
    description:
      'Update an existing lead. Only fields you pass change. notes replaces the internal notes; appendNotes adds to them. Contact fields update the primary contact. Cannot change status (convert/archive stay in the app).',
    inputSchema: {
      type: 'object',
      properties: {
        leadId: { type: 'string' },
        companyName: { type: 'string' },
        website: { type: 'string' },
        phone: { type: 'string' },
        ownerEmail: { type: 'string' },
        notes: { type: 'string', description: 'Replace internal notes' },
        appendNotes: { type: 'string', description: 'Append to internal notes' },
        contactName: { type: 'string' },
        contactEmail: { type: 'string' },
        contactPhone: { type: 'string' },
        contactTitle: { type: 'string' },
        industry: { type: 'string' },
        companyDescription: { type: 'string' },
        address: { type: 'string' },
        city: { type: 'string' },
        region: { type: 'string' },
        postalCode: { type: 'string' },
        country: { type: 'string' },
        linkedinUrl: { type: 'string' },
        facebookUrl: { type: 'string' },
        instagramUrl: { type: 'string' },
        twitterUrl: { type: 'string' },
        googleBusinessProfileUrl: { type: 'string' },
      },
      required: ['leadId'],
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      openWorldHint: false,
      idempotentHint: false,
    },
  },
  {
    name: 'log_lead_activity',
    description:
      'Log an outbound touch on a lead to its activity timeline (call, email sent, meeting, note, etc.) and bump the lead’s last-activity time. Log the email or call here after it happens.',
    inputSchema: {
      type: 'object',
      properties: {
        leadId: { type: 'string' },
        type: {
          type: 'string',
          enum: LEAD_ACTIVITY_TYPES,
          description: 'Activity type (default note)',
        },
        title: { type: 'string', description: 'Short label, e.g. "Intro email"' },
        body: { type: 'string', description: 'What was said, sent, or decided' },
        occurredAt: { type: 'string', description: 'ISO date-time if logging something in the past' },
        actorEmail: { type: 'string', description: 'Attribution email for the activity log' },
      },
      required: ['leadId'],
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      openWorldHint: false,
      idempotentHint: false,
    },
  },
  {
    name: 'create_deal',
    description:
      'Create a sales deal linked to exactly one lead or client. Defaults to the first pipeline stage. A lead with an open deal is rejected unless allowDuplicate=true.',
    inputSchema: {
      type: 'object',
      properties: {
        leadId: { type: 'string' },
        clientId: { type: 'string' },
        name: { type: 'string', description: 'Deal name (defaults to the lead or client name)' },
        amount: { type: 'number', description: 'Deal value in USD (default 0)' },
        stageId: { type: 'string', description: 'Pipeline stage id or label (default first stage)' },
        ownerEmail: { type: 'string' },
        closeDate: { type: 'string', description: 'Expected close date, YYYY-MM-DD' },
        allowDuplicate: { type: 'boolean', description: 'Allow a second open deal on the same lead' },
      },
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      openWorldHint: false,
      idempotentHint: false,
    },
  },
  {
    name: 'update_deal',
    description:
      'Update a deal. Only fields you pass change. Pass stageId to move it through the pipeline (use list stage ids from get_sales_pipeline). Set closeDate to null to clear it.',
    inputSchema: {
      type: 'object',
      properties: {
        dealId: { type: 'string' },
        name: { type: 'string' },
        amount: { type: 'number' },
        stageId: { type: 'string', description: 'Stage id or label' },
        ownerEmail: { type: 'string' },
        closeDate: { type: 'string', description: 'YYYY-MM-DD, or null to clear' },
        lostReason: { type: 'string', description: 'Only kept while the deal is in a lost stage' },
      },
      required: ['dealId'],
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      openWorldHint: false,
      idempotentHint: false,
    },
  },
  {
    name: 'add_deal_note',
    description:
      'Add an internal note to a deal’s notes thread. Also counts as deal activity.',
    inputSchema: {
      type: 'object',
      properties: {
        dealId: { type: 'string' },
        text: { type: 'string', description: 'Note body' },
        actorEmail: { type: 'string', description: 'Attribution email for the note author' },
      },
      required: ['dealId', 'text'],
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      openWorldHint: false,
      idempotentHint: false,
    },
  },
  {
    name: 'list_staff',
    description:
      'List staff members from the CRM directory (displayName, email, role, disabled). Excludes service accounts (digest-bot) and disabled staff by default.',
    inputSchema: {
      type: 'object',
      properties: {
        includeDisabled: {
          type: 'boolean',
          description: 'Include soft-deactivated staff (default false)',
        },
        includeServiceAccounts: {
          type: 'boolean',
          description: 'Include digest-bot service accounts (default false)',
        },
      },
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  {
    name: 'get_timesheet_audit',
    description:
      'Cross-reference staff clocked shifts (timesheets) against logged client time (taskLogs) over a date range (default last 14 days, America/Toronto). Returns per-staff totals, client breakdown, unallocated shift time, utilization %, manual entries, missing notes, idle auto-clock-outs, forced clock-outs, overlapping continuous timers, out-of-window tasks, unassigned tasks, and rule-based anomaly summaries.',
    inputSchema: {
      type: 'object',
      properties: {
        startDate: {
          type: 'string',
          description: 'Start date in YYYY-MM-DD (America/Toronto, default 14 days ago)',
        },
        endDate: {
          type: 'string',
          description: 'End date in YYYY-MM-DD (America/Toronto, default today)',
        },
        days: {
          type: 'number',
          description: 'Number of days when startDate is omitted (1–180, default 14)',
        },
        staff: {
          type: 'string',
          description: 'Optional staff name, email, handle, or userId filter',
        },
      },
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  {
    name: 'list_staff_timesheets',
    description:
      'Detailed shift-by-shift staff timesheets (newest first) with clock-in/out times, break hours, linked client time logs, progress notes, anomaly flags, and checklist tasks completed during each session.',
    inputSchema: {
      type: 'object',
      properties: {
        startDate: {
          type: 'string',
          description: 'Start date in YYYY-MM-DD (America/Toronto, default 14 days ago)',
        },
        endDate: {
          type: 'string',
          description: 'End date in YYYY-MM-DD (America/Toronto, default today)',
        },
        days: {
          type: 'number',
          description: 'Number of days when startDate is omitted (1–180, default 14)',
        },
        staff: {
          type: 'string',
          description: 'Optional staff name, email, handle, or userId filter',
        },
        status: {
          type: 'string',
          enum: SHIFT_STATUS_FILTERS,
          description: 'Filter by shift status: all (default), active, break, or completed',
        },
        flaggedOnly: {
          type: 'boolean',
          description: 'Only return shifts with one or more audit flags (default false)',
        },
        includeCompletedTodos: {
          type: 'boolean',
          description: 'Attach tasks/subtasks completed during each client timer (default true)',
        },
        limit: {
          type: 'number',
          description: 'Max shifts returned (1–100, default 30)',
        },
      },
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  {
    name: 'list_time_logs',
    description:
      'List logged client time entries (taskLogs, newest first) with staff member, client, retainer category or project, duration, progress notes, manual/auto-stopped markers, shift window checks, and tasks completed during each session.',
    inputSchema: {
      type: 'object',
      properties: {
        startDate: {
          type: 'string',
          description: 'Start date in YYYY-MM-DD (America/Toronto, default 14 days ago)',
        },
        endDate: {
          type: 'string',
          description: 'End date in YYYY-MM-DD (America/Toronto, default today)',
        },
        days: {
          type: 'number',
          description: 'Number of days when startDate is omitted (1–180, default 14)',
        },
        clientId: { type: 'string', description: 'Optional Firestore client id filter' },
        clientName: { type: 'string', description: 'Optional client name fragment filter' },
        name: { type: 'string', description: 'Alias for clientName' },
        staff: {
          type: 'string',
          description: 'Optional staff name, email, handle, or userId filter',
        },
        manualOnly: {
          type: 'boolean',
          description: 'Only return manually logged entries (default false)',
        },
        missingNotesOnly: {
          type: 'boolean',
          description: 'Only return entries with empty progress notes (default false)',
        },
        includeCompletedTodos: {
          type: 'boolean',
          description: 'Attach tasks/subtasks completed during each entry (default true)',
        },
        limit: {
          type: 'number',
          description: 'Max entries returned (1–100, default 50)',
        },
      },
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  {
    name: 'list_completed_todos',
    description:
      'List tasks and subtasks marked complete within a date range across clients (newest first), including assignees, estimates, task comments/notes, and same-day client time logs for cross-referencing completed work against billed time.',
    inputSchema: {
      type: 'object',
      properties: {
        startDate: {
          type: 'string',
          description: 'Start date in YYYY-MM-DD (America/Toronto, default 14 days ago)',
        },
        endDate: {
          type: 'string',
          description: 'End date in YYYY-MM-DD (America/Toronto, default today)',
        },
        days: {
          type: 'number',
          description: 'Number of days when startDate is omitted (1–180, default 14)',
        },
        clientId: { type: 'string', description: 'Optional Firestore client id filter' },
        clientName: { type: 'string', description: 'Optional client name fragment filter' },
        name: { type: 'string', description: 'Alias for clientName' },
        staff: {
          type: 'string',
          description: 'Optional staff name/email filter (matches task assignees or active timer at completion)',
        },
        includeSubtasks: {
          type: 'boolean',
          description: 'Include completed subtasks (default true)',
        },
        limit: {
          type: 'number',
          description: 'Max completed items returned (1–100, default 50)',
        },
      },
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
];

function textResult(payload, isError = false) {
  const text =
    typeof payload === 'string' ? payload : JSON.stringify(payload, null, 2);
  return {
    content: [{ type: 'text', text }],
    structuredContent: typeof payload === 'string' ? undefined : payload,
    isError: !!isError,
  };
}

export function listMcpTools() {
  return { tools: TOOLS };
}

async function requireClient(args = {}) {
  const { resolveClient } = await import('./mcpClientKnowledge.mjs');
  const client = await resolveClient({
    clientId: args.clientId,
    name: args.name,
  });
  if (!client) {
    const err = new Error('Client not found. Try search_clients.');
    err.code = 'not_found';
    throw err;
  }
  return client;
}

export async function callMcpTool(name, args = {}) {
  const tool = String(name || '').trim();
  const known = new Set(TOOLS.map((t) => t.name));
  if (!known.has(tool)) {
    const err = new Error(`Unknown tool: ${tool}`);
    err.code = 'unknown_tool';
    throw err;
  }

  const needsCategory = new Set([
    'create_todo',
    'log_time',
    'log_expense',
    'log_perplexity_credits',
  ]);
  if (needsCategory.has(tool) && !args.category && !args.categoryKey) {
    const err = new Error(
      'category or categoryKey is required. Use get_client / get_retainer_usage for enabled categories.',
    );
    err.code = 'bad_request';
    throw err;
  }
  if (tool === 'create_client_note' && !String(args.text || '').trim()) {
    const err = new Error('text is required for create_client_note.');
    err.code = 'bad_request';
    throw err;
  }
  if (tool === 'add_subtask' && (!args.todoId || !String(args.text || '').trim())) {
    const err = new Error('todoId and text are required for add_subtask.');
    err.code = 'bad_request';
    throw err;
  }
  if (
    tool === 'add_todo_comment' &&
    (!args.todoId || !String(args.text || '').trim())
  ) {
    const err = new Error('todoId and text are required for add_todo_comment.');
    err.code = 'bad_request';
    throw err;
  }
  if (tool === 'complete_todo' && !args.todoId) {
    const err = new Error('todoId is required for complete_todo.');
    err.code = 'bad_request';
    throw err;
  }
  if (tool === 'update_todo_due_date' && !args.todoId) {
    const err = new Error('todoId is required for update_todo_due_date.');
    err.code = 'bad_request';
    throw err;
  }
  if (tool === 'update_todo' && !args.todoId) {
    const err = new Error('todoId is required for update_todo.');
    err.code = 'bad_request';
    throw err;
  }
  if (
    tool === 'link_document' &&
    !String(args.url || '').trim() &&
    !String(args.driveFileId || '').trim()
  ) {
    const err = new Error('url or driveFileId is required for link_document.');
    err.code = 'bad_request';
    throw err;
  }
  if (tool === 'log_perplexity_credits' && !(Number(args.credits) > 0)) {
    const err = new Error('credits must be a positive number.');
    err.code = 'bad_request';
    throw err;
  }
  if (
    tool === 'log_expense' &&
    !(Number(args.amount) > 0) &&
    !(Number(args.credits) > 0)
  ) {
    const err = new Error('amount or credits is required for log_expense.');
    err.code = 'bad_request';
    throw err;
  }

  switch (tool) {
    case 'search_clients': {
      const knowledge = await import('./mcpClientKnowledge.mjs');
      const results = await knowledge.searchClients(args.query, args.limit);
      return textResult({ count: results.length, clients: results });
    }
    case 'get_client': {
      const knowledge = await import('./mcpClientKnowledge.mjs');
      const client = await requireClient(args);
      return textResult(knowledge.sanitizeClientSummary(client));
    }
    case 'get_client_notes': {
      const knowledge = await import('./mcpClientKnowledge.mjs');
      const client = await requireClient(args);
      const notes = await knowledge.getClientNotes(client.id);
      return textResult({
        clientId: client.id,
        clientName: client.name,
        ...notes,
      });
    }
    case 'list_open_todos': {
      const knowledge = await import('./mcpClientKnowledge.mjs');
      const client = await requireClient(args);
      const data = await knowledge.listOpenTodos(client, args.limit);
      return textResult({
        clientId: client.id,
        clientName: client.name,
        ...data,
      });
    }
    case 'get_retainer_usage': {
      const knowledge = await import('./mcpClientKnowledge.mjs');
      const client = await requireClient(args);
      const usage = await knowledge.getRetainerUsage(client);
      return textResult(usage);
    }
    case 'create_client_note': {
      const client = await requireClient(args);
      const writes = await import('./mcpClientWrites.mjs');
      const result = await writes.createClientNote(client, args);
      return textResult(result);
    }
    case 'create_todo': {
      const client = await requireClient(args);
      const writes = await import('./mcpClientWrites.mjs');
      const result = await writes.createTodo(client, args);
      return textResult(result);
    }
    case 'add_subtask': {
      const client = await requireClient(args);
      const writes = await import('./mcpClientWrites.mjs');
      const result = await writes.addSubtask(client, args);
      return textResult(result);
    }
    case 'update_todo_due_date': {
      const client = await requireClient(args);
      const writes = await import('./mcpClientWrites.mjs');
      const result = await writes.updateTodoDueDate(client, args);
      return textResult(result);
    }
    case 'update_todo': {
      const client = await requireClient(args);
      const writes = await import('./mcpClientWrites.mjs');
      const result = await writes.updateTodo(client, args);
      return textResult(result);
    }
    case 'log_time': {
      const client = await requireClient(args);
      const writes = await import('./mcpClientWrites.mjs');
      const result = await writes.logTime(client, args);
      return textResult(result);
    }
    case 'log_expense': {
      const client = await requireClient(args);
      const writes = await import('./mcpClientWrites.mjs');
      const result = await writes.logExpense(client, args);
      return textResult(result);
    }
    case 'log_perplexity_credits': {
      const client = await requireClient(args);
      const writes = await import('./mcpClientWrites.mjs');
      const result = await writes.logPerplexityCredits(client, args);
      return textResult(result);
    }
    case 'link_document': {
      const client = await requireClient(args);
      const writes = await import('./mcpClientWrites.mjs');
      const result = await writes.linkDocument(client, args);
      return textResult(result);
    }
    case 'add_todo_comment': {
      const client = await requireClient(args);
      const writes = await import('./mcpClientWrites.mjs');
      const result = await writes.addTodoComment(client, args);
      return textResult(result);
    }
    case 'complete_todo': {
      const client = await requireClient(args);
      const writes = await import('./mcpClientWrites.mjs');
      const result = await writes.completeTodo(client, args);
      return textResult(result);
    }
    case 'get_sales_pipeline': {
      const sales = await import('./mcpSales.mjs');
      return textResult(await sales.getSalesPipeline(args));
    }
    case 'list_leads': {
      const sales = await import('./mcpSales.mjs');
      return textResult(await sales.listLeads(args));
    }
    case 'get_lead': {
      const sales = await import('./mcpSales.mjs');
      return textResult(await sales.getLead(args));
    }
    case 'list_deals': {
      const sales = await import('./mcpSales.mjs');
      return textResult(await sales.listDeals(args));
    }
    case 'get_deal': {
      const sales = await import('./mcpSales.mjs');
      return textResult(await sales.getDeal(args));
    }
    case 'create_lead': {
      const sales = await import('./mcpSales.mjs');
      return textResult(await sales.createLead(args));
    }
    case 'update_lead': {
      const sales = await import('./mcpSales.mjs');
      return textResult(await sales.updateLead(args));
    }
    case 'log_lead_activity': {
      const sales = await import('./mcpSales.mjs');
      return textResult(await sales.logLeadActivity(args));
    }
    case 'create_deal': {
      const sales = await import('./mcpSales.mjs');
      return textResult(await sales.createDeal(args));
    }
    case 'update_deal': {
      const sales = await import('./mcpSales.mjs');
      return textResult(await sales.updateDeal(args));
    }
    case 'add_deal_note': {
      const sales = await import('./mcpSales.mjs');
      return textResult(await sales.addDealNote(args));
    }
    case 'list_staff': {
      const tt = await import('./mcpTimeTracking.mjs');
      return textResult(await tt.listStaff(args));
    }
    case 'get_timesheet_audit': {
      const tt = await import('./mcpTimeTracking.mjs');
      return textResult(await tt.getTimesheetAudit(args));
    }
    case 'list_staff_timesheets': {
      const tt = await import('./mcpTimeTracking.mjs');
      return textResult(await tt.listStaffTimesheets(args));
    }
    case 'list_time_logs': {
      const tt = await import('./mcpTimeTracking.mjs');
      return textResult(await tt.listTimeLogs(args));
    }
    case 'list_completed_todos': {
      const tt = await import('./mcpTimeTracking.mjs');
      return textResult(await tt.listCompletedTodos(args));
    }
    default: {
      const err = new Error(`Unknown tool: ${tool}`);
      err.code = 'unknown_tool';
      throw err;
    }
  }
}

export function handleInitialize(params = {}) {
  const requested = String(params.protocolVersion || '2025-03-26');
  const supported = ['2025-03-26', '2025-06-18', '2024-11-05'];
  const protocolVersion = supported.includes(requested)
    ? requested
    : '2025-03-26';
  return {
    protocolVersion,
    capabilities: {
      tools: {},
    },
    serverInfo: MCP_SERVER_INFO,
    instructions: MCP_INSTRUCTIONS,
  };
}

export async function dispatchMcpJsonRpc(message) {
  if (!message || typeof message !== 'object') {
    return {
      status: 400,
      body: {
        jsonrpc: '2.0',
        error: { code: -32700, message: 'Parse error' },
        id: null,
      },
    };
  }

  const { id, method, params } = message;
  const isNotification = id === undefined || id === null;

  if (!method || typeof method !== 'string') {
    return {
      status: 400,
      body: {
        jsonrpc: '2.0',
        error: { code: -32600, message: 'Invalid Request' },
        id: id ?? null,
      },
    };
  }

  // Notifications — accept and acknowledge.
  if (method === 'notifications/initialized' || method.startsWith('notifications/')) {
    return { status: 202, body: null };
  }

  try {
    if (method === 'initialize') {
      return {
        status: 200,
        body: {
          jsonrpc: '2.0',
          id,
          result: handleInitialize(params || {}),
        },
      };
    }
    if (method === 'ping') {
      return { status: 200, body: { jsonrpc: '2.0', id, result: {} } };
    }
    if (method === 'tools/list') {
      return {
        status: 200,
        body: { jsonrpc: '2.0', id, result: listMcpTools() },
      };
    }
    if (method === 'tools/call') {
      const name = params?.name;
      const args = params?.arguments || {};
      const result = await callMcpTool(name, args);
      return { status: 200, body: { jsonrpc: '2.0', id, result } };
    }

    if (isNotification) {
      return { status: 202, body: null };
    }
    return {
      status: 200,
      body: {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Method not found: ${method}` },
      },
    };
  } catch (err) {
    const messageText = err?.message || 'Tool failed';
    if (method === 'tools/call') {
      return {
        status: 200,
        body: {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: messageText }],
            isError: true,
          },
        },
      };
    }
    return {
      status: 200,
      body: {
        jsonrpc: '2.0',
        id: id ?? null,
        error: { code: -32000, message: messageText },
      },
    };
  }
}

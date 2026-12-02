/** Pure sales enums shared by the MCP tool schema and the Firestore helpers. */

export const LEAD_STATUS_FILTERS = ['open', 'converted', 'archived', 'all'];
export const DEAL_STATUS_FILTERS = ['open', 'won', 'lost', 'closed', 'all'];
export const LEAD_ACTIVITY_TYPES = [
  'note',
  'call',
  'meeting',
  'email_sent',
  'email_received',
  'tag',
];

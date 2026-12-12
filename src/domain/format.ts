/** Display formatting. Indian conventions: en-IN grouping, 24 h optional, ₹. */

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

export function formatKm(km: number, digits = 0): string {
  return km.toLocaleString('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

/** "1 h 05 min", "42 min", "35 s". */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s} s`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h === 0) return `${m} min`;
  return `${h} h ${String(m).padStart(2, '0')} min`;
}

/** "just now", "4 min ago", "2 h ago", "yesterday", "3 days ago". */
export function formatAge(ts: number, now: number): string {
  const diff = Math.max(0, now - ts);
  if (diff < MIN) return 'just now';
  if (diff < HOUR) return `${Math.floor(diff / MIN)} min ago`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)} h ago`;
  const days = Math.floor(diff / DAY);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

/** "Parked 3 h 20 min". Coarser beyond a day. */
export function formatSince(ts: number, now: number): string {
  const diff = Math.max(0, now - ts);
  if (diff < DAY) return formatDuration(diff / 1000);
  const days = Math.floor(diff / DAY);
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}

const timeFmt = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' });
const dayFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const monthFmt = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' });

export function formatTime(ts: number): string {
  return timeFmt.format(ts);
}

export function formatDate(ts: number): string {
  return dateFmt.format(ts);
}

export function formatMonth(ts: number): string {
  return monthFmt.format(ts);
}

/** "Today", "Yesterday", or "Monday, 20 Oct". */
export function formatDayHeading(dayTs: number, now: number): string {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((today.getTime() - dayTs) / DAY);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return dayFmt.format(dayTs);
}

/** Masks all but the last `visible` characters: "MA3••••••••1234". */
export function maskId(id: string, visible = 4, prefix = 3): string {
  if (id.length <= visible + prefix) return id;
  return id.slice(0, prefix) + '•'.repeat(id.length - visible - prefix) + id.slice(-visible);
}

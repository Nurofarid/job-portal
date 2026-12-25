// Small helpers to show values nicely.
export const TYPE_LABELS = { full_time: 'Full-time', part_time: 'Part-time', contract: 'Contract', internship: 'Internship' };
export const MODE_LABELS = { onsite: 'On-site', remote: 'Remote', hybrid: 'Hybrid' };

export function salary(min, max) {
  const f = (n) => `$${Number(n).toLocaleString('en-US')}`;
  if (min != null && max != null) return `${f(min)} – ${f(max)}`;
  if (min != null) return `from ${f(min)}`;
  if (max != null) return `up to ${f(max)}`;
  return 'Salary not specified';
}

export const date = (value) => (value ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const dateTime = (value) => (value ? new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');

export function timeAgo(value) {
  const days = Math.floor((Date.now() - new Date(value).getTime()) / 86400000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  return date(value);
}

export const fileSize = (bytes) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1048576).toFixed(1)} MB`);

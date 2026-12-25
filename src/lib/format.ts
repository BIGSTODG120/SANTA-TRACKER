/** Formatting helpers. All output is plain text. */

const clockFormatters = new Map<string, Intl.DateTimeFormat>();
const dayFormatters = new Map<string, Intl.DateTimeFormat>();

export function formatClock(date: Date, timeZone: string, locale?: string): string {
  const key = `${locale ?? 'default'}|${timeZone}`;
  let formatter = clockFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      timeZone,
      hour: 'numeric',
      minute: '2-digit',
    });
    clockFormatters.set(key, formatter);
  }
  return formatter.format(date);
}

export function formatLocalDay(date: Date, timeZone: string, locale?: string): string {
  const key = `${locale ?? 'default'}|${timeZone}`;
  let formatter = dayFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      timeZone,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
    dayFormatters.set(key, formatter);
  }
  return formatter.format(date);
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** 90061000 becomes "1 day, 01:01:01". */
export function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (days > 0) return `${days} ${days === 1 ? 'day' : 'days'}, ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  if (hours > 0) return `${hours} ${hours === 1 ? 'hour' : 'hours'}, ${pad(minutes)}:${pad(seconds)}`;
  return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}, ${pad(seconds)} seconds`;
}

/** Short label for the preview clock. Uses UTC so the label never depends on the viewer. */
export function formatPreviewUtc(ms: number): string {
  const d = new Date(ms);
  const months = ['Dec'];
  const day = d.getUTCDate();
  const month = months[d.getUTCMonth()] ?? 'Dec';
  return `${month} ${day}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;
}

/** 22 becomes "10:00 PM". 6 becomes "6:00 AM". */
export function formatHour(hour24: number): string {
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:00 ${suffix}`;
}

export function formatSavedAt(iso: string, locale?: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Saved';
  return new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date);
}

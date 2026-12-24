export function formatSender(
  fromName: string | null | undefined,
  fromAddress: string,
): string {
  return fromName && fromName.trim() !== "" ? fromName : fromAddress;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function daysAgo(date: Date, now: Date): number {
  const midnight = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  // Rounded, because a day is 23 or 25 hours long when the clocks change.
  return Math.round((midnight(now) - midnight(date)) / 86_400_000);
}

const formatTime = (date: Date) =>
  date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

export function formatDayGroup(iso: string, now: Date): string {
  const days = daysAgo(new Date(iso), now);
  if (days <= 0) return "Today";
  return days === 1 ? "Yesterday" : "Earlier";
}

/** Time for today and yesterday, date for anything older. */
export function formatRowTime(iso: string, now: Date): string {
  const date = new Date(iso);
  if (daysAgo(date, now) <= 1) return formatTime(date);
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
}

export function formatFullDate(iso: string): string {
  const date = new Date(iso);
  const day = date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return `${day}, ${formatTime(date)}`;
}

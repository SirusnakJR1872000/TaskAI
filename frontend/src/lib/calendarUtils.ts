/** Local calendar day as YYYY-MM-DD (no timezone shift for date-only values). */
export function toYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatScheduleLabel(ymd: string): string {
  const [y, mo, da] = ymd.split("-").map(Number);
  if (!y || !mo || !da) return ymd;
  const dt = new Date(y, mo - 1, da);
  return dt.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function ymdFromInputValue(value: string): string | undefined {
  const t = value.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : undefined;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

const wibDateTime = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

export function formatDateTimeWib(value: string | number): string {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? wibDateTime.format(date) : "—";
}

export function getWibDayRange(date: string): [string, string] {
  return [`${date}T00:00:00+07:00`, `${date}T23:59:59.999+07:00`];
}

export function formatMinutesToHours(minutes: number): string {
  const hours = minutes / 60;
  return `${hours.toFixed(2)} hours`;
}

export function formatPct(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "N/A";
  return `${val.toFixed(2)}%`;
}

export function exportToCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>,
) {
  const escape = (v: string | number) => {
    const value = String(v ?? "");
    const s = typeof v === "string" && /^\s*[=+@-]|^[\t\r\n]/.test(value) ? `'${value}` : value;
    if (s.includes(",") || s.includes('"') || s.includes("\n") || s.includes("\r")) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csv = [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join(
    "\n",
  );
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

import type { ReactNode } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { MasterData } from "@/lib/consumption-data";
import type { ConsumptionFilter } from "@/lib/consumption";

export const selectClass = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm";

export function ReportHeader({
  title,
  summary,
  actions,
}: {
  title: string;
  summary: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{summary}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid min-w-0 gap-1 text-xs font-medium">
      {label}
      {children}
    </label>
  );
}

export function Panel({
  title,
  source,
  children,
  className,
}: {
  title: string;
  source?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "min-w-0 overflow-hidden rounded-lg border bg-card p-4 text-card-foreground shadow-xs",
        className,
      )}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        {source && (
          <span className="rounded bg-muted px-2 py-0.5 text-xs text-muted-foreground">
            {source}
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

export function Metrics({
  items,
}: {
  items: Array<{ label: string; value: string | number; note?: string; tone?: "danger" | "good" }>;
}) {
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
      {items.map(({ label, value, note, tone }) => (
        <div key={label} className="min-w-0 rounded-lg border bg-card px-3 py-2.5 shadow-xs">
          <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
          <dd
            className={cn(
              "mt-1 text-xl font-semibold tabular-nums",
              tone === "danger" && "text-rose-600 dark:text-rose-400",
              tone === "good" && "text-emerald-700 dark:text-emerald-400",
            )}
          >
            {value}
          </dd>
          {note && <dd className="mt-0.5 text-xs text-muted-foreground">{note}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function ReportTable({
  headers,
  rows,
  empty = "Tidak ada data untuk filter ini.",
}: {
  headers: string[];
  rows: Array<{ id: string; cells: ReactNode[] }>;
  empty?: string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-xs">
        <thead className="bg-muted/70">
          <tr>
            {headers.map((col) => (
              <th key={col} scope="col" className="px-3 py-2 font-semibold whitespace-nowrap">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t">
              {row.cells.map((value, index) => (
                <td key={headers[index]} className="px-3 py-2 tabular-nums">
                  {value}
                </td>
              ))}
            </tr>
          ))}
          {!rows.length && (
            <tr>
              <td colSpan={headers.length} className="py-6 text-center text-muted-foreground">
                {empty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function Status({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "good" | "warning" | "danger";
}) {
  return (
    <span
      className={cn(
        "inline-flex rounded px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        tone === "neutral" && "bg-muted text-muted-foreground",
        tone === "good" && "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
        tone === "warning" && "bg-amber-500/15 text-amber-800 dark:text-amber-400",
        tone === "danger" && "bg-rose-500/15 text-rose-700 dark:text-rose-400",
      )}
    >
      {children}
    </span>
  );
}

export function ReportFilters({
  master,
  filter,
  onChange,
  product,
  extra,
}: {
  master: MasterData;
  filter: ConsumptionFilter;
  onChange: (filter: ConsumptionFilter) => void;
  product?: boolean;
  extra?: ReactNode;
}) {
  const areas = [
    ...new Set(["Masako", ...master.robots.flatMap((robot) => (robot.area ? [robot.area] : []))]),
  ].sort();
  const lines = [
    ...new Set(
      master.robots
        .filter((robot) => !filter.area || robot.area === filter.area)
        .flatMap((robot) =>
          (robot.lines ?? "")
            .split(",")
            .map((line) => line.trim())
            .filter(Boolean),
        ),
    ),
  ].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const set = (key: keyof ConsumptionFilter, value: string) =>
    onChange({ ...filter, [key]: value });
  return (
    <div className="grid grid-cols-2 items-end gap-2 rounded-lg border bg-card p-3 sm:grid-cols-4 xl:grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))]">
      <Field label="Area">
        <select
          className={selectClass}
          value={filter.area}
          onChange={(event) => onChange({ ...filter, area: event.target.value, line: "" })}
        >
          <option value="">Semua area</option>
          {areas.map((area) => (
            <option key={area}>{area}</option>
          ))}
        </select>
      </Field>
      <Field label="Tanggal">
        <Input
          type="date"
          className="min-w-0 px-2"
          value={filter.date}
          onChange={(event) => set("date", event.target.value)}
        />
      </Field>
      <Field label="Shift">
        <select
          className={selectClass}
          value={filter.shift}
          onChange={(event) => set("shift", event.target.value)}
        >
          <option value="">Semua shift</option>
          {["Shift 1", "Shift 2", "Shift 3"].map((shift) => (
            <option key={shift}>{shift}</option>
          ))}
        </select>
      </Field>
      <Field label="Line">
        <select
          className={selectClass}
          value={filter.line}
          onChange={(event) => set("line", event.target.value)}
        >
          <option value="">Semua line</option>
          {lines.map((line) => (
            <option key={line}>{line}</option>
          ))}
        </select>
      </Field>
      {product && (
        <>
          <Field label="SKU">
            <select
              className={selectClass}
              value={filter.sku}
              onChange={(event) => set("sku", event.target.value)}
            >
              <option value="">Semua SKU</option>
              {master.sku.map((sku) => (
                <option value={sku.id} key={sku.id}>
                  {sku.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Grouping">
            <select
              className={selectClass}
              value={filter.group}
              onChange={(event) => set("group", event.target.value)}
            >
              <option value="">Semua grouping</option>
              {master.groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.label}
                </option>
              ))}
            </select>
          </Field>
        </>
      )}
      {extra}
    </div>
  );
}

export function VolumeChart({
  rows,
}: {
  rows: Array<{ label: string; result: number; target: number | null }>;
}) {
  if (!rows.length)
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">
        Tidak ada hasil produksi pada periode ini.
      </p>
    );
  return (
    <ResponsiveContainer width="100%" height={230} minWidth={0}>
      <ComposedChart data={rows} margin={{ left: -15, right: 15 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis dataKey="label" tick={{ fontSize: 11 }} />
        <YAxis tick={{ fontSize: 11 }} />
        <Tooltip />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar
          dataKey="result"
          name="Result carton"
          fill="#2563eb"
          radius={[3, 3, 0, 0]}
          maxBarSize={36}
          isAnimationActive={false}
        />
        <Line
          dataKey="target"
          name="Target kapasitas"
          stroke="#e65353"
          strokeWidth={2}
          isAnimationActive={false}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

import {
  demoDate,
  historicalConsumption,
  lots,
  usage,
  type Lot,
  type MasterData,
} from "./consumption-data";
import type { ConsumptionState, MaintenanceSchedule } from "./consumption-store";

export const whole = new Intl.NumberFormat("id-ID").format;
export const decimal = (value: number, fraction = 2) =>
  new Intl.NumberFormat("id-ID", { maximumFractionDigits: fraction }).format(value);
export const percentage = (value: number) => decimal(value) + "%";
export const localDate = (iso: string) => iso.split("-").reverse().join("/");
export const sum = <T>(items: T[], getValue: (item: T) => number) =>
  items.reduce((total, item) => total + getValue(item), 0);

export interface ConsumptionFilter {
  area: string;
  date: string;
  shift: string;
  line: string;
  sku: string;
  group: string;
}
export const defaultFilter: ConsumptionFilter = {
  area: "Masako",
  date: demoDate,
  shift: "Shift 2",
  line: "",
  sku: "",
  group: "",
};
export type Period = "hourly" | "daily" | "weekly" | "monthly";

export function dateMatches(value: string, date: string, period: Period) {
  if (!date) return true;
  if (period === "monthly") return value.slice(0, 4) === date.slice(0, 4);
  if (period === "weekly") return value.slice(0, 7) === date.slice(0, 7);
  if (period === "hourly") return value === date;
  const monday = Date.parse(weekStart(date) + "T00:00:00Z");
  const target = Date.parse(value + "T00:00:00Z");
  return target >= monday && target < monday + 7 * 86400000;
}

function weekStart(date: string) {
  const today = new Date(date + "T00:00:00Z");
  const day = (today.getUTCDay() + 6) % 7;
  const monday = today.getTime() - day * 86400000;
  return new Date(monday).toISOString().slice(0, 10);
}

export function lotMatches(
  lot: Lot,
  filter: ConsumptionFilter,
  master: MasterData,
  period: Period = "hourly",
) {
  return (
    (!filter.area || lot.area === filter.area) &&
    dateMatches(lot.date, filter.date, period) &&
    (!filter.shift || lot.shift === filter.shift) &&
    (!filter.line || lot.line === filter.line) &&
    (!filter.sku || lot.skuId === filter.sku) &&
    (!filter.group || master.sku.find((sku) => sku.id === lot.skuId)?.groupId === filter.group)
  );
}

export function getLotMetrics(lot: Lot, state: ConsumptionState) {
  const readings = usage.filter((row) => row.lotId === lot.id);
  const rejects = state.rejects.filter((row) => row.lotId === lot.id);
  const used = sum(readings, (row) => row.quantity);
  const rejected = sum(rejects, (row) => row.quantity);
  const balance = lot.packQty - used - rejected;
  const variance = lot.packQty ? ((used + rejected - lot.packQty) / lot.packQty) * 100 : 0;
  const closed = lot.closed === true || state.closedLots.includes(lot.id);
  const flagged = balance < 0 ? variance > 1 : closed && Math.abs(variance) > 1;
  return { readings, rejects, used, rejected, balance, variance, closed, flagged };
}

export function productionRows(filter: ConsumptionFilter, master: MasterData, period: Period) {
  const rows = [
    ...usage,
    ...historicalConsumption.map((row) => ({ ...row, shift: "Shift 2", time: "06:00" })),
  ];
  return rows.flatMap((row) => {
    const lot = lots.find((entry) => entry.id === row.lotId);
    if (!lot || !lotMatches({ ...lot, date: row.date, shift: row.shift }, filter, master, period))
      return [];
    const sku = master.sku.find((entry) => entry.id === lot.skuId);
    const group = master.groups.find((entry) => entry.id === sku?.groupId);
    const capacity = master.capacity.find(
      (entry) => entry.line === lot.line && entry.skuId === lot.skuId,
    );
    return [
      {
        ...row,
        line: lot.line,
        robotId: lot.robotId,
        skuId: lot.skuId,
        sku: sku?.label ?? lot.skuId,
        group: group?.label ?? "—",
        kg: sku?.standardKg,
        target: capacity?.target,
        targetHours: "counter" in row ? 1 : 8,
        hour: row.time.slice(0, 2) + ":00",
      },
    ];
  });
}

type ProductionRow = ReturnType<typeof productionRows>[number];

export function productionTotals(rows: ProductionRow[]) {
  const distinctHours = new Map(
    rows.map((row) => [[row.date, row.shift, row.hour, row.line, row.skuId].join("|"), row]),
  );
  return {
    result: sum(rows, (row) => row.quantity),
    tons: rows.some((row) => row.kg === undefined)
      ? null
      : sum(rows, (row) => row.quantity * (row.kg ?? 0)) / 1000,
    target: rows.some((row) => row.target === undefined)
      ? null
      : sum([...distinctHours.values()], (row) => (row.target ?? 0) * row.targetHours),
  };
}

export function volumeSeries(rows: ProductionRow[], period: Period, includeDate = false) {
  const groups = new Map<string, { label: string; readings: ProductionRow[] }>();
  for (const row of rows) {
    const key =
      period === "hourly"
        ? row.date + " " + row.hour
        : period === "weekly"
          ? weekStart(row.date)
          : period === "monthly"
            ? row.date.slice(0, 7)
            : row.date;
    const label =
      period === "hourly"
        ? (includeDate ? localDate(row.date) + " " : "") + row.hour
        : period === "monthly"
          ? localDate(key)
          : period === "weekly"
            ? "Minggu " + localDate(key)
            : localDate(key);
    const current = groups.get(key);
    if (current) current.readings.push(row);
    else groups.set(key, { label, readings: [row] });
  }
  return [...groups]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, { label, readings }]) => ({
      label,
      ...productionTotals(readings),
    }));
}

export function getDue(schedule: MaintenanceSchedule, state: ConsumptionState) {
  const robot = state.master.robots.find((entry) => entry.id === schedule.robotId);
  const current = robot?.runningHours ?? 0;
  const due = schedule.lastAtHours + schedule.interval;
  const remaining = due - current;
  const soon = remaining > 0 && remaining <= 7 * (robot?.hoursPerDay ?? 0);
  return { current, due, remaining, soon, overdue: remaining <= 0 };
}

export function wmsRows(state: ConsumptionState) {
  const quantities = [
    ...historicalConsumption,
    ...usage.map(({ date, lotId, quantity }) => ({ date, lotId, quantity })),
  ];
  const grouped = new Map<
    string,
    {
      id: string;
      area: string;
      date: string;
      materialId: string;
      materialName: string;
      recipientId: string;
      lotId: string;
      quantity: number;
    }
  >();
  for (const entry of quantities) {
    const lot = lots.find((item) => item.id === entry.lotId);
    if (!lot) continue;
    const id = [entry.date, lot.materialId, lot.recipientId, lot.id].join("|");
    const current = grouped.get(id);
    if (current) current.quantity += entry.quantity;
    else
      grouped.set(id, {
        id,
        area: lot.area,
        date: entry.date,
        materialId: lot.materialId,
        materialName: lot.description,
        recipientId: lot.recipientId,
        lotId: lot.id,
        quantity: entry.quantity,
      });
  }
  const closedId = "2026-12-15|1000231457|GI-MSK-02|LT-2412-0420";
  grouped.set(closedId, {
    id: closedId,
    area: "Masako",
    date: "2026-12-15",
    materialId: "1000231457",
    materialName: "Carton TIB 1L 12x",
    recipientId: "GI-MSK-02",
    lotId: "LT-2412-0420",
    quantity: 4584,
  });
  return [...grouped.values()].map((row) => {
    const change = state.wms[row.id];
    return {
      ...row,
      recipient:
        state.master.recipients.find((entry) => entry.id === row.recipientId)?.label ??
        row.recipientId,
      adjustment: change?.adjustment ?? 0,
      remark: change?.remark ?? "",
      exportedAt: change?.exportedAt,
      status: change?.exportedAt ? "Closed" : "Open",
    };
  });
}

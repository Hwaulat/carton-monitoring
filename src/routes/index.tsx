import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  HelpCircle,
  PauseCircle,
  PlayCircle,
  QrCode,
  TimerOff,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatDateTimeWib, formatMinutesToHours, formatPct } from "@/lib/formatters";
import { useMonitoring } from "@/lib/monitoring-context";
import { getCartonCountEvents } from "@/lib/oee-engine";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [{ title: "Dashboard | OEE & Carton Monitoring System" }],
  }),
  component: DashboardOverviewPage,
});

const MS_PER_HOUR = 3_600_000;
const outputPoints = [
  { id: "cp-cnt-a2", series: "areaAExit" },
  { id: "cp-cnt-b3", series: "areaBExit" },
  { id: "cp-cnt-c1", series: "areaCInfeed" },
] as const;
const availabilityAreas = [
  { id: "area-a", label: "Area A (Infeed)" },
  { id: "area-b", label: "Area B (Packing)" },
  { id: "area-c", label: "Area C (Palletizing)" },
];

function DashboardOverviewPage() {
  const {
    areas,
    conveyors,
    conveyorAvailability,
    areaAvailability,
    conveyorCurrentStatus,
    conveyorCartonCounts,
    cartonEvents,
    transactions,
    includeDemo,
    periodStart,
    periodEnd,
    checkpoints,
  } = useMonitoring();

  const totals = useMemo(() => {
    let plannedMin = 0;
    let downtimeMin = 0;
    let operatingMin = 0;
    let onCount = 0;
    let offCount = 0;
    let unknownCount = 0;

    for (const conv of conveyors) {
      const av = conveyorAvailability.get(conv.id);
      if (av) {
        plannedMin += av.plannedMinutes;
        downtimeMin += av.downtimeMinutes;
        operatingMin += av.operatingMinutes;
      }
      const st = conveyorCurrentStatus.get(conv.id) ?? "UNKNOWN";
      if (st === "ON") onCount++;
      else if (st === "OFF") offCount++;
      else unknownCount++;
    }

    let totalExitCartons = 0;
    for (const area of areas) {
      if (!area.exitCountingPointId) continue;
      const exitConv = conveyors.find(
        (c) => c.areaId === area.id && c.countingPointId === area.exitCountingPointId,
      );
      if (exitConv) {
        totalExitCartons += conveyorCartonCounts.get(exitConv.id)?.totalPassingEvents ?? 0;
      }
    }

    const opTransactions = transactions.filter(
      (t) => t.sourceMode === "RFID" || (includeDemo && t.sourceMode === "Demo"),
    );
    const totalRfidTags = opTransactions.reduce((s, t) => s + t.totalUniqueTags, 0);

    return {
      plannedMin,
      downtimeMin,
      operatingMin,
      onCount,
      offCount,
      unknownCount,
      totalExitCartons,
      totalRfidTags,
    };
  }, [
    areas,
    conveyors,
    conveyorAvailability,
    conveyorCurrentStatus,
    conveyorCartonCounts,
    transactions,
    includeDemo,
  ]);

  const hourlyChartData = useMemo(() => {
    const start = Date.parse(periodStart);
    const end = Date.parse(periodEnd);
    const hours = new Map<
      number,
      { hour: string; areaAExit: number; areaBExit: number; areaCInfeed: number }
    >();
    const startOfHour = (time: number) => Math.floor(time / MS_PER_HOUR) * MS_PER_HOUR;

    for (let hour = startOfHour(start); hour <= end; hour += MS_PER_HOUR) {
      hours.set(hour, {
        hour: formatDateTimeWib(hour).slice(11, 16),
        areaAExit: 0,
        areaBExit: 0,
        areaCInfeed: 0,
      });
    }
    for (const point of outputPoints) {
      const events = getCartonCountEvents(
        cartonEvents.filter((event) => event.countingPointId === point.id),
        start,
        end,
      );
      for (const event of events) {
        const hour = hours.get(startOfHour(Date.parse(event.timestamp)));
        if (hour) hour[point.series] += event.increment;
      }
    }
    return [...hours.values()];
  }, [cartonEvents, periodStart, periodEnd]);

  const recentTxs = useMemo(
    () =>
      transactions
        .filter((transaction) => includeDemo || transaction.sourceMode !== "Demo")
        .sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt))
        .slice(0, 4),
    [transactions, includeDemo],
  );

  return (
    <div className="space-y-4">
      {/* Top KPI Banner Strip (matches Image 7 layout) */}
      <div className="grid grid-cols-1 overflow-hidden rounded-md border border-slate-200 bg-white shadow-xs lg:grid-cols-12 dark:border-slate-800 dark:bg-[#1c2028]">
        <div className="flex flex-col bg-[#169c46] text-white lg:col-span-4">
          <div className="border-b border-white/20 px-4 py-1.5 text-center text-[11px] font-bold tracking-wider uppercase">
            CARTON OUTPUT &amp; RFID (DUMMY)
          </div>
          <div className="grid flex-1 grid-cols-2 divide-x divide-white/20">
            <div className="flex flex-col items-center justify-center p-3">
              <span className="text-[11px] font-semibold tracking-wide text-white/85 uppercase">
                Area Exit Count
              </span>
              <span className="mt-1 text-2xl font-bold tabular-nums sm:text-3xl">
                {totals.totalExitCartons.toLocaleString()}
              </span>
            </div>
            <div className="flex flex-col items-center justify-center p-3">
              <span className="text-[11px] font-semibold tracking-wide text-white/85 uppercase">
                RFID Tags Synced
              </span>
              <span className="mt-1 text-2xl font-bold tabular-nums sm:text-3xl">
                {totals.totalRfidTags.toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col bg-[#2b90f5] text-white lg:col-span-5">
          <div className="border-b border-white/20 px-4 py-1.5 text-center text-[11px] font-bold tracking-wider uppercase">
            OEE AVAILABILITY BY AREA
          </div>
          <dl className="grid flex-1 grid-cols-3 divide-x divide-white/20">
            {availabilityAreas.map((area) => (
              <div
                key={area.id}
                className="flex flex-col items-center justify-center px-2 py-3 text-center"
              >
                <dt className="flex min-h-8 items-center text-[11px] font-semibold tracking-wide text-white/85 uppercase">
                  {area.label}
                </dt>
                <dd className="mt-1 text-xl font-bold tabular-nums sm:text-3xl">
                  {formatPct(areaAvailability.get(area.id)?.availabilityPct)}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="flex flex-col justify-between bg-slate-50 p-3 text-xs lg:col-span-3 dark:bg-[#191d25]">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2 dark:border-slate-700/70">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-slate-700 dark:text-slate-200">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              {formatDateTimeWib(periodStart).slice(0, 10)} WIB
            </span>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold">
              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-600 dark:text-emerald-400">
                {totals.onCount} ON
              </span>
              <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-rose-600 dark:text-rose-400">
                {totals.offCount} OFF
              </span>
              <span className="rounded bg-slate-500/20 px-1.5 py-0.5 text-slate-600 dark:text-slate-300">
                {totals.unknownCount} UNK
              </span>
            </div>
          </div>

          <div className="mt-2 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <PlayCircle className="h-3.5 w-3.5 text-emerald-500" />
                Operating
              </span>
              <span className="font-mono font-semibold text-slate-800 tabular-nums dark:text-slate-100">
                {formatMinutesToHours(totals.operatingMin)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <Clock className="h-3.5 w-3.5 text-amber-500" />
                Schedule
              </span>
              <span className="font-mono font-semibold text-slate-800 tabular-nums dark:text-slate-100">
                {formatMinutesToHours(totals.plannedMin)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <TimerOff className="h-3.5 w-3.5 text-rose-500" />
                Downtime
              </span>
              <span className="font-mono font-semibold text-rose-600 tabular-nums dark:text-rose-400">
                {formatMinutesToHours(totals.downtimeMin)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Middle Chart */}
      <div className="rounded-md border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#1c2028]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            Carton Output (Cartons per Hour)
          </h3>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Area A &amp; B use validated Exit Counting Points; Area C shows Infeed passing events
          </span>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={hourlyChartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
              <XAxis dataKey="hour" tick={{ fontSize: 11, fill: "#94a3b8" }} />
              <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#1b1f27",
                  borderColor: "#334155",
                  color: "#f8fafc",
                  fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "11px" }} />
              <Bar dataKey="areaAExit" name="Area A Exit" fill="#3b82f6" radius={[2, 2, 0, 0]} />
              <Bar dataKey="areaBExit" name="Area B Exit" fill="#22c55e" radius={[2, 2, 0, 0]} />
              <Bar
                dataKey="areaCInfeed"
                name="Area C Infeed"
                fill="#f59e0b"
                radius={[2, 2, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Area Summary and Recent Scan Transactions */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="rounded-md border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#1c2028]">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              Area Availability Summary
            </h3>
            <Link
              to="/oee"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-500 hover:underline"
            >
              <span>View OEE Details</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="space-y-2.5">
            {areas.map((area) => {
              const av = areaAvailability.get(area.id);
              const areaConvs = conveyors.filter((c) => c.areaId === area.id);
              return (
                <div
                  key={area.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-[#15181e]"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {area.name}
                      </span>
                      {av?.isProvisional && (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                          <AlertTriangle className="h-3 w-3" />
                          Provisional ({av.coveragePct}% cov)
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      {areaConvs.map((c) => {
                        const st = conveyorCurrentStatus.get(c.id) ?? "UNKNOWN";
                        return (
                          <span key={c.id} className="inline-flex items-center gap-1">
                            {st === "ON" && <CheckCircle2 className="h-3 w-3 text-emerald-500" />}
                            {st === "OFF" && <PauseCircle className="h-3 w-3 text-rose-500" />}
                            {st === "UNKNOWN" && <HelpCircle className="h-3 w-3 text-slate-400" />}
                            {c.code}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-slate-800 tabular-nums dark:text-slate-100">
                      {formatPct(av?.availabilityPct)}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Downtime: {av?.downtimeMinutes.toFixed(1) ?? 0} min
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-md border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#1c2028]">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <QrCode className="h-4 w-4 text-indigo-500" />
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Recent Scan Transactions
              </h3>
            </div>
            <Link
              to="/scan-transactions"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-500 hover:underline"
            >
              <span>All Transactions</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="space-y-2">
            {recentTxs.map((tx) => {
              const cp = checkpoints.find((c) => c.id === tx.checkpointId);
              return (
                <div
                  key={tx.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-[#15181e]"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                        {tx.id}
                      </span>
                      <span
                        className={
                          tx.sourceMode === "Demo"
                            ? "rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-500"
                            : "rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-500"
                        }
                      >
                        {tx.sourceMode}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {tx.operatorName}
                      {tx.operatorNik && ` (${tx.operatorNik})`} · {cp?.name ?? "Unknown Location"}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-slate-800 tabular-nums dark:text-slate-100">
                      {tx.totalUniqueTags} tags
                    </div>
                    <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                      {formatDateTimeWib(tx.savedAt)} WIB
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

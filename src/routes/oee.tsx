import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { DataTable, type ColumnDef } from "@/components/dashboard/DataTable";
import { TimeRangeFilter } from "@/components/dashboard/TimeRangeFilter";
import { exportToCsv, formatPct } from "@/lib/formatters";
import { useMonitoring } from "@/lib/monitoring-context";

export const Route = createFileRoute("/oee")({
  head: () => ({
    meta: [{ title: "OEE Availability | OEE & Carton Monitoring System" }],
  }),
  component: OeeAvailabilityPage,
});

interface ConveyorAvailRow {
  id: string;
  code: string;
  name: string;
  areaName: string;
  plannedMinutes: number;
  operatingMinutes: number;
  downtimeMinutes: number;
  unknownMinutes: number;
  coveragePct: number;
  availabilityPct: number | null;
  isProvisional: boolean;
}

function OeeAvailabilityPage() {
  const { areas, conveyors, conveyorAvailability, areaAvailability } = useMonitoring();
  const [selectedAreaId, setSelectedAreaId] = useState("ALL");

  const rows: ConveyorAvailRow[] = useMemo(() => {
    return conveyors
      .filter((c) => selectedAreaId === "ALL" || c.areaId === selectedAreaId)
      .map((c) => {
        const area = areas.find((a) => a.id === c.areaId);
        const av = conveyorAvailability.get(c.id);
        return {
          id: c.id,
          code: c.code,
          name: c.name,
          areaName: area?.name ?? "Unknown",
          plannedMinutes: av?.plannedMinutes ?? 0,
          operatingMinutes: av?.operatingMinutes ?? 0,
          downtimeMinutes: av?.downtimeMinutes ?? 0,
          unknownMinutes: av?.unknownMinutes ?? 0,
          coveragePct: av?.coveragePct ?? 0,
          availabilityPct: av?.availabilityPct ?? null,
          isProvisional: av?.isProvisional ?? false,
        };
      });
  }, [areas, conveyors, conveyorAvailability, selectedAreaId]);

  const chartData = useMemo(
    () =>
      rows.map((r) => ({
        name: r.code,
        availability: r.availabilityPct,
      })),
    [rows],
  );

  const columns: ColumnDef<ConveyorAvailRow>[] = [
    { key: "code", label: "Code", accessor: (r) => r.code, className: "font-mono font-semibold" },
    { key: "name", label: "Conveyor", accessor: (r) => r.name },
    { key: "areaName", label: "Area", accessor: (r) => r.areaName },
    {
      key: "plannedMinutes",
      label: "Planned (min)",
      accessor: (r) => r.plannedMinutes,
      align: "right",
    },
    {
      key: "operatingMinutes",
      label: "Operating (min)",
      accessor: (r) => r.operatingMinutes,
      align: "right",
    },
    {
      key: "downtimeMinutes",
      label: "Downtime (min)",
      accessor: (r) => r.downtimeMinutes,
      align: "right",
      render: (r) => (
        <span className={r.downtimeMinutes > 0 ? "font-semibold text-rose-500" : ""}>
          {r.downtimeMinutes}
        </span>
      ),
    },
    {
      key: "coveragePct",
      label: "Coverage",
      accessor: (r) => r.coveragePct,
      align: "right",
      render: (r) => `${r.coveragePct}%`,
    },
    {
      key: "availabilityPct",
      label: "Availability",
      accessor: (r) => r.availabilityPct ?? -1,
      align: "right",
      render: (r) => (
        <div className="inline-flex items-center gap-1.5">
          <span className="font-mono font-bold">{formatPct(r.availabilityPct)}</span>
          {r.isProvisional && (
            <span
              title={`Provisional: data coverage ${r.coveragePct}%`}
              className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-500"
            >
              <AlertTriangle className="h-3 w-3" />
              Prov
            </span>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <TimeRangeFilter
        showAreaFilter
        selectedAreaId={selectedAreaId}
        onAreaChange={setSelectedAreaId}
      />

      {/* Area Cards */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {areas.map((area) => {
          const av = areaAvailability.get(area.id);
          return (
            <div
              key={area.id}
              className="rounded-md border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#1c2028]"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold text-indigo-500">{area.code}</span>
                  <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    {area.name}
                  </h3>
                </div>
                {av?.isProvisional && (
                  <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-500">
                    <AlertTriangle className="h-3 w-3" />
                    Provisional ({av.coveragePct}%)
                  </span>
                )}
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <span className="text-2xl font-bold text-slate-900 tabular-nums dark:text-white">
                  {formatPct(av?.availabilityPct)}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {av?.operatingMinutes.toFixed(0) ?? 0} / {av?.plannedMinutes.toFixed(0) ?? 0} min
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Availability Chart */}
      <div className="rounded-md border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#1c2028]">
        <h3 className="mb-3 text-sm font-semibold text-slate-800 dark:text-slate-100">
          Availability (%) per Conveyor
        </h3>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#94a3b8" }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#94a3b8" }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#1b1f27",
                  borderColor: "#334155",
                  color: "#f8fafc",
                  fontSize: "12px",
                }}
              />
              <Bar
                dataKey="availability"
                name="Availability (%)"
                fill="#4f75f5"
                radius={[3, 3, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <DataTable
        title="Conveyor Availability"
        data={rows}
        columns={columns}
        keyField={(r) => r.id}
        onExport={(filtered) =>
          exportToCsv(
            "conveyor-availability.csv",
            [
              "Code",
              "Conveyor",
              "Area",
              "Planned (min)",
              "Operating (min)",
              "Downtime (min)",
              "Coverage (%)",
              "Availability (%)",
            ],
            filtered.map((r) => [
              r.code,
              r.name,
              r.areaName,
              r.plannedMinutes,
              r.operatingMinutes,
              r.downtimeMinutes,
              r.coveragePct,
              r.availabilityPct ?? "N/A",
            ]),
          )
        }
      />
    </div>
  );
}

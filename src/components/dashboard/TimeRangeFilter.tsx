import { Calendar, Clock, RefreshCw } from "lucide-react";
import { useMonitoring } from "@/lib/monitoring-context";
import { formatDateTimeWib, getWibDayRange } from "@/lib/formatters";

interface TimeRangeFilterProps {
  selectedAreaId?: string;
  onAreaChange?: (areaId: string) => void;
  selectedConveyorId?: string;
  onConveyorChange?: (conveyorId: string) => void;
  showAreaFilter?: boolean;
  showConveyorFilter?: boolean;
  showDateFilter?: boolean;
}

const PRESET_RANGES = [
  {
    label: "Shift 1 (07:00 - 11:30)",
    start: "2026-12-05T07:00:00+07:00",
    end: "2026-12-05T11:30:00+07:00",
  },
  {
    label: "Full Shift 1 (07:00 - 15:00)",
    start: "2026-12-05T07:00:00+07:00",
    end: "2026-12-05T15:00:00+07:00",
  },
  {
    label: "Morning Peak (08:00 - 11:00)",
    start: "2026-12-05T08:00:00+07:00",
    end: "2026-12-05T11:00:00+07:00",
  },
];

export function TimeRangeFilter({
  selectedAreaId = "ALL",
  onAreaChange,
  selectedConveyorId = "ALL",
  onConveyorChange,
  showAreaFilter = false,
  showConveyorFilter = false,
  showDateFilter = false,
}: TimeRangeFilterProps) {
  const { periodStart, periodEnd, setPeriodRange, refreshData, areas, conveyors } = useMonitoring();
  const isPreset = PRESET_RANGES.some(
    (range) => range.start === periodStart && range.end === periodEnd,
  );
  const selectedDate = formatDateTimeWib(periodStart).slice(0, 10);
  const fullDay = getWibDayRange(selectedDate).join("|");
  const periodValue = `${periodStart}|${periodEnd}`;

  const filteredConveyors =
    selectedAreaId === "ALL" ? conveyors : conveyors.filter((c) => c.areaId === selectedAreaId);

  return (
    <div className="rounded-md border border-slate-200 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-[#1c2028]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <Clock className="h-3.5 w-3.5 text-indigo-500" />
            <span>Time Range</span>
          </div>

          <div className="flex items-center gap-2 rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-[#14171d] dark:text-slate-200">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            <span className="font-mono tabular-nums">
              {formatDateTimeWib(periodStart)} – {formatDateTimeWib(periodEnd)} WIB
            </span>
          </div>

          <select
            aria-label="Period preset"
            value={periodValue}
            onChange={(e) => {
              const [s, en] = e.target.value.split("|");
              if (s && en) setPeriodRange(s, en);
            }}
            className="rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-[#14171d] dark:text-slate-200"
          >
            {!isPreset && (!showDateFilter || periodValue !== fullDay) && (
              <option value={periodValue}>Selected date</option>
            )}
            {PRESET_RANGES.map((p) => (
              <option key={p.label} value={`${p.start}|${p.end}`}>
                {p.label}
              </option>
            ))}
            {showDateFilter && <option value={fullDay}>Full day ({selectedDate})</option>}
          </select>

          {showDateFilter && (
            <label className="flex items-center gap-2 text-xs">
              <span>Count date (WIB)</span>
              <input
                type="date"
                value={selectedDate}
                max="9999-12-31"
                onChange={(event) => {
                  const date = event.target.value;
                  if (date && event.target.validity.valid) setPeriodRange(...getWibDayRange(date));
                }}
                className="rounded border border-slate-200 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-[#14171d]"
              />
            </label>
          )}

          {showAreaFilter && onAreaChange && (
            <select
              aria-label="Filter Area"
              value={selectedAreaId}
              onChange={(e) => onAreaChange(e.target.value)}
              className="rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-[#14171d] dark:text-slate-200"
            >
              <option value="ALL">All Areas</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} — {a.name}
                </option>
              ))}
            </select>
          )}

          {showConveyorFilter && onConveyorChange && (
            <select
              aria-label="Filter Conveyor"
              value={selectedConveyorId}
              onChange={(e) => onConveyorChange(e.target.value)}
              className="rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-[#14171d] dark:text-slate-200"
            >
              <option value="ALL">All Conveyors</option>
              {filteredConveyors.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <button
          type="button"
          onClick={refreshData}
          className="inline-flex items-center gap-1.5 rounded bg-[#5658d6] px-3 py-1.5 text-xs font-medium text-white shadow-xs transition-colors hover:bg-[#4749c4]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh</span>
        </button>
      </div>
    </div>
  );
}

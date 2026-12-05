import { useState } from "react";
import { formatMinutes, formatTimeShort } from "@/lib/formatters";
import type { Conveyor, ConveyorStatus, TimelineSegment } from "@/lib/types";
import { cn } from "@/lib/utils";

interface ConveyorTimelineChartProps {
  conveyors: Conveyor[];
  timelines: Map<string, TimelineSegment[]>;
  periodStartMs: number;
  periodEndMs: number;
  title?: string;
}

const STATUS_COLORS: Record<ConveyorStatus, string> = {
  ON: "bg-[#16a34a] hover:bg-[#15803d]",
  OFF: "bg-[#ef4444] hover:bg-[#dc2626]",
  UNKNOWN: "bg-[#64748b] hover:bg-[#475569]",
};

const STATUS_LABELS: Record<ConveyorStatus, string> = {
  ON: "ON (Running)",
  OFF: "OFF (Downtime)",
  UNKNOWN: "Unknown / Stale",
};

export function ConveyorTimelineChart({
  conveyors,
  timelines,
  periodStartMs,
  periodEndMs,
  title = "Conveyor Operation",
}: ConveyorTimelineChartProps) {
  const [hovered, setHovered] = useState<{
    conveyorName: string;
    seg: TimelineSegment;
  } | null>(null);

  const totalMs = Math.max(1, periodEndMs - periodStartMs);

  // Build 6 evenly spaced time ticks
  const ticks = Array.from({ length: 7 }, (_, i) => {
    const ms = periodStartMs + (totalMs * i) / 6;
    return { ms, label: formatTimeShort(ms) };
  });

  return (
    <div className="rounded-md border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#1c2028]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">{title}</h3>
        <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#16a34a]" />
            ON (Running)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#ef4444]" />
            OFF (Downtime)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#64748b]" />
            Unknown / Stale
          </span>
        </div>
      </div>

      {hovered && (
        <div className="mb-2 flex flex-wrap items-center gap-3 rounded border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-[#14171d] dark:text-slate-200">
          <span className="font-semibold">{hovered.conveyorName}</span>
          <span>Status: {STATUS_LABELS[hovered.seg.status]}</span>
          <span className="font-mono">
            {formatTimeShort(hovered.seg.startMs)} - {formatTimeShort(hovered.seg.endMs)}
          </span>
          <span>
            Duration: {formatMinutes((hovered.seg.endMs - hovered.seg.startMs) / 60_000)}
          </span>
        </div>
      )}

      <div className="space-y-2 overflow-x-auto">
        <div className="min-w-[600px] space-y-1.5">
          {conveyors.map((conv) => {
            const segments = timelines.get(conv.id) ?? [];
            return (
              <div key={conv.id} className="flex items-center gap-3">
                <div
                  className="w-44 shrink-0 truncate text-right text-[11px] font-medium text-slate-600 dark:text-slate-300"
                  title={conv.name}
                >
                  {conv.code} · {conv.name.replace(/^Area [A-Z] — /, "")}
                </div>
                <div className="relative flex h-6 flex-1 overflow-hidden rounded-xs border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-[#11141a]">
                  {segments.length === 0 ? (
                    <div className="h-full w-full bg-[#64748b]/40" />
                  ) : (
                    segments.map((seg, idx) => {
                      const widthPct = ((seg.endMs - seg.startMs) / totalMs) * 100;
                      return (
                        <div
                          key={`${conv.id}-${idx}`}
                          style={{ width: `${Math.max(widthPct, 0.5)}%` }}
                          onMouseEnter={() => setHovered({ conveyorName: conv.name, seg })}
                          onMouseLeave={() => setHovered(null)}
                          className={cn(
                            "h-full cursor-pointer border-r border-black/15 transition-colors last:border-r-0",
                            STATUS_COLORS[seg.status]
                          )}
                        />
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}

          {/* X-axis ticks */}
          <div className="flex items-center gap-3 pt-1">
            <div className="w-44 shrink-0" />
            <div className="flex flex-1 justify-between font-mono text-[10px] text-slate-500 dark:text-slate-400">
              {ticks.map((t) => (
                <span key={t.ms}>{t.label}</span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

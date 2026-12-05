import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  DEFAULT_PERIOD_END,
  DEFAULT_PERIOD_START,
  INITIAL_AREAS,
  INITIAL_CARTON_EVENTS,
  INITIAL_CARTON_MAPPINGS,
  INITIAL_CHECKPOINTS,
  INITIAL_CONVEYORS,
  INITIAL_SCAN_ITEMS,
  INITIAL_SCAN_TRANSACTIONS,
  INITIAL_SCHEDULES,
  INITIAL_STATUS_EVENTS,
  LAST_DATA_UPDATE,
  getScheduleIntervalsForPeriod,
} from "./mock-data";
import {
  buildConveyorTimelineSegments,
  calculateAreaAvailability,
  calculateAvailability,
  calculateCartonCounts,
  deduplicateTransactions,
  extractLineStopHistory,
} from "./oee-engine";
import type {
  Area,
  AreaAvailabilityResult,
  AvailabilityResult,
  CartonCountEvent,
  CartonMapping,
  Checkpoint,
  Conveyor,
  ConveyorStatus,
  ConveyorStatusEvent,
  LineStopInterval,
  ScanTransaction,
  ScanTransactionItem,
  TimelineSegment,
  WorkingSchedule,
} from "./types";

export type ThemeMode = "light" | "dark";

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  entity: string;
  action: string;
  detail: string;
}

interface MonitoringContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  periodStart: string;
  periodEnd: string;
  setPeriodRange: (start: string, end: string) => void;
  lastUpdatedAt: string;
  refreshData: () => void;
  includeDemo: boolean;
  setIncludeDemo: (v: boolean) => void;
  areas: Area[];
  conveyors: Conveyor[];
  schedules: WorkingSchedule[];
  checkpoints: Checkpoint[];
  mappings: CartonMapping[];
  statusEvents: ConveyorStatusEvent[];
  cartonEvents: CartonCountEvent[];
  transactions: ScanTransaction[];
  transactionItems: ScanTransactionItem[];
  auditLogs: AuditLogEntry[];
  // Computed metrics
  conveyorAvailability: Map<string, AvailabilityResult>;
  areaAvailability: Map<string, AreaAvailabilityResult>;
  conveyorCurrentStatus: Map<string, ConveyorStatus>;
  conveyorTimelines: Map<string, TimelineSegment[]>;
  lineStops: LineStopInterval[];
  conveyorCartonCounts: Map<string, { totalPassingEvents: number; eventCount: number }>;
  // Settings mutations
  addArea: (area: Omit<Area, "id">) => void;
  deleteArea: (id: string) => void;
  addConveyor: (conveyor: Omit<Conveyor, "id" | "lastUpdateAt">) => void;
  deleteConveyor: (id: string) => void;
  addCheckpoint: (cp: Omit<Checkpoint, "id">) => void;
  deleteCheckpoint: (id: string) => void;
  addSchedule: (sched: Omit<WorkingSchedule, "id">) => void;
  deleteSchedule: (id: string) => void;
}

const MonitoringContext = createContext<MonitoringContextValue | null>(null);

export function MonitoringProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>("dark");
  const [periodStart, setPeriodStart] = useState<string>(DEFAULT_PERIOD_START);
  const [periodEnd, setPeriodEnd] = useState<string>(DEFAULT_PERIOD_END);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string>(LAST_DATA_UPDATE);
  const [includeDemo, setIncludeDemo] = useState<boolean>(false);

  const [areas, setAreas] = useState<Area[]>(INITIAL_AREAS);
  const [conveyors, setConveyors] = useState<Conveyor[]>(INITIAL_CONVEYORS);
  const [schedules, setSchedules] = useState<WorkingSchedule[]>(INITIAL_SCHEDULES);
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>(INITIAL_CHECKPOINTS);
  const [mappings] = useState<CartonMapping[]>(INITIAL_CARTON_MAPPINGS);
  const [statusEvents] = useState<ConveyorStatusEvent[]>(INITIAL_STATUS_EVENTS);
  const [cartonEvents] = useState<CartonCountEvent[]>(INITIAL_CARTON_EVENTS);

  const dedupedTx = useMemo(
    () => deduplicateTransactions(INITIAL_SCAN_TRANSACTIONS, INITIAL_SCAN_ITEMS),
    []
  );

  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([
    {
      id: "aud-1",
      timestamp: "2026-12-05T06:55:00+07:00",
      actor: "Admin / IT (NIK-10001)",
      entity: "WorkingSchedule",
      action: "Verified",
      detail: "Shift 1 (07:00 - 15:00) active for all 7 conveyors",
    },
    {
      id: "aud-2",
      timestamp: "2026-12-05T10:15:00+07:00",
      actor: "System Monitor",
      entity: "Conveyor CV-C02",
      action: "Status Alert",
      detail: "Data source PLC-C-02 marked STALE (no heartbeat > 60m)",
    },
  ]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      const root = document.documentElement;
      if (theme === "dark") {
        root.classList.add("dark");
      } else {
        root.classList.remove("dark");
      }
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === "dark" ? "light" : "dark"));

  const setPeriodRange = (start: string, end: string) => {
    setPeriodStart(start);
    setPeriodEnd(end);
  };

  const refreshData = () => {
    setLastUpdatedAt(new Date().toISOString());
  };

  const periodStartMs = useMemo(() => new Date(periodStart).getTime(), [periodStart]);
  const periodEndMs = useMemo(() => new Date(periodEnd).getTime(), [periodEnd]);

  const computed = useMemo(() => {
    const conveyorAvailability = new Map<string, AvailabilityResult>();
    const conveyorCurrentStatus = new Map<string, ConveyorStatus>();
    const conveyorTimelines = new Map<string, TimelineSegment[]>();
    const conveyorCartonCounts = new Map<string, { totalPassingEvents: number; eventCount: number }>();
    const allStops: LineStopInterval[] = [];

    for (const conv of conveyors) {
      const convEvents = statusEvents.filter((e) => e.conveyorId === conv.id);
      const schedIntervals = getScheduleIntervalsForPeriod(conv.id, periodStartMs, periodEndMs);
      const lastValidMs =
        conv.dataSourceStatus === "ONLINE"
          ? periodEndMs
          : new Date(conv.lastUpdateAt).getTime();

      const avail = calculateAvailability(
        conv.id,
        schedIntervals,
        convEvents,
        periodStartMs,
        periodEndMs,
        lastValidMs
      );
      conveyorAvailability.set(conv.id, avail);

      const timeline = buildConveyorTimelineSegments(
        convEvents,
        periodStartMs,
        periodEndMs,
        lastValidMs
      );
      conveyorTimelines.set(conv.id, timeline);

      const lastSeg = timeline[timeline.length - 1];
      conveyorCurrentStatus.set(
        conv.id,
        conv.dataSourceStatus !== "ONLINE" ? "UNKNOWN" : (lastSeg?.status ?? "UNKNOWN")
      );

      const stops = extractLineStopHistory(
        conv.id,
        convEvents,
        schedIntervals,
        periodStartMs,
        periodEndMs,
        lastValidMs
      );
      allStops.push(...stops);

      const convCartons = cartonEvents.filter((c) => c.conveyorId === conv.id);
      conveyorCartonCounts.set(
        conv.id,
        calculateCartonCounts(convCartons, periodStartMs, periodEndMs)
      );
    }

    const areaAvailability = new Map<string, AreaAvailabilityResult>();
    for (const area of areas) {
      const areaConvs = conveyors.filter((c) => c.areaId === area.id);
      const results = areaConvs
        .map((c) => conveyorAvailability.get(c.id))
        .filter((r): r is AvailabilityResult => Boolean(r));
      areaAvailability.set(area.id, calculateAreaAvailability(area.id, results));
    }

    allStops.sort((a, b) => new Date(b.stopAt).getTime() - new Date(a.stopAt).getTime());

    return {
      conveyorAvailability,
      areaAvailability,
      conveyorCurrentStatus,
      conveyorTimelines,
      lineStops: allStops,
      conveyorCartonCounts,
    };
  }, [areas, conveyors, statusEvents, cartonEvents, periodStartMs, periodEndMs]);

  const appendAudit = (entity: string, action: string, detail: string) => {
    setAuditLogs((prev) => [
      {
        id: `aud-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actor: "Admin / IT (NIK-10001)",
        entity,
        action,
        detail,
      },
      ...prev,
    ]);
  };

  const addArea = (area: Omit<Area, "id">) => {
    const id = `area-${Date.now()}`;
    setAreas((prev) => [...prev, { ...area, id }]);
    appendAudit("Area", "Create", `${area.code} — ${area.name} (effective ${area.effectiveFrom})`);
  };

  const deleteArea = (id: string) => {
    const target = areas.find((a) => a.id === id);
    setAreas((prev) => prev.filter((a) => a.id !== id));
    if (target) appendAudit("Area", "Delete", `${target.code} — ${target.name}`);
  };

  const addConveyor = (conveyor: Omit<Conveyor, "id" | "lastUpdateAt">) => {
    const id = `conv-${Date.now()}`;
    setConveyors((prev) => [
      ...prev,
      { ...conveyor, id, lastUpdateAt: new Date().toISOString() },
    ]);
    appendAudit("Conveyor", "Create", `${conveyor.code} — ${conveyor.name}`);
  };

  const deleteConveyor = (id: string) => {
    const target = conveyors.find((c) => c.id === id);
    setConveyors((prev) => prev.filter((c) => c.id !== id));
    if (target) appendAudit("Conveyor", "Delete", `${target.code} — ${target.name}`);
  };

  const addCheckpoint = (cp: Omit<Checkpoint, "id">) => {
    const id = `chk-${Date.now()}`;
    setCheckpoints((prev) => [...prev, { ...cp, id }]);
    appendAudit("Checkpoint", "Create", `${cp.code} — ${cp.name}`);
  };

  const deleteCheckpoint = (id: string) => {
    const target = checkpoints.find((c) => c.id === id);
    setCheckpoints((prev) => prev.filter((c) => c.id !== id));
    if (target) appendAudit("Checkpoint", "Delete", `${target.code} — ${target.name}`);
  };

  const addSchedule = (sched: Omit<WorkingSchedule, "id">) => {
    const id = `sched-${Date.now()}`;
    setSchedules((prev) => [...prev, { ...sched, id }]);
    appendAudit("WorkingSchedule", "Create", `${sched.shiftName} (${sched.startTime}-${sched.endTime})`);
  };

  const deleteSchedule = (id: string) => {
    const target = schedules.find((s) => s.id === id);
    setSchedules((prev) => prev.filter((s) => s.id !== id));
    if (target) appendAudit("WorkingSchedule", "Delete", `${target.shiftName}`);
  };

  const value: MonitoringContextValue = {
    theme,
    toggleTheme,
    periodStart,
    periodEnd,
    setPeriodRange,
    lastUpdatedAt,
    refreshData,
    includeDemo,
    setIncludeDemo,
    areas,
    conveyors,
    schedules,
    checkpoints,
    mappings,
    statusEvents,
    cartonEvents,
    transactions: dedupedTx.transactions,
    transactionItems: dedupedTx.items,
    auditLogs,
    ...computed,
    addArea,
    deleteArea,
    addConveyor,
    deleteConveyor,
    addCheckpoint,
    deleteCheckpoint,
    addSchedule,
    deleteSchedule,
  };

  return <MonitoringContext.Provider value={value}>{children}</MonitoringContext.Provider>;
}

export function useMonitoring() {
  const ctx = useContext(MonitoringContext);
  if (!ctx) {
    throw new Error("useMonitoring must be used within MonitoringProvider");
  }
  return ctx;
}

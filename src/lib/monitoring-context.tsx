import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useSavedCartonScans } from "./carton-scan";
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
} from "./mock-data";
import {
  buildConveyorTimelineSegments,
  calculateAreaAvailability,
  calculateAvailability,
  calculateCartonCounts,
  createManualCartonCount,
  deduplicateTransactions,
  getScheduleIntervalsForPeriod,
} from "./oee-engine";
import type {
  Area,
  AreaAvailabilityResult,
  AvailabilityResult,
  CartonCountEvent,
  CartonCountInput,
  CartonMapping,
  Checkpoint,
  Conveyor,
  ConveyorStatus,
  ScanTransaction,
  ScanTransactionItem,
} from "./types";

export type ThemeMode = "light" | "dark";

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
  checkpoints: Checkpoint[];
  mappings: CartonMapping[];
  cartonEvents: CartonCountEvent[];
  transactions: ScanTransaction[];
  transactionItems: ScanTransactionItem[];
  // Computed metrics
  conveyorAvailability: Map<string, AvailabilityResult>;
  areaAvailability: Map<string, AreaAvailabilityResult>;
  conveyorCurrentStatus: Map<string, ConveyorStatus>;
  conveyorCartonCounts: Map<string, { totalPassingEvents: number; eventCount: number }>;
  recordCartonCount: (input: CartonCountInput) => string | undefined;
}

const MonitoringContext = createContext<MonitoringContextValue | null>(null);

export function MonitoringProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [periodStart, setPeriodStart] = useState<string>(DEFAULT_PERIOD_START);
  const [periodEnd, setPeriodEnd] = useState<string>(DEFAULT_PERIOD_END);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string>(LAST_DATA_UPDATE);
  const [includeDemo, setIncludeDemo] = useState<boolean>(false);

  const [cartonEvents, setCartonEvents] = useState<CartonCountEvent[]>(INITIAL_CARTON_EVENTS);

  const savedScans = useSavedCartonScans();
  const dedupedTx = useMemo(() => {
    const transactions: ScanTransaction[] = [...INITIAL_SCAN_TRANSACTIONS];
    const items: ScanTransactionItem[] = [...INITIAL_SCAN_ITEMS];
    for (const session of savedScans) {
      const checkpoint = INITIAL_CHECKPOINTS.find(
        (entry) => entry.conveyorId === session.conveyorId,
      );
      transactions.push({
        id: session.id,
        areaId: session.areaId,
        conveyorId: session.conveyorId,
        operatorName: session.operatorName,
        operatorNik: session.operatorNik,
        startedAt: session.startedAt,
        stoppedAt: session.stoppedAt,
        savedAt: session.savedAt,
        syncedAt: null,
        sourceMode: "Manual",
        checkpointId: checkpoint?.id ?? null,
        totalUniqueTags: session.tags.length,
      });
      for (const tag of session.tags) {
        items.push({
          ...tag,
          id: `${session.id}-${tag.tagId}`,
          transactionId: session.id,
          cartonId: null,
        });
      }
    }
    return deduplicateTransactions(transactions, items);
  }, [savedScans]);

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
    const conveyorCartonCounts = new Map<
      string,
      { totalPassingEvents: number; eventCount: number }
    >();

    for (const conv of INITIAL_CONVEYORS) {
      const convEvents = INITIAL_STATUS_EVENTS.filter((e) => e.conveyorId === conv.id);
      const schedIntervals = getScheduleIntervalsForPeriod(
        INITIAL_SCHEDULES.filter((schedule) => schedule.conveyorId === conv.id),
        periodStartMs,
        periodEndMs,
      );
      const lastValidMs =
        conv.dataSourceStatus === "ONLINE" ? periodEndMs : new Date(conv.lastUpdateAt).getTime();

      const avail = calculateAvailability(
        conv.id,
        schedIntervals,
        convEvents,
        periodStartMs,
        periodEndMs,
        lastValidMs,
      );
      conveyorAvailability.set(conv.id, avail);

      const timeline = buildConveyorTimelineSegments(
        convEvents,
        periodStartMs,
        periodEndMs,
        lastValidMs,
      );

      const lastSeg = timeline[timeline.length - 1];
      conveyorCurrentStatus.set(
        conv.id,
        conv.dataSourceStatus !== "ONLINE" ? "UNKNOWN" : (lastSeg?.status ?? "UNKNOWN"),
      );

      const convCartons = cartonEvents.filter((c) => c.conveyorId === conv.id);
      conveyorCartonCounts.set(
        conv.id,
        calculateCartonCounts(convCartons, periodStartMs, periodEndMs),
      );
    }

    const areaAvailability = new Map<string, AreaAvailabilityResult>();
    for (const area of INITIAL_AREAS) {
      const areaConvs = INITIAL_CONVEYORS.filter((c) => c.areaId === area.id);
      const results = areaConvs
        .map((c) => conveyorAvailability.get(c.id))
        .filter((r): r is AvailabilityResult => Boolean(r));
      areaAvailability.set(area.id, calculateAreaAvailability(area.id, results));
    }

    return {
      conveyorAvailability,
      areaAvailability,
      conveyorCurrentStatus,
      conveyorCartonCounts,
    };
  }, [cartonEvents, periodStartMs, periodEndMs]);

  const recordCartonCount = (input: CartonCountInput) => {
    const conveyor = INITIAL_CONVEYORS.find((entry) => entry.id === input.conveyorId);
    const result = createManualCartonCount(input, conveyor, `manual-${crypto.randomUUID()}`);
    if ("error" in result) return result.error;
    const { event } = result;
    setCartonEvents((previous) => [...previous, event]);
    refreshData();
    return undefined;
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
    areas: INITIAL_AREAS,
    conveyors: INITIAL_CONVEYORS,
    checkpoints: INITIAL_CHECKPOINTS,
    mappings: INITIAL_CARTON_MAPPINGS,
    cartonEvents,
    transactions: dedupedTx.transactions,
    transactionItems: dedupedTx.items,
    ...computed,
    recordCartonCount,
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

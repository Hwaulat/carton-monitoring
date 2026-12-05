import type {
  Area,
  AreaAvailabilityResult,
  AvailabilityResult,
  CartonCountEvent,
  CartonMapping,
  CartonTraceabilityResult,
  CartonTraceEvent,
  Checkpoint,
  ConveyorStatus,
  ConveyorStatusEvent,
  LineStopInterval,
  ScanTransaction,
  ScanTransactionItem,
  ScheduleInterval,
  TimelineSegment,
} from "./types";

const MS_PER_MINUTE = 60_000;

/**
 * Intersects two [start, end] intervals and returns overlap duration in ms.
 */
function overlapMs(aStart: number, aEnd: number, bStart: number, bEnd: number): number {
  const start = Math.max(aStart, bStart);
  const end = Math.min(aEnd, bEnd);
  return Math.max(0, end - start);
}

/**
 * Deduplicates consecutive identical status events and builds clean timeline segments
 * clamped to [periodStartMs, effectiveEndMs]. Any time after effectiveEndMs up to periodEndMs
 * (or gaps before the first known event) is marked UNKNOWN so connection loss is never
 * assumed as ON or OFF.
 */
export function buildConveyorTimelineSegments(
  events: ConveyorStatusEvent[],
  periodStartMs: number,
  periodEndMs: number,
  lastValidDataMs?: number
): TimelineSegment[] {
  if (periodEndMs <= periodStartMs) return [];

  const effectiveEndMs =
    lastValidDataMs !== undefined ? Math.min(periodEndMs, lastValidDataMs) : periodEndMs;

  const sorted = [...events].sort(
    (a, b) => new Date(a.eventTimestamp).getTime() - new Date(b.eventTimestamp).getTime()
  );

  // Deduplicate consecutive identical statuses
  const deduped: Array<{ timeMs: number; status: ConveyorStatus }> = [];
  for (const ev of sorted) {
    const timeMs = new Date(ev.eventTimestamp).getTime();
    const prev = deduped[deduped.length - 1];
    if (prev && prev.status === ev.status) {
      continue;
    }
    deduped.push({ timeMs, status: ev.status });
  }

  const segments: TimelineSegment[] = [];
  let cursor = periodStartMs;

  // Determine status active at periodStartMs from last event <= periodStartMs
  let currentStatus: ConveyorStatus = "UNKNOWN";
  for (const ev of deduped) {
    if (ev.timeMs <= periodStartMs) {
      currentStatus = ev.status;
    } else {
      break;
    }
  }

  for (const ev of deduped) {
    if (ev.timeMs <= periodStartMs) continue;
    if (ev.timeMs >= effectiveEndMs) break;

    if (ev.timeMs > cursor) {
      segments.push({
        startMs: cursor,
        endMs: ev.timeMs,
        status: currentStatus,
      });
      cursor = ev.timeMs;
    }
    currentStatus = ev.status;
  }

  if (effectiveEndMs > cursor) {
    segments.push({
      startMs: cursor,
      endMs: effectiveEndMs,
      status: currentStatus,
    });
    cursor = effectiveEndMs;
  }

  if (periodEndMs > cursor) {
    segments.push({
      startMs: cursor,
      endMs: periodEndMs,
      status: "UNKNOWN",
    });
  }

  return segments;
}

/**
 * Calculates Availability (%) per PRD Section 3.1:
 * - Planned Working Time = sum of schedule intervals inside [periodStartMs, periodEndMs]
 * - Downtime = OFF segments intersected with Planned Working Time
 * - Unknown time = UNKNOWN segments intersected with Planned Working Time
 * - Operating Time = Planned Working Time - Downtime - Unknown (known running time)
 * - Availability (%) = ((Planned - Downtime) / Planned) * 100 when coverage is 100%
 *   or marked provisional if coverage < 100%; N/A (null) if Planned == 0 or coverage == 0.
 */
export function calculateAvailability(
  conveyorId: string,
  scheduleIntervals: ScheduleInterval[],
  statusEvents: ConveyorStatusEvent[],
  periodStartMs: number,
  periodEndMs: number,
  lastValidDataMs?: number
): AvailabilityResult {
  const clampedSchedules = scheduleIntervals
    .map((s) => ({
      startMs: Math.max(s.startMs, periodStartMs),
      endMs: Math.min(s.endMs, periodEndMs),
    }))
    .filter((s) => s.endMs > s.startMs);

  const plannedMs = clampedSchedules.reduce((sum, s) => sum + (s.endMs - s.startMs), 0);
  if (plannedMs <= 0) {
    return {
      conveyorId,
      plannedMinutes: 0,
      downtimeMinutes: 0,
      operatingMinutes: 0,
      unknownMinutes: 0,
      coveragePct: 0,
      availabilityPct: null,
      isProvisional: false,
    };
  }

  const segments = buildConveyorTimelineSegments(
    statusEvents,
    periodStartMs,
    periodEndMs,
    lastValidDataMs
  );

  let downtimeMs = 0;
  let unknownMs = 0;

  for (const seg of segments) {
    if (seg.status !== "OFF" && seg.status !== "UNKNOWN") continue;
    for (const sched of clampedSchedules) {
      const ov = overlapMs(seg.startMs, seg.endMs, sched.startMs, sched.endMs);
      if (seg.status === "OFF") downtimeMs += ov;
      if (seg.status === "UNKNOWN") unknownMs += ov;
    }
  }

  const knownMs = Math.max(0, plannedMs - unknownMs);
  const operatingMs = Math.max(0, knownMs - downtimeMs);

  const plannedMinutes = Math.round((plannedMs / MS_PER_MINUTE) * 100) / 100;
  const downtimeMinutes = Math.round((downtimeMs / MS_PER_MINUTE) * 100) / 100;
  const unknownMinutes = Math.round((unknownMs / MS_PER_MINUTE) * 100) / 100;
  const operatingMinutes = Math.round((operatingMs / MS_PER_MINUTE) * 100) / 100;
  const coveragePct = Math.round((knownMs / plannedMs) * 10000) / 100;

  if (knownMs <= 0) {
    return {
      conveyorId,
      plannedMinutes,
      downtimeMinutes: 0,
      operatingMinutes: 0,
      unknownMinutes,
      coveragePct: 0,
      availabilityPct: null,
      isProvisional: true,
    };
  }

  const isProvisional = coveragePct < 100;
  // When provisional, compute against known planned time or full planned time; PRD states N/A or provisional with coverage warning.
  const availabilityPct = Math.round((operatingMs / knownMs) * 10000) / 100;

  return {
    conveyorId,
    plannedMinutes,
    downtimeMinutes,
    operatingMinutes,
    unknownMinutes,
    coveragePct,
    availabilityPct,
    isProvisional,
  };
}

/**
 * Area Availability weighted by Planned Working Time (PRD Section 3.1).
 */
export function calculateAreaAvailability(
  areaId: string,
  conveyorResults: AvailabilityResult[]
): AreaAvailabilityResult {
  const valid = conveyorResults.filter((r) => r.plannedMinutes > 0);
  if (valid.length === 0) {
    return {
      areaId,
      plannedMinutes: 0,
      downtimeMinutes: 0,
      operatingMinutes: 0,
      coveragePct: 0,
      availabilityPct: null,
      isProvisional: false,
    };
  }

  const plannedMinutes = valid.reduce((s, r) => s + r.plannedMinutes, 0);
  const downtimeMinutes = valid.reduce((s, r) => s + r.downtimeMinutes, 0);
  const operatingMinutes = valid.reduce((s, r) => s + r.operatingMinutes, 0);
  const knownMinutes = valid.reduce((s, r) => s + (r.plannedMinutes - r.unknownMinutes), 0);

  const coveragePct =
    plannedMinutes > 0 ? Math.round((knownMinutes / plannedMinutes) * 10000) / 100 : 0;
  const isProvisional = valid.some((r) => r.isProvisional) || coveragePct < 100;

  const availabilityPct =
    knownMinutes > 0 ? Math.round((operatingMinutes / knownMinutes) * 10000) / 100 : null;

  return {
    areaId,
    plannedMinutes: Math.round(plannedMinutes * 100) / 100,
    downtimeMinutes: Math.round(downtimeMinutes * 100) / 100,
    operatingMinutes: Math.round(operatingMinutes * 100) / 100,
    coveragePct,
    availabilityPct,
    isProvisional,
  };
}

/**
 * Extracts Line Stop (OFF) history intervals, deduplicating repeated identical signals.
 */
export function extractLineStopHistory(
  conveyorId: string,
  events: ConveyorStatusEvent[],
  scheduleIntervals: ScheduleInterval[],
  periodStartMs: number,
  periodEndMs: number,
  lastValidDataMs?: number
): LineStopInterval[] {
  const segments = buildConveyorTimelineSegments(
    events,
    periodStartMs,
    periodEndMs,
    lastValidDataMs
  );

  const stops: LineStopInterval[] = [];
  let idx = 1;

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (seg.status !== "OFF") continue;

    const nextSeg = segments[i + 1];
    const isClosed = Boolean(nextSeg && nextSeg.status === "ON");
    const durationMinutes = Math.round(((seg.endMs - seg.startMs) / MS_PER_MINUTE) * 100) / 100;

    let inScheduleMs = 0;
    for (const sched of scheduleIntervals) {
      inScheduleMs += overlapMs(seg.startMs, seg.endMs, sched.startMs, sched.endMs);
    }

    stops.push({
      id: `${conveyorId}-stop-${idx++}`,
      conveyorId,
      stopAt: new Date(seg.startMs).toISOString(),
      restartAt: isClosed ? new Date(seg.endMs).toISOString() : null,
      durationMinutes,
      status: isClosed ? "Closed" : "Open",
      inScheduleMinutes: Math.round((inScheduleMs / MS_PER_MINUTE) * 100) / 100,
    });
  }

  return stops.sort((a, b) => new Date(b.stopAt).getTime() - new Date(a.stopAt).getTime());
}

/**
 * Validates and sums carton counting events, deduplicating by sourceEventId
 * and handling cumulative counter resets/rollovers cleanly.
 */
export function calculateCartonCounts(
  events: CartonCountEvent[],
  periodStartMs: number,
  periodEndMs: number
): { totalPassingEvents: number; eventCount: number } {
  const seenIds = new Set<string>();
  let totalPassingEvents = 0;
  let eventCount = 0;

  const sorted = [...events].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  for (const ev of sorted) {
    if (seenIds.has(ev.sourceEventId)) continue;
    seenIds.add(ev.sourceEventId);

    const ts = new Date(ev.timestamp).getTime();
    if (ts < periodStartMs || ts > periodEndMs) continue;

    const validIncrement = ev.increment >= 0 ? ev.increment : 0;
    totalPassingEvents += validIncrement;
    eventCount += 1;
  }

  return { totalPassingEvents, eventCount };
}

/**
 * Deduplicates RFID scan transactions by transaction ID and item (transactionId + tagId)
 * per PRD Section 3.2 / US-05.
 */
export function deduplicateTransactions(
  transactions: ScanTransaction[],
  items: ScanTransactionItem[]
): { transactions: ScanTransaction[]; items: ScanTransactionItem[] } {
  const txMap = new Map<string, ScanTransaction>();
  for (const tx of transactions) {
    if (!txMap.has(tx.id)) {
      txMap.set(tx.id, tx);
    }
  }

  const itemKeys = new Set<string>();
  const uniqueItems: ScanTransactionItem[] = [];
  for (const item of items) {
    const key = `${item.transactionId}::${item.tagId}`;
    if (!itemKeys.has(key) && txMap.has(item.transactionId)) {
      itemKeys.add(key);
      uniqueItems.push(item);
    }
  }

  return {
    transactions: Array.from(txMap.values()),
    items: uniqueItems,
  };
}

/**
 * Builds chronological Carton Traceability by Tag ID or Carton ID (PRD US-06).
 * - Uses firstSeenAt if available, otherwise savedAt.
 * - Late-synced data does not overwrite newer eventTime.
 * - If latest scan has no location, lastScannedLocation is "Unknown" (never claims old location as latest);
 *   lastKnownLocation is reported separately with its timestamp.
 */
export function buildCartonTraceability(
  query: string,
  transactions: ScanTransaction[],
  items: ScanTransactionItem[],
  checkpoints: Checkpoint[],
  areas: Area[],
  mappings: CartonMapping[],
  includeDemo = false
): CartonTraceabilityResult | null {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return null;

  const { transactions: uniqueTxs, items: uniqueItems } = deduplicateTransactions(
    transactions,
    items
  );

  const txById = new Map(uniqueTxs.map((t) => [t.id, t]));
  const cpById = new Map(checkpoints.map((c) => [c.id, c]));
  const areaById = new Map(areas.map((a) => [a.id, a]));

  // Resolve matching tagId(s) via Tag ID or Carton ID
  const mappedTags = new Set(
    mappings
      .filter(
        (m) =>
          m.tagId.toLowerCase().includes(normalized) ||
          m.cartonId.toLowerCase().includes(normalized)
      )
      .map((m) => m.tagId)
  );

  const matchingItems = uniqueItems.filter((item) => {
    const tx = txById.get(item.transactionId);
    if (!tx) return false;
    if (!includeDemo && tx.sourceMode === "Demo") return false;
    return (
      item.tagId.toLowerCase().includes(normalized) ||
      (item.cartonId && item.cartonId.toLowerCase().includes(normalized)) ||
      mappedTags.has(item.tagId)
    );
  });

  if (matchingItems.length === 0) return null;

  const primaryTagId = matchingItems[0].tagId;
  const mapping = mappings.find((m) => m.tagId === primaryTagId);

  const history: CartonTraceEvent[] = matchingItems
    .filter((i) => i.tagId === primaryTagId)
    .map((item) => {
      const tx = txById.get(item.transactionId)!;
      const cp = tx.checkpointId ? cpById.get(tx.checkpointId) : undefined;
      const area =
        (tx.areaId ? areaById.get(tx.areaId) : undefined) ??
        (cp?.areaId ? areaById.get(cp.areaId) : undefined);

      const eventTime = item.firstSeenAt ?? tx.savedAt;
      const timeSource: "first_seen_at" | "saved_at" = item.firstSeenAt
        ? "first_seen_at"
        : "saved_at";

      return {
        transactionId: tx.id,
        tagId: item.tagId,
        cartonId: item.cartonId ?? mapping?.cartonId ?? null,
        eventTime,
        timeSource,
        syncedAt: tx.syncedAt,
        operatorNik: tx.operatorNik,
        operatorName: tx.operatorName,
        checkpointId: tx.checkpointId,
        checkpointName: cp?.name ?? "Unknown",
        areaName: area?.name ?? "Unknown",
        sourceMode: tx.sourceMode,
      };
    })
    .sort((a, b) => new Date(b.eventTime).getTime() - new Date(a.eventTime).getTime());

  const latest = history[0];
  const lastScannedLocation =
    latest && latest.checkpointName !== "Unknown"
      ? `${latest.areaName} — ${latest.checkpointName}`
      : "Unknown";

  const latestKnown = history.find((h) => h.checkpointName !== "Unknown");

  return {
    query,
    tagId: primaryTagId,
    cartonId: latest?.cartonId ?? mapping?.cartonId ?? null,
    lastScanTime: latest?.eventTime ?? null,
    lastScannedLocation,
    lastKnownLocation: latestKnown
      ? `${latestKnown.areaName} — ${latestKnown.checkpointName}`
      : null,
    lastKnownLocationTime: latestKnown?.eventTime ?? null,
    lastOperator: latest ? `${latest.operatorName} (${latest.operatorNik})` : null,
    totalScans: history.length,
    history,
  };
}

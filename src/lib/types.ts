export type ConveyorStatus = "ON" | "OFF" | "UNKNOWN";

export type DataSourceStatus = "ONLINE" | "STALE" | "OFFLINE";

export interface Area {
  id: string;
  code: string;
  name: string;
  exitCountingPointId: string | null;
  effectiveFrom: string;
}

export interface Conveyor {
  id: string;
  code: string;
  name: string;
  areaId: string;
  sourceDeviceId: string;
  countingPointId: string | null;
  isAreaExit: boolean;
  sequenceOrder: number;
  dataSourceStatus: DataSourceStatus;
  lastUpdateAt: string;
  effectiveFrom: string;
}

export interface WorkingSchedule {
  id: string;
  conveyorId: string;
  shiftName: string;
  startTime: string; // HH:mm
  endTime: string; // HH:mm (may wrap past midnight if < startTime)
  effectiveFrom: string;
  excludedIntervals?: Array<{ start: string; end: string; reason: string }>;
}

export interface ConveyorStatusEvent {
  id: string;
  conveyorId: string;
  status: ConveyorStatus;
  eventTimestamp: string;
  receivedTimestamp: string;
  sourceEventId: string;
}

export interface CartonSpecification {
  cartonSize: string;
  product: string;
  unitsPerCarton: number;
}

export interface CartonCountEvent extends CartonSpecification {
  id: string;
  countingPointId: string;
  conveyorId: string;
  timestamp: string;
  counterValue: number | null; // cumulative sensor counter, if available
  increment: number; // validated delta
  isReset?: boolean;
  sourceEventId: string;
}

export type CartonCountInput = Pick<
  CartonCountEvent,
  "conveyorId" | "timestamp" | "increment" | "cartonSize" | "product" | "unitsPerCarton"
>;

export interface Checkpoint {
  id: string;
  code: string;
  name: string;
  areaId: string | null;
  conveyorId: string | null;
  effectiveFrom: string;
}

export interface CartonMapping extends Partial<CartonSpecification> {
  tagId: string;
  cartonId: string;
  sku?: string;
  batchNo?: string;
  mappedAt: string;
}

export type ScanSourceMode = "RFID" | "Demo";

export interface ScanTransaction {
  id: string; // unique Transaction / Session ID
  operatorNik: string;
  operatorName: string;
  startedAt: string;
  savedAt: string;
  syncedAt: string;
  sourceMode: ScanSourceMode;
  checkpointId: string | null;
  areaId: string | null;
  totalUniqueTags: number;
}

export interface ScanTransactionItem {
  id: string;
  transactionId: string;
  tagId: string;
  cartonId: string | null;
  firstSeenAt: string | null;
}

export interface ScheduleInterval {
  startMs: number;
  endMs: number;
}

export interface AvailabilityResult {
  conveyorId: string;
  plannedMinutes: number;
  downtimeMinutes: number;
  operatingMinutes: number;
  unknownMinutes: number;
  coveragePct: number;
  availabilityPct: number | null; // null => N/A
  isProvisional: boolean;
}

export interface AreaAvailabilityResult {
  areaId: string;
  plannedMinutes: number;
  downtimeMinutes: number;
  operatingMinutes: number;
  coveragePct: number;
  availabilityPct: number | null;
  isProvisional: boolean;
}

export interface TimelineSegment {
  startMs: number;
  endMs: number;
  status: ConveyorStatus;
}

export interface CartonTraceEvent {
  transactionId: string;
  tagId: string;
  cartonId: string | null;
  eventTime: string;
  syncedAt: string;
  operatorNik: string;
  operatorName: string;
  checkpointId: string | null;
  checkpointName: string;
  areaName: string;
  sourceMode: ScanSourceMode;
}

export interface CartonTraceabilityResult {
  query: string;
  tagId: string;
  cartonId: string | null;
  cartonSize: string | null;
  lastScanTime: string | null;
  lastScannedLocation: string; // "Unknown" if latest scan has no location
  lastOperator: string | null;
  totalScans: number;
  history: CartonTraceEvent[];
}

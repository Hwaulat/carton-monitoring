import type {
  Area,
  CartonCountEvent,
  CartonMapping,
  CartonSpecification,
  CartonTagDetails,
  Checkpoint,
  Conveyor,
  ConveyorStatusEvent,
  ScanTransaction,
  ScanTransactionItem,
  WorkingSchedule,
} from "./types";

// Reference shift window: 2026-12-05 07:00:00 to 2026-12-05 15:00:00 (Shift 1)
// Current simulated observation time: 2026-12-05 11:30:00+07:00
export const DEFAULT_PERIOD_START = "2026-12-05T07:00:00+07:00";
export const DEFAULT_PERIOD_END = "2026-12-05T11:30:00+07:00";
export const LAST_DATA_UPDATE = "2026-12-05T11:30:00+07:00";

export const INITIAL_AREAS: Area[] = [
  {
    id: "area-a",
    code: "AREA-A",
    name: "Area A — Infeed & Sorting",
    exitCountingPointId: "cp-cnt-a2",
    effectiveFrom: "2026-01-01",
  },
  {
    id: "area-b",
    code: "AREA-B",
    name: "Area B — Packing & Sealing",
    exitCountingPointId: "cp-cnt-b3",
    effectiveFrom: "2026-01-01",
  },
  {
    id: "area-c",
    code: "AREA-C",
    name: "Area C — Palletizing & Outbound",
    exitCountingPointId: null, // Unmapped exit to demonstrate PRD US-04 N/A rule
    effectiveFrom: "2026-01-01",
  },
];

export const INITIAL_CONVEYORS: Conveyor[] = [
  {
    id: "conv-a1",
    code: "CV-A01",
    name: "Area A — Infeed Conveyor 01",
    areaId: "area-a",
    sourceDeviceId: "PLC-A-01",
    countingPointId: "cp-cnt-a1",
    isAreaExit: false,
    sequenceOrder: 1,
    dataSourceStatus: "ONLINE",
    lastUpdateAt: "2026-12-05T11:30:00+07:00",
    effectiveFrom: "2026-01-01",
  },
  {
    id: "conv-a2",
    code: "CV-A02",
    name: "Area A — Diverter Exit 02",
    areaId: "area-a",
    sourceDeviceId: "PLC-A-02",
    countingPointId: "cp-cnt-a2",
    isAreaExit: true,
    sequenceOrder: 2,
    dataSourceStatus: "ONLINE",
    lastUpdateAt: "2026-12-05T11:30:00+07:00",
    effectiveFrom: "2026-01-01",
  },
  {
    id: "conv-b1",
    code: "CV-B01",
    name: "Area B — Case Erector Feed",
    areaId: "area-b",
    sourceDeviceId: "PLC-B-01",
    countingPointId: "cp-cnt-b1",
    isAreaExit: false,
    sequenceOrder: 1,
    dataSourceStatus: "ONLINE",
    lastUpdateAt: "2026-12-05T11:30:00+07:00",
    effectiveFrom: "2026-01-01",
  },
  {
    id: "conv-b2",
    code: "CV-B02",
    name: "Area B — Carton Sealer Line",
    areaId: "area-b",
    sourceDeviceId: "PLC-B-02",
    countingPointId: "cp-cnt-b2",
    isAreaExit: false,
    sequenceOrder: 2,
    dataSourceStatus: "ONLINE",
    lastUpdateAt: "2026-12-05T11:30:00+07:00",
    effectiveFrom: "2026-01-01",
  },
  {
    id: "conv-b3",
    code: "CV-B03",
    name: "Area B — Checkweigher Exit",
    areaId: "area-b",
    sourceDeviceId: "PLC-B-03",
    countingPointId: "cp-cnt-b3",
    isAreaExit: true,
    sequenceOrder: 3,
    dataSourceStatus: "ONLINE",
    lastUpdateAt: "2026-12-05T11:30:00+07:00",
    effectiveFrom: "2026-01-01",
  },
  {
    id: "conv-c1",
    code: "CV-C01",
    name: "Area C — Palletizer Infeed",
    areaId: "area-c",
    sourceDeviceId: "PLC-C-01",
    countingPointId: "cp-cnt-c1",
    isAreaExit: false,
    sequenceOrder: 1,
    dataSourceStatus: "ONLINE",
    lastUpdateAt: "2026-12-05T11:30:00+07:00",
    effectiveFrom: "2026-01-01",
  },
  {
    id: "conv-c2",
    code: "CV-C02",
    name: "Area C — Outbound Dock Gate",
    areaId: "area-c",
    sourceDeviceId: "PLC-C-02",
    countingPointId: "cp-cnt-c2",
    isAreaExit: false,
    sequenceOrder: 2,
    dataSourceStatus: "STALE",
    lastUpdateAt: "2026-12-05T10:15:00+07:00", // Stale > 60m to demonstrate Unknown/Stale
    effectiveFrom: "2026-01-01",
  },
];

export const INITIAL_SCHEDULES: WorkingSchedule[] = INITIAL_CONVEYORS.map((c) => ({
  id: `sched-${c.id}`,
  conveyorId: c.id,
  shiftName: "Shift 1 (07:00 - 15:00)",
  startTime: "07:00",
  endTime: "15:00",
  effectiveFrom: "2026-01-01",
}));

export const INITIAL_STATUS_EVENTS: ConveyorStatusEvent[] = [
  // CV-A01: Running with one 22-min stop
  {
    id: "ev-a1-1",
    conveyorId: "conv-a1",
    status: "ON",
    eventTimestamp: "2026-12-05T07:00:00+07:00",
    receivedTimestamp: "2026-12-05T07:00:01+07:00",
    sourceEventId: "PLC-A-01-001",
  },
  {
    id: "ev-a1-2",
    conveyorId: "conv-a1",
    status: "OFF",
    eventTimestamp: "2026-12-05T08:40:00+07:00",
    receivedTimestamp: "2026-12-05T08:40:02+07:00",
    sourceEventId: "PLC-A-01-002",
  },
  // Duplicate OFF signal (must be ignored by engine)
  {
    id: "ev-a1-2b",
    conveyorId: "conv-a1",
    status: "OFF",
    eventTimestamp: "2026-12-05T08:45:00+07:00",
    receivedTimestamp: "2026-12-05T08:45:01+07:00",
    sourceEventId: "PLC-A-01-002B",
  },
  {
    id: "ev-a1-3",
    conveyorId: "conv-a1",
    status: "ON",
    eventTimestamp: "2026-12-05T09:02:00+07:00",
    receivedTimestamp: "2026-12-05T09:02:01+07:00",
    sourceEventId: "PLC-A-01-003",
  },

  // CV-A02: 100% ON
  {
    id: "ev-a2-1",
    conveyorId: "conv-a2",
    status: "ON",
    eventTimestamp: "2026-12-05T07:00:00+07:00",
    receivedTimestamp: "2026-12-05T07:00:01+07:00",
    sourceEventId: "PLC-A-02-001",
  },

  // CV-B01: Two stops (18 min + 15 min)
  {
    id: "ev-b1-1",
    conveyorId: "conv-b1",
    status: "ON",
    eventTimestamp: "2026-12-05T07:00:00+07:00",
    receivedTimestamp: "2026-12-05T07:00:01+07:00",
    sourceEventId: "PLC-B-01-001",
  },
  {
    id: "ev-b1-2",
    conveyorId: "conv-b1",
    status: "OFF",
    eventTimestamp: "2026-12-05T07:50:00+07:00",
    receivedTimestamp: "2026-12-05T07:50:02+07:00",
    sourceEventId: "PLC-B-01-002",
  },
  {
    id: "ev-b1-3",
    conveyorId: "conv-b1",
    status: "ON",
    eventTimestamp: "2026-12-05T08:08:00+07:00",
    receivedTimestamp: "2026-12-05T08:08:01+07:00",
    sourceEventId: "PLC-B-01-003",
  },
  {
    id: "ev-b1-4",
    conveyorId: "conv-b1",
    status: "OFF",
    eventTimestamp: "2026-12-05T10:15:00+07:00",
    receivedTimestamp: "2026-12-05T10:15:01+07:00",
    sourceEventId: "PLC-B-01-004",
  },
  {
    id: "ev-b1-5",
    conveyorId: "conv-b1",
    status: "ON",
    eventTimestamp: "2026-12-05T10:30:00+07:00",
    receivedTimestamp: "2026-12-05T10:30:01+07:00",
    sourceEventId: "PLC-B-01-005",
  },

  // CV-B02: Currently OFF (Open line stop since 11:10)
  {
    id: "ev-b2-1",
    conveyorId: "conv-b2",
    status: "ON",
    eventTimestamp: "2026-12-05T07:00:00+07:00",
    receivedTimestamp: "2026-12-05T07:00:01+07:00",
    sourceEventId: "PLC-B-02-001",
  },
  {
    id: "ev-b2-2",
    conveyorId: "conv-b2",
    status: "OFF",
    eventTimestamp: "2026-12-05T11:10:00+07:00",
    receivedTimestamp: "2026-12-05T11:10:01+07:00",
    sourceEventId: "PLC-B-02-002",
  },

  // CV-B03: Short 12 min stop
  {
    id: "ev-b3-1",
    conveyorId: "conv-b3",
    status: "ON",
    eventTimestamp: "2026-12-05T07:00:00+07:00",
    receivedTimestamp: "2026-12-05T07:00:01+07:00",
    sourceEventId: "PLC-B-03-001",
  },
  {
    id: "ev-b3-2",
    conveyorId: "conv-b3",
    status: "OFF",
    eventTimestamp: "2026-12-05T09:20:00+07:00",
    receivedTimestamp: "2026-12-05T09:20:01+07:00",
    sourceEventId: "PLC-B-03-002",
  },
  {
    id: "ev-b3-3",
    conveyorId: "conv-b3",
    status: "ON",
    eventTimestamp: "2026-12-05T09:32:00+07:00",
    receivedTimestamp: "2026-12-05T09:32:01+07:00",
    sourceEventId: "PLC-B-03-003",
  },

  // CV-C01: Running with 25-min stop
  {
    id: "ev-c1-1",
    conveyorId: "conv-c1",
    status: "ON",
    eventTimestamp: "2026-12-05T07:00:00+07:00",
    receivedTimestamp: "2026-12-05T07:00:01+07:00",
    sourceEventId: "PLC-C-01-001",
  },
  {
    id: "ev-c1-2",
    conveyorId: "conv-c1",
    status: "OFF",
    eventTimestamp: "2026-12-05T08:00:00+07:00",
    receivedTimestamp: "2026-12-05T08:00:01+07:00",
    sourceEventId: "PLC-C-01-002",
  },
  {
    id: "ev-c1-3",
    conveyorId: "conv-c1",
    status: "ON",
    eventTimestamp: "2026-12-05T08:25:00+07:00",
    receivedTimestamp: "2026-12-05T08:25:01+07:00",
    sourceEventId: "PLC-C-01-003",
  },

  // CV-C02: Running until 10:15, then STALE / connection lost (Unknown after 10:15)
  {
    id: "ev-c2-1",
    conveyorId: "conv-c2",
    status: "ON",
    eventTimestamp: "2026-12-05T07:00:00+07:00",
    receivedTimestamp: "2026-12-05T07:00:01+07:00",
    sourceEventId: "PLC-C-02-001",
  },
  {
    id: "ev-c2-2",
    conveyorId: "conv-c2",
    status: "OFF",
    eventTimestamp: "2026-12-05T09:10:00+07:00",
    receivedTimestamp: "2026-12-05T09:10:01+07:00",
    sourceEventId: "PLC-C-02-002",
  },
  {
    id: "ev-c2-3",
    conveyorId: "conv-c2",
    status: "ON",
    eventTimestamp: "2026-12-05T09:30:00+07:00",
    receivedTimestamp: "2026-12-05T09:30:01+07:00",
    sourceEventId: "PLC-C-02-003",
  },
];

const demoCartons = {
  msg250g: { cartonSize: "360 × 240 × 160 mm", product: "SKU-MSG-250G", unitsPerCarton: 24 },
  spicy500g: { cartonSize: "400 × 265 × 190 mm", product: "SKU-SPICY-500G", unitsPerCarton: 12 },
  chicken500g: { cartonSize: "400 × 265 × 190 mm", product: "SKU-CHICK-500G", unitsPerCarton: 12 },
  beef1kg: { cartonSize: "450 × 300 × 220 mm", product: "SKU-BEEF-1KG", unitsPerCarton: 10 },
} satisfies Record<string, CartonSpecification>;

// Hourly counts for batches of cartons with the same size and product.
// prettier-ignore
export const INITIAL_CARTON_EVENTS: CartonCountEvent[] = [
  // Area A (CV-A01 -> CV-A02 exit)
  { id: "cnt-1", countingPointId: "cp-cnt-a1", conveyorId: "conv-a1", timestamp: "2026-12-05T07:45:00+07:00", counterValue: 320, increment: 320, sourceEventId: "CNT-A1-07", ...demoCartons.msg250g },
  { id: "cnt-2", countingPointId: "cp-cnt-a1", conveyorId: "conv-a1", timestamp: "2026-12-05T08:45:00+07:00", counterValue: 590, increment: 270, sourceEventId: "CNT-A1-08", ...demoCartons.msg250g },
  { id: "cnt-3", countingPointId: "cp-cnt-a1", conveyorId: "conv-a1", timestamp: "2026-12-05T09:45:00+07:00", counterValue: 940, increment: 350, sourceEventId: "CNT-A1-09", ...demoCartons.msg250g },
  { id: "cnt-4", countingPointId: "cp-cnt-a1", conveyorId: "conv-a1", timestamp: "2026-12-05T10:45:00+07:00", counterValue: 1290, increment: 350, sourceEventId: "CNT-A1-10", ...demoCartons.msg250g },
  { id: "cnt-5", countingPointId: "cp-cnt-a1", conveyorId: "conv-a1", timestamp: "2026-12-05T11:25:00+07:00", counterValue: 1470, increment: 180, sourceEventId: "CNT-A1-11", ...demoCartons.msg250g },

  { id: "cnt-6", countingPointId: "cp-cnt-a2", conveyorId: "conv-a2", timestamp: "2026-12-05T07:45:00+07:00", counterValue: 318, increment: 318, sourceEventId: "CNT-A2-07", ...demoCartons.msg250g },
  { id: "cnt-7", countingPointId: "cp-cnt-a2", conveyorId: "conv-a2", timestamp: "2026-12-05T08:45:00+07:00", counterValue: 586, increment: 268, sourceEventId: "CNT-A2-08", ...demoCartons.msg250g },
  { id: "cnt-8", countingPointId: "cp-cnt-a2", conveyorId: "conv-a2", timestamp: "2026-12-05T09:45:00+07:00", counterValue: 932, increment: 346, sourceEventId: "CNT-A2-09", ...demoCartons.msg250g },
  { id: "cnt-9", countingPointId: "cp-cnt-a2", conveyorId: "conv-a2", timestamp: "2026-12-05T10:45:00+07:00", counterValue: 1280, increment: 348, sourceEventId: "CNT-A2-10", ...demoCartons.msg250g },
  { id: "cnt-10", countingPointId: "cp-cnt-a2", conveyorId: "conv-a2", timestamp: "2026-12-05T11:25:00+07:00", counterValue: 1458, increment: 178, sourceEventId: "CNT-A2-11", ...demoCartons.msg250g },

  // Area B (CV-B01 -> CV-B02 -> CV-B03 exit)
  { id: "cnt-11", countingPointId: "cp-cnt-b1", conveyorId: "conv-b1", timestamp: "2026-12-05T07:45:00+07:00", counterValue: 280, increment: 280, sourceEventId: "CNT-B1-07", ...demoCartons.spicy500g },
  { id: "cnt-12", countingPointId: "cp-cnt-b1", conveyorId: "conv-b1", timestamp: "2026-12-05T08:45:00+07:00", counterValue: 570, increment: 290, sourceEventId: "CNT-B1-08", ...demoCartons.spicy500g },
  { id: "cnt-13", countingPointId: "cp-cnt-b1", conveyorId: "conv-b1", timestamp: "2026-12-05T09:45:00+07:00", counterValue: 880, increment: 310, sourceEventId: "CNT-B1-09", ...demoCartons.spicy500g },
  { id: "cnt-14", countingPointId: "cp-cnt-b1", conveyorId: "conv-b1", timestamp: "2026-12-05T10:45:00+07:00", counterValue: 1140, increment: 260, sourceEventId: "CNT-B1-10", ...demoCartons.spicy500g },
  { id: "cnt-15", countingPointId: "cp-cnt-b1", conveyorId: "conv-b1", timestamp: "2026-12-05T11:25:00+07:00", counterValue: 1295, increment: 155, sourceEventId: "CNT-B1-11", ...demoCartons.spicy500g },

  { id: "cnt-16", countingPointId: "cp-cnt-b2", conveyorId: "conv-b2", timestamp: "2026-12-05T07:45:00+07:00", counterValue: 278, increment: 278, sourceEventId: "CNT-B2-07", ...demoCartons.spicy500g },
  { id: "cnt-17", countingPointId: "cp-cnt-b2", conveyorId: "conv-b2", timestamp: "2026-12-05T08:45:00+07:00", counterValue: 565, increment: 287, sourceEventId: "CNT-B2-08", ...demoCartons.spicy500g },
  { id: "cnt-18", countingPointId: "cp-cnt-b2", conveyorId: "conv-b2", timestamp: "2026-12-05T09:45:00+07:00", counterValue: 874, increment: 309, sourceEventId: "CNT-B2-09", ...demoCartons.spicy500g },
  { id: "cnt-19", countingPointId: "cp-cnt-b2", conveyorId: "conv-b2", timestamp: "2026-12-05T10:45:00+07:00", counterValue: 1132, increment: 258, sourceEventId: "CNT-B2-10", ...demoCartons.spicy500g },
  { id: "cnt-20", countingPointId: "cp-cnt-b2", conveyorId: "conv-b2", timestamp: "2026-12-05T11:25:00+07:00", counterValue: 1205, increment: 73, sourceEventId: "CNT-B2-11", ...demoCartons.spicy500g },

  { id: "cnt-21", countingPointId: "cp-cnt-b3", conveyorId: "conv-b3", timestamp: "2026-12-05T07:45:00+07:00", counterValue: 275, increment: 275, sourceEventId: "CNT-B3-07", ...demoCartons.spicy500g },
  { id: "cnt-22", countingPointId: "cp-cnt-b3", conveyorId: "conv-b3", timestamp: "2026-12-05T08:45:00+07:00", counterValue: 561, increment: 286, sourceEventId: "CNT-B3-08", ...demoCartons.spicy500g },
  { id: "cnt-23", countingPointId: "cp-cnt-b3", conveyorId: "conv-b3", timestamp: "2026-12-05T09:45:00+07:00", counterValue: 868, increment: 307, sourceEventId: "CNT-B3-09", ...demoCartons.spicy500g },
  { id: "cnt-24", countingPointId: "cp-cnt-b3", conveyorId: "conv-b3", timestamp: "2026-12-05T10:45:00+07:00", counterValue: 1126, increment: 258, sourceEventId: "CNT-B3-10", ...demoCartons.spicy500g },
  { id: "cnt-25", countingPointId: "cp-cnt-b3", conveyorId: "conv-b3", timestamp: "2026-12-05T11:25:00+07:00", counterValue: 1198, increment: 72, sourceEventId: "CNT-B3-11", ...demoCartons.spicy500g },

  // Area C (CV-C01, CV-C02 partial before stale)
  { id: "cnt-26", countingPointId: "cp-cnt-c1", conveyorId: "conv-c1", timestamp: "2026-12-05T07:45:00+07:00", counterValue: 240, increment: 240, sourceEventId: "CNT-C1-07", ...demoCartons.beef1kg },
  { id: "cnt-27", countingPointId: "cp-cnt-c1", conveyorId: "conv-c1", timestamp: "2026-12-05T08:45:00+07:00", counterValue: 470, increment: 230, sourceEventId: "CNT-C1-08", ...demoCartons.beef1kg },
  { id: "cnt-28", countingPointId: "cp-cnt-c1", conveyorId: "conv-c1", timestamp: "2026-12-05T09:45:00+07:00", counterValue: 745, increment: 275, sourceEventId: "CNT-C1-09", ...demoCartons.beef1kg },
  { id: "cnt-29", countingPointId: "cp-cnt-c1", conveyorId: "conv-c1", timestamp: "2026-12-05T10:45:00+07:00", counterValue: 1010, increment: 265, sourceEventId: "CNT-C1-10", ...demoCartons.beef1kg },
  { id: "cnt-30", countingPointId: "cp-cnt-c1", conveyorId: "conv-c1", timestamp: "2026-12-05T11:25:00+07:00", counterValue: 1135, increment: 125, sourceEventId: "CNT-C1-11", ...demoCartons.beef1kg },
];

// prettier-ignore
export const INITIAL_CHECKPOINTS: Checkpoint[] = [
  { id: "chk-01", code: "CHK-INFEED", name: "Infeed Staging Gate", areaId: "area-a", conveyorId: "conv-a1", effectiveFrom: "2026-01-01" },
  { id: "chk-02", code: "CHK-PACK", name: "Packing Verification", areaId: "area-b", conveyorId: "conv-b3", effectiveFrom: "2026-01-01" },
  { id: "chk-03", code: "CHK-PALLET", name: "Palletizing Bay 01", areaId: "area-c", conveyorId: "conv-c1", effectiveFrom: "2026-01-01" },
  { id: "chk-04", code: "CHK-DOCK", name: "Outbound Dock Gate", areaId: "area-c", conveyorId: "conv-c2", effectiveFrom: "2026-01-01" },
];

// prettier-ignore
export const INITIAL_CARTON_MAPPINGS: CartonMapping[] = [
  { tagId: "E280117000000201A10001", cartonId: "CTN-2026-000101", ...demoCartons.msg250g, batchNo: "B05E100067", mappedAt: "2026-12-05T07:10:00+07:00" },
  { tagId: "E280117000000201A10002", cartonId: "CTN-2026-000102", ...demoCartons.msg250g, batchNo: "B05E100067", mappedAt: "2026-12-05T07:10:00+07:00" },
  { tagId: "E280117000000201A10003", cartonId: "CTN-2026-000103", ...demoCartons.spicy500g, batchNo: "B05E100066", mappedAt: "2026-12-05T07:15:00+07:00" },
  { tagId: "E280117000000201A10004", cartonId: "CTN-2026-000104", ...demoCartons.chicken500g, batchNo: "B05E100053", mappedAt: "2026-12-05T07:20:00+07:00" },
  { tagId: "E280117000000201A10005", cartonId: "CTN-2026-000105", ...demoCartons.beef1kg, batchNo: "B05E100052", mappedAt: "2026-12-05T08:05:00+07:00" },
  { tagId: "E280117000000201A10006", cartonId: "CTN-2026-000106", ...demoCartons.beef1kg, batchNo: "B05E100052", mappedAt: "2026-12-05T08:05:00+07:00" },
  { tagId: "E280DEMO000000000001", cartonId: "CTN-DEMO-001", ...demoCartons.msg250g, mappedAt: "2026-12-05T11:00:00+07:00" },
  { tagId: "E280DEMO000000000002", cartonId: "CTN-DEMO-002", ...demoCartons.spicy500g, mappedAt: "2026-12-05T11:00:00+07:00" },
];

const demoWaterCarton = {
  product: "Air Mineral 600 ml",
  materialNumber: "DEMO-MAT-001",
  description: "Karton air mineral 600 ml",
  skuNumber: "DEMO-SKU-600",
  recipientName: "Demo Warehouse",
  lotNumber: "DEMO-LOT-01",
  vendorBatch: "DEMO-BATCH-01",
  quantityUsed: 24,
  quantityScanned: 1,
  productionLine: "Line 01",
  cartonSize: "360 × 240 × 160 mm",
} satisfies CartonTagDetails;

export const INITIAL_SCAN_TRANSACTIONS: ScanTransaction[] = [
  {
    id: "CC-DEMO-001",
    operatorNik: "",
    operatorName: "Demo Operator",
    startedAt: "2026-12-05T09:00:00+07:00",
    stoppedAt: "2026-12-05T09:02:00+07:00",
    savedAt: "2026-12-05T09:03:00+07:00",
    syncedAt: null,
    sourceMode: "Manual",
    checkpointId: "chk-01",
    areaId: "area-a",
    conveyorId: "conv-a1",
    totalUniqueTags: 2,
  },
  {
    id: "TX-20261205-001",
    operatorNik: "NIK-10421",
    operatorName: "Budi Santoso",
    startedAt: "2026-12-05T07:20:00+07:00",
    savedAt: "2026-12-05T07:22:15+07:00",
    syncedAt: "2026-12-05T07:22:20+07:00",
    sourceMode: "RFID",
    checkpointId: "chk-01",
    areaId: "area-a",
    totalUniqueTags: 4,
  },
  {
    id: "TX-20261205-002",
    operatorNik: "NIK-10884",
    operatorName: "Siti Rahma",
    startedAt: "2026-12-05T08:30:00+07:00",
    savedAt: "2026-12-05T08:33:10+07:00",
    syncedAt: "2026-12-05T08:33:14+07:00",
    sourceMode: "RFID",
    checkpointId: "chk-02",
    areaId: "area-b",
    totalUniqueTags: 4,
  },
  {
    id: "TX-20261205-003",
    operatorNik: "NIK-10219",
    operatorName: "Agus Pratama",
    startedAt: "2026-12-05T09:45:00+07:00",
    savedAt: "2026-12-05T09:48:00+07:00",
    syncedAt: "2026-12-05T09:48:05+07:00",
    sourceMode: "RFID",
    checkpointId: "chk-03",
    areaId: "area-c",
    totalUniqueTags: 3,
  },
  {
    id: "TX-20261205-004",
    operatorNik: "NIK-10421",
    operatorName: "Budi Santoso",
    startedAt: "2026-12-05T10:50:00+07:00",
    savedAt: "2026-12-05T10:52:40+07:00",
    syncedAt: "2026-12-05T10:52:45+07:00",
    sourceMode: "RFID",
    checkpointId: null, // Scan without checkpoint -> Unknown location (PRD US-06)
    areaId: null,
    totalUniqueTags: 2,
  },
  {
    id: "TX-20261205-DEMO-01",
    operatorNik: "NIK-99999",
    operatorName: "Demo Operator",
    startedAt: "2026-12-05T11:05:00+07:00",
    savedAt: "2026-12-05T11:06:00+07:00",
    syncedAt: "2026-12-05T11:06:02+07:00",
    sourceMode: "Demo",
    checkpointId: "chk-01",
    areaId: "area-a",
    totalUniqueTags: 2,
  },
];

// prettier-ignore
export const INITIAL_SCAN_ITEMS: ScanTransactionItem[] = [
  { id: "cc-demo-1", transactionId: "CC-DEMO-001", tagId: "TAG001", cartonId: null, firstSeenAt: "2026-12-05T09:00:30+07:00", details: demoWaterCarton },
  { id: "cc-demo-2", transactionId: "CC-DEMO-001", tagId: "TAG002", cartonId: null, firstSeenAt: "2026-12-05T09:01:00+07:00", details: demoWaterCarton },

  // TX-001 (Infeed)
  { id: "si-1", transactionId: "TX-20261205-001", tagId: "E280117000000201A10001", cartonId: "CTN-2026-000101", firstSeenAt: "2026-12-05T07:20:11+07:00" },
  { id: "si-2", transactionId: "TX-20261205-001", tagId: "E280117000000201A10002", cartonId: "CTN-2026-000102", firstSeenAt: "2026-12-05T07:20:14+07:00" },
  { id: "si-3", transactionId: "TX-20261205-001", tagId: "E280117000000201A10003", cartonId: "CTN-2026-000103", firstSeenAt: "2026-12-05T07:21:02+07:00" },
  { id: "si-4", transactionId: "TX-20261205-001", tagId: "E280117000000201A10004", cartonId: "CTN-2026-000104", firstSeenAt: "2026-12-05T07:21:45+07:00" },

  // TX-002 (Packing Verification)
  { id: "si-5", transactionId: "TX-20261205-002", tagId: "E280117000000201A10001", cartonId: "CTN-2026-000101", firstSeenAt: "2026-12-05T08:30:22+07:00" },
  { id: "si-6", transactionId: "TX-20261205-002", tagId: "E280117000000201A10002", cartonId: "CTN-2026-000102", firstSeenAt: "2026-12-05T08:30:40+07:00" },
  { id: "si-7", transactionId: "TX-20261205-002", tagId: "E280117000000201A10005", cartonId: "CTN-2026-000105", firstSeenAt: "2026-12-05T08:31:15+07:00" },
  { id: "si-8", transactionId: "TX-20261205-002", tagId: "E280117000000201A10006", cartonId: "CTN-2026-000106", firstSeenAt: "2026-12-05T08:32:05+07:00" },

  // TX-003 (Palletizing Bay 01)
  { id: "si-9", transactionId: "TX-20261205-003", tagId: "E280117000000201A10001", cartonId: "CTN-2026-000101", firstSeenAt: "2026-12-05T09:45:18+07:00" },
  { id: "si-10", transactionId: "TX-20261205-003", tagId: "E280117000000201A10005", cartonId: "CTN-2026-000105", firstSeenAt: "2026-12-05T09:46:12+07:00" },
  { id: "si-11", transactionId: "TX-20261205-003", tagId: "E280117000000201A10007", cartonId: null, firstSeenAt: null }, // Unmapped carton, no first_seen_at

  // TX-004 (Scan without location)
  { id: "si-12", transactionId: "TX-20261205-004", tagId: "E280117000000201A10002", cartonId: "CTN-2026-000102", firstSeenAt: "2026-12-05T10:51:04+07:00" },
  { id: "si-13", transactionId: "TX-20261205-004", tagId: "E280117000000201A10006", cartonId: "CTN-2026-000106", firstSeenAt: "2026-12-05T10:51:55+07:00" },

  // TX-DEMO-01
  { id: "si-14", transactionId: "TX-20261205-DEMO-01", tagId: "E280DEMO000000000001", cartonId: "CTN-DEMO-001", firstSeenAt: "2026-12-05T11:05:10+07:00" },
  { id: "si-15", transactionId: "TX-20261205-DEMO-01", tagId: "E280DEMO000000000002", cartonId: "CTN-DEMO-002", firstSeenAt: "2026-12-05T11:05:25+07:00" },
];

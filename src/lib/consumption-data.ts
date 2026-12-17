import { z } from "zod";

export const demoDate = "2026-12-17";
export const wmsDemoDate = "2026-12-16";

export const masterSections = [
  "sku",
  "groups",
  "capacity",
  "robots",
  "alarms",
  "rejectReasons",
  "recipients",
] as const;
export type MasterSection = (typeof masterSections)[number];
export const masterEntrySchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  groupId: z.string().optional(),
  materialId: z.string().optional(),
  pieces: z.number().optional(),
  standardKg: z.number().optional(),
  line: z.string().optional(),
  skuId: z.string().optional(),
  speed: z.number().optional(),
  lanes: z.number().optional(),
  efficiency: z.number().optional(),
  target: z.number().optional(),
  area: z.string().optional(),
  lines: z.string().optional(),
  topic: z.string().optional(),
  runningHours: z.number().optional(),
  hoursPerDay: z.number().optional(),
});
export type MasterEntry = z.infer<typeof masterEntrySchema>;
export type MasterData = Record<MasterSection, MasterEntry[]>;

export const initialMaster: MasterData = {
  sku: [
    {
      id: "2000110231",
      label: "TIS 23 C",
      groupId: "SACHET",
      materialId: "1000231440",
      pieces: 60,
      standardKg: 3.548,
    },
    {
      id: "2000110254",
      label: "TIB 1L",
      groupId: "REFILL",
      materialId: "1000231457",
      pieces: 12,
      standardKg: 7.557,
    },
    {
      id: "2000110262",
      label: "MSK 11 G",
      groupId: "SACHET",
      materialId: "1000231462",
      pieces: 120,
      standardKg: 5.185,
    },
    {
      id: "2000110273",
      label: "MSK 250 G",
      groupId: "REFILL",
      materialId: "1000231475",
      pieces: 48,
      standardKg: 14.26,
    },
  ],
  groups: [
    { id: "SACHET", label: "Masako sachet" },
    { id: "REFILL", label: "Masako refill" },
  ],
  capacity: [
    {
      id: "CAP-L8",
      label: "L8 · TIS 23 C",
      line: "L8",
      skuId: "2000110231",
      speed: 120,
      lanes: 2,
      efficiency: 92,
      target: 1150,
    },
    {
      id: "CAP-L9",
      label: "L9 · TIS 23 C",
      line: "L9",
      skuId: "2000110231",
      speed: 120,
      lanes: 2,
      efficiency: 92,
      target: 1150,
    },
    {
      id: "CAP-L10",
      label: "L10 · TIB 1L",
      line: "L10",
      skuId: "2000110254",
      speed: 40,
      lanes: 1,
      efficiency: 95,
      target: 1200,
    },
    {
      id: "CAP-L11",
      label: "L11 · TIS 23 C",
      line: "L11",
      skuId: "2000110231",
      speed: 120,
      lanes: 2,
      efficiency: 92,
      target: 1150,
    },
    {
      id: "CAP-L12",
      label: "L12 · MSK 11 G",
      line: "L12",
      skuId: "2000110262",
      speed: 80,
      lanes: 2,
      efficiency: 95,
      target: 1200,
    },
    {
      id: "CAP-L13",
      label: "L13 · MSK 250 G",
      line: "L13",
      skuId: "2000110273",
      speed: 32,
      lanes: 1,
      efficiency: 95,
      target: 1200,
    },
  ],
  robots: [
    {
      id: "RB1",
      label: "Robot 1",
      area: "Masako",
      lines: "L8, L9, L10",
      topic: "masako/rb1",
      runningHours: 1482,
      hoursPerDay: 16,
    },
    {
      id: "RB2",
      label: "Robot 2",
      area: "Masako",
      lines: "L11, L12",
      topic: "masako/rb2",
      runningHours: 1910,
      hoursPerDay: 16,
    },
    {
      id: "RB3",
      label: "Robot 3",
      area: "Masako",
      lines: "L13",
      topic: "masako/rb3",
      runningHours: 2012,
      hoursPerDay: 12,
    },
    {
      id: "RB4",
      label: "Robot 4",
      area: "Masako",
      lines: "L14",
      topic: "masako/rb4",
      runningHours: 820,
      hoursPerDay: 12,
    },
  ],
  alarms: [
    { id: "E-214", label: "Vacuum gripper low" },
    { id: "E-102", label: "Pallet sensor timeout" },
    { id: "E-330", label: "Layer pattern error" },
    { id: "E-118", label: "Guard door open" },
  ],
  rejectReasons: [
    { id: "DENT", label: "Carton penyok" },
    { id: "WET", label: "Carton basah" },
    { id: "SEAL", label: "Segel tidak rapat" },
    { id: "OTHER", label: "Lainnya" },
  ],
  recipients: [
    { id: "GI-MSK-01", label: "Gudang Masako" },
    { id: "GI-MSK-02", label: "Palletizing Masako" },
  ],
};

export interface Lot {
  id: string;
  palletId: string;
  date: string;
  shift: string;
  area: string;
  line: string;
  robotId: string;
  skuId: string;
  materialId: string;
  description: string;
  supplier: string;
  manufacturer: string;
  vendorBatch: string;
  packQty: number;
  recipientId: string;
  scannedAt: string;
  operator: string;
  manufacturedOn: string;
  expiresOn: string;
  closed?: boolean;
}

export const lots: Lot[] = [
  {
    id: "LT-2412-0457",
    palletId: "PLT-000231",
    line: "L8",
    robotId: "RB1",
    skuId: "2000110231",
    materialId: "1000231440",
    description: "Carton TIS 23 C",
    supplier: "Supplier A",
    manufacturer: "Manufacturer A",
    vendorBatch: "BV-88221",
    packQty: 1200,
    recipientId: "GI-MSK-01",
    scannedAt: "2026-12-17T06:02:00+07:00",
    operator: "Operator 01 · Scanner 1",
    date: demoDate,
    shift: "Shift 2",
    area: "Masako",
    manufacturedOn: "2026-12-02",
    expiresOn: "2027-12-02",
  },
  {
    id: "LT-2412-0458",
    palletId: "PLT-000232",
    line: "L9",
    robotId: "RB1",
    skuId: "2000110231",
    materialId: "1000231440",
    description: "Carton TIS 23 C",
    supplier: "Supplier A",
    manufacturer: "Manufacturer A",
    vendorBatch: "BV-88221",
    packQty: 1200,
    recipientId: "GI-MSK-01",
    scannedAt: "2026-12-17T06:05:00+07:00",
    operator: "Operator 01 · Scanner 1",
    date: demoDate,
    shift: "Shift 2",
    area: "Masako",
    manufacturedOn: "2026-12-02",
    expiresOn: "2027-12-02",
  },
  {
    id: "LT-2412-0431",
    palletId: "PLT-000219",
    line: "L10",
    robotId: "RB1",
    skuId: "2000110254",
    materialId: "1000231457",
    description: "Carton TIB 1L 12x",
    supplier: "Supplier B",
    manufacturer: "Manufacturer B",
    vendorBatch: "BV-88213",
    packQty: 1200,
    recipientId: "GI-MSK-02",
    scannedAt: "2026-12-17T08:41:00+07:00",
    operator: "Operator 03 · Scanner 2",
    date: demoDate,
    shift: "Shift 2",
    area: "Masako",
    manufacturedOn: "2026-12-02",
    expiresOn: "2027-12-02",
  },
  {
    id: "LT-2412-0460",
    palletId: "PLT-000236",
    line: "L11",
    robotId: "RB2",
    skuId: "2000110231",
    materialId: "1000231440",
    description: "Carton TIS 23 C",
    supplier: "Supplier A",
    manufacturer: "Manufacturer A",
    vendorBatch: "BV-88222",
    packQty: 1200,
    recipientId: "GI-MSK-01",
    scannedAt: "2026-12-17T06:21:00+07:00",
    operator: "Operator 02 · Scanner 3",
    date: demoDate,
    shift: "Shift 2",
    area: "Masako",
    manufacturedOn: "2026-12-03",
    expiresOn: "2027-12-03",
  },
  {
    id: "LT-2412-0442",
    palletId: "PLT-000224",
    line: "L12",
    robotId: "RB2",
    skuId: "2000110262",
    materialId: "1000231462",
    description: "Carton MSK 11 G",
    supplier: "Supplier C",
    manufacturer: "Manufacturer C",
    vendorBatch: "BV-88217",
    packQty: 1200,
    recipientId: "GI-MSK-02",
    scannedAt: "2026-12-17T06:11:00+07:00",
    operator: "Operator 02 · Scanner 3",
    date: demoDate,
    shift: "Shift 2",
    area: "Masako",
    manufacturedOn: "2026-12-03",
    expiresOn: "2027-12-03",
    closed: true,
  },
  {
    id: "LT-2412-0461",
    palletId: "PLT-000237",
    line: "L13",
    robotId: "RB3",
    skuId: "2000110273",
    materialId: "1000231475",
    description: "Carton MSK 250 G",
    supplier: "Supplier C",
    manufacturer: "Manufacturer C",
    vendorBatch: "BV-88223",
    packQty: 1200,
    recipientId: "GI-MSK-02",
    scannedAt: "2026-12-17T07:01:00+07:00",
    operator: "Operator 03 · Scanner 2",
    date: demoDate,
    shift: "Shift 2",
    area: "Masako",
    manufacturedOn: "2026-12-03",
    expiresOn: "2027-12-03",
  },
];

export interface Usage {
  id: string;
  lotId: string;
  date: string;
  shift: string;
  time: string;
  interval: string;
  quantity: number;
  counter: number;
}

const hourBuckets: Record<string, Array<[string, number]>> = {
  "LT-2412-0457": [
    ["06:00", 552],
    ["07:00", 552],
  ],
  "LT-2412-0458": [
    ["06:00", 330],
    ["07:00", 310],
  ],
  "LT-2412-0431": [
    ["08:45", 176],
    ["09:00", 188],
    ["09:15", 182],
    ["09:30", 179],
    ["10:00", 503],
  ],
  "LT-2412-0460": [
    ["06:00", 115],
    ["07:00", 105],
    ["08:00", 92],
  ],
  "LT-2412-0442": [
    ["06:00", 570],
    ["07:00", 620],
  ],
  "LT-2412-0461": [
    ["07:00", 300],
    ["08:00", 420],
    ["09:00", 280],
  ],
};
const toMinute = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const toClock = (minute: number) =>
  [Math.floor(minute / 60), minute % 60].map((n) => String(n).padStart(2, "0")).join(":");
export const usage: Usage[] = lots.flatMap((lot, index) => {
  let counter = index === 2 ? 18226 : 2000 + index * 3000;
  return (hourBuckets[lot.id] ?? []).map(([time, quantity]) => ({
    id: [lot.id, time].join("-"),
    lotId: lot.id,
    date: lot.date,
    shift: lot.shift,
    time,
    interval: [
      time,
      toClock(toMinute(time) + (lot.line === "L10" && time !== "10:00" ? 15 : 60)),
    ].join("–"),
    quantity,
    counter: (counter += quantity),
  }));
});

// Completed shifts available in the WMS sample.
export const historicalConsumption = [
  { date: "2026-12-16", lotId: "LT-2412-0431", quantity: 4656 },
  { date: "2026-12-16", lotId: "LT-2412-0457", quantity: 12624 },
  { date: "2026-12-16", lotId: "LT-2412-0458", quantity: 4320 },
  { date: "2026-12-16", lotId: "LT-2412-0442", quantity: 4272 },
];

export const qualityReadings = [
  {
    line: "L8",
    time: "06:00",
    min: 3.534,
    average: 3.552,
    max: 3.572,
    tare: 0.12,
    weightNg: 1,
    cameraNg: 0,
    sealNg: 0,
    checked: 552,
  },
  {
    line: "L8",
    time: "07:00",
    min: 3.533,
    average: 3.549,
    max: 3.565,
    tare: 0.121,
    weightNg: 0,
    cameraNg: 0,
    sealNg: 0,
    checked: 552,
  },
  {
    line: "L9",
    time: "06:00",
    min: 3.529,
    average: 3.544,
    max: 3.564,
    tare: 0.119,
    weightNg: 0,
    cameraNg: 1,
    sealNg: 0,
    checked: 330,
  },
  {
    line: "L9",
    time: "07:00",
    min: 3.527,
    average: 3.55,
    max: 3.571,
    tare: 0.119,
    weightNg: 0,
    cameraNg: 1,
    sealNg: 0,
    checked: 310,
  },
  {
    line: "L10",
    time: "08:00",
    min: 7.519,
    average: 7.559,
    max: 7.596,
    tare: 0.34,
    weightNg: 1,
    cameraNg: 0,
    sealNg: 0,
    checked: 176,
  },
  {
    line: "L10",
    time: "09:00",
    min: 7.53,
    average: 7.565,
    max: 7.602,
    tare: 0.339,
    weightNg: 2,
    cameraNg: 1,
    sealNg: 0,
    checked: 549,
  },
  {
    line: "L10",
    time: "10:00",
    min: 7.53,
    average: 7.558,
    max: 7.599,
    tare: 0.341,
    weightNg: 0,
    cameraNg: 0,
    sealNg: 0,
    checked: 503,
  },
  {
    line: "L11",
    time: "07:00",
    min: 3.531,
    average: 3.553,
    max: 3.577,
    tare: 0.123,
    weightNg: 0,
    cameraNg: 0,
    sealNg: 1,
    checked: 312,
  },
  {
    line: "L12",
    time: "07:00",
    min: 5.163,
    average: 5.188,
    max: 5.201,
    tare: 0.173,
    weightNg: 0,
    cameraNg: 0,
    sealNg: 0,
    checked: 1190,
  },
  {
    line: "L13",
    time: "08:00",
    min: 14.197,
    average: 14.274,
    max: 14.313,
    tare: 0.318,
    weightNg: 0,
    cameraNg: 0,
    sealNg: 0,
    checked: 1000,
  },
];

export const robotStates = ["Run", "Idle", "Alarm", "Changeover"] as const;
export type RobotState = (typeof robotStates)[number];
export const robotStateColors: Record<RobotState, string> = {
  Run: "#059669",
  Idle: "#94a3b8",
  Alarm: "#e11d48",
  Changeover: "#d97706",
};
export const robotTimeline: Record<string, Array<[RobotState, number]>> = {
  RB1: [
    ["Run", 81],
    ["Alarm", 4],
    ["Run", 98],
    ["Changeover", 28],
    ["Run", 269],
  ],
  RB2: [
    ["Run", 102],
    ["Idle", 17],
    ["Run", 76],
    ["Alarm", 6],
    ["Run", 279],
  ],
  RB3: [
    ["Idle", 44],
    ["Run", 79],
    ["Alarm", 11],
    ["Run", 148],
    ["Alarm", 18],
    ["Idle", 180],
  ],
  RB4: [
    ["Idle", 121],
    ["Run", 87],
    ["Changeover", 32],
    ["Idle", 240],
  ],
};
export const robotStatus: Record<string, { state: RobotState; speed: number; alarm?: string }> = {
  RB1: { state: "Run", speed: 98 },
  RB2: { state: "Run", speed: 95 },
  RB3: { state: "Alarm", speed: 0, alarm: "E-214" },
  RB4: { state: "Idle", speed: 0 },
};
export const alarmHistory = [
  { time: "10:42", robotId: "RB3", code: "E-214", minutes: 18 },
  { time: "09:15", robotId: "RB2", code: "E-102", minutes: 6 },
  { time: "08:03", robotId: "RB3", code: "E-214", minutes: 11 },
  { time: "07:21", robotId: "RB1", code: "E-330", minutes: 4 },
];

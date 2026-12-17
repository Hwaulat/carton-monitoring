import { useMemo, useSyncExternalStore } from "react";
import { z } from "zod";
import { initialMaster, masterEntrySchema, masterSections } from "./consumption-data";

const rejectSchema = z.object({
  id: z.string(),
  lotId: z.string(),
  quantity: z.number().int().positive(),
  reasonId: z.string(),
  operator: z.string(),
  createdAt: z.string(),
});
const scheduleSchema = z.object({
  id: z.string(),
  robotId: z.string(),
  title: z.string(),
  interval: z.number().positive(),
  lastAtHours: z.number().nonnegative(),
});
const activitySchema = z.object({
  id: z.string(),
  scheduleId: z.string(),
  robotId: z.string(),
  title: z.string(),
  date: z.string(),
  hours: z.number().nonnegative(),
  pic: z.string(),
  notes: z.string(),
});
const wmsChangeSchema = z.object({
  adjustment: z.number().int(),
  remark: z.string(),
  exportedAt: z.string().optional(),
});
const stateSchema = z.object({
  master: z.record(z.enum(masterSections), z.array(masterEntrySchema)),
  rejects: z.array(rejectSchema),
  closedLots: z.array(z.string()),
  schedules: z.array(scheduleSchema),
  activities: z.array(activitySchema),
  wms: z.record(z.string(), wmsChangeSchema),
});

export type ConsumptionState = z.infer<typeof stateSchema>;
export type MaintenanceSchedule = z.infer<typeof scheduleSchema>;
export type MaintenanceActivity = z.infer<typeof activitySchema>;

const initialState: ConsumptionState = {
  master: initialMaster,
  rejects: [
    {
      id: "RJ-1",
      lotId: "LT-2412-0457",
      quantity: 4,
      reasonId: "DENT",
      operator: "Operator 01",
      createdAt: "2026-12-17T07:22:00+07:00",
    },
    {
      id: "RJ-2",
      lotId: "LT-2412-0458",
      quantity: 2,
      reasonId: "WET",
      operator: "Operator 01",
      createdAt: "2026-12-17T07:33:00+07:00",
    },
    {
      id: "RJ-3",
      lotId: "LT-2412-0442",
      quantity: 6,
      reasonId: "SEAL",
      operator: "Operator 02",
      createdAt: "2026-12-17T07:50:00+07:00",
    },
  ],
  closedLots: [],
  schedules: [
    { id: "MT-1", robotId: "RB3", title: "Ganti vacuum pad", interval: 500, lastAtHours: 1500 },
    { id: "MT-2", robotId: "RB2", title: "Grease joint J2–J4", interval: 1000, lastAtHours: 1000 },
    { id: "MT-3", robotId: "RB1", title: "Cek kabel gripper", interval: 250, lastAtHours: 1250 },
    {
      id: "MT-4",
      robotId: "RB4",
      title: "Kalibrasi pallet sensor",
      interval: 2000,
      lastAtHours: 0,
    },
  ],
  activities: [
    {
      id: "AC-1",
      scheduleId: "",
      robotId: "RB2",
      title: "Ganti belt conveyor",
      date: "2026-12-10",
      hours: 1811,
      pic: "Teknisi 1",
      notes: "",
    },
    {
      id: "AC-2",
      scheduleId: "MT-3",
      robotId: "RB1",
      title: "Cek kabel gripper",
      date: "2026-12-02",
      hours: 1250,
      pic: "Teknisi 2",
      notes: "",
    },
  ],
  wms: {
    "2026-12-16|1000231440|GI-MSK-01|LT-2412-0457": { adjustment: -6, remark: "Carton basah" },
    "2026-12-15|1000231457|GI-MSK-02|LT-2412-0420": {
      adjustment: 0,
      remark: "",
      exportedAt: "2026-12-16T06:05:00+07:00",
    },
  },
};
const key = "carton-monitoring.consumption.v1";
const changeEvent = "carton-monitoring:consumption-updated";
const initialSnapshot = JSON.stringify(initialState);

function readSnapshot() {
  try {
    return window.localStorage.getItem(key) ?? initialSnapshot;
  } catch {
    return initialSnapshot;
  }
}

function parseSnapshot(snapshot: string): ConsumptionState {
  try {
    const parsed = stateSchema.safeParse(JSON.parse(snapshot));
    if (parsed.success) return parsed.data;
  } catch {
    return initialState;
  }
  return initialState;
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(changeEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(changeEvent, onChange);
  };
}

export function useConsumption() {
  const snapshot = useSyncExternalStore(subscribe, readSnapshot, () => initialSnapshot);
  return useMemo(() => parseSnapshot(snapshot), [snapshot]);
}

export function updateConsumption(update: (current: ConsumptionState) => ConsumptionState) {
  try {
    const next = update(parseSnapshot(readSnapshot()));
    window.localStorage.setItem(key, JSON.stringify(next));
  } catch (error) {
    return error instanceof Error ? error.message : "Perubahan gagal disimpan di browser.";
  }
  window.dispatchEvent(new Event(changeEvent));
  return null;
}

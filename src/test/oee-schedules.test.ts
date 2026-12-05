import { describe, expect, it } from "vitest";
import { getScheduleIntervalsForPeriod } from "@/lib/oee-engine";
import type { WorkingSchedule } from "@/lib/types";

const schedule: WorkingSchedule = {
  id: "night-shift",
  conveyorId: "conveyor-1",
  shiftName: "Night Shift",
  startTime: "22:00",
  endTime: "06:00",
  effectiveFrom: "2026-12-05",
  excludedIntervals: [{ start: "00:30", end: "00:45", reason: "Break" }],
};

const onDecember6 = (time: string) => Date.parse(`2026-12-06T${time}:00+07:00`);

describe("configured conveyor schedules", () => {
  it("includes an overnight shift from the previous day and subtracts its break", () => {
    expect(
      getScheduleIntervalsForPeriod([schedule], onDecember6("00:00"), onDecember6("07:00")),
    ).toEqual([
      { startMs: onDecember6("00:00"), endMs: onDecember6("00:30") },
      { startMs: onDecember6("00:45"), endMs: onDecember6("06:00") },
    ]);
  });

  it("counts overlapping active schedules once and skips schedules that are not effective", () => {
    const overlap = { ...schedule, id: "overlap", startTime: "05:00", endTime: "07:00" };
    const future = { ...overlap, effectiveFrom: "2026-12-07", endTime: "08:00" };
    expect(
      getScheduleIntervalsForPeriod(
        [schedule, overlap, future],
        onDecember6("04:00"),
        onDecember6("08:00"),
      ),
    ).toEqual([{ startMs: onDecember6("04:00"), endMs: onDecember6("07:00") }]);
  });
});

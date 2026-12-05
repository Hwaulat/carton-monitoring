import { describe, expect, it } from "vitest";
import { INITIAL_CARTON_EVENTS, INITIAL_CONVEYORS } from "@/lib/mock-data";
import { calculateCartonCounts, createManualCartonCount } from "@/lib/oee-engine";
import type { CartonCountInput } from "@/lib/types";

const conveyor = INITIAL_CONVEYORS.find((entry) => entry.code === "CV-A02");
const input: CartonCountInput = {
  conveyorId: conveyor?.id ?? "",
  timestamp: "2026-12-05T10:00+07:00",
  increment: 5,
  cartonSize: " 300 × 220 × 150 mm ",
  product: " SKU-TEST ",
  unitsPerCarton: 12,
};

describe("carton counting", () => {
  it.each([
    { cartonSize: " " },
    { product: "" },
    { unitsPerCarton: 0 },
    { unitsPerCarton: 1.5 },
    { increment: -1 },
    { increment: 2.5 },
  ])("rejects a record with invalid carton data %j", (overrides) => {
    expect(
      createManualCartonCount({ ...input, ...overrides }, conveyor, "manual-test"),
    ).toHaveProperty("error");
  });

  it("records the carton specification while counting actual cartons in the conveyor total", () => {
    const result = createManualCartonCount(input, conveyor, "manual-test");
    if (!("event" in result)) throw new Error(result.error);
    expect(result.event).toMatchObject({
      cartonSize: "300 × 220 × 150 mm",
      product: "SKU-TEST",
      unitsPerCarton: 12,
      counterValue: null,
    });
    const time = Date.parse(input.timestamp);
    expect(calculateCartonCounts([result.event], time, time)).toEqual({
      totalPassingEvents: 5,
      eventCount: 1,
    });
  });

  it("includes carton size, product, and units per carton on all demo counts", () => {
    expect(INITIAL_CARTON_EVENTS.length).toBeGreaterThan(0);
    for (const event of INITIAL_CARTON_EVENTS) {
      expect(event.cartonSize.trim()).not.toBe("");
      expect(event.product.trim()).not.toBe("");
      expect(event.unitsPerCarton).toBeGreaterThan(0);
    }
  });
});

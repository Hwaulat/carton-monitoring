import { useMemo, useSyncExternalStore } from "react";
import { z } from "zod";
import type { CartonTagDetails, Conveyor } from "./types";

const requiredText = z.string().trim().min(1);
const tagDetailsSchema = z.object({
  product: requiredText,
  materialNumber: requiredText,
  description: requiredText,
  skuNumber: requiredText,
  recipientName: requiredText,
  lotNumber: requiredText,
  vendorBatch: requiredText,
  quantityUsed: z.number().int().nonnegative(),
  quantityScanned: z.number().int().positive(),
  productionLine: requiredText,
  cartonSize: requiredText,
}) satisfies z.ZodType<CartonTagDetails>;

const tagSchema = z.object({
  tagId: requiredText.transform((value) => value.toUpperCase()),
  firstSeenAt: z.iso.datetime(),
  details: tagDetailsSchema,
});

const sessionSchema = z.object({
  id: requiredText,
  areaId: requiredText,
  conveyorId: requiredText,
  operatorName: requiredText,
  operatorNik: z.string().trim(),
  startedAt: z.iso.datetime(),
  stoppedAt: z.iso.datetime(),
  savedAt: z.iso.datetime(),
  tags: z.array(tagSchema).min(1),
});

export type CartonScanSession = z.output<typeof sessionSchema>;
export type CartonScanTag = CartonScanSession["tags"][number];

export function readScannedTags(
  text: string,
  existing: CartonScanTag[],
  scannedAt: string,
): CartonScanTag[] {
  const seen = new Set(existing.map((tag) => tag.tagId));
  const tags: CartonScanTag[] = [];

  for (const line of text.split(/\r?\n/)) {
    const [tagText, ...productParts] = line.trim().split(/\s+[-–—]\s+/);
    const tagId = tagText?.trim().toUpperCase();
    if (!tagId || seen.has(tagId)) continue;
    seen.add(tagId);
    tags.push({
      tagId,
      firstSeenAt: scannedAt,
      details: {
        product: productParts.join(" - "),
        materialNumber: "",
        description: "",
        skuNumber: "",
        recipientName: "",
        lotNumber: "",
        vendorBatch: "",
        quantityUsed: 0,
        quantityScanned: 1,
        productionLine: "",
        cartonSize: "",
      },
    });
  }
  return tags;
}

export function validateCartonScan(
  input: CartonScanSession,
  conveyor: Conveyor | undefined,
): { session: CartonScanSession } | { error: string; tagId?: string } {
  if (conveyor?.id !== input.conveyorId || conveyor?.areaId !== input.areaId) {
    return { error: "Select a conveyor in the selected area." };
  }
  if (!input.tags.length) return { error: "Scan at least one tag." };
  for (const tag of input.tags) {
    if (!tagDetailsSchema.safeParse(tag.details).success) {
      return {
        tagId: tag.tagId,
        error: `Complete the details for ${tag.tagId}. Quantity Used must be zero or more, and Quantity Scan must be a positive whole number.`,
      };
    }
  }
  const parsed = sessionSchema.safeParse(input);
  if (!parsed.success) return { error: "Enter an operator and valid session times." };
  const { startedAt, stoppedAt, savedAt, tags } = parsed.data;
  const start = Date.parse(startedAt);
  const stop = Date.parse(stoppedAt);
  if (
    start > stop ||
    stop > Date.parse(savedAt) ||
    tags.some((tag) => {
      const time = Date.parse(tag.firstSeenAt);
      return time < start || time > stop;
    })
  ) {
    return {
      error: "Scan times must fall between Started and Stopped. Save after stopping the session.",
    };
  }
  if (new Set(tags.map((tag) => tag.tagId)).size !== tags.length) {
    return { error: "Each tag can appear only once in a scan session." };
  }
  return { session: parsed.data };
}

const storagePrefix = "carton-monitoring.scan.v1.";
const savedEvent = "carton-monitoring:scan-saved";

export function saveCartonScan(
  input: CartonScanSession,
  conveyor: Conveyor | undefined,
): ReturnType<typeof validateCartonScan> {
  const result = validateCartonScan(input, conveyor);
  if ("error" in result) return result;
  try {
    // Each session has its own key so different tabs can save without overwriting each other.
    const key = storagePrefix + result.session.id;
    const existing = window.localStorage.getItem(key);
    if (existing) {
      return { session: sessionSchema.parse(JSON.parse(existing)) };
    }
    window.localStorage.setItem(key, JSON.stringify(result.session));
    window.dispatchEvent(new Event(savedEvent));
    return result;
  } catch {
    return { error: "The browser could not save the session. Your draft is still open." };
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(savedEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(savedEvent, onChange);
  };
}

function getSnapshot() {
  try {
    return Object.keys(window.localStorage)
      .filter((key) => key.startsWith(storagePrefix))
      .sort()
      .map((key) => window.localStorage.getItem(key) ?? "")
      .join("\n");
  } catch {
    return "";
  }
}

export function useSavedCartonScans() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, () => "");
  return useMemo(
    () =>
      snapshot.split("\n").flatMap((raw) => {
        if (!raw) return [];
        try {
          const result = sessionSchema.safeParse(JSON.parse(raw));
          return result.success ? [result.data] : [];
        } catch {
          return [];
        }
      }),
    [snapshot],
  );
}

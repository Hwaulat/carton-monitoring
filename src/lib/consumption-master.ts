import {
  masterEntrySchema,
  type MasterData,
  type MasterEntry,
  type MasterSection,
} from "./consumption-data";

interface MasterField {
  key: keyof MasterEntry;
  label: string;
  number?: { min: number; max?: number; integer?: boolean };
  optional?: boolean;
  reference?: "groups" | "sku";
}

const id = (label: string): MasterField => ({ key: "id", label });
const name = (label: string): MasterField => ({ key: "label", label });
export const masterForms: Record<MasterSection, { label: string; fields: MasterField[] }> = {
  sku: {
    label: "SKU",
    fields: [
      id("SKU SAP"),
      name("Nama SKU"),
      { key: "groupId", label: "Grouping", reference: "groups" },
      { key: "materialId", label: "Material carton" },
      { key: "pieces", label: "Pcs / carton", number: { min: 1, integer: true } },
      { key: "standardKg", label: "Berat standar (kg)", number: { min: 0.001 }, optional: true },
    ],
  },
  groups: { label: "Grouping product", fields: [id("Kode grouping"), name("Nama grouping")] },
  capacity: {
    label: "Kapasitas line",
    fields: [
      id("Kode kapasitas"),
      name("Nama kapasitas"),
      { key: "line", label: "Line" },
      { key: "skuId", label: "SKU", reference: "sku" },
      { key: "speed", label: "Speed", number: { min: 0 } },
      { key: "lanes", label: "Lane", number: { min: 1, integer: true } },
      { key: "efficiency", label: "Efisiensi (%)", number: { min: 0, max: 100 } },
      { key: "target", label: "Target / jam", number: { min: 1, integer: true } },
    ],
  },
  robots: {
    label: "Robot & line",
    fields: [
      id("Kode robot"),
      name("Nama robot"),
      { key: "area", label: "Area" },
      { key: "lines", label: "Line dilayani" },
      { key: "topic", label: "Topik MQTT" },
      { key: "runningHours", label: "Running hour", number: { min: 0 } },
      { key: "hoursPerDay", label: "Jam operasi per hari", number: { min: 0, max: 24 } },
    ],
  },
  alarms: { label: "Kode alarm", fields: [id("Kode alarm"), name("Deskripsi alarm")] },
  rejectReasons: { label: "Alasan reject", fields: [id("Kode reject"), name("Alasan reject")] },
  recipients: { label: "Goods recipient", fields: [id("Kode recipient"), name("Nama recipient")] },
};

export function masterEntry(
  section: MasterSection,
  read: (key: keyof MasterEntry) => unknown,
  master: MasterData,
) {
  const record: Record<string, string | number> = {};
  for (const field of masterForms[section].fields) {
    const value = String(read(field.key) ?? "").trim();
    if (!value) {
      if (!field.optional) throw new Error(field.label + " wajib diisi.");
      continue;
    }
    if (field.number) {
      const number = Number(value.replace(",", "."));
      if (
        !Number.isFinite(number) ||
        number < field.number.min ||
        number > (field.number.max ?? Number.MAX_SAFE_INTEGER) ||
        (field.number.integer && !Number.isSafeInteger(number))
      ) {
        throw new Error(field.label + " di luar rentang yang valid.");
      }
      record[field.key] = number;
    } else if (field.reference) {
      const target = master[field.reference].find(
        (entry) => entry.id === value || entry.label.toLowerCase() === value.toLowerCase(),
      );
      if (!target) throw new Error(field.label + " tidak ditemukan di master.");
      record[field.key] = target.id;
    } else record[field.key] = value;
  }
  return masterEntrySchema.parse(record);
}

const normalizeHeader = (value: unknown) =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

export function parseMasterSheet(section: MasterSection, sheet: unknown[][], master: MasterData) {
  const [header, ...rows] = sheet;
  if (!header?.length) throw new Error("Excel kosong.");
  const indexes = new Map(
    masterForms[section].fields.map((field) => {
      const index = header.findIndex((value) => {
        const column = normalizeHeader(value);
        return column === normalizeHeader(field.label) || column === normalizeHeader(field.key);
      });
      if (index < 0 && !field.optional)
        throw new Error("Kolom " + field.label + " tidak ditemukan.");
      return [field.key, index];
    }),
  );
  const unique = new Set<string>();
  const imported = rows.flatMap((row, index) => {
    if (row.every((cell) => cell === null || cell === undefined || String(cell).trim() === ""))
      return [];
    try {
      const entry = masterEntry(section, (key) => row[indexes.get(key) ?? -1], master);
      if (unique.has(entry.id)) throw new Error("ID " + entry.id + " berulang dalam Excel.");
      unique.add(entry.id);
      return [entry];
    } catch (error) {
      throw new Error(
        "Baris " +
          (index + 2) +
          ". " +
          (error instanceof Error ? error.message : "Data tidak valid."),
      );
    }
  });
  if (!imported.length) throw new Error("Tidak ada data yang dapat diimpor.");
  return imported;
}

export function mergeMasterRows(
  section: MasterSection,
  entries: MasterEntry[],
  master: MasterData,
): MasterData {
  const existing = new Map(master[section].map((entry) => [entry.id, entry]));
  for (const entry of entries) existing.set(entry.id, entry);
  const records = [...existing.values()];
  if (section === "capacity") {
    const pairs = new Set(records.map((entry) => [entry.line, entry.skuId].join("|")));
    if (pairs.size !== records.length)
      throw new Error("Kapasitas untuk pasangan line dan SKU sudah tersedia.");
  }
  return { ...master, [section]: records };
}

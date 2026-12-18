import type { CartonTagDetails, ScanTagSnapshot } from "@/lib/types";
import type { ColumnDef } from "./DataTable";

const detailColumns: ReadonlyArray<[keyof CartonTagDetails, string]> = [
  ["product", "Product"],
  ["cartonSize", "Carton Size"],
  ["quantityScanned", "Quantity Scan"],
  ["quantityUsed", "Quantity Used"],
  ["materialNumber", "No. Mat SAP"],
  ["description", "Description"],
  ["skuNumber", "No. SKU SAP"],
  ["recipientName", "Recipient Name"],
  ["lotNumber", "Lot No."],
  ["vendorBatch", "Batch Vendor"],
  ["productionLine", "Production Line"],
];

export const scanTagColumns: ColumnDef<ScanTagSnapshot>[] = [
  { key: "tag", label: "Tag ID", accessor: (row) => row.tagId },
  { key: "carton", label: "Carton ID", accessor: (row) => row.cartonId ?? "Unmapped" },
  ...detailColumns.map(([key, label]): ColumnDef<ScanTagSnapshot> => ({
    key,
    label,
    accessor: (row) => row.details[key] ?? "—",
    align: key === "quantityUsed" || key === "quantityScanned" ? "right" : "left",
  })),
  {
    key: "unitsPerCarton",
    label: "Units per Carton",
    accessor: (row) => row.unitsPerCarton ?? "—",
    align: "right",
  },
];

import { DataTable, type ColumnDef } from "@/components/dashboard/DataTable";
import { exportToCsv } from "@/lib/formatters";
import { useMonitoring } from "@/lib/monitoring-context";
import type { ScanTransactionItem } from "@/lib/types";

export function CartonScanTagTable({ items }: { items: ScanTransactionItem[] }) {
  const { mappings } = useMonitoring();
  const columns: ColumnDef<ScanTransactionItem>[] = [
    {
      key: "tag",
      label: "Tag / Product",
      accessor: (row) => {
        const mapping = mappings.find((entry) => entry.tagId === row.tagId);
        const product = row.details?.product ?? mapping?.product ?? mapping?.sku;
        return product ? `${row.tagId} - ${product}` : row.tagId;
      },
    },
    {
      key: "materialNumber",
      label: "No. Mat SAP",
      accessor: (row) => row.details?.materialNumber ?? "—",
    },
    {
      key: "description",
      label: "Description",
      accessor: (row) => row.details?.description ?? "—",
    },
    {
      key: "skuNumber",
      label: "No. SKU SAP",
      accessor: (row) =>
        row.details?.skuNumber ?? mappings.find((entry) => entry.tagId === row.tagId)?.sku ?? "—",
    },
    {
      key: "recipientName",
      label: "Recipient Name",
      accessor: (row) => row.details?.recipientName ?? "—",
    },
    { key: "lotNumber", label: "Lot. No", accessor: (row) => row.details?.lotNumber ?? "—" },
    {
      key: "vendorBatch",
      label: "Batch Vendor",
      accessor: (row) => row.details?.vendorBatch ?? "—",
    },
    {
      key: "quantityUsed",
      label: "Quantity Used",
      accessor: (row) => row.details?.quantityUsed ?? "—",
      align: "right",
    },
    {
      key: "quantityScanned",
      label: "Quantity Scan",
      accessor: (row) => row.details?.quantityScanned ?? "—",
      align: "right",
    },
    {
      key: "productionLine",
      label: "Production Line",
      accessor: (row) => row.details?.productionLine ?? "—",
    },
    {
      key: "cartonSize",
      label: "Carton Size",
      accessor: (row) =>
        row.details?.cartonSize ??
        mappings.find((entry) => entry.tagId === row.tagId)?.cartonSize ??
        "—",
    },
  ];
  return (
    <DataTable
      title="Scanned Tags"
      data={items}
      columns={columns}
      keyField={(row) => row.id}
      onExport={(rows) =>
        exportToCsv(
          "carton-scan-tags.csv",
          columns.map((column) => column.label),
          rows.map((row) => columns.map((column) => column.accessor(row))),
        )
      }
    />
  );
}

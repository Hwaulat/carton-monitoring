import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { DataTable, type ColumnDef } from "@/components/dashboard/DataTable";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { exportToCsv, formatDateTime } from "@/lib/formatters";
import { useMonitoring } from "@/lib/monitoring-context";
import type { ScanTransaction, ScanTransactionItem } from "@/lib/types";

export const Route = createFileRoute("/scan-transactions")({
  head: () => ({ meta: [{ title: "Scan Transactions | Carton Monitoring" }] }),
  component: ScanTransactionsPage,
});

type TransactionRow = ScanTransaction & { checkpoint: string; area: string };
const columns: ColumnDef<TransactionRow>[] = [
  { key: "id", label: "Transaction", accessor: (row) => row.id },
  { key: "operator", label: "Operator", accessor: (row) => row.operatorName },
  { key: "nik", label: "Operator NIK", accessor: (row) => row.operatorNik },
  { key: "area", label: "Area", accessor: (row) => row.area },
  { key: "checkpoint", label: "Checkpoint", accessor: (row) => row.checkpoint },
  { key: "saved", label: "Saved at", accessor: (row) => formatDateTime(row.savedAt) },
  { key: "synced", label: "Synced at", accessor: (row) => formatDateTime(row.syncedAt) },
  { key: "source", label: "Source", accessor: (row) => row.sourceMode },
  { key: "tags", label: "Unique tags", accessor: (row) => row.totalUniqueTags, align: "right" },
];

type ScannedTagRow = ScanTransactionItem & {
  product: string | null;
  cartonSize: string | null;
  unitsPerCarton: number | null;
};

const itemColumns: ColumnDef<ScannedTagRow>[] = [
  { key: "tag", label: "Tag ID", accessor: (row) => row.tagId },
  { key: "carton", label: "Carton ID", accessor: (row) => row.cartonId ?? "Unmapped" },
  { key: "product", label: "Product", accessor: (row) => row.product ?? "—" },
  { key: "size", label: "Carton Size", accessor: (row) => row.cartonSize ?? "—" },
  {
    key: "quantity",
    label: "Quantity",
    accessor: (row) => row.unitsPerCarton ?? "—",
    align: "right",
  },
];

function ScanTransactionsPage() {
  const { transactions, transactionItems, checkpoints, areas, mappings, includeDemo } =
    useMonitoring();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const rows: TransactionRow[] = transactions
    .filter((transaction) => includeDemo || transaction.sourceMode !== "Demo")
    .map((transaction) => {
      const checkpoint = checkpoints.find((entry) => entry.id === transaction.checkpointId);
      const area = areas.find((entry) => entry.id === (transaction.areaId ?? checkpoint?.areaId));
      return {
        ...transaction,
        checkpoint: checkpoint?.name ?? "Unknown",
        area: area?.name ?? "Unknown",
      };
    })
    .sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt));
  const selected = rows.find((row) => row.id === selectedId);
  const scannedTags: ScannedTagRow[] = selected
    ? transactionItems
        .filter((item) => item.transactionId === selected.id)
        .map((item) => {
          const scannedAt = Date.parse(item.firstSeenAt ?? selected.savedAt);
          const mapping = item.cartonId
            ? mappings.find((carton) => carton.cartonId === item.cartonId)
            : mappings.find(
                (carton) => carton.tagId === item.tagId && Date.parse(carton.mappedAt) <= scannedAt,
              );
          return {
            ...item,
            cartonId: item.cartonId ?? mapping?.cartonId ?? null,
            product: mapping?.product ?? mapping?.sku ?? null,
            cartonSize: mapping?.cartonSize ?? null,
            unitsPerCarton: mapping?.unitsPerCarton ?? null,
          };
        })
    : [];

  return (
    <div className="space-y-4">
      <DataTable
        title="Scan Transactions"
        data={rows}
        columns={columns}
        keyField={(row) => row.id}
        renderActions={(row) => (
          <Button
            variant="outline"
            size="sm"
            aria-label={`View tags for ${row.id}`}
            onClick={() => setSelectedId(row.id)}
          >
            View tags
          </Button>
        )}
        onExport={(filtered) =>
          exportToCsv(
            "scan-transactions.csv",
            columns.map((column) => column.label),
            filtered.map((row) => columns.map((column) => column.accessor(row))),
          )
        }
      />
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
      >
        {selected && (
          <DialogContent className="max-h-[90vh] w-[calc(100%_-_2rem)] max-w-[1000px] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{selected.id}</DialogTitle>
              <DialogDescription>
                Started {formatDateTime(selected.startedAt)} · {selected.operatorName}
                <br />
                Quantity shows the number of product units per carton.
              </DialogDescription>
            </DialogHeader>
            <div className="min-w-0">
              <DataTable
                title="Scanned Tags"
                data={scannedTags}
                columns={itemColumns}
                keyField={(row) => row.id}
              />
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

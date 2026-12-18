import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CartonScanDialog } from "@/components/dashboard/CartonScanDialog";
import { DataTable, type ColumnDef } from "@/components/dashboard/DataTable";
import { scanTagColumns } from "@/components/dashboard/scan-tag-columns";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { exportToCsv, formatDateTime, formatDateTimeWib } from "@/lib/formatters";
import { useMonitoring } from "@/lib/monitoring-context";
import { resolveScanTag } from "@/lib/scan-tag";
import type { ScanTagSnapshot, ScanTransaction } from "@/lib/types";

export const Route = createFileRoute("/scan-transactions")({
  head: () => ({ meta: [{ title: "Scan Transactions | Carton Monitoring" }] }),
  component: ScanTransactionsPage,
});

type TransactionRow = ScanTransaction & { checkpoint: string; area: string; conveyor: string };
const transactionColumns: ColumnDef<TransactionRow>[] = [
  { key: "id", label: "Transaction", accessor: (row) => row.id },
  { key: "operator", label: "Operator", accessor: (row) => row.operatorName },
  { key: "nik", label: "Operator NIK", accessor: (row) => row.operatorNik || "—" },
  { key: "area", label: "Area", accessor: (row) => row.area },
  { key: "conveyor", label: "Conveyor", accessor: (row) => row.conveyor },
  { key: "checkpoint", label: "Checkpoint", accessor: (row) => row.checkpoint },
  { key: "started", label: "Started (WIB)", accessor: (row) => formatDateTimeWib(row.startedAt) },
  {
    key: "stopped",
    label: "Stopped (WIB)",
    accessor: (row) => (row.stoppedAt ? formatDateTimeWib(row.stoppedAt) : "—"),
  },
  { key: "saved", label: "Saved at (WIB)", accessor: (row) => formatDateTimeWib(row.savedAt) },
  { key: "synced", label: "Synced at", accessor: (row) => formatDateTime(row.syncedAt) },
  { key: "source", label: "Source", accessor: (row) => row.sourceMode },
];
const sessionColumns: ColumnDef<TransactionRow>[] = [
  ...transactionColumns,
  { key: "tags", label: "Unique tags", accessor: (row) => row.totalUniqueTags, align: "right" },
];

type ScannedTagRow = ScanTagSnapshot & {
  id: string;
  scannedAt: string;
  transaction: TransactionRow;
};

const reportColumns: ColumnDef<ScannedTagRow>[] = [
  ...scanTagColumns,
  {
    key: "scannedAt",
    label: "Scan time (WIB)",
    accessor: (row) => formatDateTimeWib(row.scannedAt),
  },
  ...transactionColumns.map(({ key, label, accessor }) => ({
    key,
    label,
    accessor: (row: ScannedTagRow) => accessor(row.transaction),
  })),
];

function ScanTransactionsPage() {
  const {
    transactions,
    transactionItems,
    checkpoints,
    areas,
    conveyors,
    mappings,
    includeDemo,
    refreshData,
  } = useMonitoring();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [scanOpen, setScanOpen] = useState(false);
  const [savedMessage, setSavedMessage] = useState("");
  const rows: TransactionRow[] = transactions
    .filter((transaction) => includeDemo || transaction.sourceMode !== "Demo")
    .map((transaction) => {
      const checkpoint = checkpoints.find((entry) => entry.id === transaction.checkpointId);
      const conveyor = conveyors.find(
        (entry) => entry.id === (transaction.conveyorId ?? checkpoint?.conveyorId),
      );
      const area = areas.find(
        (entry) => entry.id === (transaction.areaId ?? conveyor?.areaId ?? checkpoint?.areaId),
      );
      return {
        ...transaction,
        checkpoint: checkpoint?.name ?? "Unknown",
        area: area?.name ?? "Unknown",
        conveyor: conveyor?.code ?? "—",
      };
    })
    .sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt));
  const transactionsById = new Map(rows.map((row) => [row.id, row]));
  const selected = selectedId ? transactionsById.get(selectedId) : undefined;
  const tagReport: ScannedTagRow[] = transactionItems
    .flatMap((item) => {
      const transaction = transactionsById.get(item.transactionId);
      if (!transaction) return [];
      return [
        {
          ...resolveScanTag(item, transaction.savedAt, mappings),
          id: item.id,
          scannedAt: item.firstSeenAt ?? transaction.savedAt,
          transaction,
        },
      ];
    })
    .sort((a, b) => Date.parse(b.scannedAt) - Date.parse(a.scannedAt));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-3">
        {savedMessage && (
          <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">
            {savedMessage}
          </p>
        )}
        <Button
          type="button"
          onClick={() => {
            setSavedMessage("");
            setScanOpen(true);
          }}
        >
          New scan session
        </Button>
      </div>
      {scanOpen && (
        <CartonScanDialog
          onClose={() => setScanOpen(false)}
          onSave={(session) => {
            setScanOpen(false);
            setSavedMessage(`Scan session saved with ${session.tags.length} tag(s).`);
            refreshData();
          }}
        />
      )}
      <Tabs defaultValue="transactions">
        <TabsList aria-label="Scan transaction views">
          <TabsTrigger value="transactions">Transactions</TabsTrigger>
          <TabsTrigger value="report">Tag Report</TabsTrigger>
        </TabsList>
        <TabsContent value="transactions">
          <DataTable
            title="Scan Transactions"
            data={rows}
            columns={sessionColumns}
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
                sessionColumns.map((column) => column.label),
                filtered.map((row) => sessionColumns.map((column) => column.accessor(row))),
              )
            }
          />
        </TabsContent>
        <TabsContent value="report">
          <DataTable
            title="Scan Tag Report"
            data={tagReport}
            columns={reportColumns}
            keyField={(row) => row.id}
            onExport={(filtered) =>
              exportToCsv(
                "scan-tag-report.csv",
                reportColumns.map((column) => column.label),
                filtered.map((row) => reportColumns.map((column) => column.accessor(row))),
              )
            }
          />
        </TabsContent>
      </Tabs>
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
                Started {formatDateTimeWib(selected.startedAt)} WIB · {selected.operatorName}
              </DialogDescription>
            </DialogHeader>
            <div className="min-w-0">
              <DataTable<ScannedTagRow>
                title="Scanned Tags"
                data={tagReport.filter((row) => row.transaction.id === selected.id)}
                columns={scanTagColumns}
                keyField={(row) => row.id}
                onExport={(filtered) =>
                  exportToCsv(
                    "carton-scan-tags.csv",
                    scanTagColumns.map((column) => column.label),
                    filtered.map((row) => scanTagColumns.map((column) => column.accessor(row))),
                  )
                }
              />
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

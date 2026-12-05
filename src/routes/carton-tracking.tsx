import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { DataTable, type ColumnDef } from "@/components/dashboard/DataTable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDateTime } from "@/lib/formatters";
import { useMonitoring } from "@/lib/monitoring-context";
import { buildCartonTraceability } from "@/lib/oee-engine";
import type { CartonTraceEvent } from "@/lib/types";

export const Route = createFileRoute("/carton-tracking")({
  head: () => ({ meta: [{ title: "Carton Traceability | Carton Monitoring" }] }),
  component: CartonTrackingPage,
});

const historyColumns: ColumnDef<CartonTraceEvent>[] = [
  { key: "transaction", label: "Transaction", accessor: (row) => row.transactionId },
  { key: "time", label: "Scan time", accessor: (row) => formatDateTime(row.eventTime) },
  { key: "area", label: "Area", accessor: (row) => row.areaName },
  { key: "checkpoint", label: "Checkpoint", accessor: (row) => row.checkpointName },
  { key: "operator", label: "Operator", accessor: (row) => row.operatorName },
  { key: "mode", label: "Source", accessor: (row) => row.sourceMode },
  { key: "sync", label: "Synced at", accessor: (row) => formatDateTime(row.syncedAt) },
];

function CartonTrackingPage() {
  const { transactions, transactionItems, checkpoints, areas, mappings, includeDemo } =
    useMonitoring();
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const isVisibleTransaction = new Set(
    transactions
      .filter((transaction) => includeDemo || transaction.sourceMode !== "Demo")
      .map((transaction) => transaction.id),
  );
  const normalized = query.toLowerCase();
  const matched = new Map<string, string | null>();
  if (normalized) {
    const mappedCartons = new Map(mappings.map((mapping) => [mapping.tagId, mapping.cartonId]));
    for (const item of transactionItems) {
      if (!isVisibleTransaction.has(item.transactionId)) continue;
      const mappedCarton = mappedCartons.get(item.tagId);
      if (
        [item.tagId, item.cartonId, mappedCarton].some((value) =>
          value?.toLowerCase().includes(normalized),
        )
      ) {
        matched.set(item.tagId, mappedCarton ?? item.cartonId ?? matched.get(item.tagId) ?? null);
      }
    }
  }
  const matchingTags = [...matched];
  const exactMatch = matchingTags.find(([tag]) => tag.toLowerCase() === normalized);
  const selectedTag =
    exactMatch?.[0] ?? (matchingTags.length === 1 ? matchingTags[0]?.[0] : undefined);
  const result = selectedTag
    ? buildCartonTraceability(
        selectedTag,
        transactions,
        transactionItems.filter((item) => item.tagId === selectedTag),
        checkpoints,
        areas,
        mappings,
        includeDemo,
      )
    : null;

  return (
    <div className="space-y-4">
      <section className="rounded-md border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#1c2028]">
        <h2 className="mb-3 text-sm font-semibold">Carton Traceability</h2>
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            setQuery(input.trim());
          }}
        >
          <label className="w-full space-y-1 text-sm sm:max-w-sm">
            <span>Tag ID or Carton ID</span>
            <Input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="CTN-2026-000102"
            />
          </label>
          <Button type="submit" disabled={!input.trim()}>
            Search
          </Button>
        </form>
        {query && matchingTags.length === 0 && (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400" role="status">
            No scans found for {query}.
          </p>
        )}
        {!result && matchingTags.length > 1 && (
          <div className="mt-3 space-y-2">
            <p className="text-sm">Select a matching tag</p>
            <div className="flex flex-wrap gap-2">
              {matchingTags.map(([tag, carton]) => (
                <Button
                  key={tag}
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setInput(tag);
                    setQuery(tag);
                  }}
                >
                  {carton ? `${carton} · ${tag}` : tag}
                </Button>
              ))}
            </div>
          </div>
        )}
      </section>
      {result && (
        <>
          <dl className="grid gap-3 rounded-md border border-slate-200 bg-white p-4 text-sm sm:grid-cols-2 lg:grid-cols-3 dark:border-slate-800 dark:bg-[#1c2028]">
            {[
              ["Tag ID", result.tagId],
              ["Carton ID", result.cartonId ?? "Unmapped"],
              ["Carton Size", result.cartonSize ?? "—"],
              ["Scans", result.totalScans],
              ["Latest scan", formatDateTime(result.lastScanTime)],
              ["Latest scan location", result.lastScannedLocation],
              ["Latest operator", result.lastOperator ?? "—"],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-slate-500 dark:text-slate-400">{label}</dt>
                <dd className="break-all font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          <DataTable
            title="Scan History"
            data={result.history}
            columns={historyColumns}
            keyField={(row) => row.transactionId}
          />
        </>
      )}
    </div>
  );
}

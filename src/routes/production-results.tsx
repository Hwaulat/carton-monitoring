import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  Field,
  Metrics,
  Panel,
  ReportFilters,
  ReportHeader,
  ReportTable,
  VolumeChart,
  selectClass,
} from "@/components/consumption/Report";
import {
  decimal,
  defaultFilter,
  percentage,
  productionRows,
  productionTotals,
  volumeSeries,
  whole,
  type Period,
} from "@/lib/consumption";
import { useConsumption } from "@/lib/consumption-store";
import { exportToCsv } from "@/lib/formatters";

export const Route = createFileRoute("/production-results")({
  head: () => ({ meta: [{ title: "Result Produksi | Carton Monitoring" }] }),
  component: ProductionResults,
});

function ProductionResults() {
  const { master } = useConsumption();
  const [filter, setFilter] = useState(defaultFilter);
  const [period, setPeriod] = useState<Period>("hourly");
  const rows = productionRows(filter, master, period);
  const totals = productionTotals(rows);
  const skuIds = [...new Set(rows.map((row) => row.skuId))];
  const lines = [...new Set(rows.map((row) => row.line))].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true }),
  );
  const summary = skuIds.map((skuId) => {
    const matches = rows.filter((row) => row.skuId === skuId);
    const totals = productionTotals(matches);
    return {
      id: skuId,
      cells: [
        matches[0]?.sku ?? skuId,
        matches[0]?.group ?? "—",
        [...new Set(matches.map((row) => row.line))].join(", "),
        totals.result,
        totals.tons === null ? "—" : decimal(totals.tons, 3),
        totals.target ?? "—",
        totals.target ? percentage((totals.result / totals.target) * 100) : "—",
      ],
    };
  });
  const headers = ["SKU", "Grouping", "Line", "Carton", "Ton", "Target", "Achievement"];
  const periodLabels: Record<Period, string> = {
    hourly: "Per jam",
    daily: "Harian",
    weekly: "Mingguan",
    monthly: "Bulanan",
  };

  return (
    <div className="space-y-4">
      <ReportHeader
        title="Result produksi"
        summary="Hasil palletizing dalam carton dan ton dibandingkan dengan kapasitas master."
        actions={
          <Button
            variant="outline"
            disabled={!summary.length}
            onClick={() =>
              exportToCsv(
                "result-produksi.csv",
                headers,
                summary.map((row) => row.cells),
              )
            }
          >
            Export
          </Button>
        }
      />
      <ReportFilters
        master={master}
        filter={filter}
        onChange={setFilter}
        product
        extra={
          <Field label="Periode">
            <select
              className={selectClass}
              value={period}
              onChange={(event) => setPeriod(event.target.value as Period)}
            >
              {Object.entries(periodLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        }
      />
      <Metrics
        items={[
          { label: "Result carton", value: whole(totals.result), note: "BOX COUNTER · PLC" },
          {
            label: "Result ton",
            value: totals.tons === null ? "—" : decimal(totals.tons, 3) + " t",
            note: "Carton × berat standar",
          },
          {
            label: "Achievement",
            value: totals.target ? percentage((totals.result / totals.target) * 100) : "—",
            note: "Result ÷ kapasitas",
          },
          {
            label: "SKU berjalan",
            value: whole(skuIds.length),
            note: "dari " + whole(master.sku.length) + " SKU master",
          },
        ]}
      />
      <div className="grid gap-4 lg:grid-cols-5">
        <Panel title="Result per line dan robot" source="PLC" className="lg:col-span-2">
          <ReportTable
            headers={["Line · robot", "Result carton"]}
            rows={lines.map((line) => {
              const lineRows = rows.filter((row) => row.line === line);
              return {
                id: line,
                cells: [
                  line + " · " + (lineRows[0]?.robotId ?? "—"),
                  whole(productionTotals(lineRows).result),
                ],
              };
            })}
          />
        </Panel>
        <Panel
          title={"Kapasitas vs result · " + periodLabels[period]}
          source="PLC · Master"
          className="lg:col-span-3"
        >
          <VolumeChart rows={volumeSeries(rows, period, !filter.date)} />
        </Panel>
      </div>
      <Panel title="Result per SKU dan grouping" source="PLC · Master">
        <ReportTable headers={headers} rows={summary} />
      </Panel>
    </div>
  );
}

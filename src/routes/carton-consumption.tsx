import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { buttonVariants } from "@/components/ui/button";
import {
  Metrics,
  Panel,
  ReportFilters,
  ReportHeader,
  ReportTable,
  Status,
  VolumeChart,
} from "@/components/consumption/Report";
import { lots, robotStatus } from "@/lib/consumption-data";
import {
  defaultFilter,
  getLotMetrics,
  lotMatches,
  percentage,
  productionRows,
  sum,
  volumeSeries,
  whole,
} from "@/lib/consumption";
import { useConsumption } from "@/lib/consumption-store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/carton-consumption")({
  head: () => ({ meta: [{ title: "Dashboard Konsumsi Carton | Carton Monitoring" }] }),
  component: ConsumptionDashboard,
});

function ConsumptionDashboard() {
  const state = useConsumption();
  const [filter, setFilter] = useState(defaultFilter);
  const matchingLots = lots.filter((lot) => lotMatches(lot, filter, state.master));
  const records = matchingLots.map((lot) => ({ lot, ...getLotMetrics(lot, state) }));
  const deposit = sum(matchingLots, (lot) => lot.packQty);
  const used = sum(records, (row) => row.used);
  const rejects = sum(records, (row) => row.rejected);
  const flagged = records.filter((row) => row.flagged);
  const firstLot = flagged[0]?.lot ?? matchingLots[0];
  const robots =
    (filter.date && filter.date !== defaultFilter.date) ||
    (filter.shift && filter.shift !== defaultFilter.shift)
      ? []
      : state.master.robots.filter(
          (robot) =>
            (!filter.area || robot.area === filter.area) &&
            (!filter.line ||
              robot.lines
                ?.split(",")
                .map((line) => line.trim())
                .includes(filter.line)),
        );

  return (
    <div className="space-y-4">
      <ReportHeader
        title="Dashboard konsumsi carton"
        summary="Deposit QR, pemakaian robot, dan reject per lot dan line."
        actions={
          <>
            <Link
              to="/lot-detail"
              search={{ lot: firstLot?.id ?? "" }}
              hash="input-reject"
              className={cn(buttonVariants({ variant: "outline" }))}
            >
              Input reject
            </Link>
            <Link to="/wms-upload" className={cn(buttonVariants())}>
              Ringkasan WMS
            </Link>
          </>
        }
      />
      <ReportFilters master={state.master} filter={filter} onChange={setFilter} />
      <Metrics
        items={[
          {
            label: "Deposit (scan)",
            value: whole(deposit),
            note: whole(records.length) + " pallet · QR",
          },
          { label: "Used (robot)", value: whole(used), note: "BOX COUNTER · PLC" },
          { label: "Reject carton", value: whole(rejects), note: "Input operator" },
          {
            label: "Saldo",
            value: whole(deposit - used - rejects),
            note: "Deposit − used − reject",
          },
          {
            label: "Yield",
            value: used + rejects ? percentage((100 * used) / (used + rejects)) : "—",
            note: "Used ÷ (used + reject)",
          },
          {
            label: "Lot flagged",
            value: whole(flagged.length),
            note: "Variance di luar ±1%",
            ...(flagged.length ? { tone: "danger" } : {}),
          },
        ]}
      />
      <Panel title="Lot per line" source="QR · PLC · Input">
        <ReportTable
          headers={[
            "Line · robot",
            "SKU",
            "Lot · pallet",
            "Supplier",
            "Deposit",
            "Used",
            "Reject",
            "Saldo",
            "Status",
          ]}
          rows={records.map(({ lot, used, rejected, balance, closed, flagged, variance }) => ({
            id: lot.id,
            cells: [
              lot.line + " · " + lot.robotId,
              state.master.sku.find((entry) => entry.id === lot.skuId)?.label ?? lot.skuId,
              <div>
                <Link
                  to="/lot-detail"
                  search={{ lot: lot.id }}
                  className="font-medium text-blue-700 underline-offset-2 hover:underline dark:text-blue-400"
                >
                  {lot.id}
                </Link>
                <div className="text-muted-foreground">{lot.palletId}</div>
              </div>,
              lot.supplier,
              whole(lot.packQty),
              whole(used),
              whole(rejected),
              whole(balance),
              <Status tone={flagged ? "danger" : closed ? "neutral" : "good"}>
                {flagged ? "Flagged " + percentage(variance) : closed ? "Closed" : "Running"}
              </Status>,
            ],
          }))}
        />
      </Panel>
      <div className="grid gap-4 lg:grid-cols-5">
        <Panel title="Result vs kapasitas per jam" source="PLC · Master" className="lg:col-span-3">
          <VolumeChart
            rows={volumeSeries(
              productionRows(filter, state.master, "hourly"),
              "hourly",
              !filter.date,
            )}
          />
        </Panel>
        <Panel title="Status robot" source="PLC" className="lg:col-span-2">
          <ReportTable
            headers={["Robot · line", "Status", "Speed", "Alarm aktif"]}
            rows={robots.map((robot) => {
              const status = robotStatus[robot.id];
              const alarm = state.master.alarms.find((entry) => entry.id === status?.alarm);
              return {
                id: robot.id,
                cells: [
                  robot.id + " · " + (robot.lines ?? "—"),
                  <Status
                    tone={
                      status?.state === "Run"
                        ? "good"
                        : status?.state === "Alarm"
                          ? "danger"
                          : "neutral"
                    }
                  >
                    {status?.state ?? "—"}
                  </Status>,
                  status ? percentage(status.speed) : "—",
                  alarm ? alarm.id + " " + alarm.label : (status?.alarm ?? "—"),
                ],
              };
            })}
          />
        </Panel>
      </div>
    </div>
  );
}

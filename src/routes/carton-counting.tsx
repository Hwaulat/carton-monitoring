import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { DataTable, type ColumnDef } from "@/components/dashboard/DataTable";
import { TimeRangeFilter } from "@/components/dashboard/TimeRangeFilter";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { exportToCsv, formatDateTimeWib, getWibDayRange } from "@/lib/formatters";
import { useMonitoring } from "@/lib/monitoring-context";
import { getCartonCountEvents } from "@/lib/oee-engine";
import type { CartonCountEvent } from "@/lib/types";

export const Route = createFileRoute("/carton-counting")({
  head: () => ({ meta: [{ title: "Carton Counting | Carton Monitoring" }] }),
  component: CartonCountingPage,
});

interface CountRow {
  id: string;
  conveyor: string;
  area: string;
  countingPoint: string;
  isExit: boolean;
  total: number;
  eventCount: number;
}

type EventRow = CartonCountEvent & { conveyor: string };

const countColumns: ColumnDef<CountRow>[] = [
  { key: "conveyor", label: "Conveyor", accessor: (row) => row.conveyor },
  { key: "area", label: "Area", accessor: (row) => row.area },
  { key: "point", label: "Counting point", accessor: (row) => row.countingPoint },
  { key: "exit", label: "Area exit", accessor: (row) => (row.isExit ? "Yes" : "—") },
  { key: "total", label: "Cartons", accessor: (row) => row.total, align: "right" },
  { key: "events", label: "Events", accessor: (row) => row.eventCount, align: "right" },
];

const eventColumns: ColumnDef<EventRow>[] = [
  { key: "time", label: "Counted at (WIB)", accessor: (row) => formatDateTimeWib(row.timestamp) },
  { key: "conveyor", label: "Conveyor", accessor: (row) => row.conveyor },
  { key: "point", label: "Counting point", accessor: (row) => row.countingPointId },
  { key: "product", label: "Product", accessor: (row) => row.product },
  { key: "size", label: "Carton size", accessor: (row) => row.cartonSize },
  {
    key: "units",
    label: "Units per carton",
    accessor: (row) => row.unitsPerCarton,
    align: "right",
  },
  { key: "increment", label: "Cartons counted", accessor: (row) => row.increment, align: "right" },
  {
    key: "productUnits",
    label: "Product units",
    accessor: (row) => row.increment * row.unitsPerCarton,
    align: "right",
  },
  { key: "sourceId", label: "Source event", accessor: (row) => row.sourceEventId },
  {
    key: "counter",
    label: "Sensor counter",
    accessor: (row) => row.counterValue ?? "—",
    align: "right",
  },
];

function CartonCountingPage() {
  const {
    areas,
    conveyors,
    cartonEvents,
    conveyorCartonCounts,
    periodStart,
    periodEnd,
    setPeriodRange,
    recordCartonCount,
  } = useMonitoring();
  const [areaId, setAreaId] = useState("ALL");
  const [conveyorId, setConveyorId] = useState("ALL");
  const [formOpen, setFormOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const [savedMessage, setSavedMessage] = useState("");
  const [activeView, setActiveView] = useState("conveyor");
  const countingConveyors = conveyors.filter((conveyor) => conveyor.countingPointId);
  const rows: CountRow[] = conveyors
    .filter(
      (conveyor) =>
        (areaId === "ALL" || conveyor.areaId === areaId) &&
        (conveyorId === "ALL" || conveyor.id === conveyorId),
    )
    .map((conveyor) => {
      const area = areas.find((entry) => entry.id === conveyor.areaId);
      const count = conveyorCartonCounts.get(conveyor.id);
      return {
        id: conveyor.id,
        conveyor: conveyor.code,
        area: area?.name ?? "Unknown",
        countingPoint: conveyor.countingPointId ?? "—",
        isExit: Boolean(
          conveyor.countingPointId && area?.exitCountingPointId === conveyor.countingPointId,
        ),
        total: count?.totalPassingEvents ?? 0,
        eventCount: count?.eventCount ?? 0,
      };
    });
  const start = Date.parse(periodStart);
  const end = Date.parse(periodEnd);
  const events = rows
    .flatMap((row) =>
      getCartonCountEvents(
        cartonEvents.filter((event) => event.conveyorId === row.id),
        start,
        end,
      ).map((event) => ({ ...event, conveyor: row.conveyor })),
    )
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));

  return (
    <div className="space-y-4">
      <TimeRangeFilter
        showAreaFilter
        showConveyorFilter
        showDateFilter
        selectedAreaId={areaId}
        selectedConveyorId={conveyorId}
        onAreaChange={(id) => {
          setAreaId(id);
          setConveyorId("ALL");
        }}
        onConveyorChange={setConveyorId}
      />
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#1c2028]">
        <div>
          <h2 className="text-sm font-medium">Area Exit Cartons</h2>
          <p className="mt-1 text-2xl font-bold tabular-nums">
            {rows
              .filter((row) => row.isExit)
              .reduce((sum, row) => sum + row.total, 0)
              .toLocaleString()}
          </p>
        </div>
        <Button
          type="button"
          onClick={() => {
            setFormError("");
            setSavedMessage("");
            setFormOpen(true);
          }}
        >
          Record carton count
        </Button>
      </section>
      {savedMessage && (
        <p className="text-sm text-emerald-700 dark:text-emerald-400" role="status">
          {savedMessage}
        </p>
      )}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Record carton count</DialogTitle>
            <DialogDescription>
              Use one record for cartons of the same size containing the same product and quantity
              per carton. Entries apply to the current demo session.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              const fields = new FormData(event.currentTarget);
              const read = (name: string) => String(fields.get(name) ?? "");
              const countedAt = read("countedAt");
              const timestamp = `${countedAt}+07:00`;
              const selectedConveyorId = read("conveyor");
              const error = recordCartonCount({
                conveyorId: selectedConveyorId,
                timestamp,
                product: read("product"),
                cartonSize: read("size"),
                unitsPerCarton: Number(read("units")),
                increment: Number(read("cartons")),
              });
              if (error) {
                setFormError(error);
                return;
              }
              const recordedAt = Date.parse(timestamp);
              if (recordedAt < start || recordedAt > end)
                setPeriodRange(...getWibDayRange(countedAt.slice(0, 10)));
              const selectedConveyor = countingConveyors.find(
                (conveyor) => conveyor.id === selectedConveyorId,
              );
              if (areaId !== "ALL" && selectedConveyor?.areaId !== areaId) setAreaId("ALL");
              if (conveyorId !== "ALL" && conveyorId !== selectedConveyorId) setConveyorId("ALL");
              setFormOpen(false);
              setActiveView("events");
              setSavedMessage("Carton count recorded.");
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-sm font-medium">
                <span>Conveyor</span>
                <select
                  name="conveyor"
                  required
                  defaultValue={
                    countingConveyors.some((conveyor) => conveyor.id === conveyorId)
                      ? conveyorId
                      : ""
                  }
                  className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
                >
                  <option value="" disabled>
                    Select a conveyor
                  </option>
                  {countingConveyors.map((conveyor) => (
                    <option key={conveyor.id} value={conveyor.id}>
                      {conveyor.code} · {conveyor.countingPointId}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-sm font-medium">
                <span>Counted at (WIB)</span>
                <Input
                  name="countedAt"
                  type="datetime-local"
                  required
                  defaultValue={formatDateTimeWib(periodEnd).slice(0, 16).replace(" ", "T")}
                  max="9999-12-31T23:59"
                />
              </label>
              <label className="space-y-1 text-sm font-medium">
                <span>Product or SKU</span>
                <Input name="product" required />
              </label>
              <label className="space-y-1 text-sm font-medium">
                <span>Carton size</span>
                <Input name="size" placeholder="360 × 240 × 160 mm" required />
              </label>
              <label className="space-y-1 text-sm font-medium">
                <span>Units per carton</span>
                <Input name="units" type="number" min={1} step={1} required />
              </label>
              <label className="space-y-1 text-sm font-medium">
                <span>Cartons counted</span>
                <Input name="cartons" type="number" min={1} step={1} required />
              </label>
            </div>
            {formError && (
              <p className="text-sm text-destructive" role="alert">
                {formError}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save count</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Tabs value={activeView} onValueChange={setActiveView}>
        <TabsList
          aria-label="Carton count views"
          className="grid w-full grid-cols-2 sm:inline-grid sm:w-auto"
        >
          <TabsTrigger value="conveyor">Count by Conveyor</TabsTrigger>
          <TabsTrigger value="events">Count by Events</TabsTrigger>
        </TabsList>
        <TabsContent value="conveyor" forceMount className="data-[state=inactive]:hidden">
          <DataTable
            title="Carton Counts by Conveyor"
            data={rows}
            columns={countColumns}
            keyField={(row) => row.id}
            onExport={(filtered) =>
              exportToCsv(
                "carton-counts.csv",
                countColumns.map((column) => column.label),
                filtered.map((row) => countColumns.map((column) => column.accessor(row))),
              )
            }
          />
        </TabsContent>
        <TabsContent value="events" forceMount className="data-[state=inactive]:hidden">
          <DataTable
            title="Carton Count Events"
            data={events}
            columns={eventColumns}
            keyField={(row) => row.id}
            onExport={(filtered) =>
              exportToCsv(
                "carton-count-events.csv",
                eventColumns.map((column) => column.label),
                filtered.map((row) => eventColumns.map((column) => column.accessor(row))),
              )
            }
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

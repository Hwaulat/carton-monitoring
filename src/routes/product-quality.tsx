import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  Metrics,
  Panel,
  ReportFilters,
  ReportHeader,
  ReportTable,
  selectClass,
} from "@/components/consumption/Report";
import { demoDate, lots, qualityReadings } from "@/lib/consumption-data";
import {
  decimal,
  defaultFilter,
  localDate,
  lotMatches,
  percentage,
  sum,
  whole,
} from "@/lib/consumption";
import { useConsumption } from "@/lib/consumption-store";

export const Route = createFileRoute("/product-quality")({
  head: () => ({ meta: [{ title: "Kualitas dan Berat | Carton Monitoring" }] }),
  component: ProductQuality,
});

function ProductQuality() {
  const { master } = useConsumption();
  const [filter, setFilter] = useState(defaultFilter);
  const [frequency, setFrequency] = useState("hourly");
  const [open, setOpen] = useState(false);
  const readings = qualityReadings.flatMap((read) => {
    const lot = lots.find((entry) => entry.line === read.line);
    if (!lot || !lotMatches(lot, filter, master)) return [];
    const sku = master.sku.find((entry) => entry.id === lot.skuId);
    return [{ ...read, sku: sku?.label ?? lot.skuId, standard: sku?.standardKg }];
  });
  const totalChecked = sum(readings, (row) => row.checked);
  const weighted = (rows: typeof readings, getValue: (item: (typeof readings)[number]) => number) =>
    sum(rows, (row) => row.checked * getValue(row)) / sum(rows, (row) => row.checked);
  const average = totalChecked ? weighted(readings, (row) => row.average) : null;
  const standard =
    totalChecked && readings.every((row) => row.standard !== undefined)
      ? weighted(readings, (row) => row.standard ?? 0)
      : null;
  const wd = (weight: number, target: number) => (100 * (weight - target)) / target;
  const times = readings.length
    ? frequency === "daily"
      ? [localDate(demoDate)]
      : [...new Set(readings.map((row) => row.time))].sort()
    : [];
  const chart = times.map((label) => {
    const rows = frequency === "daily" ? readings : readings.filter((row) => row.time === label);
    const avg = weighted(rows, (row) => row.average);
    const std = rows.every((row) => row.standard !== undefined)
      ? weighted(rows, (row) => row.standard ?? 0)
      : null;
    return {
      label,
      band: [Math.min(...rows.map((row) => row.min)), Math.max(...rows.map((row) => row.max))],
      average: avg,
      standard: std,
      wd: std ? Number(wd(avg, std).toFixed(3)) : null,
    };
  });
  const lines = [...new Set(readings.map((row) => row.line))].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true }),
  );
  const kg = (value: number | null) => (value === null ? "—" : decimal(value, 3) + " kg");

  return (
    <div className="space-y-4">
      <ReportHeader
        title="Kualitas & berat produk"
        summary="Berat aktual, weight deviation, tare, dan reject inspeksi palletizer."
        actions={
          <Button variant="outline" onClick={() => setOpen(true)}>
            Lihat weight record
          </Button>
        }
      />
      <ReportFilters
        master={master}
        filter={filter}
        onChange={setFilter}
        product
        extra={
          <Field label="Rentang tren">
            <select
              className={selectClass}
              value={frequency}
              onChange={(event) => setFrequency(event.target.value)}
            >
              <option value="hourly">Per jam</option>
              <option value="daily">Harian</option>
            </select>
          </Field>
        }
      />
      <Metrics
        items={[
          {
            label: "Berat rata-rata",
            value: kg(average),
            note: standard ? "Standar " + kg(standard) : "Berat aktual · PLC",
          },
          {
            label: "%WD",
            value: average !== null && standard ? percentage(wd(average, standard)) : "—",
            note: "Aktual vs standar",
          },
          {
            label: "Weight NG",
            value: whole(sum(readings, (row) => row.weightNg)),
            note: whole(totalChecked) + " carton diperiksa",
          },
          { label: "Camera NG", value: whole(sum(readings, (row) => row.cameraNg)) },
          { label: "Bottom sealer NG", value: whole(sum(readings, (row) => row.sealNg)) },
          {
            label: "Tare carton",
            value: kg(totalChecked ? weighted(readings, (row) => row.tare) : null),
            note: "Rata-rata · PLC",
          },
        ]}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Tren berat min, rata-rata, dan max" source="PLC · Master">
          {chart.length ? (
            <ResponsiveContainer width="100%" height={230} minWidth={0}>
              <ComposedChart data={chart}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis unit=" kg" tick={{ fontSize: 10 }} />
                <Tooltip
                  formatter={(value: number | number[]) =>
                    Array.isArray(value)
                      ? value.map((v) => decimal(v, 3)).join(" – ") + " kg"
                      : kg(value)
                  }
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area
                  dataKey="band"
                  name="Min–max"
                  fill="#93c5fd"
                  stroke="none"
                  isAnimationActive={false}
                />
                <Line
                  dataKey="average"
                  name="Rata-rata"
                  stroke="#2563eb"
                  isAnimationActive={false}
                />
                <Line
                  dataKey="standard"
                  name="Standar SKU"
                  stroke="#e65353"
                  strokeDasharray="5 3"
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Tidak ada rekaman berat untuk filter ini.
            </p>
          )}
        </Panel>
        <Panel title="Tren %WD" source="Kalkulasi">
          {chart.some((row) => row.wd !== null) ? (
            <ResponsiveContainer width="100%" height={230} minWidth={0}>
              <LineChart data={chart}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis unit="%" tick={{ fontSize: 10 }} />
                <Tooltip formatter={(value: number) => percentage(value)} />
                <Line
                  dataKey="wd"
                  name="%WD"
                  stroke="#059669"
                  strokeWidth={2}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Data berat dan standar SKU diperlukan.
            </p>
          )}
        </Panel>
      </div>
      <Panel title="Reject produk per line" source="PLC">
        <ReportTable
          headers={[
            "Line",
            "SKU",
            "Weight NG",
            "Camera NG",
            "Bottom sealer NG",
            "Total diperiksa",
            "Reject %",
          ]}
          rows={lines.map((line) => {
            const rows = readings.filter((row) => row.line === line);
            const [weight, camera, seal, checked] = [
              sum(rows, (row) => row.weightNg),
              sum(rows, (row) => row.cameraNg),
              sum(rows, (row) => row.sealNg),
              sum(rows, (row) => row.checked),
            ];
            return {
              id: line,
              cells: [
                line,
                rows[0]?.sku ?? "—",
                weight,
                camera,
                seal,
                whole(checked),
                checked ? percentage((100 * (weight + camera + seal)) / checked) : "—",
              ],
            };
          })}
        />
      </Panel>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] max-w-[calc(100%-1rem)] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>Weight record</DialogTitle>
            <DialogDescription>Data timbangan sesuai filter kualitas.</DialogDescription>
          </DialogHeader>
          <ReportTable
            headers={["Waktu (WIB)", "Line", "SKU", "Min", "Rata-rata", "Max", "Standar", "Tare"]}
            rows={readings.map((row) => ({
              id: row.line + "-" + row.time,
              cells: [
                row.time,
                row.line,
                row.sku,
                kg(row.min),
                kg(row.average),
                kg(row.max),
                kg(row.standard ?? null),
                kg(row.tare),
              ],
            }))}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

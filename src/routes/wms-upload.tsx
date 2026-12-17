import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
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
import {
  Field,
  Metrics,
  Panel,
  ReportHeader,
  ReportTable,
  Status,
  selectClass,
} from "@/components/consumption/Report";
import { wmsDemoDate } from "@/lib/consumption-data";
import { localDate, sum, whole, wmsRows } from "@/lib/consumption";
import { updateConsumption, useConsumption } from "@/lib/consumption-store";
import { exportToCsv, formatDateTimeWib } from "@/lib/formatters";

export const Route = createFileRoute("/wms-upload")({
  head: () => ({ meta: [{ title: "Upload WMS | Carton Monitoring" }] }),
  component: WmsUpload,
});

const headers = [
  "Production date",
  "Material ID",
  "Material name",
  "Goods recipient",
  "No lot",
  "Weight / Qty",
  "Adj.",
  "UoM",
  "Remark",
  "Status",
];

function WmsUpload() {
  const state = useConsumption();
  const [area, setArea] = useState("Masako");
  const [date, setDate] = useState(wmsDemoDate);
  const [status, setStatus] = useState("Open");
  const [editing, setEditing] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null);
  const allRows = wmsRows(state);
  const filtered = allRows.filter(
    (row) => (!area || row.area === area) && (!date || row.date === date),
  );
  const rows = filtered.filter((row) => !status || row.status === status);
  const openRows = rows.filter((row) => row.status === "Open");
  const selected = openRows.find((row) => row.id === editing);
  const lastExport = Object.values(state.wms)
    .flatMap((row) => (row.exportedAt ? [row.exportedAt] : []))
    .sort((a, b) => Date.parse(b) - Date.parse(a))[0];

  const upload = () => {
    const selectedIds = new Set(openRows.map((row) => row.id));
    const exportedAt = new Date().toISOString();
    let count = 0;
    const error = updateConsumption((current) => {
      const payload = wmsRows(current).filter(
        (row) => selectedIds.has(row.id) && row.status === "Open",
      );
      if (!payload.length) throw new Error("Tidak ada baris open yang dapat diproses.");
      const wms = { ...current.wms };
      for (const row of payload)
        wms[row.id] = { adjustment: row.adjustment, remark: row.remark, exportedAt };
      exportToCsv(
        "gi-consumption-wms.csv",
        headers,
        payload.map((row) => [
          row.date,
          row.materialId,
          row.materialName,
          row.recipient,
          row.lotId,
          row.quantity,
          row.adjustment,
          "PC",
          row.remark,
          "Closed",
        ]),
      );
      count = payload.length;
      return { ...current, wms };
    });
    if (!error) setStatus("Closed");
    setFeedback({
      text: error ?? whole(count) + " baris ditutup dalam simulasi WMS dan diekspor ke CSV.",
      error: error !== null,
    });
  };

  return (
    <div className="space-y-4">
      <ReportHeader
        title="Upload WMS"
        summary="Ringkasan harian GI Consumption per tanggal produksi, material, penerima, dan lot."
        actions={
          <>
            <Button
              variant="outline"
              disabled={!openRows.length}
              onClick={() => {
                setEditError(null);
                setEditing(openRows[0]?.id ?? null);
              }}
            >
              Edit adjustment
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button disabled={!openRows.length}>Upload WMS (demo)</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Proses {openRows.length} baris open?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Simulasi ini mengunduh CSV GI Consumption dan menutup baris di browser.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Batal</AlertDialogCancel>
                  <AlertDialogAction onClick={upload}>Proses upload demo</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 rounded-lg border bg-card p-3 sm:grid-cols-3 xl:max-w-3xl">
        <Field label="Area">
          <select
            className={selectClass}
            value={area}
            onChange={(event) => setArea(event.target.value)}
          >
            <option value="">Semua area</option>
            {[...new Set(allRows.map((row) => row.area))].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </Field>
        <Field label="Production date">
          <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </Field>
        <Field label="Status">
          <select
            className={selectClass}
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">Semua status</option>
            <option>Open</option>
            <option>Closed</option>
          </select>
        </Field>
      </div>
      <Metrics
        items={[
          { label: "Baris open", value: filtered.filter((row) => row.status === "Open").length },
          {
            label: "Total carton",
            value: whole(sum(filtered, (row) => row.quantity)),
            note: "PLC · UoM PC",
          },
          {
            label: "Adjustment",
            value: whole(sum(filtered, (row) => row.adjustment)),
            note: "Input operator",
          },
          {
            label: "Upload demo terakhir",
            value: lastExport ? formatDateTimeWib(lastExport).slice(0, 16) : "—",
            note: "WIB",
          },
        ]}
      />
      {feedback && (
        <p role={feedback.error ? "alert" : "status"} className="text-sm">
          {feedback.text}
        </p>
      )}
      <Panel title="Summary Daily GI Consumption" source="QR · PLC · Input">
        <ReportTable
          headers={headers}
          rows={rows.map((row) => ({
            id: row.id,
            cells: [
              localDate(row.date),
              row.materialId,
              row.materialName,
              row.recipient,
              row.lotId,
              whole(row.quantity),
              whole(row.adjustment),
              "PC",
              row.remark || "—",
              <Status tone={row.status === "Closed" ? "good" : "warning"}>{row.status}</Status>,
            ],
          }))}
        />
      </Panel>
      <Dialog
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit adjustment</DialogTitle>
            <DialogDescription>
              Adjustment dihitung dalam unit PC dan hanya berlaku pada baris open.
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <form
              key={selected.id}
              className="grid gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                const fields = new FormData(event.currentTarget);
                const numeric = String(fields.get("adjustment") ?? "");
                const adjustment = Number(numeric);
                const remark = String(fields.get("remark") ?? "").trim();
                const error = updateConsumption((current) => {
                  const live = wmsRows(current).find((row) => row.id === selected.id);
                  if (!live || live.status !== "Open") throw new Error("Baris ini sudah ditutup.");
                  if (
                    !numeric.trim() ||
                    !Number.isSafeInteger(adjustment) ||
                    live.quantity + adjustment < 0 ||
                    (adjustment !== 0 && !remark)
                  ) {
                    throw new Error(
                      "Masukkan adjustment bulat, saldo nonnegatif, dan remark untuk adjustment.",
                    );
                  }
                  return {
                    ...current,
                    wms: { ...current.wms, [selected.id]: { adjustment, remark } },
                  };
                });
                setEditError(error);
                if (!error) {
                  setEditing(null);
                  setFeedback({ text: "Adjustment tersimpan.", error: false });
                }
              }}
            >
              <Field label="Lot · material">
                <select
                  className={selectClass}
                  value={selected.id}
                  onChange={(event) => {
                    setEditing(event.target.value);
                    setEditError(null);
                  }}
                >
                  {openRows.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.lotId} · {row.materialId}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Adjustment">
                <Input
                  required
                  name="adjustment"
                  type="number"
                  min={-selected.quantity}
                  step={1}
                  defaultValue={selected.adjustment}
                />
              </Field>
              <Field label="Remark">
                <Input name="remark" defaultValue={selected.remark} />
              </Field>
              {editError && (
                <p role="alert" className="text-sm text-destructive">
                  {editError}
                </p>
              )}
              <DialogFooter>
                <Button type="submit">Simpan adjustment</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

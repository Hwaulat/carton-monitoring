import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import {
  Field,
  Panel,
  ReportHeader,
  ReportTable,
  Status,
  selectClass,
} from "@/components/consumption/Report";
import { lots } from "@/lib/consumption-data";
import { getLotMetrics, localDate, percentage, whole } from "@/lib/consumption";
import { updateConsumption, useConsumption } from "@/lib/consumption-store";
import { formatDateTimeWib } from "@/lib/formatters";

export const Route = createFileRoute("/lot-detail")({
  validateSearch: (search: Record<string, unknown>) => ({
    lot: typeof search["lot"] === "string" ? search["lot"] : "",
  }),
  head: () => ({ meta: [{ title: "Detail Lot dan Reject | Carton Monitoring" }] }),
  component: LotDetail,
});

function LotDetail() {
  const state = useConsumption();
  const { lot: lotId } = Route.useSearch();
  const navigate = Route.useNavigate();
  const lot =
    lots.find((entry) => entry.id === lotId) ?? lots.find((entry) => entry.id === "LT-2412-0431")!;
  const metrics = getLotMetrics(lot, state);
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null);

  const closeLot = () => {
    const error = updateConsumption((current) =>
      current.closedLots.includes(lot.id)
        ? current
        : { ...current, closedLots: [...current.closedLots, lot.id] },
    );
    setFeedback({ text: error ?? "Lot ditutup.", error: error !== null });
  };
  const sku = state.master.sku.find((entry) => entry.id === lot.skuId);
  const recipient = state.master.recipients.find((entry) => entry.id === lot.recipientId);

  return (
    <div className="space-y-4">
      <ReportHeader
        title={"Lot " + lot.id}
        summary="Identitas pallet, pemakaian dari robot, dan reject dari operator."
        actions={
          <>
            <Link to="/carton-consumption" className={buttonVariants({ variant: "outline" })}>
              Kembali
            </Link>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button disabled={metrics.closed}>
                  {metrics.closed ? "Lot closed" : "Tutup lot"}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Tutup {lot.id}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Penutupan mengakhiri pencatatan reject untuk lot ini.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Batal</AlertDialogCancel>
                  <AlertDialogAction onClick={closeLot}>Tutup lot</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        }
      />
      <div className="max-w-sm">
        <Field label="Pilih lot">
          <select
            className={selectClass}
            value={lot.id}
            onChange={(event) => {
              setFeedback(null);
              void navigate({ search: { lot: event.target.value }, replace: true });
            }}
          >
            {lots.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.id} · {entry.palletId} · {entry.line}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <Panel title="Identitas material" source="QR">
          <Facts
            entries={[
              ["No. Mat SAP (ItemID)", lot.materialId],
              ["Description", lot.description],
              ["Lot", lot.id],
              ["Batch vendor", lot.vendorBatch],
              ["Pack qty", whole(lot.packQty) + " pcs"],
              ["Pallet ID", lot.palletId],
              ["Supplier", lot.supplier],
              ["Manufacturer", lot.manufacturer],
              ["Prod. date", localDate(lot.manufacturedOn)],
              ["Exp. date", localDate(lot.expiresOn)],
            ]}
          />
        </Panel>
        <Panel title="Data scan (Record 1)" source="QR · Input">
          <Facts
            entries={[
              ["Line produksi", lot.line],
              ["SKU", sku?.label ?? lot.skuId],
              ["Discan oleh", lot.operator],
              ["Waktu scan (WIB)", formatDateTimeWib(lot.scannedAt)],
              ["Goods recipient", recipient?.label ?? lot.recipientId],
              ["Shift", lot.shift],
            ]}
          />
        </Panel>
        <Panel title="Saldo lot" source="Kalkulasi">
          <Facts
            entries={[
              ["Deposit", whole(lot.packQty)],
              ["Used", whole(metrics.used)],
              ["Reject", whole(metrics.rejected)],
              ["Saldo", whole(metrics.balance)],
              ["Variance", percentage(metrics.variance)],
            ]}
          />
          <div className="mt-3">
            <Status tone={metrics.flagged ? "danger" : metrics.closed ? "neutral" : "good"}>
              {metrics.flagged
                ? "Flagged · variance di luar ±1%"
                : metrics.closed
                  ? "Closed"
                  : "Running"}
            </Status>
          </div>
        </Panel>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Pemakaian dari robot (Record 2)" source="PLC">
          <ReportTable
            headers={["Waktu (WIB)", "Robot · line", "BOX COUNTER", "Tambah"]}
            rows={metrics.readings.map((row) => ({
              id: row.id,
              cells: [
                row.interval,
                lot.robotId + " · " + lot.line,
                whole(row.counter),
                "+" + whole(row.quantity),
              ],
            }))}
          />
        </Panel>
        <div id="input-reject">
          <Panel title="Input reject carton" source="Input">
            <form
              key={lot.id}
              className="mb-4 grid gap-3 sm:grid-cols-2"
              onSubmit={(event) => {
                event.preventDefault();
                const form = event.currentTarget;
                const data = new FormData(form);
                const quantity = Number(data.get("quantity"));
                const reasonId = String(data.get("reason") ?? "");
                const operator = String(data.get("operator") ?? "").trim();
                const error = updateConsumption((current) => {
                  if (getLotMetrics(lot, current).closed) throw new Error("Lot sudah ditutup.");
                  if (
                    !Number.isSafeInteger(quantity) ||
                    quantity < 1 ||
                    !operator ||
                    !current.master.rejectReasons.some((entry) => entry.id === reasonId)
                  ) {
                    throw new Error("Isi jumlah reject, alasan, dan nama operator.");
                  }
                  return {
                    ...current,
                    rejects: [
                      ...current.rejects,
                      {
                        id: crypto.randomUUID(),
                        lotId: lot.id,
                        quantity,
                        reasonId,
                        operator,
                        createdAt: new Date().toISOString(),
                      },
                    ],
                  };
                });
                if (!error) form.reset();
                setFeedback({ text: error ?? "Reject tersimpan.", error: error !== null });
              }}
            >
              <Field label="Shift">
                <Input readOnly value={lot.shift} />
              </Field>
              <Field label="Qty reject">
                <Input
                  name="quantity"
                  required
                  type="number"
                  min={1}
                  step={1}
                  disabled={metrics.closed}
                />
              </Field>
              <Field label="Alasan">
                <select name="reason" required className={selectClass} disabled={metrics.closed}>
                  <option value="">Pilih alasan</option>
                  {state.master.rejectReasons.map((reason) => (
                    <option key={reason.id} value={reason.id}>
                      {reason.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Operator">
                <Input name="operator" required disabled={metrics.closed} />
              </Field>
              <div>
                <Button type="submit" disabled={metrics.closed}>
                  Simpan reject
                </Button>
              </div>
            </form>
            {feedback && (
              <p className="mb-3 text-sm" role={feedback.error ? "alert" : "status"}>
                {feedback.text}
              </p>
            )}
            <ReportTable
              headers={["Waktu (WIB)", "Qty", "Alasan", "Oleh"]}
              empty="Belum ada reject untuk lot ini."
              rows={metrics.rejects.map((row) => ({
                id: row.id,
                cells: [
                  formatDateTimeWib(row.createdAt),
                  whole(row.quantity),
                  state.master.rejectReasons.find((entry) => entry.id === row.reasonId)?.label ??
                    row.reasonId,
                  row.operator,
                ],
              }))}
            />
          </Panel>
        </div>
      </div>
    </div>
  );
}

function Facts({ entries }: { entries: Array<[string, string]> }) {
  return (
    <dl className="divide-y text-xs">
      {entries.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-2 py-2">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="text-right font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

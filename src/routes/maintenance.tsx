import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Field,
  Metrics,
  Panel,
  ReportHeader,
  ReportTable,
  Status,
  selectClass,
} from "@/components/consumption/Report";
import { decimal, getDue, localDate } from "@/lib/consumption";
import { updateConsumption, useConsumption } from "@/lib/consumption-store";
import { formatDateTimeWib } from "@/lib/formatters";

export const Route = createFileRoute("/maintenance")({
  head: () => ({ meta: [{ title: "Maintenance Robot | Carton Monitoring" }] }),
  component: Maintenance,
});

function Maintenance() {
  const state = useConsumption();
  const [showDue, setShowDue] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [activeSchedule, setActiveSchedule] = useState("");
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const schedules = state.schedules.map((schedule) => ({
    ...schedule,
    ...getDue(schedule, state),
  }));
  const overdue = schedules.filter((row) => row.overdue);
  const selected = schedules.find((row) => row.id === activeSchedule);
  const sortedActivities = [...state.activities].sort((a, b) => b.date.localeCompare(a.date));
  const hours = (value: number) => decimal(value, 1) + " jam";

  return (
    <div className="space-y-4">
      <ReportHeader
        title="Maintenance"
        summary="Jadwal berbasis running hour dan riwayat aktivitas per robot."
        actions={
          <Button
            onClick={() => {
              setScheduleError(null);
              setShowAdd(true);
            }}
          >
            Tambah jadwal
          </Button>
        }
      />
      {overdue.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3">
          <div>
            <p className="text-sm font-semibold">{overdue.length} jadwal melewati running hour</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {overdue.map((row) => row.robotId + " · " + row.title).join(", ")}
            </p>
          </div>
          <a className={buttonVariants({ variant: "outline", size: "sm" })} href="#aktivitas">
            Catat aktivitas
          </a>
        </div>
      )}
      <Metrics
        items={[
          ...state.master.robots.map((robot) => ({
            label: "Running hour " + robot.id,
            value: robot.runningHours === undefined ? "—" : hours(robot.runningHours),
            note: robot.lines ?? "Master robot",
          })),
          {
            label: "Jatuh tempo dalam 7 hari",
            value: schedules.filter((row) => row.soon).length,
            note: "Estimasi dari jam operasi harian",
          },
        ]}
      />
      <Panel title="Jadwal maintenance" source="Input · Kalkulasi">
        <ReportTable
          headers={["Robot", "Aktivitas", "Interval", "Terakhir", "Jatuh tempo", "Status"]}
          rows={schedules.map((row) => ({
            id: row.id,
            cells: [
              row.robotId,
              row.title,
              hours(row.interval),
              hours(row.lastAtHours),
              hours(row.due),
              <Status tone={row.overdue ? "danger" : row.soon ? "warning" : "good"}>
                {row.overdue ? "Lewat tempo" : row.soon ? hours(row.remaining) + " lagi" : "Aman"}
              </Status>,
            ],
          }))}
        />
      </Panel>
      <div id="aktivitas" className="grid gap-4 xl:grid-cols-2">
        <Panel title="Catat aktivitas maintenance" source="Input">
          <form
            className="grid gap-3 sm:grid-cols-2"
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const fields = new FormData(form);
              const read = (name: string) => String(fields.get(name) ?? "").trim();
              const runningHours = Number(read("hours"));
              const error = updateConsumption((current) => {
                const schedule = current.schedules.find((row) => row.id === activeSchedule);
                if (
                  !schedule ||
                  !read("pic") ||
                  !read("date") ||
                  !read("hours") ||
                  !Number.isFinite(runningHours) ||
                  runningHours < schedule.lastAtHours
                ) {
                  throw new Error(
                    "Isi jadwal, tanggal, PIC, dan running hour yang tidak lebih kecil dari catatan terakhir.",
                  );
                }
                return {
                  ...current,
                  schedules: current.schedules.map((row) =>
                    row.id === schedule.id ? { ...row, lastAtHours: runningHours } : row,
                  ),
                  activities: [
                    ...current.activities,
                    {
                      id: crypto.randomUUID(),
                      scheduleId: schedule.id,
                      robotId: schedule.robotId,
                      title: schedule.title,
                      date: read("date"),
                      hours: runningHours,
                      pic: read("pic"),
                      notes: read("notes"),
                    },
                  ],
                };
              });
              if (!error) form.reset();
              setFeedback({
                text: error ?? "Aktivitas tersimpan dan jadwal diperbarui.",
                error: error !== null,
              });
            }}
          >
            <Field label="Robot · Aktivitas">
              <select
                required
                value={activeSchedule}
                className={selectClass}
                onChange={(event) => setActiveSchedule(event.target.value)}
              >
                <option value="">Pilih jadwal</option>
                {schedules.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.robotId} · {row.title}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Tanggal">
              <Input
                name="date"
                required
                type="date"
                defaultValue={formatDateTimeWib(Date.now()).slice(0, 10)}
              />
            </Field>
            <Field label="Running hour saat aktivitas">
              <Input
                key={selected?.id}
                name="hours"
                required
                type="number"
                min={0}
                step="any"
                defaultValue={selected?.current}
              />
            </Field>
            <Field label="PIC">
              <Input name="pic" required />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Catatan">
                <Textarea name="notes" rows={2} />
              </Field>
            </div>
            <div>
              <Button type="submit">Simpan aktivitas</Button>
            </div>
            {feedback && (
              <p role={feedback.error ? "alert" : "status"} className="text-sm sm:col-span-2">
                {feedback.text}
              </p>
            )}
          </form>
        </Panel>
        <Panel title="Riwayat aktivitas" source="Input">
          <ReportTable
            headers={["Tanggal", "Robot", "Aktivitas", "PIC", "Catatan"]}
            rows={sortedActivities.map((row) => ({
              id: row.id,
              cells: [localDate(row.date), row.robotId, row.title, row.pic, row.notes || "—"],
            }))}
          />
        </Panel>
      </div>
      <Dialog open={showDue && overdue.length > 0} onOpenChange={setShowDue}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Jadwal maintenance lewat tempo</DialogTitle>
            <DialogDescription>Running hour sudah mencapai batas maintenance.</DialogDescription>
          </DialogHeader>
          <ul className="space-y-2 text-sm">
            {overdue.map((row) => (
              <li key={row.id}>
                <strong>
                  {row.robotId} · {row.title}
                </strong>
                <br />
                {hours(row.current)} berjalan · jatuh tempo {hours(row.due)}
              </li>
            ))}
          </ul>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDue(false)}>
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tambah jadwal maintenance</DialogTitle>
            <DialogDescription>Atur interval berdasarkan running hour robot.</DialogDescription>
          </DialogHeader>
          <form
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              const robotId = String(data.get("robot") ?? "");
              const title = String(data.get("title") ?? "").trim();
              const interval = Number(data.get("interval"));
              const lastAtHours = Number(data.get("last"));
              const error = updateConsumption((current) => {
                if (
                  !title ||
                  !Number.isFinite(interval) ||
                  interval <= 0 ||
                  !Number.isFinite(lastAtHours) ||
                  lastAtHours < 0 ||
                  !current.master.robots.some((robot) => robot.id === robotId)
                ) {
                  throw new Error(
                    "Pilih robot serta masukkan aktivitas dan running hour yang valid.",
                  );
                }
                return {
                  ...current,
                  schedules: [
                    ...current.schedules,
                    { id: crypto.randomUUID(), robotId, title, interval, lastAtHours },
                  ],
                };
              });
              setScheduleError(error);
              if (!error) setShowAdd(false);
            }}
          >
            <Field label="Robot">
              <select name="robot" defaultValue="" required className={selectClass}>
                <option value="" disabled>
                  Pilih robot
                </option>
                {state.master.robots.map((robot) => (
                  <option key={robot.id} value={robot.id}>
                    {robot.id} · {robot.lines}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Aktivitas">
              <Input name="title" required />
            </Field>
            <Field label="Interval (jam)">
              <Input name="interval" required type="number" min="0.1" step="any" />
            </Field>
            <Field label="Maintenance terakhir (running hour)">
              <Input name="last" required type="number" min={0} step="any" />
            </Field>
            {scheduleError && (
              <p role="alert" className="text-sm text-destructive">
                {scheduleError}
              </p>
            )}
            <DialogFooter>
              <Button type="submit">Simpan jadwal</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

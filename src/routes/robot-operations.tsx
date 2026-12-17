import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Panel, ReportFilters, ReportHeader, ReportTable } from "@/components/consumption/Report";
import { alarmHistory, robotStateColors, robotStates, robotTimeline } from "@/lib/consumption-data";
import { defaultFilter } from "@/lib/consumption";
import { useConsumption } from "@/lib/consumption-store";
import { exportToCsv } from "@/lib/formatters";

export const Route = createFileRoute("/robot-operations")({
  head: () => ({ meta: [{ title: "Operasional Robot | Carton Monitoring" }] }),
  component: RobotOperations,
});

function RobotOperations() {
  const { master } = useConsumption();
  const [filter, setFilter] = useState(defaultFilter);
  const hasPeriod =
    (!filter.date || filter.date === defaultFilter.date) &&
    (!filter.shift || filter.shift === defaultFilter.shift);
  const robots = master.robots.filter(
    (robot) =>
      hasPeriod &&
      (!filter.area || robot.area === filter.area) &&
      (!filter.line || robot.lines?.split(",").some((line) => line.trim() === filter.line)),
  );
  const history = alarmHistory
    .filter((alarm) => robots.some((robot) => robot.id === alarm.robotId))
    .map((alarm) => ({
      ...alarm,
      description: master.alarms.find((entry) => entry.id === alarm.code)?.label ?? "—",
    }));
  const pareto = [...new Set(history.map((row) => row.code))]
    .map((code) => ({
      code,
      count: history.filter((row) => row.code === code).length,
    }))
    .sort((a, b) => b.count - a.count);
  const headers = ["Mulai (WIB)", "Robot", "Kode", "Deskripsi", "Durasi (menit)"];
  const rows = history.map((row) => ({
    id: row.robotId + "-" + row.time,
    cells: [row.time, row.robotId, row.code, row.description, row.minutes],
  }));

  return (
    <div className="space-y-4">
      <ReportHeader
        title="Operasional robot"
        summary="Status run, idle, alarm, dan changeover per robot."
        actions={
          <Button
            variant="outline"
            disabled={!rows.length}
            onClick={() =>
              exportToCsv(
                "riwayat-alarm.csv",
                headers,
                rows.map((row) => row.cells),
              )
            }
          >
            Export alarm
          </Button>
        }
      />
      <ReportFilters master={master} filter={filter} onChange={setFilter} />
      <div className="grid gap-4 lg:grid-cols-5">
        <Panel title="Time chart operation" source="PLC" className="lg:col-span-3">
          {!robots.length && (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Tidak ada status robot untuk filter ini.
            </p>
          )}
          {robots.length > 0 && (
            <div className="min-w-0 space-y-3">
              {robots.map((robot) => (
                <div
                  className="grid grid-cols-[minmax(5rem,8rem)_1fr] items-center gap-2"
                  key={robot.id}
                >
                  <span className="text-xs font-medium">
                    {robot.id} · {robot.lines || "—"}
                  </span>
                  <div className="flex h-5 overflow-hidden rounded bg-muted">
                    {(robotTimeline[robot.id] ?? []).map(([state, minutes], index) => (
                      <div
                        key={index}
                        title={state + " · " + minutes + " menit"}
                        aria-label={state + " selama " + minutes + " menit"}
                        className="h-full border-r border-background/70"
                        style={{
                          width: (minutes / 480) * 100 + "%",
                          backgroundColor: robotStateColors[state],
                        }}
                      />
                    ))}
                  </div>
                </div>
              ))}
              <div className="ml-[calc(8rem+0.5rem)] flex justify-between text-xs text-muted-foreground">
                {["06:00", "08:00", "10:00", "12:00", "14:00"].map((time) => (
                  <span key={time}>{time}</span>
                ))}
              </div>
              <ul className="mt-4 flex flex-wrap gap-3 text-xs">
                {robotStates.map((state) => (
                  <li key={state} className="flex items-center gap-1.5">
                    <span
                      className="size-2.5 rounded-sm"
                      style={{ backgroundColor: robotStateColors[state] }}
                    />
                    {state}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Panel>
        <Panel title="Pareto alarm" source="PLC · Master" className="lg:col-span-2">
          {pareto.length ? (
            <ResponsiveContainer width="100%" height={210} minWidth={0}>
              <BarChart data={pareto} layout="vertical">
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis dataKey="code" type="category" width={55} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar
                  dataKey="count"
                  name="Frekuensi"
                  fill="#e65353"
                  maxBarSize={24}
                  isAnimationActive={false}
                  radius={[0, 3, 3, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Tidak ada alarm pada periode ini.
            </p>
          )}
        </Panel>
      </div>
      <Panel title="Riwayat alarm" source="PLC">
        <ReportTable headers={headers} rows={rows} />
      </Panel>
    </div>
  );
}

import { useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { DataTable, type ColumnDef } from "@/components/dashboard/DataTable";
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
import { Field, ReportHeader, selectClass } from "@/components/consumption/Report";
import { masterSections, type MasterEntry, type MasterSection } from "@/lib/consumption-data";
import {
  masterEntry,
  masterForms,
  mergeMasterRows,
  parseMasterSheet,
} from "@/lib/consumption-master";
import { updateConsumption, useConsumption } from "@/lib/consumption-store";
import { exportToCsv } from "@/lib/formatters";

export const Route = createFileRoute("/master-data")({
  head: () => ({ meta: [{ title: "Master Data | Carton Monitoring" }] }),
  component: MasterDataPage,
});

function MasterDataPage() {
  const { master } = useConsumption();
  const [section, setSection] = useState<MasterSection>("sku");
  const [editing, setEditing] = useState<{ entry?: MasterEntry } | null>(null);
  const [preview, setPreview] = useState<{ section: MasterSection; entries: MasterEntry[] } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [reading, setReading] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const form = masterForms[section];
  const columns: ColumnDef<MasterEntry>[] = form.fields.map((field) => ({
    key: field.key,
    label: field.label,
    accessor: (row) => {
      const value = row[field.key];
      return (
        (field.reference
          ? master[field.reference].find((entry) => entry.id === value)?.label
          : value) ??
        value ??
        "—"
      );
    },
  }));

  return (
    <div className="space-y-4">
      <ReportHeader
        title="Master data"
        summary="Data acuan untuk laporan konsumsi, produksi, kualitas, robot, dan WMS."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={reading}
              onClick={() =>
                exportToCsv(
                  "template-" + section + ".csv",
                  form.fields.map((field) => field.label),
                  master[section].map((entry) =>
                    form.fields.map((field) => entry[field.key] ?? ""),
                  ),
                )
              }
            >
              Template CSV
            </Button>
            <Button variant="outline" disabled={reading} onClick={() => picker.current?.click()}>
              {reading ? "Membaca Excel…" : "Import Excel"}
            </Button>
            <Button
              disabled={reading}
              onClick={() => {
                setError(null);
                setEditing({});
              }}
            >
              Tambah
            </Button>
            <input
              ref={picker}
              type="file"
              accept=".xlsx"
              className="sr-only"
              aria-label="File Excel master"
              tabIndex={-1}
              onChange={async (event) => {
                const input = event.currentTarget;
                const file = input.files?.[0];
                input.value = "";
                if (!file) return;
                setReading(true);
                setError(null);
                setMessage("");
                try {
                  const { readSheet } = await import("read-excel-file/browser");
                  const sheet = await readSheet(file);
                  setPreview({ section, entries: parseMasterSheet(section, sheet, master) });
                } catch (failure) {
                  setError(failure instanceof Error ? failure.message : "File Excel gagal dibaca.");
                } finally {
                  setReading(false);
                }
              }}
            />
          </>
        }
      />
      {message && (
        <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">
          {message}
        </p>
      )}
      {error && !editing && !preview && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Tabs
        value={section}
        onValueChange={(value) => {
          setSection(value as MasterSection);
          setError(null);
          setMessage("");
        }}
      >
        <TabsList
          aria-label="Jenis master data"
          className="flex h-auto w-full flex-wrap justify-start gap-y-1"
        >
          {masterSections.map((key) => (
            <TabsTrigger key={key} value={key}>
              {masterForms[key].label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value={section}>
          <DataTable
            key={section}
            title={form.label}
            data={master[section]}
            columns={columns}
            keyField={(entry) => entry.id}
            renderActions={(entry) => (
              <Button
                size="sm"
                variant="outline"
                aria-label={"Edit " + entry.label}
                onClick={() => {
                  setError(null);
                  setEditing({ entry });
                }}
              >
                Edit
              </Button>
            )}
          />
        </TabsContent>
      </Tabs>
      <Dialog
        open={!!editing}
        onOpenChange={(open) => {
          if (!open) {
            setEditing(null);
            setError(null);
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{(editing?.entry ? "Edit " : "Tambah ") + form.label}</DialogTitle>
            <DialogDescription>Perubahan master tersimpan di browser.</DialogDescription>
          </DialogHeader>
          {editing && (
            <form
              className="grid gap-3 sm:grid-cols-2"
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                const error = updateConsumption((current) => {
                  const entry = masterEntry(section, (key) => data.get(key), current.master);
                  if (!editing.entry && current.master[section].some((row) => row.id === entry.id))
                    throw new Error("Kode " + entry.id + " sudah digunakan. Gunakan Edit.");
                  if (editing.entry && editing.entry.id !== entry.id)
                    throw new Error("Kode master tidak dapat diubah.");
                  return { ...current, master: mergeMasterRows(section, [entry], current.master) };
                });
                setError(error);
                if (!error) {
                  setEditing(null);
                  setMessage("Master " + form.label + " tersimpan.");
                }
              }}
            >
              {form.fields.map((field) => (
                <Field key={field.key} label={field.label}>
                  {field.reference ? (
                    <select
                      name={field.key}
                      defaultValue={editing.entry?.[field.key] ?? ""}
                      className={selectClass}
                      required={!field.optional}
                    >
                      <option value="">Pilih {field.label}</option>
                      {master[field.reference].map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {entry.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <Input
                      name={field.key}
                      defaultValue={editing.entry?.[field.key]}
                      required={!field.optional}
                      readOnly={field.key === "id" && !!editing.entry}
                      type={field.number ? "number" : "text"}
                      min={field.number?.min}
                      max={field.number?.max}
                      step={field.number?.integer ? 1 : "any"}
                      placeholder={field.key === "lines" ? "L8, L9, L10" : undefined}
                    />
                  )}
                </Field>
              ))}
              {error && (
                <p role="alert" className="text-sm text-destructive sm:col-span-2">
                  {error}
                </p>
              )}
              <DialogFooter className="sm:col-span-2">
                <Button type="submit">Simpan</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!preview}
        onOpenChange={(open) => {
          if (!open) {
            setPreview(null);
            setError(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Import {preview ? masterForms[preview.section].label : "Excel"}
            </DialogTitle>
            <DialogDescription>Baris dengan kode yang sama akan diperbarui.</DialogDescription>
          </DialogHeader>
          {preview && <p className="text-sm">{preview.entries.length} baris siap diimpor.</p>}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button
              disabled={!preview}
              onClick={() => {
                if (!preview) return;
                const error = updateConsumption((current) => ({
                  ...current,
                  master: mergeMasterRows(preview.section, preview.entries, current.master),
                }));
                setError(error);
                if (!error) {
                  setSection(preview.section);
                  setMessage(preview.entries.length + " baris berhasil diimpor.");
                  setPreview(null);
                }
              }}
            >
              Simpan import
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

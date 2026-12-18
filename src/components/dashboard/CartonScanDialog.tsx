import { useRef, useState, type ReactNode } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { readScannedTags, saveCartonScan, type CartonScanSession } from "@/lib/carton-scan";
import { formatDateTimeWib } from "@/lib/formatters";
import { useMonitoring } from "@/lib/monitoring-context";
import type { CartonTagDetails } from "@/lib/types";

type Draft = Omit<CartonScanSession, "stoppedAt" | "savedAt"> & { stoppedAt: string | null };

interface CartonScanDialogProps {
  onClose: () => void;
  onSave: (session: CartonScanSession) => void;
}

const selectStyle = "h-9 w-full rounded-md border border-input bg-background px-3";
const textFields = [
  ["product", "Product"],
  ["materialNumber", "No. Mat SAP"],
  ["description", "Description"],
  ["skuNumber", "No. SKU SAP"],
  ["recipientName", "Recipient Name"],
  ["lotNumber", "Lot No."],
  ["vendorBatch", "Batch Vendor"],
  ["productionLine", "Production Line"],
  ["cartonSize", "Carton Size"],
] as const;
const quantityFields = [
  ["quantityUsed", "Quantity Used", 0],
  ["quantityScanned", "Quantity Scan", 1],
] as const;

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1 text-sm font-medium">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function CartonScanDialog({ onClose, onSave }: CartonScanDialogProps) {
  const { areas, conveyors } = useMonitoring();
  const [selectedArea, setSelectedArea] = useState("");
  const [selectedConveyor, setSelectedConveyor] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [scanInput, setScanInput] = useState("");
  const scanField = useRef<HTMLTextAreaElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const conveyor = conveyors.find((entry) => entry.id === selectedConveyor);
  const activeTag = draft?.tags.find((tag) => tag.tagId === editingId);

  const addTags = () => {
    if (!draft || !scanInput.trim()) return;
    const added = readScannedTags(scanInput, draft.tags, new Date().toISOString());
    setDraft({ ...draft, tags: [...draft.tags, ...added] });
    setFeedback(
      added.length ? `${added.length} tag(s) added.` : "These tags are already in this session.",
    );
    setScanInput("");
    scanField.current?.focus();
  };

  const stop = () => {
    if (!draft) return;
    const stoppedAt = new Date().toISOString();
    const tags = [...draft.tags, ...readScannedTags(scanInput, draft.tags, stoppedAt)];
    if (!tags.length) return;
    setDraft({ ...draft, stoppedAt, tags });
    setSelectedIds(tags.map((tag) => tag.tagId));
    setEditingId(tags[0]?.tagId ?? null);
    setScanInput("");
    setFeedback("");
  };

  const editTag = (details: Partial<CartonTagDetails>) => {
    if (!draft || !editingId) return;
    setDraft({
      ...draft,
      tags: draft.tags.map((tag) =>
        tag.tagId === editingId ? { ...tag, details: { ...tag.details, ...details } } : tag,
      ),
    });
  };

  const save = () => {
    if (!draft?.stoppedAt) return;
    const result = saveCartonScan(
      {
        ...draft,
        stoppedAt: draft.stoppedAt,
        savedAt: new Date().toISOString(),
      },
      conveyor,
    );
    if ("error" in result) {
      setError(result.error);
      if (result.tagId) setEditingId(result.tagId);
      return;
    }
    onSave(result.session);
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className="max-h-[90vh] w-[calc(100%_-_2rem)] max-w-[1000px] overflow-y-auto"
        onInteractOutside={(event) => {
          if (draft) event.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle>New Carton Scan Session</DialogTitle>
          <DialogDescription>
            {draft
              ? `${conveyor?.code} · ${draft.operatorName} · Started ${formatDateTimeWib(draft.startedAt)} WIB`
              : "Choose an area and conveyor and enter the operator to start scanning."}
          </DialogDescription>
        </DialogHeader>
        {!draft ? (
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              const fields = new FormData(event.currentTarget);
              const operatorName = String(fields.get("operator") ?? "").trim();
              if (!operatorName) {
                setError("Enter the operator name.");
                return;
              }
              setDraft({
                id: `CC-${crypto.randomUUID()}`,
                areaId: selectedArea,
                conveyorId: selectedConveyor,
                operatorName,
                operatorNik: String(fields.get("nik") ?? "").trim(),
                startedAt: new Date().toISOString(),
                stoppedAt: null,
                tags: [],
              });
              setError("");
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Area">
                <select
                  className={selectStyle}
                  value={selectedArea}
                  required
                  onChange={(event) => {
                    setSelectedArea(event.target.value);
                    setSelectedConveyor("");
                  }}
                >
                  <option value="" disabled>
                    Select an area
                  </option>
                  {areas.map((area) => (
                    <option key={area.id} value={area.id}>
                      {area.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Conveyor">
                <select
                  className={selectStyle}
                  value={selectedConveyor}
                  required
                  disabled={!selectedArea}
                  onChange={(event) => setSelectedConveyor(event.target.value)}
                >
                  <option value="" disabled>
                    Select a conveyor
                  </option>
                  {conveyors
                    .filter((entry) => entry.areaId === selectedArea)
                    .map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.code} · {entry.name}
                      </option>
                    ))}
                </select>
              </Field>
              <Field label="Operator">
                <Input name="operator" required />
              </Field>
              <Field label="Operator NIK (optional)">
                <Input name="nik" />
              </Field>
            </div>
            <DialogFooter>
              <Button type="submit" disabled={!conveyor}>
                Start scan
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <>
            {!draft.stoppedAt && (
              <div className="space-y-2">
                <Field label="Scan tags">
                  <Textarea
                    ref={scanField}
                    autoFocus
                    value={scanInput}
                    rows={3}
                    placeholder="TAG001 - Air Mineral 600 ml"
                    onChange={(event) => setScanInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (
                        event.key === "Enter" &&
                        !event.shiftKey &&
                        !event.nativeEvent.isComposing
                      ) {
                        event.preventDefault();
                        addTags();
                      }
                    }}
                  />
                </Field>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    type="button"
                    onClick={addTags}
                    disabled={!scanInput.trim()}
                  >
                    Add tags
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    Scan with an Enter-terminated reader or paste one tag per line.
                  </p>
                </div>
              </div>
            )}
            <section className="space-y-2" aria-label="Tags in this session">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <h3 className="font-semibold">{draft.tags.length} scanned tags</h3>
                {draft.stoppedAt && <p>Stopped {formatDateTimeWib(draft.stoppedAt)} WIB</p>}
              </div>
              {draft.tags.length > 0 && (
                <div className="max-h-52 overflow-auto rounded-md border">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-muted">
                      <tr>
                        {draft.stoppedAt && (
                          <th className="px-2 py-2">
                            <input
                              type="checkbox"
                              aria-label="Select all tags"
                              checked={selectedIds.length === draft.tags.length}
                              onChange={(event) =>
                                setSelectedIds(
                                  event.target.checked ? draft.tags.map((tag) => tag.tagId) : [],
                                )
                              }
                            />
                          </th>
                        )}
                        <th className="px-2 py-2">Tag / Product</th>
                        <th className="px-2 py-2">No. SKU SAP</th>
                        <th className="px-2 py-2">Production Line</th>
                        <th className="px-2 py-2">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {draft.tags.map((tag) => (
                        <tr key={tag.tagId} className="border-t">
                          {draft.stoppedAt && (
                            <td className="px-2 py-1">
                              <input
                                type="checkbox"
                                aria-label={`Select ${tag.tagId}`}
                                checked={selectedIds.includes(tag.tagId)}
                                onChange={(event) =>
                                  setSelectedIds(
                                    event.target.checked
                                      ? [...selectedIds, tag.tagId]
                                      : selectedIds.filter((id) => id !== tag.tagId),
                                  )
                                }
                              />
                            </td>
                          )}
                          <td className="px-2 py-1">
                            {tag.tagId}
                            {tag.details.product && ` - ${tag.details.product}`}
                          </td>
                          <td className="px-2 py-1">{tag.details.skuNumber || "—"}</td>
                          <td className="px-2 py-1">{tag.details.productionLine || "—"}</td>
                          <td className="flex gap-1 px-2 py-1">
                            {draft.stoppedAt && (
                              <Button
                                type="button"
                                variant={editingId === tag.tagId ? "secondary" : "ghost"}
                                size="sm"
                                aria-label={`Edit ${tag.tagId}`}
                                onClick={() => setEditingId(tag.tagId)}
                              >
                                Edit
                              </Button>
                            )}
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              aria-label={`Remove ${tag.tagId}`}
                              onClick={() => {
                                const tags = draft.tags.filter(
                                  (entry) => entry.tagId !== tag.tagId,
                                );
                                setDraft({ ...draft, tags });
                                setSelectedIds(selectedIds.filter((id) => id !== tag.tagId));
                                if (editingId === tag.tagId) setEditingId(tags[0]?.tagId ?? null);
                              }}
                            >
                              Remove
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
            {draft.stoppedAt && draft.tags.length > 0 && (
              <form
                className="grid items-end gap-3 rounded-md border bg-muted/50 p-3 sm:grid-cols-3"
                aria-label="Assign selected tags"
                onSubmit={(event) => {
                  event.preventDefault();
                  const fields = new FormData(event.currentTarget);
                  const skuNumber = String(fields.get("sku") ?? "").trim();
                  const productionLine = String(fields.get("line") ?? "").trim();
                  if (!skuNumber || !productionLine) {
                    setError("Enter both the SKU and the production line.");
                    return;
                  }
                  const picked = new Set(selectedIds);
                  setDraft({
                    ...draft,
                    tags: draft.tags.map((tag) =>
                      picked.has(tag.tagId)
                        ? { ...tag, details: { ...tag.details, skuNumber, productionLine } }
                        : tag,
                    ),
                  });
                  setError("");
                  setFeedback(`SKU and line assigned to ${picked.size} tag(s).`);
                }}
              >
                <Field label="Assign No. SKU SAP">
                  <Input name="sku" required />
                </Field>
                <Field label="Assign Production Line">
                  <Input name="line" required />
                </Field>
                <Button type="submit" disabled={!selectedIds.length}>
                  Apply to {selectedIds.length} selected
                </Button>
              </form>
            )}
            {draft.stoppedAt && activeTag && (
              <fieldset className="grid gap-3 rounded-md border p-3 sm:grid-cols-2 lg:grid-cols-3">
                <legend className="px-1 text-sm font-semibold">
                  Details for {activeTag.tagId}
                </legend>
                {textFields.map(([key, label]) => (
                  <Field key={key} label={label}>
                    <Input
                      value={activeTag.details[key]}
                      onChange={(event) => editTag({ [key]: event.target.value })}
                    />
                  </Field>
                ))}
                {quantityFields.map(([key, label, min]) => (
                  <Field key={key} label={label}>
                    <Input
                      type="number"
                      min={min}
                      step={1}
                      value={Number.isNaN(activeTag.details[key]) ? "" : activeTag.details[key]}
                      onChange={(event) => editTag({ [key]: event.target.valueAsNumber })}
                    />
                  </Field>
                ))}
              </fieldset>
            )}
            {feedback && (
              <p role="status" className="text-sm text-muted-foreground">
                {feedback}
              </p>
            )}
            <DialogFooter>
              {draft.stoppedAt ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setDraft({ ...draft, stoppedAt: null });
                      setError("");
                      setFeedback("");
                    }}
                  >
                    Resume scan
                  </Button>
                  <Button type="button" disabled={!draft.tags.length} onClick={save}>
                    Save session
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  disabled={!draft.tags.length && !scanInput.trim()}
                  onClick={stop}
                >
                  Stop scan
                </Button>
              )}
            </DialogFooter>
          </>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}

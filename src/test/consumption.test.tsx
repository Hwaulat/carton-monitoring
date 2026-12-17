import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initialMaster } from "@/lib/consumption-data";
import { defaultFilter, productionRows, productionTotals } from "@/lib/consumption";
import { mergeMasterRows, parseMasterSheet } from "@/lib/consumption-master";
import { Route as MaintenanceRoute } from "@/routes/maintenance";
import { Route as WmsRoute } from "@/routes/wms-upload";

describe("Carton Consumption web workflows", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it("uses capacity once for multiple counter readings on the same line and hour", () => {
    const rows = productionRows({ ...defaultFilter, line: "L10" }, initialMaster, "hourly");
    expect(productionTotals(rows)).toMatchObject({ result: 1228, target: 3600 });
  });

  it("validates workbook columns and updates matching master IDs", () => {
    const sku = parseMasterSheet(
      "sku",
      [
        [
          "SKU SAP",
          "Nama SKU",
          "Grouping",
          "Material carton",
          "Pcs / carton",
          "Berat standar (kg)",
        ],
        ["2000110254", "TIB 1L updated", "Masako refill", "1000231457", 12, 7.6],
      ],
      initialMaster,
    );
    expect(
      mergeMasterRows("sku", sku, initialMaster).sku.find((row) => row.id === "2000110254"),
    ).toMatchObject({
      label: "TIB 1L updated",
      groupId: "REFILL",
      standardKg: 7.6,
    });
    expect(() => parseMasterSheet("sku", [["SKU SAP"], ["123"]], initialMaster)).toThrow(
      "Nama SKU",
    );
  });

  it("saves a WMS adjustment, exports the open batch and restores its closed status", () => {
    const Wms = WmsRoute.options.component!;
    const fixture = render(<Wms />);
    fireEvent.click(screen.getByRole("button", { name: "Edit adjustment" }));
    const edit = within(screen.getByRole("dialog"));
    fireEvent.change(edit.getByLabelText("Adjustment"), { target: { value: "-3" } });
    fireEvent.change(edit.getByLabelText("Remark"), { target: { value: "Carton penyok" } });
    fireEvent.click(edit.getByRole("button", { name: "Simpan adjustment" }));
    expect(screen.getByRole("status")).toHaveTextContent("Adjustment tersimpan");
    expect(screen.getByRole("cell", { name: "Carton penyok" })).toBeVisible();

    vi.stubGlobal(
      "URL",
      Object.assign(class extends window.URL {}, {
        createObjectURL: vi.fn(() => "blob:fixture"),
        revokeObjectURL: vi.fn(),
      }),
    );
    const download = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    try {
      fireEvent.click(screen.getByRole("button", { name: "Upload WMS (demo)" }));
      fireEvent.click(
        within(screen.getByRole("alertdialog")).getByRole("button", { name: "Proses upload demo" }),
      );
      expect(download).toHaveBeenCalledOnce();
      expect(screen.getByRole("status")).toHaveTextContent("4 baris ditutup");
      expect(screen.getAllByRole("cell", { name: "Closed" })).toHaveLength(4);
      fixture.unmount();
      render(<Wms />);
      expect(screen.getByRole("cell", { name: "Tidak ada data untuk filter ini." })).toBeVisible();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("records maintenance and clears the overdue schedule using running hours", () => {
    const Maintenance = MaintenanceRoute.options.component!;
    render(<Maintenance />);
    const due = within(screen.getByRole("dialog"));
    expect(due.getByText("RB3 · Ganti vacuum pad")).toBeVisible();
    fireEvent.click(due.getByRole("button", { name: "Tutup" }));
    fireEvent.change(screen.getByLabelText("Robot · Aktivitas"), { target: { value: "MT-1" } });
    fireEvent.change(screen.getByLabelText("PIC"), { target: { value: "Teknisi Demo" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan aktivitas" }));
    expect(screen.getByRole("status")).toHaveTextContent("Aktivitas tersimpan");
    expect(screen.getByRole("cell", { name: "Teknisi Demo" })).toBeVisible();
    expect(screen.queryByText("Lewat tempo")).not.toBeInTheDocument();
  });
});

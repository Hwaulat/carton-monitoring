import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { exportToCsv } from "@/lib/formatters";
import { INITIAL_SCAN_ITEMS, INITIAL_SCAN_TRANSACTIONS } from "@/lib/mock-data";
import { MonitoringProvider } from "@/lib/monitoring-context";
import { buildCartonTraceability } from "@/lib/oee-engine";
import { Route as CartonCountingRoute } from "@/routes/carton-counting";
import { Route as CartonTrackingRoute } from "@/routes/carton-tracking";
import { Route as ScanTransactionsRoute } from "@/routes/scan-transactions";

vi.mock("@/lib/formatters", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/formatters")>()),
  exportToCsv: vi.fn(),
}));

describe("carton scan sessions", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.mocked(exportToCsv).mockClear();
  });

  it("keeps the conveyor and event views in Carton Counting", () => {
    const CartonCounting = CartonCountingRoute.options.component!;
    render(
      <MonitoringProvider>
        <CartonCounting />
      </MonitoringProvider>,
    );
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "Count by Conveyor",
      "Count by Events",
    ]);
    expect(screen.queryByRole("button", { name: "New scan session" })).not.toBeInTheDocument();
  });

  it("scans multiple unique tags, assigns SKU and line, and restores the saved session", async () => {
    const ScanTransactions = ScanTransactionsRoute.options.component!;
    const workspace = render(
      <MonitoringProvider>
        <ScanTransactions />
      </MonitoringProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "New scan session" }));
    const dialog = within(screen.getByRole("dialog"));
    const change = (label: string, value: string) =>
      fireEvent.change(dialog.getByLabelText(label, { exact: true }), { target: { value } });
    const click = (name: string) => fireEvent.click(dialog.getByRole("button", { name }));

    change("Area", "area-b");
    change("Conveyor", "conv-b2");
    change("Operator", "Operator Test");
    click("Start scan");
    change("Scan tags", "TAG101 - Air Mineral 600 ml");
    fireEvent.keyDown(dialog.getByLabelText("Scan tags"), { key: "Enter" });
    change("Scan tags", "TAG102 - Air Mineral 600 ml\ntag101");
    click("Add tags");
    expect(dialog.getByText("2 scanned tags")).toBeVisible();
    click("Stop scan");

    change("Assign No. SKU SAP", "SKU-600");
    change("Assign Production Line", "Line 01");
    click("Apply to 2 selected");
    fireEvent.click(dialog.getByRole("checkbox", { name: "Select TAG101" }));
    change("Assign No. SKU SAP", "SKU-601");
    change("Assign Production Line", "Line 02");
    click("Apply to 1 selected");
    click("Save session");
    expect(dialog.getByRole("alert")).toHaveTextContent("Complete the details for TAG101");

    for (const tag of ["TAG101", "TAG102"]) {
      click(`Edit ${tag}`);
      change("No. Mat SAP", "MAT-600");
      change("Description", "Karton 24 botol");
      change("Recipient Name", "Gudang Demo");
      change("Lot No.", "LOT-601");
      change("Batch Vendor", "BATCH-601");
      change("Quantity Used", tag === "TAG101" ? "0" : "24");
      change("Quantity Scan", tag === "TAG101" ? "2" : "1");
      change("Carton Size", "360 x 240 x 160 mm");
    }
    click("Save session");
    const savedRow = await screen.findByRole("row", { name: /Operator Test/ });
    const cells = within(savedRow).getAllByRole("cell");
    expect(cells.slice(7, 10).map((cell) => cell.textContent)).toEqual(
      Array(3).fill(expect.stringMatching(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/)),
    );
    expect(savedRow).toHaveTextContent("2");
    workspace.unmount();

    const restoredWorkspace = render(
      <MonitoringProvider>
        <ScanTransactions />
      </MonitoringProvider>,
    );
    const restored = await screen.findByRole("row", { name: /Operator Test/ });
    expect(restored).toHaveTextContent("Area B — Packing & Sealing");
    expect(restored).toHaveTextContent("CV-B02");
    fireEvent.click(within(restored).getByRole("button", { name: /View tags for/ }));
    const tags = within(screen.getByRole("dialog"));
    expect(tags.getByRole("row", { name: /TAG101/ })).toHaveTextContent(/SKU-600.*Line 01/);
    expect(tags.getByRole("row", { name: /TAG102/ })).toHaveTextContent(/SKU-601.*Line 02/);
    expect(tags.queryByLabelText(/First Seen/)).not.toBeInTheDocument();
    fireEvent.click(tags.getByRole("button", { name: "Close" }));

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Tag Report" }), { button: 0 });
    fireEvent.change(screen.getByLabelText("Filter Production Line"), {
      target: { value: "Line 01" },
    });
    expect(screen.getByRole("row", { name: /TAG101/ })).toBeVisible();
    expect(screen.queryByRole("row", { name: /TAG102/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Export" }));
    expect(exportToCsv).toHaveBeenLastCalledWith(
      "scan-tag-report.csv",
      expect.arrayContaining(["Tag ID", "Quantity Used", "Quantity Scan", "Lot No."]),
      expect.arrayContaining([
        expect.arrayContaining(["TAG101", "MAT-600", "SKU-600", "LOT-601", "Line 01", 0, 2]),
      ]),
    );
    expect(vi.mocked(exportToCsv).mock.lastCall?.[2].flat()).not.toContain("TAG102");
    restoredWorkspace.unmount();

    const CartonTracking = CartonTrackingRoute.options.component!;
    render(
      <MonitoringProvider>
        <CartonTracking />
      </MonitoringProvider>,
    );
    fireEvent.change(screen.getByLabelText(/Tag ID, Carton ID/), { target: { value: "SKU-601" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(screen.getByRole("heading", { name: "Latest Tag Details" })).toBeVisible();
    const history = screen.getByRole("row", { name: /TAG102/ });
    expect(history).toHaveTextContent(
      /MAT-600.*Karton 24 botol.*SKU-601.*Gudang Demo.*LOT-601.*BATCH-601.*Line 02/,
    );
    fireEvent.click(screen.getByRole("button", { name: "Export" }));
    expect(exportToCsv).toHaveBeenLastCalledWith(
      "carton-scan-history.csv",
      expect.arrayContaining(["Tag ID", "Quantity Used", "Quantity Scan"]),
      [expect.arrayContaining(["TAG102", "SKU-601", "Line 02", 24, 1])],
    );
  }, 20_000);

  it("retains each scan's quantities and the carton mapping known at the time", () => {
    const firstTx = INITIAL_SCAN_TRANSACTIONS[0]!;
    const firstScan = INITIAL_SCAN_ITEMS[0]!;
    const laterTx = { ...firstTx, id: "later", savedAt: "2026-12-06T02:00:00Z" };
    const laterScan = {
      ...firstScan,
      id: "later-tag",
      transactionId: laterTx.id,
      firstSeenAt: null,
      details: { ...firstScan.details!, quantityUsed: 0, quantityScanned: 2, productionLine: "L2" },
    };
    const result = buildCartonTraceability(
      firstScan.tagId,
      [firstTx, laterTx],
      [firstScan, laterScan],
      [],
      [],
      [
        {
          tagId: firstScan.tagId,
          cartonId: "C2",
          mappedAt: "2026-12-06T01:00:00Z",
          unitsPerCarton: 24,
        },
      ],
    );

    expect(result?.history).toMatchObject([
      {
        cartonId: "C2",
        unitsPerCarton: 24,
        details: { quantityUsed: 0, quantityScanned: 2, productionLine: "L2" },
      },
      {
        cartonId: null,
        unitsPerCarton: null,
        details: { quantityUsed: 24, quantityScanned: 1, productionLine: "Line 01" },
      },
    ]);
    expect(result?.details).toEqual(laterScan.details);
  });
});

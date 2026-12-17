import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { MonitoringProvider } from "@/lib/monitoring-context";
import { Route as CartonCountingRoute } from "@/routes/carton-counting";
import { Route as ScanTransactionsRoute } from "@/routes/scan-transactions";

describe("carton scan sessions", () => {
  beforeEach(() => window.localStorage.clear());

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
      change("Lot. No", "LOT-601");
      change("Batch Vendor", "BATCH-601");
      change("Quantity Used", "24");
      change("Quantity Scan", "1");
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

    render(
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
  }, 20_000);
});

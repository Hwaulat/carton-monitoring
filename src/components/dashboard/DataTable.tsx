import React, { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Download, Table2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ColumnDef<T> {
  key: string;
  label: string;
  accessor: (row: T) => string | number;
  render?: (row: T, index: number) => React.ReactNode;
  filterable?: boolean;
  sortable?: boolean;
  align?: "left" | "right" | "center";
  className?: string;
}

interface DataTableProps<T> {
  title: string;
  data: T[];
  columns: ColumnDef<T>[];
  keyField: (row: T) => string;
  onExport?: (filteredRows: T[]) => void;
  actionsHeader?: string;
  renderActions?: (row: T) => React.ReactNode;
  emptyMessage?: string;
}

export function DataTable<T>({
  title,
  data,
  columns,
  keyField,
  onExport,
  actionsHeader = "Action",
  renderActions,
  emptyMessage = "No matching records found.",
}: DataTableProps<T>) {
  const [pageSize, setPageSize] = useState<number>(10);
  const [page, setPage] = useState<number>(1);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [filters, setFilters] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    return data.filter((row) => {
      for (const col of columns) {
        const q = (filters[col.key] ?? "").trim().toLowerCase();
        if (!q) continue;
        const val = String(col.accessor(row) ?? "").toLowerCase();
        if (!val.includes(q)) return false;
      }
      return true;
    });
  }, [data, columns, filters]);

  const sorted = useMemo(() => {
    if (!sortKey) return filtered;
    const col = columns.find((c) => c.key === sortKey);
    if (!col) return filtered;
    return [...filtered].sort((a, b) => {
      const av = col.accessor(a);
      const bv = col.accessor(b);
      if (typeof av === "number" && typeof bv === "number") {
        return sortDir === "asc" ? av - bv : bv - av;
      }
      const as = String(av ?? "");
      const bs = String(bv ?? "");
      return sortDir === "asc" ? as.localeCompare(bs) : bs.localeCompare(as);
    });
  }, [filtered, columns, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = sorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  return (
    <div className="rounded-md border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-[#1c2028]">
      {/* Card Header */}
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
          <Table2 className="h-4 w-4 text-slate-500 dark:text-slate-400" />
          <span>Table {title}</span>
        </div>
        {onExport && (
          <button
            type="button"
            onClick={() => onExport(sorted)}
            className="inline-flex items-center gap-1.5 rounded bg-[#5658d6] px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-[#4749c4]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export</span>
          </button>
        )}
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-2">
          <span>Showing</span>
          <select
            aria-label="Entries per page"
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-[#14171d]"
          >
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
          </select>
          <span>Entries</span>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto px-4 pb-2">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-700 dark:border-slate-800 dark:bg-[#15181e] dark:text-slate-200">
              <th className="px-2.5 py-2 font-semibold">#</th>
              {columns.map((col) => {
                const isSortable = col.sortable !== false;
                return (
                  <th
                    key={col.key}
                    className={cn(
                      "px-2.5 py-2 font-semibold whitespace-nowrap",
                      col.align === "right" && "text-right",
                      col.align === "center" && "text-center",
                    )}
                  >
                    {isSortable ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className="inline-flex items-center gap-1 hover:text-indigo-500"
                      >
                        <span>{col.label}</span>
                        {sortKey === col.key ? (
                          sortDir === "asc" ? (
                            <ArrowUp className="h-3 w-3" />
                          ) : (
                            <ArrowDown className="h-3 w-3" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-40" />
                        )}
                      </button>
                    ) : (
                      col.label
                    )}
                  </th>
                );
              })}
              {renderActions && (
                <th className="px-2.5 py-2 text-center font-semibold">{actionsHeader}</th>
              )}
            </tr>

            {/* Inline per-column filter row (matches Image 1, 3, 4) */}
            <tr className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-[#1c2028]">
              <th className="px-2 py-1.5" />
              {columns.map((col) => (
                <th key={`${col.key}-filter`} className="px-2 py-1.5 font-normal">
                  {col.filterable !== false && (
                    <input
                      type="text"
                      value={filters[col.key] ?? ""}
                      onChange={(e) => {
                        setFilters((prev) => ({ ...prev, [col.key]: e.target.value }));
                        setPage(1);
                      }}
                      placeholder=""
                      aria-label={`Filter ${col.label}`}
                      className="w-full min-w-[70px] rounded border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-[#14171d] dark:text-slate-200"
                    />
                  )}
                </th>
              ))}
              {renderActions && <th className="px-2 py-1.5" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
            {paged.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + (renderActions ? 2 : 1)}
                  className="px-4 py-6 text-center text-slate-500 dark:text-slate-400"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              paged.map((row, idx) => {
                const rowNum = (safePage - 1) * pageSize + idx + 1;
                return (
                  <tr
                    key={keyField(row)}
                    className="odd:bg-white even:bg-slate-50/50 hover:bg-indigo-50/40 dark:odd:bg-[#1c2028] dark:even:bg-[#181b22] dark:hover:bg-slate-800/60"
                  >
                    <td className="px-2.5 py-2 text-slate-500 tabular-nums dark:text-slate-400">
                      {rowNum}
                    </td>
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={cn(
                          "px-2.5 py-2 text-slate-700 dark:text-slate-200",
                          col.align === "right" && "text-right tabular-nums",
                          col.align === "center" && "text-center",
                          col.className,
                        )}
                      >
                        {col.render ? col.render(row, rowNum) : col.accessor(row)}
                      </td>
                    ))}
                    {renderActions && (
                      <td className="px-2.5 py-2 text-center">{renderActions(row)}</td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <span>
          Showing {sorted.length === 0 ? 0 : (safePage - 1) * pageSize + 1} to{" "}
          {Math.min(safePage * pageSize, sorted.length)} of {sorted.length} items
        </span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage(1)}
            className="rounded border border-slate-200 px-2 py-1 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            &laquo;
          </button>
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded border border-slate-200 px-2 py-1 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            &lsaquo;
          </button>
          <span className="rounded bg-[#5658d6] px-2.5 py-1 font-semibold text-white">
            {safePage}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded border border-slate-200 px-2 py-1 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            &rsaquo;
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage(totalPages)}
            className="rounded border border-slate-200 px-2 py-1 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            &raquo;
          </button>
        </div>
      </div>
    </div>
  );
}

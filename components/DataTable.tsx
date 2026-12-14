"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowUpDown, Download, Search } from "lucide-react";
import { EmptyState, Pager } from "./ui";

export type Column<T> = {
  key: string;
  header: string;
  render?: (row: T) => React.ReactNode;
  sort?: (row: T) => any;
  className?: string;
  hideOnMobile?: boolean;
  align?: "center" | "start" | "end";
};

export default function DataTable<T extends { id?: number }>({
  rows,
  columns,
  pageSize = 10,
  searchKeys = [],
  searchPlaceholder = "جست‌وجو…",
  toolbar,
  emptyTitle,
  emptyHint,
  onRowClick,
  exportable,
  onExport,
  exportLabel = "CSV",
  initialSort,
}: {
  rows: T[];
  columns: Column<T>[];
  pageSize?: number;
  searchKeys?: string[];
  searchPlaceholder?: string;
  toolbar?: React.ReactNode;
  emptyTitle?: string;
  emptyHint?: string;
  onRowClick?: (row: T) => void;
  exportable?: boolean;
  onExport?: () => void;
  exportLabel?: string;
  initialSort?: { key: string; dir: "asc" | "desc" };
}) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" } | null>(initialSort || null);

  useEffect(() => {
    setPage(1);
  }, [q, rows.length]);

  const filtered = useMemo(() => {
    let data = rows;
    if (q.trim()) {
      const needle = q.trim().toLowerCase();
      data = data.filter((r) =>
        searchKeys.some((k) => {
          const v = (r as any)[k];
          return v !== null && v !== undefined && String(v).toLowerCase().includes(needle);
        })
      );
    }
    if (sort) {
      const col = columns.find((c) => c.key === sort.key);
      if (col?.sort) {
        data = [...data].sort((a, b) => {
          const av = col.sort!(a);
          const bv = col.sort!(b);
          if (av === bv) return 0;
          const r = av > bv ? 1 : -1;
          return sort.dir === "asc" ? r : -r;
        });
      }
    }
    return data;
  }, [rows, q, sort, columns, searchKeys]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pages);
  const slice = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div>
      {(searchKeys.length > 0 || toolbar || exportable) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            {searchKeys.length > 0 && (
              <div className="relative w-full sm:w-64">
                <Search size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  className="input pr-9 text-sm"
                  placeholder={searchPlaceholder}
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
              </div>
            )}
            {toolbar}
          </div>
          {exportable && onExport && (
            <button className="btn-ghost btn-xs" onClick={onExport}>
              <Download size={14} /> {exportLabel}
            </button>
          )}
        </div>
      )}
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-max text-sm">
          <thead>
            <tr className="bg-slate-50/80 text-[11px] text-slate-500">
              {columns.map((c) => (
                <th
                  key={c.key}
                  className={`whitespace-nowrap px-3 py-2.5 text-right font-semibold ${
                    c.hideOnMobile ? "hidden sm:table-cell" : ""
                  } ${c.className || ""}`}
                >
                  {c.sort ? (
                    <button
                      className="inline-flex items-center gap-1 hover:text-navy-900"
                      onClick={() =>
                        setSort((s) =>
                          s?.key === c.key && s.dir === "asc" ? { key: c.key, dir: "desc" } : { key: c.key, dir: "asc" }
                        )
                      }
                    >
                      {c.header}
                      <ArrowUpDown
                        size={12}
                        className={sort?.key === c.key ? "text-brand-600" : "text-slate-300"}
                      />
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slice.length === 0 && (
              <tr>
                <td colSpan={columns.length}>
                  <EmptyState title={emptyTitle || "موردی یافت نشد"} hint={emptyHint} />
                </td>
              </tr>
            )}
            {slice.map((row, i) => (
              <tr
                key={(row as any).id ?? i}
                onClick={() => onRowClick?.(row)}
                className={`border-t border-slate-100 transition hover:bg-slate-50/70 ${onRowClick ? "cursor-pointer" : ""}`}
              >
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={`px-3 py-2.5 text-slate-600 ${c.hideOnMobile ? "hidden sm:table-cell" : ""} ${
                      c.align === "center" ? "text-center" : ""
                    } ${c.className || ""}`}
                  >
                    {c.render ? c.render(row) : String((row as any)[c.key] ?? "—")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-2">
        <Pager page={safePage} pages={pages} onChange={setPage} total={filtered.length} pageSize={pageSize} />
      </div>
    </div>
  );
}

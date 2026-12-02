"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpDown,
  BarChart3,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  Kanban,
  RefreshCw,
  Search,
  Table2,
  X,
} from "lucide-react";
import { exportToExcel } from "@/lib/excel";

export interface ColumnDef<T> {
  key: string;
  label: string;
  align?: "left" | "right" | "center";
  widthClass?: string;
  defaultVisible?: boolean;
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  exportValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
}

export interface FacetFilterDef<T> {
  key: string;
  label: string;
  options: Array<{ value: string; label: string }>;
  getValue: (row: T) => string;
}

export interface StatStripItem {
  label: string;
  value: string | number;
  tone?: "default" | "blue" | "emerald" | "amber" | "red";
}

export function DataTable<T extends Record<string, unknown>>({
  data,
  columns,
  rowKey,
  loading = false,
  searchPlaceholder = "Tìm mã / tên / từ khóa...",
  searchFields,
  filters = [],
  statsStrip = [],
  renderActions,
  onRowClick,
  onRefresh,
  exportFileName = "maxidi-export",
  kanbanRender,
  extraToolbarRight,
}: {
  data: T[];
  columns: ColumnDef<T>[];
  rowKey: (row: T) => string;
  loading?: boolean;
  searchPlaceholder?: string;
  searchFields: (row: T) => string[];
  filters?: FacetFilterDef<T>[];
  statsStrip?: StatStripItem[];
  renderActions?: (row: T) => React.ReactNode;
  onRowClick?: (row: T) => void;
  onRefresh?: () => void;
  exportFileName?: string;
  kanbanRender?: (filteredRows: T[]) => React.ReactNode;
  extraToolbarRight?: React.ReactNode;
}) {
  const [search, setSearch] = useState("");
  const [selectedFacets, setSelectedFacets] = useState<Record<string, string[]>>({});
  const [openPopover, setOpenPopover] = useState<string | null>(null);
  const [facetSearch, setFacetSearch] = useState("");
  const [showStats, setShowStats] = useState(false);
  const [viewMode, setViewMode] = useState<"table" | "kanban">("table");
  const [pageSize, setPageSize] = useState<20 | 50 | 100>(20);
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [sortBy, setSortBy] = useState<{ key: string; dir: "asc" | "desc" } | null>(null);

  const [visibleCols, setVisibleCols] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    for (const c of columns) map[c.key] = c.defaultVisible !== false;
    return map;
  });

  const toolbarRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setOpenPopover(null);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const hasActiveFilters =
    search.trim().length > 0 || Object.values(selectedFacets).some((arr) => arr.length > 0);

  const clearAllFilters = () => {
    setSearch("");
    setSelectedFacets({});
    setPage(1);
  };

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.filter((row) => {
      if (q) {
        const hay = searchFields(row).join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      for (const f of filters) {
        const chosen = selectedFacets[f.key];
        if (chosen && chosen.length > 0) {
          if (!chosen.includes(f.getValue(row))) return false;
        }
      }
      return true;
    });
  }, [data, search, searchFields, filters, selectedFacets]);

  const sortedData = useMemo(() => {
    if (!sortBy) return filteredData;
    const col = columns.find((c) => c.key === sortBy.key);
    if (!col) return filteredData;
    const copy = [...filteredData];
    copy.sort((a, b) => {
      const va = col.sortValue ? col.sortValue(a) : String(a[col.key] ?? "");
      const vb = col.sortValue ? col.sortValue(b) : String(b[col.key] ?? "");
      if (typeof va === "number" && typeof vb === "number") {
        return sortBy.dir === "asc" ? va - vb : vb - va;
      }
      return sortBy.dir === "asc"
        ? String(va).localeCompare(String(vb), "vi")
        : String(vb).localeCompare(String(va), "vi");
    });
    return copy;
  }, [filteredData, sortBy, columns]);

  const totalCount = sortedData.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pageRows = sortedData.slice(startIdx, startIdx + pageSize);

  const activeColumns = useMemo(
    () => columns.filter((c) => visibleCols[c.key] !== false),
    [columns, visibleCols]
  );

  const toggleSelectAllPage = () => {
    const allChecked = pageRows.length > 0 && pageRows.every((r) => selectedIds[rowKey(r)]);
    const next = { ...selectedIds };
    for (const r of pageRows) {
      next[rowKey(r)] = !allChecked;
    }
    setSelectedIds(next);
  };

  const handleExport = () => {
    const exportRows = sortedData.map((r) => {
      const obj: Record<string, unknown> = {};
      for (const c of activeColumns) {
        obj[c.label] = c.exportValue ? c.exportValue(r) : r[c.key] ?? "";
      }
      return obj;
    });
    exportToExcel(exportRows, "MAXIDI_Data", exportFileName);
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-white border border-slate-300 rounded-md overflow-hidden shadow-xs">
      {/* 2. Toolbar & Faceted Filters */}
      <div
        ref={toolbarRef}
        className="px-3 py-2.5 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 shrink-0"
      >
        {/* Left: Faceted Filters & Search */}
        <div className="flex flex-wrap items-center gap-2">
          {filters.map((f) => {
            const count = (selectedFacets[f.key] || []).length;
            const isOpen = openPopover === `filter-${f.key}`;
            return (
              <div key={f.key} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setFacetSearch("");
                    setOpenPopover(isOpen ? null : `filter-${f.key}`);
                  }}
                  className={`h-8 px-3 rounded border text-[13px] inline-flex items-center gap-1.5 transition-colors ${
                    count > 0
                      ? "border-slate-950 bg-slate-950 text-white font-semibold"
                      : "border-slate-300 bg-white text-slate-800 font-medium hover:bg-slate-50"
                  }`}
                >
                  <span>
                    {f.label}
                    {count > 0 ? ` (${count})` : ""}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 opacity-80" strokeWidth={1.75} />
                </button>

                {isOpen && (
                  <div className="absolute left-0 top-9 z-40 w-64 bg-white border border-slate-300 rounded-md shadow-xl p-2">
                    <div className="relative mb-2">
                      <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2" strokeWidth={1.75} />
                      <input
                        type="text"
                        value={facetSearch}
                        onChange={(e) => setFacetSearch(e.target.value)}
                        placeholder={`Lọc ${f.label.toLowerCase()}...`}
                        className="w-full h-8 pl-8 pr-2.5 text-[13px] text-slate-900 border border-slate-300 rounded focus:outline-none focus:border-slate-900"
                      />
                    </div>
                    <div className="max-h-52 overflow-y-auto space-y-0.5">
                      {f.options
                        .filter((o) => o.label.toLowerCase().includes(facetSearch.toLowerCase()))
                        .map((opt) => {
                          const checked = (selectedFacets[f.key] || []).includes(opt.value);
                          return (
                            <label
                              key={opt.value}
                              className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-slate-100 cursor-pointer text-[13px] text-slate-800"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  const prev = selectedFacets[f.key] || [];
                                  const next = checked
                                    ? prev.filter((x) => x !== opt.value)
                                    : [...prev, opt.value];
                                  setSelectedFacets({ ...selectedFacets, [f.key]: next });
                                  setPage(1);
                                }}
                                className="rounded border-slate-400 text-slate-950"
                              />
                              <span className="truncate">{opt.label}</span>
                            </label>
                          );
                        })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-2.5 top-2" strokeWidth={1.75} />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={searchPlaceholder}
              className="h-8 w-64 pl-8 pr-3 text-[13px] text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded bg-white focus:outline-none focus:border-slate-900"
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="h-8 px-2.5 rounded text-[13px] text-red-700 hover:bg-red-50 inline-flex items-center gap-1 font-semibold"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
              Xóa bộ lọc
            </button>
          )}
        </div>

        {/* Right: Data Tools */}
        <div className="flex items-center gap-1.5">
          {extraToolbarRight}

          {kanbanRender && (
            <div className="inline-flex rounded border border-slate-300 overflow-hidden">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`h-8 px-2.5 text-[13px] inline-flex items-center gap-1 ${
                  viewMode === "table" ? "bg-slate-950 text-white font-semibold" : "bg-white text-slate-700 font-medium hover:bg-slate-50"
                }`}
                title="Dạng Bảng"
              >
                <Table2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                Bảng
              </button>
              <button
                type="button"
                onClick={() => setViewMode("kanban")}
                className={`h-8 px-2.5 text-[13px] inline-flex items-center gap-1 border-l border-slate-300 ${
                  viewMode === "kanban" ? "bg-slate-950 text-white font-semibold" : "bg-white text-slate-700 font-medium hover:bg-slate-50"
                }`}
                title="Dạng Kanban"
              >
                <Kanban className="w-3.5 h-3.5" strokeWidth={1.75} />
                Kanban
              </button>
            </div>
          )}

          {statsStrip.length > 0 && (
            <button
              type="button"
              onClick={() => setShowStats((s) => !s)}
              className={`h-8 px-2.5 rounded border text-[13px] inline-flex items-center gap-1 font-medium ${
                showStats ? "border-slate-900 bg-slate-100 text-slate-950 font-semibold" : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
              }`}
              title="Bật/Tắt thẻ thống kê"
            >
              <BarChart3 className="w-3.5 h-3.5" strokeWidth={1.75} />
              Thống kê
            </button>
          )}

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className="h-8 w-8 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 inline-flex items-center justify-center"
              title="Làm mới dữ liệu"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} strokeWidth={1.75} />
            </button>
          )}

          {/* Sort Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenPopover(openPopover === "sort" ? null : "sort")}
              className={`h-8 px-2.5 rounded border text-[13px] inline-flex items-center gap-1 font-medium ${
                sortBy ? "border-slate-900 bg-slate-100 text-slate-950 font-semibold" : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
              }`}
            >
              <ArrowUpDown className="w-3.5 h-3.5" strokeWidth={1.75} />
              Sắp xếp
            </button>
            {openPopover === "sort" && (
              <div className="absolute right-0 top-9 z-40 w-60 bg-white border border-slate-300 rounded-md shadow-xl p-1.5">
                {columns
                  .filter((c) => c.sortable !== false)
                  .map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => {
                        setSortBy((prev) =>
                          prev && prev.key === c.key
                            ? { key: c.key, dir: prev.dir === "asc" ? "desc" : "asc" }
                            : { key: c.key, dir: "asc" }
                        );
                        setOpenPopover(null);
                      }}
                      className="w-full text-left px-2.5 py-1.5 text-[13px] rounded hover:bg-slate-100 flex items-center justify-between text-slate-800"
                    >
                      <span className="truncate">{c.label}</span>
                      {sortBy?.key === c.key && (
                        <span className="text-[11px] font-bold text-slate-950 uppercase">{sortBy.dir}</span>
                      )}
                    </button>
                  ))}
              </div>
            )}
          </div>

          {/* Column Visibility */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenPopover(openPopover === "cols" ? null : "cols")}
              className="h-8 px-2.5 rounded border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 text-[13px] font-medium inline-flex items-center gap-1"
            >
              <Columns3 className="w-3.5 h-3.5" strokeWidth={1.75} />
              Cột
            </button>
            {openPopover === "cols" && (
              <div className="absolute right-0 top-9 z-40 w-60 bg-white border border-slate-300 rounded-md shadow-xl p-2 max-h-72 overflow-y-auto">
                <div className="text-[11px] font-bold text-slate-600 uppercase mb-1.5 px-1">
                  Hiển thị cột ({activeColumns.length}/{columns.length})
                </div>
                {columns.map((c) => (
                  <label
                    key={c.key}
                    className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-slate-100 cursor-pointer text-[13px] text-slate-800"
                  >
                    <input
                      type="checkbox"
                      checked={visibleCols[c.key] !== false}
                      onChange={() =>
                        setVisibleCols({ ...visibleCols, [c.key]: visibleCols[c.key] === false })
                      }
                      className="rounded border-slate-400"
                    />
                    <span className="truncate">{c.label}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleExport}
            className="h-8 px-2.5 rounded border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 text-[13px] font-medium inline-flex items-center gap-1"
            title="Tải xuống Excel (.xlsx)"
          >
            <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
            Excel
          </button>
        </div>
      </div>

      {/* Collapsible Stats Strip */}
      {showStats && statsStrip.length > 0 && (
        <div className="px-3.5 py-2 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center gap-5 text-[13px] shrink-0">
          {statsStrip.map((st, idx) => (
            <div key={idx} className="flex items-center gap-1.5">
              <span className="text-slate-600 font-medium">{st.label}:</span>
              <span
                className={`font-bold ${
                  st.tone === "emerald"
                    ? "text-emerald-700"
                    : st.tone === "red"
                    ? "text-red-700"
                    : st.tone === "amber"
                    ? "text-amber-700"
                    : st.tone === "blue"
                    ? "text-blue-700"
                    : "text-slate-950"
                }`}
              >
                {st.value}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Body: Table or Kanban */}
      {viewMode === "kanban" && kanbanRender ? (
        <div className="flex-1 overflow-auto p-3 bg-slate-100/70">{kanbanRender(sortedData)}</div>
      ) : (
        <div className="flex-1 overflow-auto relative">
          <table className="w-full border-collapse text-[13px] text-left">
            <thead className="sticky top-0 z-20 bg-slate-100 border-b border-slate-300 text-slate-700 uppercase text-[11px] tracking-wider">
              <tr>
                <th className="sticky left-0 z-30 bg-slate-100 px-3 py-2.5 w-10 border-b border-slate-300">
                  <input
                    type="checkbox"
                    checked={pageRows.length > 0 && pageRows.every((r) => selectedIds[rowKey(r)])}
                    onChange={toggleSelectAllPage}
                    className="rounded border-slate-400"
                  />
                </th>
                {activeColumns.map((col) => (
                  <th
                    key={col.key}
                    onClick={() =>
                      col.sortable !== false &&
                      setSortBy((prev) =>
                        prev && prev.key === col.key
                          ? { key: col.key, dir: prev.dir === "asc" ? "desc" : "asc" }
                          : { key: col.key, dir: "asc" }
                      )
                    }
                    className={`px-3 py-2.5 font-bold whitespace-nowrap border-b border-slate-300 select-none ${
                      col.sortable !== false ? "cursor-pointer hover:text-slate-950" : ""
                    } ${col.align === "right" ? "text-right" : col.align === "center" ? "text-center" : "text-left"} ${
                      col.widthClass || ""
                    }`}
                  >
                    {col.label}
                    {sortBy?.key === col.key && (
                      <span className="ml-1 text-slate-950">{sortBy.dir === "asc" ? "↑" : "↓"}</span>
                    )}
                  </th>
                ))}
                {renderActions && (
                  <th className="sticky right-0 z-30 bg-slate-100 px-3 py-2.5 text-right font-bold whitespace-nowrap border-b border-slate-300 shadow-[-4px_0_6px_-2px_rgba(0,0,0,0.08)]">
                    Thao tác
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-3 py-2.5">
                      <div className="h-4 w-4 bg-slate-200 rounded" />
                    </td>
                    {activeColumns.map((c) => (
                      <td key={c.key} className="px-3 py-2.5">
                        <div className="h-4 bg-slate-200 rounded w-28" />
                      </td>
                    ))}
                    {renderActions && (
                      <td className="px-3 py-2.5">
                        <div className="h-4 bg-slate-200 rounded w-16 ml-auto" />
                      </td>
                    )}
                  </tr>
                ))
              ) : pageRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={activeColumns.length + (renderActions ? 2 : 1)}
                    className="px-4 py-12 text-center text-slate-500 text-sm"
                  >
                    Không có dữ liệu phù hợp với điều kiện lọc hiện tại.
                  </td>
                </tr>
              ) : (
                pageRows.map((row) => {
                  const id = rowKey(row);
                  const checked = Boolean(selectedIds[id]);
                  return (
                    <tr
                      key={id}
                      onClick={() => onRowClick && onRowClick(row)}
                      className={`group transition-colors ${
                        onRowClick ? "cursor-pointer" : ""
                      } ${checked ? "bg-blue-50/70" : "hover:bg-slate-50"}`}
                    >
                      <td
                        className="sticky left-0 z-10 bg-white group-hover:bg-slate-50 px-3 py-2.5 whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => setSelectedIds({ ...selectedIds, [id]: !checked })}
                          className="rounded border-slate-400"
                        />
                      </td>
                      {activeColumns.map((col) => (
                        <td
                          key={col.key}
                          className={`px-3 py-2.5 whitespace-nowrap max-w-[280px] truncate text-slate-800 ${
                            col.align === "right"
                              ? "text-right"
                              : col.align === "center"
                              ? "text-center"
                              : "text-left"
                          } ${col.widthClass || ""}`}
                        >
                          {col.render(row)}
                        </td>
                      ))}
                      {renderActions && (
                        <td
                          className="sticky right-0 z-10 bg-white group-hover:bg-slate-50 px-3 py-2.5 whitespace-nowrap text-right text-slate-700 shadow-[-4px_0_6px_-2px_rgba(0,0,0,0.08)]"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-1.5">{renderActions(row)}</div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* 5. Sticky Bottom Pagination */}
      <div className="sticky bottom-0 z-20 px-3.5 py-2.5 bg-white border-t border-slate-300 flex items-center justify-between text-[13px] text-slate-700 shrink-0">
        <div className="flex items-center gap-1">
          {([20, 50, 100] as const).map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => {
                setPageSize(sz);
                setPage(1);
              }}
              className={`px-2.5 py-1 rounded text-xs transition-colors ${
                pageSize === sz
                  ? "bg-slate-950 text-white font-bold"
                  : "text-slate-700 font-medium hover:bg-slate-100"
              }`}
            >
              {sz}
            </button>
          ))}
          <span className="ml-1.5 text-slate-500">dòng/trang</span>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="text-slate-600 font-medium tabular-nums">
            {totalCount === 0 ? "0" : `${startIdx + 1}-${Math.min(startIdx + pageSize, totalCount)}`} / {totalCount}
          </span>
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-7 px-2.5 rounded border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-0.5 font-medium text-slate-800"
            >
              <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
              Trước
            </button>
            <span className="px-2 tabular-nums font-bold text-slate-950">
              {safePage}/{totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-7 px-2.5 rounded border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-0.5 font-medium text-slate-800"
            >
              Sau
              <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

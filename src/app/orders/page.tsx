"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Download, Eye, FileSpreadsheet, Plus, Printer, Send, Upload, XCircle } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { DataTable, type ColumnDef } from "@/components/erp/DataTable";
import { InitialAvatar, StatusBadge } from "@/components/erp/StatusBadge";
import { SlideOverDrawer } from "@/components/erp/SlideOverDrawer";
import { PrintPreviewModal } from "@/components/erp/BarcodeQr";
import { Modal } from "@/components/erp/Modal";
import { useErp } from "@/context/ErpContext";
import { exportToExcel, formatMoney, formatNumber, parseExcelFile } from "@/lib/excel";
import type { PurchaseOrder } from "@/types/erp";

const PO_PIPELINE_STAGES: Array<{ key: PurchaseOrder["status"]; label: string }> = [
  { key: "DRAFT", label: "Nháp" },
  { key: "PENDING_APPROVAL", label: "Chờ duyệt" },
  { key: "APPROVED", label: "Đã duyệt" },
  { key: "SENT_TO_SUPPLIER", label: "Đã gửi NCC" },
  { key: "SUPPLIER_CONFIRMED", label: "NCC xác nhận" },
  { key: "IN_TRANSIT", label: "Đang giao" },
  { key: "PARTIALLY_RECEIVED", label: "Nhận 1 phần" },
  { key: "COMPLETED", label: "Hoàn tất" },
];

export default function OrdersPage() {
  const { user, activeWarehouseId, allowedWarehouses, showToast } = useErp();
  const [tab, setTab] = useState<"list" | "schedule" | "import">("list");
  const [loading, setLoading] = useState(true);
  const [pos, setPos] = useState<PurchaseOrder[]>([]);
  const [schedules, setSchedules] = useState<Array<Record<string, string>>>([]);
  const [products, setProducts] = useState<Array<Record<string, unknown>>>([]);
  const [suppliers, setSuppliers] = useState<Array<{ id: string; code: string; name: string }>>([]);
  const [warehouses, setWarehouses] = useState<Array<{ id: string; code: string; name: string }>>([]);

  const [drawerPo, setDrawerPo] = useState<PurchaseOrder | null>(null);
  const [printPo, setPrintPo] = useState<PurchaseOrder | null>(null);
  const [printLines, setPrintLines] = useState<Array<Record<string, unknown>>>([]);

  // Schedule Modal (#19)
  const [schedModalOpen, setSchedModalOpen] = useState(false);
  const [schedForm, setSchedForm] = useState({
    schedule_code: "LICH-MOI-01",
    warehouse_id: "WH1",
    supplier_id: "SUP-01",
    order_day: "Thứ 2, 4, 6",
    cutoff_time: "15:00",
    expected_delivery_day: "05:30 sáng hôm sau",
    category_scope: "Rau củ quả",
  });

  // Import Wizard (#22)
  const [importRows, setImportRows] = useState<Array<{ plu: string; warehouse_id: string; ordered_qty: number; expected_date: string; valid: boolean; error?: string }>>([]);
  const [importResult, setImportResult] = useState<{ ok?: boolean; createdPos?: string[]; errors?: Array<{ row: number; message: string }> } | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/orders?warehouseId=${encodeURIComponent(activeWarehouseId)}&userId=${encodeURIComponent(user?.id || "")}`);
      if (res.ok) {
        const d = await res.json();
        setPos(d.pos || []);
        setSchedules(d.schedules || []);
        setProducts(d.products || []);
        setSuppliers(d.suppliers || []);
        setWarehouses(d.warehouses || []);
      }
    } finally {
      setLoading(false);
    }
  }, [activeWarehouseId, user?.id]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const changePoStatus = async (po: PurchaseOrder, nextStatus: PurchaseOrder["status"]) => {
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_status",
        id: po.id,
        nextStatus,
        actorName: user?.full_name,
        actorRole: user?.role_name,
      }),
    });
    if (res.ok) {
      showToast(`PO ${po.po_number} → ${nextStatus}`);
      loadOrders();
    }
  };

  const openPrintPo = async (po: PurchaseOrder) => {
    const res = await fetch(`/api/orders/${po.id}`);
    if (res.ok) {
      const d = await res.json();
      setPrintLines(d.lines || []);
      setPrintPo(po);
    }
  };

  const validateImportRows = (raw: Array<Record<string, unknown>>) => {
    const validPlus = new Set(products.map((p) => String(p.plu)));
    const mapped = raw.map((r) => {
      const plu = String(r.PLU ?? r.plu ?? "").trim();
      const wh = String(r.Kho ?? r.warehouse_id ?? "WH1").trim();
      const qty = Number(r.SoLuong ?? r.ordered_qty ?? 0);
      const exp = String(r.NgayGiao ?? r.expected_date ?? "2026-12-04").trim();
      let error: string | undefined;
      if (!validPlus.has(plu)) error = `PLU "${plu}" không tồn tại hoặc đang khóa`;
      else if (!qty || qty <= 0) error = `Số lượng (${qty}) phải > 0`;
      return { plu, warehouse_id: wh, ordered_qty: qty, expected_date: exp, valid: !error, error };
    });
    setImportRows(mapped);
    setImportResult(null);
  };

  const loadSampleImport = (withError: boolean) => {
    const sample = [
      { PLU: "PLU-1001", Kho: "WH1", SoLuong: 150, NgayGiao: "2026-12-04" },
      { PLU: "PLU-2001", Kho: "WH1", SoLuong: 120, NgayGiao: "2026-12-04" },
      ...(withError ? [{ PLU: "PLU-9999-SAI", Kho: "WH1", SoLuong: -5, NgayGiao: "2026-12-04" }] : [{ PLU: "PLU-4001", Kho: "WH2", SoLuong: 180, NgayGiao: "2026-12-04" }]),
    ];
    validateImportRows(sample);
  };

  const poColumns: ColumnDef<PurchaseOrder & Record<string, unknown>>[] = [
    {
      key: "po_number",
      label: "Số PO",
      render: (r) => (
        <Link href={`/orders/${r.id}`} onClick={(e) => e.stopPropagation()} className="font-mono font-semibold text-blue-700 hover:underline">
          {r.po_number}
        </Link>
      ),
    },
    {
      key: "supplier_name",
      label: "Nhà cung cấp",
      render: (r) => (
        <div className="flex items-center gap-2">
          <InitialAvatar text={r.supplier_name} />
          <span className="font-medium text-slate-900 truncate" title={r.supplier_name}>{r.supplier_name}</span>
        </div>
      ),
    },
    { key: "warehouse_name", label: "Kho nhận", render: (r) => r.warehouse_name },
    { key: "order_date", label: "Ngày đặt", render: (r) => <span className="tabular-nums">{r.order_date}</span> },
    { key: "expected_date", label: "Giao dự kiến", render: (r) => <span className="tabular-nums font-medium">{r.expected_date}</span> },
    { key: "total_lines", label: "Số dòng", align: "right", render: (r) => r.total_lines },
    { key: "total_ordered_qty", label: "Đặt", align: "right", render: (r) => <span className="tabular-nums">{formatNumber(r.total_ordered_qty)}</span> },
    { key: "total_confirmed_qty", label: "NCC XN", align: "right", render: (r) => <span className="tabular-nums text-blue-700">{formatNumber(r.total_confirmed_qty)}</span> },
    { key: "total_received_qty", label: "Đã nhận", align: "right", render: (r) => <span className="tabular-nums">{formatNumber(r.total_received_qty)}</span> },
    { key: "total_qc_passed_qty", label: "QC Đạt", align: "right", render: (r) => <span className="tabular-nums font-semibold text-emerald-700">{formatNumber(r.total_qc_passed_qty)}</span> },
    { key: "total_amount", label: "Giá trị PO", align: "right", render: (r) => <span className="tabular-nums font-medium">{formatMoney(r.total_amount)}</span> },
    { key: "status", label: "Trạng thái", render: (r) => <StatusBadge value={r.status} /> },
  ];

  return (
    <AppShell
      breadcrumbSection="Đặt hàng"
      breadcrumbPage={tab === "list" ? "Danh sách PO & Pipeline" : tab === "schedule" ? "Lịch đặt hàng định kỳ" : "Import PO Excel"}
      subTabs={[
        { key: "list", label: "Danh sách PO" },
        { key: "schedule", label: "Lịch đặt hàng" },
        { key: "import", label: "Import PO Excel" },
      ]}
      activeSubTab={tab}
      onSelectSubTab={(k) => setTab(k as typeof tab)}
      topActions={
        <div className="flex items-center gap-1.5">
          {tab === "schedule" ? (
            <button
              type="button"
              onClick={() => setSchedModalOpen(true)}
              className="h-7 px-3 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
              Thêm lịch đặt
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setTab("import")}
                className="h-7 px-2.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-xs text-slate-700 inline-flex items-center gap-1"
              >
                <Upload className="w-3.5 h-3.5" strokeWidth={1.5} />
                Import Excel
              </button>
              <Link
                href="/orders/new"
                className="h-7 px-3 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
                Tạo PO mới
              </Link>
            </>
          )}
        </div>
      }
    >
      {tab === "list" && (
        <DataTable
          data={pos as Array<PurchaseOrder & Record<string, unknown>>}
          columns={poColumns}
          rowKey={(r) => r.id}
          loading={loading}
          searchPlaceholder="Tìm số PO, tên nhà cung cấp, kho..."
          searchFields={(r) => [r.po_number, r.supplier_name, r.warehouse_name, r.notes]}
          filters={[
            {
              key: "warehouse",
              label: "Kho nhận",
              options: allowedWarehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` })),
              getValue: (r) => r.warehouse_id,
            },
            {
              key: "status",
              label: "Trạng thái",
              options: PO_PIPELINE_STAGES.map((s) => ({ value: s.key, label: s.label })),
              getValue: (r) => r.status,
            },
            {
              key: "supplier",
              label: "Nhà cung cấp",
              options: suppliers.map((s) => ({ value: s.id, label: s.name })),
              getValue: (r) => r.supplier_id,
            },
          ]}
          statsStrip={[
            { label: "Tổng PO", value: pos.length },
            { label: "Chờ duyệt", value: pos.filter((p) => p.status === "PENDING_APPROVAL").length, tone: "amber" },
            { label: "Đang giao / Chờ nhận", value: pos.filter((p) => ["SENT_TO_SUPPLIER", "SUPPLIER_CONFIRMED", "IN_TRANSIT"].includes(p.status)).length, tone: "blue" },
            { label: "Hoàn tất", value: pos.filter((p) => p.status === "COMPLETED").length, tone: "emerald" },
            { label: "Tổng giá trị", value: formatMoney(pos.reduce((s, p) => s + Number(p.total_amount || 0), 0)) },
          ]}
          onRowClick={(r) => setDrawerPo(r)}
          onRefresh={loadOrders}
          exportFileName="maxidi-purchase-orders"
          kanbanRender={(rows) => (
            <div className="flex gap-3 overflow-x-auto pb-2 h-full">
              {PO_PIPELINE_STAGES.map((stage) => {
                const cards = rows.filter((r) => r.status === stage.key);
                return (
                  <div key={stage.key} className="w-64 shrink-0 bg-white border border-slate-200 rounded-md flex flex-col max-h-full">
                    <div className="px-2.5 py-2 border-b border-slate-200 bg-slate-50 flex items-center justify-between text-xs font-semibold">
                      <span>{stage.label}</span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px]">{cards.length}</span>
                    </div>
                    <div className="p-2 space-y-2 overflow-y-auto flex-1">
                      {cards.map((c) => (
                        <Link
                          key={c.id}
                          href={`/orders/${c.id}`}
                          className="block p-2.5 rounded border border-slate-200 hover:border-slate-900 bg-white shadow-xs transition-all text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-blue-700">{c.po_number}</span>
                            <span className="text-[10px] text-slate-400">{c.expected_date}</span>
                          </div>
                          <div className="font-medium text-slate-900 truncate">{c.supplier_name}</div>
                          <div className="text-[11px] text-slate-500 flex justify-between">
                            <span>{c.total_lines} dòng · {formatNumber(c.total_ordered_qty)} ĐV</span>
                            <span className="font-semibold text-slate-800">{formatMoney(c.total_amount)}</span>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          renderActions={(r) => (
            <>
              <Link href={`/orders/${r.id}`} className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900" title="Chi tiết 360° PO">
                <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
              </Link>
              <button type="button" onClick={() => openPrintPo(r)} className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900" title="In / Xuất PDF PO">
                <Printer className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
              {r.status === "PENDING_APPROVAL" && (
                <button type="button" onClick={() => changePoStatus(r, "APPROVED")} className="p-1 rounded hover:bg-emerald-50 text-emerald-700" title="Duyệt PO">
                  <Check className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              )}
              {r.status === "APPROVED" && (
                <button type="button" onClick={() => changePoStatus(r, "SENT_TO_SUPPLIER")} className="p-1 rounded hover:bg-blue-50 text-blue-700" title="Gửi PO cho NCC">
                  <Send className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              )}
              {["DRAFT", "PENDING_APPROVAL"].includes(r.status) && (
                <button type="button" onClick={() => changePoStatus(r, "CANCELLED")} className="p-1 rounded hover:bg-red-50 text-slate-400 hover:text-red-600" title="Hủy PO">
                  <XCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              )}
            </>
          )}
        />
      )}

      {tab === "schedule" && (
        <DataTable
          data={schedules as Array<Record<string, unknown>>}
          columns={[
            { key: "schedule_code", label: "Mã lịch", render: (r) => <span className="font-mono font-semibold">{String(r.schedule_code)}</span> },
            { key: "warehouse_name", label: "Kho đích", render: (r) => String(r.warehouse_name) },
            { key: "supplier_name", label: "Nhà cung cấp", render: (r) => <span className="font-medium text-slate-900">{String(r.supplier_name)}</span> },
            { key: "category_scope", label: "Nhóm hàng", render: (r) => String(r.category_scope) },
            { key: "order_day", label: "Ngày đặt định kỳ", render: (r) => String(r.order_day) },
            { key: "cutoff_time", label: "Giờ chốt đơn (Cut-off)", render: (r) => <span className="font-mono font-semibold text-amber-700">{String(r.cutoff_time)}</span> },
            { key: "expected_delivery_day", label: "Lịch giao dự kiến", render: (r) => String(r.expected_delivery_day) },
            { key: "linked_po_number", label: "PO gần nhất", render: (r) => String(r.linked_po_number || "Chưa tạo") },
            { key: "prep_status", label: "Trạng thái", render: (r) => <StatusBadge value={String(r.prep_status)} /> },
          ]}
          rowKey={(r) => String(r.id)}
          searchFields={(r) => [String(r.schedule_code), String(r.supplier_name), String(r.category_scope)]}
          exportFileName="maxidi-order-schedule"
        />
      )}

      {tab === "import" && (
        <div className="bg-white border border-slate-200 rounded-md p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-slate-600" strokeWidth={1.5} />
                Import PO hàng loạt từ Excel (.xlsx)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tự động kiểm tra PLU (giữ số 0 ở đầu), kho, số lượng dương, định dạng ngày trước khi ghi vào SQLite. Chặn ghi nửa vời khi có dòng lỗi.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  exportToExcel(
                    [
                      { PLU: "PLU-1001", Kho: "WH1", SoLuong: 200, NgayGiao: "2026-12-04" },
                      { PLU: "PLU-2001", Kho: "WH1", SoLuong: 150, NgayGiao: "2026-12-04" },
                    ],
                    "Mau_Import_PO",
                    "maxidi-po-template"
                  )
                }
                className="h-7 px-2.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-xs inline-flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" strokeWidth={1.5} />
                Tải file mẫu Excel
              </button>
              <button
                type="button"
                onClick={() => loadSampleImport(false)}
                className="h-7 px-2.5 rounded border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-medium hover:bg-emerald-100"
              >
                Nạp mẫu hợp lệ (Demo)
              </button>
              <button
                type="button"
                onClick={() => loadSampleImport(true)}
                className="h-7 px-2.5 rounded border border-amber-300 bg-amber-50 text-amber-800 text-xs font-medium hover:bg-amber-100"
              >
                Nạp mẫu có dòng lỗi (Test chặn lỗi)
              </button>
              <label className="h-7 px-3 rounded bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-slate-800">
                <Upload className="w-3.5 h-3.5" strokeWidth={1.5} />
                Chọn file .xlsx
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) validateImportRows(await parseExcelFile(f));
                  }}
                />
              </label>
            </div>
          </div>

          {importRows.length > 0 && (
            <div className="space-y-3">
              <div className="border border-slate-200 rounded overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2 text-left">Dòng</th>
                      <th className="px-3 py-2 text-left">PLU</th>
                      <th className="px-3 py-2 text-left">Kho đích</th>
                      <th className="px-3 py-2 text-right">Số lượng đặt</th>
                      <th className="px-3 py-2 text-left">Ngày giao</th>
                      <th className="px-3 py-2 text-left">Kiểm tra hợp lệ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {importRows.map((r, i) => (
                      <tr key={i} className={r.valid ? "" : "bg-red-50/70"}>
                        <td className="px-3 py-2 font-mono">{i + 1}</td>
                        <td className="px-3 py-2 font-mono font-semibold">{r.plu}</td>
                        <td className="px-3 py-2 font-mono">{r.warehouse_id}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{r.ordered_qty}</td>
                        <td className="px-3 py-2">{r.expected_date}</td>
                        <td className="px-3 py-2">
                          {r.valid ? (
                            <span className="text-emerald-700 font-medium">Hợp lệ</span>
                          ) : (
                            <span className="text-red-700 font-semibold">{r.error}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between">
                <div className="text-xs text-slate-600">
                  Tổng {importRows.length} dòng · Hợp lệ: <strong className="text-emerald-700">{importRows.filter((x) => x.valid).length}</strong> · Lỗi: <strong className="text-red-600">{importRows.filter((x) => !x.valid).length}</strong>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await fetch("/api/orders", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "import_po_batch", rows: importRows, allowPartial: false, actorName: user?.full_name }),
                    });
                    const d = await res.json();
                    setImportResult(d);
                    if (res.ok) {
                      showToast(`Đã tạo ${d.createdPos.length} PO từ Excel: ${d.createdPos.join(", ")}`);
                      loadOrders();
                    } else {
                      showToast("Import bị chặn do có dòng lỗi", "error", d.message);
                    }
                  }}
                  className="h-8 px-4 rounded bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
                >
                  Xác nhận ghi PO vào SQLite
                </button>
              </div>

              {importResult && (
                <div className={`p-3 rounded border text-xs ${importResult.ok ? "bg-emerald-50 border-emerald-200 text-emerald-900" : "bg-red-50 border-red-200 text-red-900"}`}>
                  {importResult.ok ? (
                    <div>Đã tạo thành công các PO: <strong>{importResult.createdPos?.join(", ")}</strong></div>
                  ) : (
                    <div>
                      <strong>Từ chối ghi dữ liệu nửa vời:</strong>
                      <ul className="list-disc pl-5 mt-1">
                        {importResult.errors?.map((e, idx) => <li key={idx}>Dòng {e.row}: {e.message}</li>)}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Tier 2 PO Quick Drawer */}
      <SlideOverDrawer
        open={Boolean(drawerPo)}
        onClose={() => setDrawerPo(null)}
        title={drawerPo ? `Đơn đặt hàng ${drawerPo.po_number}` : ""}
        subtitle={drawerPo ? `${drawerPo.supplier_name} → ${drawerPo.warehouse_name}` : ""}
        detailHref={drawerPo ? `/orders/${drawerPo.id}` : undefined}
        detailLabel="Mở Chi tiết 360° & Tiến độ"
      >
        {drawerPo && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded border border-slate-200">
              <div><span className="text-slate-500">Trạng thái:</span> <StatusBadge value={drawerPo.status} /></div>
              <div><span className="text-slate-500">Ngày giao DK:</span> <strong>{drawerPo.expected_date}</strong></div>
              <div><span className="text-slate-500">SL Đặt:</span> <strong>{formatNumber(drawerPo.total_ordered_qty)}</strong></div>
              <div><span className="text-slate-500">NCC xác nhận:</span> <strong className="text-blue-700">{formatNumber(drawerPo.total_confirmed_qty)}</strong></div>
              <div><span className="text-slate-500">Đã nhận kho:</span> <strong>{formatNumber(drawerPo.total_received_qty)}</strong></div>
              <div><span className="text-slate-500">QC Đạt:</span> <strong className="text-emerald-700">{formatNumber(drawerPo.total_qc_passed_qty)}</strong></div>
              <div className="col-span-2"><span className="text-slate-500">Tổng giá trị:</span> <strong className="text-slate-900">{formatMoney(drawerPo.total_amount)}</strong></div>
              {drawerPo.notes && <div className="col-span-2 text-slate-600">Ghi chú: {drawerPo.notes}</div>}
            </div>
            <div className="flex flex-wrap gap-2">
              {drawerPo.status === "PENDING_APPROVAL" && (
                <button type="button" onClick={() => { changePoStatus(drawerPo, "APPROVED"); setDrawerPo(null); }} className="h-8 px-3 rounded bg-slate-900 text-white font-medium">
                  Duyệt PO ngay
                </button>
              )}
              {drawerPo.status === "APPROVED" && (
                <button type="button" onClick={() => { changePoStatus(drawerPo, "SENT_TO_SUPPLIER"); setDrawerPo(null); }} className="h-8 px-3 rounded bg-blue-700 text-white font-medium">
                  Gửi PO cho NCC
                </button>
              )}
              <button type="button" onClick={() => openPrintPo(drawerPo)} className="h-8 px-3 rounded border border-slate-300 bg-white">
                In PDF PO
              </button>
            </div>
          </div>
        )}
      </SlideOverDrawer>

      {/* Schedule Modal */}
      <Modal open={schedModalOpen} onClose={() => setSchedModalOpen(false)} title="Thêm Lịch đặt hàng định kỳ">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await fetch("/api/orders", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "schedule_save", data: schedForm, actorName: user?.full_name }),
            });
            showToast("Đã thêm lịch đặt hàng");
            setSchedModalOpen(false);
            loadOrders();
          }}
          className="space-y-3 text-xs"
        >
          <div className="grid grid-cols-2 gap-3">
            <div><label className="block font-medium mb-1">Mã lịch</label><input required value={schedForm.schedule_code} onChange={(e) => setSchedForm({ ...schedForm, schedule_code: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
            <div><label className="block font-medium mb-1">Kho đích</label><select value={schedForm.warehouse_id} onChange={(e) => setSchedForm({ ...schedForm, warehouse_id: e.target.value })} className="w-full h-8 px-2 border border-slate-300 rounded">{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></div>
            <div><label className="block font-medium mb-1">Nhà cung cấp</label><select value={schedForm.supplier_id} onChange={(e) => setSchedForm({ ...schedForm, supplier_id: e.target.value })} className="w-full h-8 px-2 border border-slate-300 rounded">{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
            <div><label className="block font-medium mb-1">Ngày đặt</label><input value={schedForm.order_day} onChange={(e) => setSchedForm({ ...schedForm, order_day: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
            <div><label className="block font-medium mb-1">Giờ Cut-off</label><input value={schedForm.cutoff_time} onChange={(e) => setSchedForm({ ...schedForm, cutoff_time: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
            <div><label className="block font-medium mb-1">Nhóm hàng</label><input value={schedForm.category_scope} onChange={(e) => setSchedForm({ ...schedForm, category_scope: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSchedModalOpen(false)} className="h-8 px-3 rounded border border-slate-300">Hủy</button>
            <button type="submit" className="h-8 px-4 rounded bg-slate-900 text-white font-medium">Lưu lịch</button>
          </div>
        </form>
      </Modal>

      {printPo && (
        <PrintPreviewModal
          open={Boolean(printPo)}
          onClose={() => setPrintPo(null)}
          title="ĐƠN ĐẶT HÀNG (PURCHASE ORDER)"
          docCode={printPo.po_number}
          metaRows={[
            { label: "Nhà cung cấp", value: printPo.supplier_name },
            { label: "Kho nhận", value: printPo.warehouse_name },
            { label: "Ngày đặt", value: printPo.order_date },
            { label: "Ngày giao dự kiến", value: printPo.expected_date },
          ]}
          tableHeaders={["STT", "Mã PLU", "Tên hàng hóa", "ĐVT", "SL Đặt", "Đơn giá", "Thành tiền"]}
          tableRows={printLines.map((l, i) => [
            i + 1,
            String(l.plu),
            String(l.product_name),
            String(l.uom),
            Number(l.ordered_qty),
            formatMoney(Number(l.unit_price)),
            formatMoney(Number(l.ordered_qty) * Number(l.unit_price)),
          ])}
        />
      )}
    </AppShell>
  );
}

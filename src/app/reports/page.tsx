"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Download, Printer, Warehouse as WarehouseIcon } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { DataTable, type ColumnDef } from "@/components/erp/DataTable";
import { StatusBadge } from "@/components/erp/StatusBadge";
import { PrintPreviewModal } from "@/components/erp/BarcodeQr";
import { useErp } from "@/context/ErpContext";
import { exportToExcel, formatNumber } from "@/lib/excel";

export default function ReportsPage() {
  const { user, activeWarehouseId, allowedWarehouses, canSelectAllWarehouses, showToast } = useErp();
  const [tab, setTab] = useState<"supplier" | "receiving" | "staff" | "export">("supplier");
  const [reportWhFilter, setReportWhFilter] = useState<string>(activeWarehouseId);
  const [loading, setLoading] = useState(true);

  const [scopeLabel, setScopeLabel] = useState("");
  const [supplierReport, setSupplierReport] = useState<Array<Record<string, unknown>>>([]);
  const [receivingSampling, setReceivingSampling] = useState<Array<Record<string, unknown>>>([]);
  const [staffReport, setStaffReport] = useState<Array<Record<string, unknown>>>([]);
  const [exportLogs, setExportLogs] = useState<Array<Record<string, unknown>>>([]);
  const [templates, setTemplates] = useState<Array<Record<string, unknown>>>([]);
  const [printPreview, setPrintPreview] = useState(false);

  // Sync local report warehouse filter when header activeWarehouseId changes
  useEffect(() => {
    setReportWhFilter(activeWarehouseId);
  }, [activeWarehouseId]);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/reports?warehouseId=${encodeURIComponent(reportWhFilter)}&userId=${encodeURIComponent(user?.id || "")}`);
      if (res.ok) {
        const d = await res.json();
        setScopeLabel(d.scopeLabel || "");
        setSupplierReport(d.supplierReport || []);
        setReceivingSampling(d.receivingSampling || []);
        setStaffReport(d.staffReport || []);
        setExportLogs(d.exportLogs || []);
        setTemplates(d.templates || []);
      }
    } finally {
      setLoading(false);
    }
  }, [reportWhFilter, user?.id]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const logAndExport = async (reportName: string, rows: Array<Record<string, unknown>>, templateCode: string, format: string) => {
    if (format.includes("EXCEL")) {
      exportToExcel(rows, reportName, `maxidi-${templateCode.toLowerCase()}`);
    } else {
      setPrintPreview(true);
    }
    await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        report_name: reportName,
        template_code: templateCode,
        format,
        warehouse_scope: scopeLabel || reportWhFilter,
        exported_by: user?.full_name,
        actorRole: user?.role_name,
        row_count: rows.length,
      }),
    });
    showToast(`Đã xuất ${reportName} (${format})`);
    loadReports();
  };

  const supCols: ColumnDef<Record<string, unknown>>[] = [
    { key: "code", label: "Mã NCC", render: (r) => <Link href={`/master/suppliers/${r.id}`} className="font-mono font-semibold text-blue-700 hover:underline">{String(r.code)}</Link> },
    { key: "name", label: "Nhà cung cấp", render: (r) => <span className="font-semibold text-slate-900">{String(r.name)}</span> },
    { key: "warehouse_scope", label: "Phạm vi Kho số liệu", render: (r) => <span className="text-xs font-mono text-slate-700">{String(r.warehouse_scope)}</span> },
    { key: "total_pos", label: "Số PO", align: "right", render: (r) => String(r.total_pos) },
    { key: "ordered_qty", label: "Tổng đặt", align: "right", render: (r) => formatNumber(Number(r.ordered_qty)) },
    { key: "received_qty", label: "Thực nhận", align: "right", render: (r) => formatNumber(Number(r.received_qty)) },
    { key: "return_count", label: "Lần trả hàng", align: "right", render: (r) => <span className={Number(r.return_count) > 0 ? "text-red-700 font-bold" : ""}>{String(r.return_count)}</span> },
    { key: "return_qty", label: "SL Trả NCC", align: "right", render: (r) => formatNumber(Number(r.return_qty)) },
    { key: "on_time_rate", label: "Tỷ lệ đúng hạn", align: "right", render: (r) => `${String(r.on_time_rate)}%` },
    { key: "quality_score", label: "Điểm chất lượng", align: "right", render: (r) => <span className={`font-bold ${Number(r.quality_score) < 90 ? "text-red-700" : "text-emerald-700"}`}>{String(r.quality_score)}%</span> },
  ];

  const whOptions = allowedWarehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` }));

  return (
    <AppShell
      breadcrumbSection="Báo cáo"
      breadcrumbPage="Phân tích Chất lượng, Vận hành & Trung tâm Xuất file"
      subTabs={[
        { key: "supplier", label: "Báo cáo Nhà cung cấp" },
        { key: "receiving", label: "Nhận hàng & Lấy mẫu" },
        { key: "staff", label: "Tiến độ Nhân viên" },
        { key: "export", label: "Trung tâm Xuất báo cáo" },
      ]}
      activeSubTab={tab}
      onSelectSubTab={(k) => setTab(k as typeof tab)}
      topActions={
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 bg-slate-100 border border-slate-300 rounded px-2.5 h-8 text-[13px]">
            <WarehouseIcon className="w-3.5 h-3.5 text-slate-600" strokeWidth={1.75} />
            <span className="text-slate-600 font-medium">Lọc Kho BC:</span>
            <select
              value={reportWhFilter}
              onChange={(e) => setReportWhFilter(e.target.value)}
              className="bg-transparent font-bold text-slate-950 focus:outline-none"
            >
              {canSelectAllWarehouses && <option value="ALL">Tất cả kho ({allowedWarehouses.length})</option>}
              {allowedWarehouses.map((w) => (
                <option key={w.id} value={w.id}>{w.code} — {w.name}</option>
              ))}
            </select>
          </div>
        </div>
      }
    >
      {/* Explicit Scope Banner */}
      <div className="mb-2.5 px-3.5 py-2 bg-white border border-slate-300 rounded-md flex flex-wrap items-center justify-between gap-2 text-[13px] shrink-0">
        <div>
          <span className="text-slate-600 font-medium">Phạm vi số liệu báo cáo đang hiển thị: </span>
          <strong className="text-slate-950">{scopeLabel || reportWhFilter}</strong>
        </div>
        <span className="text-xs text-slate-500">Số liệu truy vấn trực tiếp từ SQLite theo kho được chọn</span>
      </div>

      {tab === "supplier" && (
        <DataTable
          data={supplierReport}
          columns={supCols}
          rowKey={(r) => String(r.id)}
          loading={loading}
          searchFields={(r) => [String(r.code), String(r.name)]}
          exportFileName="maxidi-bao-cao-ncc"
        />
      )}

      {tab === "receiving" && (
        <DataTable
          data={receivingSampling}
          columns={[
            { key: "warehouse_name", label: "Kho nhận", render: (r) => <span className="font-mono font-semibold text-slate-800">{String(r.warehouse_name)}</span> },
            { key: "receipt_number", label: "Phiếu nhập", render: (r) => <span className="font-mono font-semibold">{String(r.receipt_number)}</span> },
            { key: "po_number", label: "PO", render: (r) => <span className="font-mono">{String(r.po_number)}</span> },
            { key: "supplier_name", label: "NCC", render: (r) => String(r.supplier_name) },
            { key: "plu", label: "PLU / Lot", render: (r) => `${String(r.plu)} · ${String(r.lot_code)}` },
            { key: "expected_qty", label: "PO / Dự kiến", align: "right", render: (r) => formatNumber(Number(r.expected_qty)) },
            { key: "received_qty", label: "Thực nhận", align: "right", render: (r) => formatNumber(Number(r.received_qty)) },
            { key: "variance_qty", label: "Chênh lệch", align: "right", render: (r) => <span className={Number(r.variance_qty) !== 0 ? "text-red-700 font-bold" : "text-emerald-700"}>{String(r.variance_qty)}</span> },
            { key: "sample_qty", label: "SL Lấy mẫu", align: "right", render: (r) => `${String(r.sample_qty)} ${String(r.uom)}` },
            { key: "status", label: "Trạng thái", render: (r) => <StatusBadge value={String(r.status)} /> },
          ]}
          rowKey={(r) => `${String(r.receipt_number)}-${String(r.lot_code)}`}
          searchFields={(r) => [String(r.warehouse_name), String(r.receipt_number), String(r.po_number), String(r.plu), String(r.supplier_name)]}
          filters={[
            {
              key: "warehouse",
              label: "Kho",
              options: whOptions,
              getValue: (r) => String(r.warehouse_id),
            },
          ]}
          exportFileName="maxidi-bao-cao-nhan-hang-lay-mau"
        />
      )}

      {tab === "staff" && (
        <DataTable
          data={staffReport}
          columns={[
            { key: "full_name", label: "Nhân viên", render: (r) => <span className="font-semibold text-slate-900">{String(r.full_name)}</span> },
            { key: "role_name", label: "Vai trò", render: (r) => String(r.role_name) },
            { key: "warehouse_scope", label: "Phạm vi Kho", render: (r) => <span className="font-mono">{String(r.warehouse_scope)}</span> },
            { key: "default_warehouse_id", label: "Kho mặc định", render: (r) => <span className="font-mono font-semibold">{String(r.default_warehouse_id)}</span> },
            { key: "receipts_done", label: "Phiếu Nhận hàng", align: "right", render: (r) => String(r.receipts_done) },
            { key: "qc_assigned", label: "QC được giao", align: "right", render: (r) => String(r.qc_assigned) },
            { key: "qc_completed", label: "QC hoàn tất", align: "right", render: (r) => <span className="font-semibold text-emerald-700">{String(r.qc_completed)}</span> },
            { key: "qc_overdue", label: "QC quá hạn", align: "right", render: (r) => <span className={Number(r.qc_overdue) > 0 ? "text-red-700 font-bold" : ""}>{String(r.qc_overdue)}</span> },
            { key: "picks_done", label: "Lệnh Picking", align: "right", render: (r) => String(r.picks_done) },
          ]}
          rowKey={(r) => String(r.id)}
          searchFields={(r) => [String(r.full_name), String(r.role_name), String(r.warehouse_scope)]}
          filters={[
            {
              key: "warehouse",
              label: "Kho mặc định",
              options: whOptions,
              getValue: (r) => String(r.default_warehouse_id),
            },
          ]}
          exportFileName="maxidi-bao-cao-nhan-vien"
        />
      )}

      {tab === "export" && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              { title: "Báo cáo Chất lượng & Xếp hạng NCC", code: "RPT-SUP-QC", rows: supplierReport },
              { title: "Báo cáo Thực nhận & Lấy mẫu QC", code: "RPT-RCV-SMP", rows: receivingSampling },
              { title: "Báo cáo Năng suất Nhân viên Kho/QC", code: "RPT-STAFF-KPI", rows: staffReport },
            ].map((item) => (
              <div key={item.code} className="bg-white border border-slate-300 rounded-md p-4 text-[13px] space-y-2.5">
                <div className="font-bold text-slate-950">{item.title}</div>
                <div className="text-xs text-slate-600">
                  Số bản ghi: <strong>{item.rows.length}</strong> · Phạm vi kho: <strong>{scopeLabel || reportWhFilter}</strong>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => logAndExport(item.title, item.rows, item.code, "EXCEL (.xlsx)")}
                    className="h-8 px-3 rounded bg-slate-950 text-white font-semibold inline-flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
                    Xuất Excel
                  </button>
                  <button
                    type="button"
                    onClick={() => logAndExport(item.title, item.rows, item.code, "PDF A4")}
                    className="h-8 px-3 rounded border border-slate-300 bg-white hover:bg-slate-50 font-medium inline-flex items-center gap-1"
                  >
                    <Printer className="w-3.5 h-3.5" strokeWidth={1.75} />
                    Xuất PDF
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-slate-300 rounded-md overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-slate-200 bg-slate-100 text-[13px] font-bold">
              Lịch sử Xuất báo cáo &amp; Audit Export ({exportLogs.length} · {templates.length} mẫu in)
            </div>
            <table className="w-full text-[13px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                <tr><th className="px-3 py-2 text-left">Thời gian</th><th className="px-3 py-2 text-left">Tên báo cáo</th><th className="px-3 py-2 text-left">Định dạng</th><th className="px-3 py-2 text-left">Phạm vi kho</th><th className="px-3 py-2 text-right">Số dòng</th><th className="px-3 py-2 text-left">Người xuất</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {exportLogs.map((l) => (
                  <tr key={String(l.id)}>
                    <td className="px-3 py-2 font-mono text-slate-600">{String(l.created_at).slice(0, 19).replace("T", " ")}</td>
                    <td className="px-3 py-2 font-semibold text-slate-900">{String(l.report_name)}</td>
                    <td className="px-3 py-2">{String(l.format)}</td>
                    <td className="px-3 py-2 font-mono">{String(l.warehouse_scope)}</td>
                    <td className="px-3 py-2 text-right">{String(l.row_count)}</td>
                    <td className="px-3 py-2">{String(l.exported_by)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <PrintPreviewModal
        open={printPreview}
        onClose={() => setPrintPreview(false)}
        title="BÁO CÁO CHẤT LƯỢNG NHÀ CUNG CẤP & KHO MAXIDI"
        docCode="RPT-MAXIDI-20261202"
        metaRows={[
          { label: "Phạm vi kho", value: scopeLabel || reportWhFilter },
          { label: "Người xuất", value: user?.full_name || "Admin" },
        ]}
        tableHeaders={["Mã NCC", "Nhà cung cấp", "Phạm vi Kho", "Số PO", "Thực nhận", "Trả hàng", "Điểm QC"]}
        tableRows={supplierReport.map((s) => [String(s.code), String(s.name), String(s.warehouse_scope), Number(s.total_pos), Number(s.received_qty), Number(s.return_qty), `${String(s.quality_score)}%`])}
      />
    </AppShell>
  );
}

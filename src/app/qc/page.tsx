"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, Check, ClipboardCheck, Eye, GitCommitHorizontal, Plus, QrCode, Search, UserCheck } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { DataTable, type ColumnDef } from "@/components/erp/DataTable";
import { StatusBadge } from "@/components/erp/StatusBadge";
import { Modal } from "@/components/erp/Modal";
import { SlideOverDrawer } from "@/components/erp/SlideOverDrawer";
import { QrSvg } from "@/components/erp/BarcodeQr";
import { useErp } from "@/context/ErpContext";
import { formatNumber } from "@/lib/excel";
import type { Complaint, QcInspection, QrFormCampaign } from "@/types/erp";

export default function QaQcPage() {
  const { user, activeWarehouseId, allowedWarehouses, showToast } = useErp();
  const [tab, setTab] = useState<"queue" | "plans" | "tasks" | "staff" | "samples" | "qr" | "complaints" | "traceability">("queue");
  const [loading, setLoading] = useState(true);

  const [inspections, setInspections] = useState<QcInspection[]>([]);
  const [plans, setPlans] = useState<Array<Record<string, unknown>>>([]);
  const [tasks, setTasks] = useState<Array<Record<string, unknown>>>([]);
  const [samples, setSamples] = useState<Array<Record<string, unknown>>>([]);
  const [qrForms, setQrForms] = useState<QrFormCampaign[]>([]);
  const [qrSubmissions, setQrSubmissions] = useState<Array<Record<string, unknown>>>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [inspectors, setInspectors] = useState<Array<{ id: string; full_name: string }>>([]);

  // Traceability (#45)
  const [traceQuery, setTraceQuery] = useState("LOT-2612-001");
  const [traceResult, setTraceResult] = useState<Record<string, unknown> | null>(null);

  // Modals & Drawers
  const [drawerQc, setDrawerQc] = useState<QcInspection | null>(null);
  const [qrModalForm, setQrModalForm] = useState<QrFormCampaign | null>(null);
  const [createQrOpen, setCreateQrOpen] = useState(false);
  const [newQr, setNewQr] = useState({ title: "Thu thập chất lượng quầy tươi sống", plu: "PLU-1001", lot_code: "LOT-2612-001", target_scope: "Store & Khách hàng" });

  const [cmpModalOpen, setCmpModalOpen] = useState(false);
  const [editingCmp, setEditingCmp] = useState<Partial<Complaint>>({});

  const loadQc = useCallback(async (trace?: string) => {
    setLoading(true);
    try {
      const q = trace ?? traceQuery;
      const res = await fetch(`/api/qc?warehouseId=${encodeURIComponent(activeWarehouseId)}&userId=${encodeURIComponent(user?.id || "")}&trace=${encodeURIComponent(q)}`);
      if (res.ok) {
        const d = await res.json();
        setInspections(d.inspections || []);
        setPlans(d.plans || []);
        setTasks(d.tasks || []);
        setSamples(d.samples || []);
        setQrForms(d.qrForms || []);
        setQrSubmissions(d.qrSubmissions || []);
        setComplaints(d.complaints || []);
        setInspectors(d.inspectors || []);
        setTraceResult(d.traceResult || null);
      }
    } finally {
      setLoading(false);
    }
  }, [activeWarehouseId, user?.id, traceQuery]);

  useEffect(() => {
    loadQc();
  }, [loadQc]);

  const qcColumns: ColumnDef<QcInspection & Record<string, unknown>>[] = [
    {
      key: "qc_number",
      label: "Mã phiếu QC",
      render: (r) => (
        <Link href={`/qc/${r.id}`} onClick={(e) => e.stopPropagation()} className="font-mono font-semibold text-blue-700 hover:underline">
          {r.qc_number}
        </Link>
      ),
    },
    { key: "priority", label: "Ưu tiên", render: (r) => <StatusBadge value={r.priority} /> },
    { key: "plu", label: "PLU / Sản phẩm", render: (r) => <span><strong className="font-mono mr-1">{r.plu}</strong>{r.product_name}</span> },
    { key: "lot_code", label: "Mã Lot", render: (r) => <span className="font-mono font-medium">{r.lot_code}</span> },
    { key: "po_number", label: "PO / NCC", render: (r) => `${r.po_number} · ${r.supplier_name}` },
    { key: "warehouse_name", label: "Kho", render: (r) => r.warehouse_name },
    { key: "standard_version", label: "TC Version", render: (r) => <span className="font-mono">{r.standard_version}</span> },
    { key: "inspector_name", label: "Người kiểm", render: (r) => r.inspector_name },
    { key: "inspected_qty", label: "SL Kiểm", align: "right", render: (r) => formatNumber(r.inspected_qty) },
    { key: "accepted_qty", label: "Đạt / Lỗi", align: "right", render: (r) => <span><strong className="text-emerald-700">{r.accepted_qty}</strong> / <strong className="text-red-600">{r.rejected_qty}</strong></span> },
    { key: "due_at", label: "Hạn kiểm", render: (r) => <span className="tabular-nums">{r.due_at}</span> },
    { key: "status", label: "Trạng thái", render: (r) => <StatusBadge value={r.status} /> },
  ];

  // Staff productivity aggregation (#41)
  const staffSummary = inspectors.map((ins) => {
    const mine = inspections.filter((q) => q.inspector_name === ins.full_name);
    const completed = mine.filter((q) => ["PASSED", "PARTIAL", "FAILED"].includes(q.status));
    const overdue = tasks.filter((t) => String(t.inspector_name) === ins.full_name && t.is_overdue === 1);
    const totalChecked = completed.reduce((s, q) => s + Number(q.inspected_qty || 0), 0);
    const totalDefect = completed.reduce((s, q) => s + Number(q.rejected_qty || 0), 0);
    return {
      id: ins.id,
      full_name: ins.full_name,
      assigned: mine.length,
      completed: completed.length,
      overdue: overdue.length,
      defect_rate: totalChecked > 0 ? `${Math.round((totalDefect / totalChecked) * 1000) / 10}%` : "0%",
    };
  });

  return (
    <AppShell
      breadcrumbSection="QA/QC"
      breadcrumbPage="Kiểm tra Chất lượng, Kế hoạch & Truy xuất"
      subTabs={[
        { key: "queue", label: "Hàng chờ QC" },
        { key: "plans", label: "Kế hoạch cố định" },
        { key: "tasks", label: "Phân công hằng ngày" },
        { key: "staff", label: "Tiến độ NV QC" },
        { key: "samples", label: "Lấy mẫu" },
        { key: "qr", label: "QR Chất lượng" },
        { key: "complaints", label: "Khiếu nại CAPA" },
        { key: "traceability", label: "Truy xuất 360°" },
      ]}
      activeSubTab={tab}
      onSelectSubTab={(k) => setTab(k as typeof tab)}
      topActions={
        <div className="flex items-center gap-1.5">
          {tab === "qr" && (
            <button type="button" onClick={() => setCreateQrOpen(true)} className="h-7 px-3 rounded bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1">
              <QrCode className="w-3.5 h-3.5" strokeWidth={1.5} />
              Tạo QR Chiến dịch
            </button>
          )}
          {tab === "complaints" && (
            <button
              type="button"
              onClick={() => {
                setEditingCmp({ source: "STORE", severity: "MAJOR", store_name: "MAXIDI Store Hoàn Kiếm", plu: "PLU-1001", lot_code: "LOT-2612-001" });
                setCmpModalOpen(true);
              }}
              className="h-7 px-3 rounded bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
              Ghi nhận Khiếu nại
            </button>
          )}
        </div>
      }
    >
      {tab === "queue" && (
        <DataTable
          data={inspections as Array<QcInspection & Record<string, unknown>>}
          columns={qcColumns}
          rowKey={(r) => r.id}
          loading={loading}
          searchFields={(r) => [r.qc_number, r.plu, r.product_name, r.lot_code, r.po_number, r.supplier_name]}
          filters={[
            {
              key: "warehouse",
              label: "Kho",
              options: allowedWarehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` })),
              getValue: (r) => r.warehouse_id,
            },
            {
              key: "status",
              label: "Trạng thái QC",
              options: [
                { value: "PENDING", label: "Chờ kiểm" },
                { value: "IN_PROGRESS", label: "Đang kiểm" },
                { value: "REINSPECT", label: "Kiểm lại" },
                { value: "PASSED", label: "Đạt chuẩn" },
                { value: "PARTIAL", label: "Đạt 1 phần" },
                { value: "FAILED", label: "Không đạt" },
              ],
              getValue: (r) => r.status,
            },
          ]}
          statsStrip={[
            { label: "Chờ kiểm", value: inspections.filter((q) => q.status === "PENDING").length, tone: "amber" },
            { label: "Đang kiểm", value: inspections.filter((q) => q.status === "IN_PROGRESS").length, tone: "blue" },
            { label: "Đạt / 1 phần", value: inspections.filter((q) => ["PASSED", "PARTIAL"].includes(q.status)).length, tone: "emerald" },
            { label: "Không đạt", value: inspections.filter((q) => q.status === "FAILED").length, tone: "red" },
          ]}
          onRowClick={(r) => setDrawerQc(r)}
          onRefresh={() => loadQc()}
          exportFileName="maxidi-qc-queue"
          kanbanRender={(rows) => (
            <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5 h-full">
              {[
                { key: "PENDING", title: "Chờ kiểm" },
                { key: "IN_PROGRESS", title: "Đang kiểm" },
                { key: "REINSPECT", title: "Kiểm lại" },
                { key: "PARTIAL", title: "Nhận một phần" },
                { key: "PASSED", title: "Đã chốt Đạt" },
              ].map((col) => {
                const list = rows.filter((r) => r.status === col.key);
                return (
                  <div key={col.key} className="bg-white border border-slate-200 rounded-md flex flex-col">
                    <div className="px-2.5 py-2 border-b border-slate-200 bg-slate-50 flex justify-between text-xs font-semibold">
                      <span>{col.title}</span>
                      <span className="px-1.5 rounded bg-slate-200 text-[10px]">{list.length}</span>
                    </div>
                    <div className="p-2 space-y-2 overflow-y-auto">
                      {list.map((c) => (
                        <Link key={c.id} href={`/qc/${c.id}`} className="block p-2.5 rounded border border-slate-200 hover:border-slate-900 bg-white text-xs space-y-1">
                          <div className="flex justify-between">
                            <span className="font-mono font-bold text-blue-700">{c.qc_number}</span>
                            <StatusBadge value={c.priority} />
                          </div>
                          <div className="font-medium truncate">{c.plu} — {c.product_name}</div>
                          <div className="text-[11px] text-slate-500">Lot: {c.lot_code} · SL: {c.inspected_qty}</div>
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
              <Link href={`/qc/${r.id}`} className="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] hover:bg-slate-800 inline-flex items-center gap-1">
                <ClipboardCheck className="w-3 h-3" strokeWidth={1.5} />
                {r.is_locked ? "Xem phiếu" : "Kiểm & Duyệt"}
              </Link>
              <button type="button" onClick={() => setDrawerQc(r)} className="p-1 rounded hover:bg-slate-100 text-slate-500" title="Xem nhanh">
                <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            </>
          )}
        />
      )}

      {tab === "plans" && (
        <DataTable
          data={plans as Array<Record<string, unknown>>}
          columns={[
            { key: "plan_code", label: "Mã kế hoạch", render: (r) => <span className="font-mono font-semibold">{String(r.plan_code)}</span> },
            { key: "name", label: "Tên kế hoạch kiểm tra cố định", render: (r) => <span className="font-medium text-slate-900">{String(r.name)}</span> },
            { key: "warehouse_name", label: "Kho", render: (r) => String(r.warehouse_name) },
            { key: "frequency", label: "Tần suất", render: (r) => <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[11px]">{String(r.frequency)}</span> },
            { key: "category_name", label: "Nhóm hàng / PLU", render: (r) => `${String(r.category_name)} ${r.plu ? `(${String(r.plu)})` : ""}` },
            { key: "standard_code", label: "Tiêu chuẩn", render: (r) => <span className="font-mono">{String(r.standard_code)}</span> },
            { key: "sample_size", label: "Cỡ mẫu", align: "right", render: (r) => `${String(r.sample_size)} mẫu` },
            { key: "status", label: "Trạng thái", render: (r) => <StatusBadge value={String(r.status)} /> },
          ]}
          rowKey={(r) => String(r.id)}
          searchFields={(r) => [String(r.plan_code), String(r.name), String(r.category_name)]}
          exportFileName="maxidi-qc-plans"
        />
      )}

      {tab === "tasks" && (
        <DataTable
          data={tasks as Array<Record<string, unknown>>}
          columns={[
            { key: "task_code", label: "Mã việc", render: (r) => <span className="font-mono font-semibold">{String(r.task_code)}</span> },
            { key: "qc_number", label: "Phiếu QC", render: (r) => <span className="font-mono text-blue-700">{String(r.qc_number || "—")}</span> },
            { key: "product_name", label: "Sản phẩm / Lot", render: (r) => `${String(r.plu)} — ${String(r.product_name)} (${String(r.lot_code)})` },
            { key: "warehouse_name", label: "Kho", render: (r) => String(r.warehouse_name) },
            {
              key: "inspector_name",
              label: "Nhân viên phụ trách (Đổi nhanh)",
              render: (r) => (
                <select
                  value={String(r.inspector_name)}
                  onChange={async (e) => {
                    await fetch("/api/qc", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "assign_task", id: r.id, qc_number: r.qc_number, inspector_name: e.target.value, actorName: user?.full_name }),
                    });
                    showToast(`Đã phân công ${r.task_code} cho ${e.target.value}`);
                    loadQc();
                  }}
                  className="h-6 px-1.5 text-xs border border-slate-300 rounded bg-white"
                >
                  {inspectors.map((ins) => <option key={ins.id} value={ins.full_name}>{ins.full_name}</option>)}
                </select>
              ),
            },
            { key: "due_time", label: "Hạn giờ", render: (r) => <span className="tabular-nums">{String(r.scheduled_date)} {String(r.due_time)}</span> },
            {
              key: "is_overdue",
              label: "Quá hạn",
              render: (r) => (r.is_overdue ? <StatusBadge value="FAILED" customLabel="Quá hạn!" /> : <span className="text-slate-400">Đúng hạn</span>),
            },
            { key: "status", label: "Trạng thái", render: (r) => <StatusBadge value={String(r.status)} /> },
          ]}
          rowKey={(r) => String(r.id)}
          searchFields={(r) => [String(r.task_code), String(r.inspector_name), String(r.plu)]}
          exportFileName="maxidi-qc-daily-tasks"
        />
      )}

      {tab === "staff" && (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-3 py-2 border-b border-slate-200 bg-slate-50 text-xs font-semibold flex items-center gap-1.5">
            <UserCheck className="w-4 h-4 text-slate-600" strokeWidth={1.5} />
            Tiến độ &amp; Năng suất Nhân viên QA/QC (#41)
          </div>
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2 text-left">Nhân viên QA/QC</th>
                <th className="px-3 py-2 text-right">Tổng việc được giao</th>
                <th className="px-3 py-2 text-right">Đã hoàn thành</th>
                <th className="px-3 py-2 text-right">Đang quá hạn</th>
                <th className="px-3 py-2 text-right">Tỷ lệ lỗi phát hiện</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {staffSummary.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-semibold text-slate-900">{s.full_name}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{s.assigned}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-emerald-700 font-semibold">{s.completed}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-red-600 font-semibold">{s.overdue}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{s.defect_rate}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "samples" && (
        <DataTable
          data={samples as Array<Record<string, unknown>>}
          columns={[
            { key: "sample_code", label: "Mã mẫu", render: (r) => <span className="font-mono font-semibold">{String(r.sample_code)}</span> },
            { key: "receipt_number", label: "Phiếu nhập", render: (r) => <span className="font-mono">{String(r.receipt_number)}</span> },
            { key: "qc_number", label: "Phiếu QC", render: (r) => <span className="font-mono text-blue-700">{String(r.qc_number || "—")}</span> },
            { key: "product_name", label: "PLU / Sản phẩm", render: (r) => `${String(r.plu)} — ${String(r.product_name)}` },
            { key: "lot_code", label: "Lot", render: (r) => <span className="font-mono">{String(r.lot_code)}</span> },
            { key: "sample_qty", label: "SL Mẫu", align: "right", render: (r) => `${String(r.sample_qty)} ${String(r.uom)}` },
            { key: "sampled_by", label: "Người lấy", render: (r) => String(r.sampled_by) },
            { key: "sampled_at", label: "Thời gian", render: (r) => String(r.sampled_at) },
            { key: "result", label: "Kết quả mẫu", render: (r) => <StatusBadge value={String(r.result)} /> },
          ]}
          rowKey={(r) => String(r.id)}
          searchFields={(r) => [String(r.sample_code), String(r.plu), String(r.lot_code), String(r.receipt_number)]}
          exportFileName="maxidi-samples"
        />
      )}

      {tab === "qr" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-3 py-2 border-b border-slate-200 bg-slate-50 text-xs font-semibold">Chiến dịch QR thu thập chất lượng (#43)</div>
            <div className="divide-y divide-slate-100">
              {qrForms.map((f) => (
                <div key={f.id} className="p-3 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">{f.title}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Token: <span className="font-mono text-blue-700">{f.token}</span> · {f.plu} · {f.lot_code}
                    </div>
                    <div className="text-[11px] text-slate-400">Hết hạn: {f.expires_at} · Đã gửi: {f.submission_count}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button type="button" onClick={() => setQrModalForm(f)} className="h-7 px-2.5 rounded border border-slate-200 hover:bg-slate-50">
                      Hiện QR
                    </button>
                    <Link href={`/qr/${f.token}`} target="_blank" className="h-7 px-2.5 rounded bg-slate-900 text-white inline-flex items-center">
                      Mở Form QR ↗
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-3 py-2 border-b border-slate-200 bg-slate-50 text-xs font-semibold">Hàng chờ duyệt phản hồi từ QR bên ngoài ({qrSubmissions.length})</div>
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <tr><th className="px-3 py-2 text-left">Người gửi / Store</th><th className="px-3 py-2 text-left">PLU / Lot</th><th className="px-3 py-2 text-left">Vấn đề</th><th className="px-3 py-2 text-left">Trạng thái</th><th className="px-3 py-2 text-right">Duyệt</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {qrSubmissions.map((s) => (
                  <tr key={String(s.id)}>
                    <td className="px-3 py-2"><div className="font-medium">{String(s.respondent_name)}</div><div className="text-[11px] text-slate-400">{String(s.store_name)}</div></td>
                    <td className="px-3 py-2 font-mono">{String(s.plu)} · {String(s.lot_code)}</td>
                    <td className="px-3 py-2"><div className="font-medium">{String(s.issue_type)} ({String(s.rating)}★)</div><div className="text-[11px] text-slate-500 truncate max-w-[200px]">{String(s.comment)}</div></td>
                    <td className="px-3 py-2"><StatusBadge value={String(s.status)} /></td>
                    <td className="px-3 py-2 text-right">
                      {s.status === "PENDING_REVIEW" && (
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await fetch("/api/qc", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ action: "approve_qr_submission", id: s.id, actorName: user?.full_name }),
                            });
                            const d = await res.json();
                            showToast(`Đã chuyển thành Khiếu nại ${d.complaint_code}`);
                            loadQc();
                          }}
                          className="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] inline-flex items-center gap-1"
                        >
                          <Check className="w-3 h-3" strokeWidth={1.5} />
                          Tạo CAPA
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "complaints" && (
        <DataTable
          data={complaints as Array<Complaint & Record<string, unknown>>}
          columns={[
            { key: "complaint_code", label: "Mã KN", render: (r) => <span className="font-mono font-semibold text-red-700">{r.complaint_code}</span> },
            { key: "source", label: "Nguồn", render: (r) => r.source },
            { key: "title", label: "Tiêu đề vấn đề", render: (r) => <span className="font-medium text-slate-900">{r.title}</span> },
            { key: "plu", label: "PLU / Lot", render: (r) => `${r.plu} (${r.lot_code})` },
            { key: "store_name", label: "Store / NCC", render: (r) => `${r.store_name} · ${r.supplier_name}` },
            { key: "severity", label: "Mức độ", render: (r) => <StatusBadge value={r.severity} /> },
            { key: "capa_action", label: "Hành động CAPA", render: (r) => r.capa_action || "Chưa cập nhật" },
            { key: "status", label: "Trạng thái", render: (r) => <StatusBadge value={r.status} /> },
          ]}
          rowKey={(r) => r.id}
          searchFields={(r) => [r.complaint_code, r.title, r.plu, r.lot_code, r.supplier_name]}
          exportFileName="maxidi-complaints-capa"
          kanbanRender={(rows) => (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              {[
                { key: "NEW", label: "Mới tiếp nhận" },
                { key: "TRIAGING", label: "Đang phân loại" },
                { key: "CAPA_IN_PROGRESS", label: "Đang xử lý CAPA" },
                { key: "CLOSED", label: "Đã đóng" },
              ].map((st) => (
                <div key={st.key} className="bg-white border border-slate-200 rounded-md p-2 space-y-2">
                  <div className="font-semibold text-xs px-1 pb-1 border-b border-slate-100">{st.label}</div>
                  {rows.filter((x) => x.status === st.key).map((c) => (
                    <div key={c.id} onClick={() => { setEditingCmp(c); setCmpModalOpen(true); }} className="p-2.5 rounded border border-slate-200 hover:border-slate-900 cursor-pointer text-xs space-y-1">
                      <div className="flex justify-between"><span className="font-mono font-bold text-red-700">{c.complaint_code}</span><StatusBadge value={c.severity} /></div>
                      <div className="font-medium">{c.title}</div>
                      <div className="text-[11px] text-slate-500">{c.plu} · {c.store_name}</div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
          renderActions={(r) => (
            <button type="button" onClick={() => { setEditingCmp(r); setCmpModalOpen(true); }} className="px-2 py-0.5 rounded border border-slate-200 hover:bg-slate-50 text-[11px]">
              Xử lý CAPA
            </button>
          )}
        />
      )}

      {tab === "traceability" && (
        <div className="space-y-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadQc(traceQuery);
            }}
            className="bg-white border border-slate-200 rounded-md p-3 flex flex-wrap items-center gap-2"
          >
            <div className="relative flex-1 min-w-[260px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2" strokeWidth={1.5} />
              <input
                value={traceQuery}
                onChange={(e) => setTraceQuery(e.target.value)}
                placeholder="Nhập Mã Lot (LOT-2612-001), PLU (PLU-1001), Số PO hoặc Tên NCC..."
                className="w-full h-8 pl-9 pr-3 text-xs border border-slate-300 rounded font-mono"
              />
            </div>
            <button type="submit" className="h-8 px-4 rounded bg-slate-900 text-white text-xs font-medium">
              Truy xuất nguồn gốc 360°
            </button>
            <div className="flex items-center gap-1.5 text-[11px]">
              <span className="text-slate-400">Thử nhanh:</span>
              {["LOT-2612-001", "LOT-2612-003", "LOT-2612-004"].map((lt) => (
                <button key={lt} type="button" onClick={() => { setTraceQuery(lt); loadQc(lt); }} className="px-2 py-0.5 rounded border border-slate-200 hover:bg-slate-50 font-mono">
                  {lt}
                </button>
              ))}
            </div>
          </form>

          {!traceResult ? (
            <div className="bg-white border border-slate-200 rounded-md p-8 text-center text-xs text-slate-400">
              Không tìm thấy dữ liệu truy xuất khớp với &ldquo;{traceQuery}&rdquo;.
            </div>
          ) : (
            (() => {
              const lot = traceResult.lot as Record<string, unknown>;
              const po = traceResult.po as Record<string, unknown> | undefined;
              const receipt = traceResult.receipt as Record<string, unknown> | undefined;
              const qcs = (traceResult.qcs || []) as Array<Record<string, unknown>>;
              const inv = (traceResult.inventory || []) as Array<Record<string, unknown>>;
              const picks = (traceResult.picks || []) as Array<Record<string, unknown>>;
              const cmps = (traceResult.complaints || []) as Array<Record<string, unknown>>;
              const rets = (traceResult.returns || []) as Array<Record<string, unknown>>;
              return (
                <div className="space-y-3 text-xs">
                  <div className="bg-white border border-slate-200 rounded-md p-4">
                    <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        <GitCommitHorizontal className="w-4 h-4 text-slate-700" strokeWidth={1.5} />
                        <span className="font-mono font-bold text-sm">{String(lot.lot_code)}</span>
                        <span className="font-semibold text-slate-800">{String(lot.plu)} — {String(lot.product_name)}</span>
                        <StatusBadge value={String(lot.qc_status)} />
                      </div>
                      <span className="text-slate-500">NSX: {String(lot.mfg_date)} · HSD: <strong>{String(lot.exp_date)}</strong> · NCC: {String(lot.supplier_name)}</span>
                    </div>

                    {/* End-to-End Chain Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
                      <div className="p-2.5 rounded border border-slate-200 bg-slate-50">
                        <div className="text-[10px] font-semibold uppercase text-slate-400">1. Đặt hàng (PO)</div>
                        {po ? <Link href={`/orders/${po.id}`} className="font-mono font-bold text-blue-700 hover:underline">{String(po.po_number)}</Link> : "—"}
                        <div className="text-[11px] text-slate-500 mt-0.5">{String(po?.order_date || "")}</div>
                      </div>
                      <div className="p-2.5 rounded border border-slate-200 bg-slate-50">
                        <div className="text-[10px] font-semibold uppercase text-slate-400">2. Nhận hàng</div>
                        {receipt ? <Link href={`/receiving/${receipt.id}`} className="font-mono font-bold text-blue-700 hover:underline">{String(receipt.receipt_number)}</Link> : "—"}
                        <div className="text-[11px] text-slate-500 mt-0.5">{String(receipt?.received_by || "")}</div>
                      </div>
                      <div className="p-2.5 rounded border border-slate-200 bg-slate-50">
                        <div className="text-[10px] font-semibold uppercase text-slate-400">3. QA/QC &amp; Trả NCC</div>
                        {qcs.map((q) => (
                          <div key={String(q.id)}>
                            <Link href={`/qc/${q.id}`} className="font-mono font-bold text-blue-700 hover:underline">{String(q.qc_number)}</Link>
                            <div className="text-[11px]">Đạt {String(q.accepted_qty)} / Lỗi {String(q.rejected_qty)}</div>
                          </div>
                        ))}
                        {rets.map((rt) => <div key={String(rt.id)} className="text-[11px] text-red-600 font-mono">{String(rt.return_number)}</div>)}
                      </div>
                      <div className="p-2.5 rounded border border-slate-200 bg-slate-50">
                        <div className="text-[10px] font-semibold uppercase text-slate-400">4. Tồn kho hiện tại</div>
                        {inv.map((iv) => (
                          <div key={String(iv.id)} className="mt-0.5">
                            <span className="font-mono">{String(iv.location_code)}</span>: <strong>{String(iv.qty_on_hand)}</strong> (<StatusBadge value={String(iv.qc_status)} />)
                          </div>
                        ))}
                      </div>
                      <div className="p-2.5 rounded border border-slate-200 bg-slate-50">
                        <div className="text-[10px] font-semibold uppercase text-slate-400">5. Picking &amp; Khiếu nại</div>
                        {picks.map((pk) => (
                          <div key={String(pk.id)} className="mt-0.5">
                            <Link href={`/picking/${pk.pick_id}`} className="font-mono text-blue-700 hover:underline">{String(pk.pick_number)}</Link> → {String(pk.store_name)} ({String(pk.picked_qty)})
                          </div>
                        ))}
                        {cmps.map((cm) => (
                          <div key={String(cm.id)} className="text-red-700 font-medium mt-1 flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" strokeWidth={1.5} />
                            {String(cm.complaint_code)}: {String(cm.title)}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()
          )}
        </div>
      )}

      {/* Drawer QC */}
      <SlideOverDrawer
        open={Boolean(drawerQc)}
        onClose={() => setDrawerQc(null)}
        title={drawerQc ? `Phiếu kiểm ${drawerQc.qc_number}` : ""}
        subtitle={drawerQc ? `${drawerQc.plu} — ${drawerQc.product_name} (${drawerQc.lot_code})` : ""}
        detailHref={drawerQc ? `/qc/${drawerQc.id}` : undefined}
        detailLabel="Mở Phiếu kiểm & Quyết định QA"
      >
        {drawerQc && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded border border-slate-200">
              <div><span className="text-slate-500">Trạng thái:</span> <StatusBadge value={drawerQc.status} /></div>
              <div><span className="text-slate-500">Quyết định QA:</span> <strong>{drawerQc.decision}</strong></div>
              <div><span className="text-slate-500">PO / Phiếu nhập:</span> <span className="font-mono">{drawerQc.po_number} / {drawerQc.receipt_number}</span></div>
              <div><span className="text-slate-500">NCC:</span> {drawerQc.supplier_name}</div>
              <div><span className="text-slate-500">SL kiểm:</span> <strong>{drawerQc.inspected_qty}</strong></div>
              <div><span className="text-slate-500">Đạt / Lỗi:</span> <strong className="text-emerald-700">{drawerQc.accepted_qty}</strong> / <strong className="text-red-600">{drawerQc.rejected_qty}</strong></div>
            </div>
            {drawerQc.defect_note && (
              <div className="p-2.5 rounded bg-amber-50 border border-amber-200 text-amber-900">
                <strong>Ghi chú lỗi ({drawerQc.defect_code}):</strong> {drawerQc.defect_note}
              </div>
            )}
          </div>
        )}
      </SlideOverDrawer>

      {/* QR Display Modal */}
      <Modal open={Boolean(qrModalForm)} onClose={() => setQrModalForm(null)} title={`Mã QR Thu thập Chất lượng — ${qrModalForm?.token}`}>
        {qrModalForm && (
          <div className="flex flex-col items-center gap-3 py-3 text-xs">
            <div className="font-bold text-slate-900">{qrModalForm.title}</div>
            <QrSvg value={`https://maxidi.vn/qr/${qrModalForm.token}`} size={160} />
            <div className="text-slate-500">PLU: {qrModalForm.plu} · Lot: {qrModalForm.lot_code} · Hạn: {qrModalForm.expires_at}</div>
            <Link href={`/qr/${qrModalForm.token}`} target="_blank" className="h-8 px-4 rounded bg-slate-900 text-white font-medium inline-flex items-center">
              Mở trang Public QR Form để test gửi phản hồi ↗
            </Link>
          </div>
        )}
      </Modal>

      {/* Create QR Modal */}
      <Modal open={createQrOpen} onClose={() => setCreateQrOpen(false)} title="Tạo QR Thu thập Chất lượng">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await fetch("/api/qc", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "create_qr_form", data: newQr, actorName: user?.full_name }),
            });
            const d = await res.json();
            showToast(`Đã tạo QR token ${d.token}`);
            setCreateQrOpen(false);
            loadQc();
          }}
          className="space-y-3 text-xs"
        >
          <div><label className="block font-medium mb-1">Tiêu đề chiến dịch QR *</label><input required value={newQr.title} onChange={(e) => setNewQr({ ...newQr, title: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="block font-medium mb-1">PLU</label><input required value={newQr.plu} onChange={(e) => setNewQr({ ...newQr, plu: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded font-mono" /></div>
            <div><label className="block font-medium mb-1">Mã Lot</label><input value={newQr.lot_code} onChange={(e) => setNewQr({ ...newQr, lot_code: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded font-mono" /></div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateQrOpen(false)} className="h-8 px-3 rounded border border-slate-300">Hủy</button>
            <button type="submit" className="h-8 px-4 rounded bg-slate-900 text-white font-medium">Sinh mã QR</button>
          </div>
        </form>
      </Modal>

      {/* Complaint / CAPA Modal */}
      <Modal open={cmpModalOpen} onClose={() => setCmpModalOpen(false)} title={editingCmp.id ? `Xử lý CAPA — ${editingCmp.complaint_code}` : "Ghi nhận Khiếu nại Chất lượng"}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await fetch("/api/qc", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "complaint_save", data: editingCmp, actorName: user?.full_name }),
            });
            showToast("Đã lưu thông tin Khiếu nại / CAPA");
            setCmpModalOpen(false);
            loadQc();
          }}
          className="space-y-3 text-xs"
        >
          <div><label className="block font-medium mb-1">Tiêu đề khiếu nại *</label><input required value={editingCmp.title || ""} onChange={(e) => setEditingCmp({ ...editingCmp, title: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="block font-medium mb-1">PLU</label><input value={editingCmp.plu || ""} onChange={(e) => setEditingCmp({ ...editingCmp, plu: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded font-mono" /></div>
            <div><label className="block font-medium mb-1">Lot</label><input value={editingCmp.lot_code || ""} onChange={(e) => setEditingCmp({ ...editingCmp, lot_code: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded font-mono" /></div>
            <div>
              <label className="block font-medium mb-1">Mức độ</label>
              <select value={editingCmp.severity || "MAJOR"} onChange={(e) => setEditingCmp({ ...editingCmp, severity: e.target.value as Complaint["severity"] })} className="w-full h-8 px-2 border border-slate-300 rounded">
                <option value="CRITICAL">Nghiêm trọng</option>
                <option value="MAJOR">Lớn</option>
                <option value="MINOR">Nhẹ</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Trạng thái CAPA</label>
              <select value={editingCmp.status || "TRIAGING"} onChange={(e) => setEditingCmp({ ...editingCmp, status: e.target.value as Complaint["status"] })} className="w-full h-8 px-2 border border-slate-300 rounded">
                <option value="NEW">Mới tiếp nhận</option>
                <option value="TRIAGING">Đang phân loại</option>
                <option value="CAPA_IN_PROGRESS">Đang xử lý CAPA</option>
                <option value="CLOSED">Đóng khiếu nại</option>
              </select>
            </div>
          </div>
          <div><label className="block font-medium mb-1">Hành động khắc phục phòng ngừa (CAPA)</label><textarea rows={3} value={editingCmp.capa_action || ""} onChange={(e) => setEditingCmp({ ...editingCmp, capa_action: e.target.value })} className="w-full p-2 border border-slate-300 rounded" /></div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCmpModalOpen(false)} className="h-8 px-3 rounded border border-slate-300">Hủy</button>
            <button type="submit" className="h-8 px-4 rounded bg-slate-900 text-white font-medium">Lưu CAPA</button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}

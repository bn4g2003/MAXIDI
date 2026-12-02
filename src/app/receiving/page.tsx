"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Barcode, Boxes, Eye, Plus, Printer, Truck } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { DataTable, type ColumnDef } from "@/components/erp/DataTable";
import { StatusBadge } from "@/components/erp/StatusBadge";
import { Modal } from "@/components/erp/Modal";
import { SlideOverDrawer } from "@/components/erp/SlideOverDrawer";
import { PrintPreviewModal } from "@/components/erp/BarcodeQr";
import { useErp } from "@/context/ErpContext";
import { formatNumber } from "@/lib/excel";
import type { DeliveryAppointment, GoodsReceipt, MaterialItem, MaterialMovement, ReturnOrder } from "@/types/erp";

export default function ReceivingPage() {
  const { user, activeWarehouseId, allowedWarehouses, showToast } = useErp();
  const [tab, setTab] = useState<"receipts" | "appointments" | "receive_new" | "discrepancies" | "returns" | "materials">("receipts");
  const [loading, setLoading] = useState(true);

  const [appointments, setAppointments] = useState<DeliveryAppointment[]>([]);
  const [receipts, setReceipts] = useState<GoodsReceipt[]>([]);
  const [receiptLines, setReceiptLines] = useState<Array<Record<string, unknown>>>([]);
  const [returns, setReturns] = useState<ReturnOrder[]>([]);
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [materialMovements, setMaterialMovements] = useState<MaterialMovement[]>([]);
  const [receivablePos, setReceivablePos] = useState<Array<Record<string, unknown>>>([]);
  const [poLines, setPoLines] = useState<Array<Record<string, unknown>>>([]);

  const [drawerReceipt, setDrawerReceipt] = useState<GoodsReceipt | null>(null);
  const [printDoc, setPrintDoc] = useState<{ title: string; code: string; meta: Array<{ label: string; value: string }>; headers: string[]; rows: Array<Array<string | number>> } | null>(null);

  // Appointment Modal (#30)
  const [apptModalOpen, setApptModalOpen] = useState(false);
  const [apptForm, setApptForm] = useState({ po_id: "", dock_gate: "Cổng 01 (Lạnh/Mát)", scheduled_at: "2026-12-03 05:30", vehicle_plate: "29H-123.45", notes: "" });

  // New Barcode Receiving Form (#31 + #32)
  const [selectedPoId, setSelectedPoId] = useState("");
  const [barcodeScan, setBarcodeScan] = useState("");
  const [prelimResult, setPrelimResult] = useState<"TEMP_PASS" | "HOLD" | "SEND_QC">("SEND_QC");
  const [prelimChecks, setPrelimChecks] = useState({ date: true, packaging: true, spec: true, temp: true });
  const [rcvNotes, setRcvNotes] = useState("");
  const [rcvDraftLines, setRcvDraftLines] = useState<Array<{
    po_line_id: string;
    product_id: string;
    plu: string;
    product_name: string;
    uom: string;
    expected_qty: number;
    received_qty: number;
    sample_qty: number;
    lot_code: string;
    mfg_date: string;
    exp_date: string;
    temp_reading: string;
  }>>([]);

  // Material IN/OUT Modal (#34)
  const [matModalOpen, setMatModalOpen] = useState(false);
  const [matForm, setMatForm] = useState({ materialId: "", direction: "IN", partnerType: "SUPPLIER", partnerName: "HTX Nông Sản Đà Lạt GAP", refDoc: "", qty: 20 });

  const loadReceiving = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/receiving?warehouseId=${encodeURIComponent(activeWarehouseId)}&userId=${encodeURIComponent(user?.id || "")}`);
      if (res.ok) {
        const d = await res.json();
        setAppointments(d.appointments || []);
        setReceipts(d.receipts || []);
        setReceiptLines(d.receiptLines || []);
        setReturns(d.returns || []);
        setMaterials(d.materials || []);
        setMaterialMovements(d.materialMovements || []);
        setReceivablePos(d.receivablePos || []);
        setPoLines(d.poLines || []);
        if (d.receivablePos?.length > 0 && !selectedPoId) {
          setSelectedPoId(String(d.receivablePos[0].id));
        }
        if (d.materials?.length > 0 && !matForm.materialId) {
          setMatForm((f) => ({ ...f, materialId: String(d.materials[0].id) }));
        }
      }
    } finally {
      setLoading(false);
    }
  }, [activeWarehouseId, user?.id, selectedPoId, matForm.materialId]);

  useEffect(() => {
    loadReceiving();
  }, [loadReceiving]);

  useEffect(() => {
    if (!selectedPoId) return;
    const ls = poLines.filter((l) => String(l.po_id) === selectedPoId);
    setRcvDraftLines(
      ls.map((l, idx) => ({
        po_line_id: String(l.id),
        product_id: String(l.product_id),
        plu: String(l.plu),
        product_name: String(l.product_name),
        uom: String(l.uom),
        expected_qty: Math.max(0, Number(l.confirmed_qty || l.ordered_qty) - Number(l.received_qty || 0)),
        received_qty: Math.max(0, Number(l.confirmed_qty || l.ordered_qty) - Number(l.received_qty || 0)),
        sample_qty: 5,
        lot_code: `LOT-2612-${Math.floor(100 + idx + Math.random() * 800)}`,
        mfg_date: "2026-12-02",
        exp_date: "2026-12-09",
        temp_reading: "4.0°C",
      }))
    );
  }, [selectedPoId, poLines]);

  const handleBarcodeScan = (e: React.FormEvent) => {
    e.preventDefault();
    const q = barcodeScan.trim().toLowerCase();
    if (!q) return;
    const idx = rcvDraftLines.findIndex((l) => l.plu.toLowerCase() === q || l.product_name.toLowerCase().includes(q));
    if (idx >= 0) {
      setRcvDraftLines((prev) => prev.map((l, i) => (i === idx ? { ...l, received_qty: l.received_qty + 1 } : l)));
      showToast(`Đã quét ${rcvDraftLines[idx].plu} (+1 ${rcvDraftLines[idx].uom})`, "info");
      setBarcodeScan("");
    } else {
      showToast(`Không tìm thấy PLU "${barcodeScan}" trong PO đang chọn`, "warning");
    }
  };

  const submitReceipt = async () => {
    if (!selectedPoId || rcvDraftLines.length === 0) return;
    const res = await fetch("/api/receiving", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_receipt",
        poId: selectedPoId,
        preliminaryResult: prelimResult,
        notes: `${rcvNotes} | Sơ bộ: Date=${prelimChecks.date ? "OK" : "Lỗi"}, Bao bì=${prelimChecks.packaging ? "OK" : "Lỗi"}, Nhiệt độ=${prelimChecks.temp ? "OK" : "Lỗi"}`,
        lines: rcvDraftLines,
        actorUserId: user?.id,
        actorName: user?.full_name,
        actorRole: user?.role_name,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      showToast("Không thể tạo phiếu nhận", "error", d.error);
      return;
    }
    showToast(`Đã tạo phiếu nhận ${d.receipt_number}`, "success", "Tự động sinh Lot, Mẫu kiểm & đẩy sang hàng chờ QA/QC!");
    setTab("receipts");
    loadReceiving();
  };

  const receiptColumns: ColumnDef<GoodsReceipt & Record<string, unknown>>[] = [
    {
      key: "receipt_number",
      label: "Số phiếu nhập",
      render: (r) => (
        <Link href={`/receiving/${r.id}`} onClick={(e) => e.stopPropagation()} className="font-mono font-semibold text-blue-700 hover:underline">
          {r.receipt_number}
        </Link>
      ),
    },
    { key: "po_number", label: "Số PO", render: (r) => <span className="font-mono">{r.po_number}</span> },
    { key: "warehouse_name", label: "Kho nhận", render: (r) => r.warehouse_name },
    { key: "supplier_name", label: "Nhà cung cấp", render: (r) => r.supplier_name },
    { key: "received_by", label: "Nhân viên nhận", render: (r) => r.received_by },
    { key: "received_at", label: "Thời gian nhận", render: (r) => <span className="tabular-nums">{r.received_at}</span> },
    {
      key: "discrepancy_flag",
      label: "Chênh lệch",
      render: (r) =>
        r.discrepancy_flag ? (
          <StatusBadge value="PARTIAL" customLabel="Có chênh lệch" />
        ) : (
          <span className="text-emerald-700 text-[11px] font-medium">Khớp PO</span>
        ),
    },
    { key: "status", label: "Trạng thái", render: (r) => <StatusBadge value={r.status} /> },
  ];

  const discrepancyRows = receipts.filter((r) => r.discrepancy_flag === 1);

  return (
    <AppShell
      breadcrumbSection="Nhận hàng tại kho"
      breadcrumbPage="Receiving, Cổng xe & Kiểm tra sơ bộ"
      subTabs={[
        { key: "receipts", label: "Phiếu nhận hàng" },
        { key: "appointments", label: "Lịch hẹn giao" },
        { key: "receive_new", label: "Tạo Phiếu nhận Barcode" },
        { key: "discrepancies", label: "Chênh lệch nhận hàng" },
        { key: "returns", label: "Phiếu trả hàng NCC" },
        { key: "materials", label: "Vật tư Rổ/Pallet" },
      ]}
      activeSubTab={tab}
      onSelectSubTab={(k) => setTab(k as typeof tab)}
      topActions={
        <div className="flex items-center gap-1.5">
          {tab === "appointments" && (
            <button type="button" onClick={() => setApptModalOpen(true)} className="h-7 px-3 rounded bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
              Đặt lịch hẹn xe
            </button>
          )}
          {tab === "materials" && (
            <button type="button" onClick={() => setMatModalOpen(true)} className="h-7 px-3 rounded bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1">
              <Boxes className="w-3.5 h-3.5" strokeWidth={1.5} />
              Ghi Vật tư Vào/Ra
            </button>
          )}
          <button type="button" onClick={() => setTab("receive_new")} className="h-7 px-3 rounded bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium inline-flex items-center gap-1">
            <Barcode className="w-3.5 h-3.5" strokeWidth={1.5} />
            Nhận hàng Barcode
          </button>
        </div>
      }
    >
      {tab === "receipts" && (
        <DataTable
          data={receipts as Array<GoodsReceipt & Record<string, unknown>>}
          columns={receiptColumns}
          rowKey={(r) => r.id}
          loading={loading}
          searchFields={(r) => [r.receipt_number, r.po_number, r.supplier_name, r.received_by, r.warehouse_name]}
          filters={[
            {
              key: "warehouse",
              label: "Kho nhận",
              options: allowedWarehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` })),
              getValue: (r) => r.warehouse_id,
            },
          ]}
          onRowClick={(r) => setDrawerReceipt(r)}
          onRefresh={loadReceiving}
          exportFileName="maxidi-goods-receipts"
          renderActions={(r) => (
            <>
              <Link href={`/receiving/${r.id}`} className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900" title="Chi tiết phiếu nhận">
                <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
              </Link>
              <button
                type="button"
                onClick={() => {
                  const ls = receiptLines.filter((l) => l.receipt_id === r.id);
                  setPrintDoc({
                    title: "PHIẾU NHẬP KHO & KIỂM ĐẾM ĐẦU VÀO",
                    code: r.receipt_number,
                    meta: [
                      { label: "PO tham chiếu", value: r.po_number },
                      { label: "Nhà cung cấp", value: r.supplier_name },
                      { label: "Kho nhận", value: r.warehouse_name },
                      { label: "Người nhận", value: `${r.received_by} (${r.received_at})` },
                    ],
                    headers: ["PLU", "Sản phẩm", "Lot", "HSD", "Dự kiến", "Thực nhận", "Mẫu QC"],
                    rows: ls.map((l) => [String(l.plu), String(l.product_name), String(l.lot_code), String(l.exp_date), Number(l.expected_qty), Number(l.received_qty), Number(l.sample_qty)]),
                  });
                }}
                className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900"
                title="In phiếu nhập PDF"
              >
                <Printer className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            </>
          )}
        />
      )}

      {tab === "appointments" && (
        <DataTable
          data={appointments as Array<DeliveryAppointment & Record<string, unknown>>}
          columns={[
            { key: "appointment_code", label: "Mã lịch cổng", render: (r) => <span className="font-mono font-semibold">{r.appointment_code}</span> },
            { key: "po_number", label: "Số PO", render: (r) => <span className="font-mono text-blue-700">{r.po_number}</span> },
            { key: "supplier_name", label: "Nhà cung cấp", render: (r) => r.supplier_name },
            { key: "warehouse_name", label: "Kho", render: (r) => r.warehouse_name },
            { key: "dock_gate", label: "Cổng nhận", render: (r) => r.dock_gate },
            { key: "scheduled_at", label: "Giờ hẹn", render: (r) => <span className="tabular-nums font-medium">{r.scheduled_at}</span> },
            { key: "vehicle_plate", label: "Biển số xe", render: (r) => <span className="font-mono">{r.vehicle_plate}</span> },
            { key: "status", label: "Trạng thái", render: (r) => <StatusBadge value={r.status} /> },
          ]}
          rowKey={(r) => r.id}
          searchFields={(r) => [r.appointment_code, r.po_number, r.supplier_name, r.vehicle_plate]}
          exportFileName="maxidi-appointments"
          renderActions={(r) =>
            r.status !== "COMPLETED" && (
              <button
                type="button"
                onClick={() => {
                  setSelectedPoId(r.po_id);
                  setTab("receive_new");
                }}
                className="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px]"
              >
                Nhận xe vào cổng
              </button>
            )
          }
        />
      )}

      {tab === "receive_new" && (
        <div className="space-y-3">
          {/* Mobile/Handheld-ready Barcode Receiving Header (#31 & #32) */}
          <div className="bg-white border border-slate-200 rounded-md p-4 grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs">
            <div className="lg:col-span-4">
              <label className="block font-semibold text-slate-700 mb-1">1. Chọn PO / ASN cần nhận hàng *</label>
              <select value={selectedPoId} onChange={(e) => setSelectedPoId(e.target.value)} className="w-full h-8 px-2 border border-slate-300 rounded font-medium">
                {receivablePos.map((p) => (
                  <option key={String(p.id)} value={String(p.id)}>
                    {String(p.po_number)} — {String(p.supplier_name)} ({String(p.warehouse_name)})
                  </option>
                ))}
              </select>
            </div>

            <form onSubmit={handleBarcodeScan} className="lg:col-span-4">
              <label className="block font-semibold text-slate-700 mb-1">2. Quét Barcode / Nhập PLU cộng nhanh (+1)</label>
              <div className="flex gap-1.5">
                <input
                  value={barcodeScan}
                  onChange={(e) => setBarcodeScan(e.target.value)}
                  placeholder="Quét hoặc gõ PLU-1001..."
                  className="flex-1 h-8 px-2.5 font-mono border border-slate-300 rounded focus:border-slate-900 focus:outline-none"
                />
                <button type="submit" className="h-8 px-3 rounded bg-slate-900 text-white font-medium">
                  Quét
                </button>
              </div>
            </form>

            <div className="lg:col-span-4">
              <label className="block font-semibold text-slate-700 mb-1">3. Kết quả kiểm tra sơ bộ tại cổng (#32)</label>
              <select value={prelimResult} onChange={(e) => setPrelimResult(e.target.value as typeof prelimResult)} className="w-full h-8 px-2 border border-slate-300 rounded">
                <option value="SEND_QC">Chuyển bàn QA/QC kiểm chi tiết</option>
                <option value="TEMP_PASS">Tạm đạt sơ bộ (vẫn chờ QC chốt)</option>
                <option value="HOLD">Giữ lại cổng (Cảnh báo sơ bộ)</option>
              </select>
            </div>

            <div className="lg:col-span-12 flex flex-wrap items-center gap-5 pt-2 border-t border-slate-100">
              <span className="font-semibold text-slate-700">Checklist sơ bộ cổng kho:</span>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={prelimChecks.date} onChange={(e) => setPrelimChecks({ ...prelimChecks, date: e.target.checked })} /> NSX/HSD rõ &gt;=70%</label>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={prelimChecks.packaging} onChange={(e) => setPrelimChecks({ ...prelimChecks, packaging: e.target.checked })} /> Bao bì nguyên vẹn</label>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={prelimChecks.spec} onChange={(e) => setPrelimChecks({ ...prelimChecks, spec: e.target.checked })} /> Đúng quy cách mã PLU</label>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={prelimChecks.temp} onChange={(e) => setPrelimChecks({ ...prelimChecks, temp: e.target.checked })} /> Nhiệt độ xe lạnh đạt</label>
              <input value={rcvNotes} onChange={(e) => setRcvNotes(e.target.value)} placeholder="Ghi chú nhận hàng..." className="flex-1 min-w-[200px] h-7 px-2.5 border border-slate-300 rounded" />
            </div>
          </div>

          {/* Lines Grid */}
          <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2 text-left">PLU / Sản phẩm</th>
                    <th className="px-3 py-2 text-right">Dự kiến</th>
                    <th className="px-3 py-2 text-right">Thực nhận</th>
                    <th className="px-3 py-2 text-right">Chênh lệch</th>
                    <th className="px-3 py-2 text-right">SL Mẫu QC</th>
                    <th className="px-3 py-2 text-left">Mã Lot sinh tự động</th>
                    <th className="px-3 py-2 text-left">NSX</th>
                    <th className="px-3 py-2 text-left">HSD</th>
                    <th className="px-3 py-2 text-left">Nhiệt độ đo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rcvDraftLines.map((l, idx) => {
                    const diff = l.received_qty - l.expected_qty;
                    return (
                      <tr key={l.po_line_id}>
                        <td className="px-3 py-2">
                          <div className="font-mono font-semibold text-slate-900">{l.plu}</div>
                          <div className="text-[11px] text-slate-500">{l.product_name} ({l.uom})</div>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{l.expected_qty}</td>
                        <td className="px-3 py-2 text-right">
                          <input type="number" min={0} value={l.received_qty} onChange={(e) => setRcvDraftLines((prev) => prev.map((x, i) => (i === idx ? { ...x, received_qty: Number(e.target.value) } : x)))} className="w-20 h-7 px-2 text-right border border-slate-300 rounded font-semibold" />
                        </td>
                        <td className={`px-3 py-2 text-right font-semibold tabular-nums ${diff < 0 ? "text-red-600" : diff > 0 ? "text-amber-600" : "text-emerald-700"}`}>
                          {diff === 0 ? "Khớp" : `${diff > 0 ? "+" : ""}${diff}`}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <input type="number" min={0} value={l.sample_qty} onChange={(e) => setRcvDraftLines((prev) => prev.map((x, i) => (i === idx ? { ...x, sample_qty: Number(e.target.value) } : x)))} className="w-16 h-7 px-2 text-right border border-slate-300 rounded" />
                        </td>
                        <td className="px-3 py-2">
                          <input value={l.lot_code} onChange={(e) => setRcvDraftLines((prev) => prev.map((x, i) => (i === idx ? { ...x, lot_code: e.target.value } : x)))} className="w-32 h-7 px-2 font-mono border border-slate-300 rounded" />
                        </td>
                        <td className="px-3 py-2">
                          <input type="date" value={l.mfg_date} onChange={(e) => setRcvDraftLines((prev) => prev.map((x, i) => (i === idx ? { ...x, mfg_date: e.target.value } : x)))} className="h-7 px-1.5 border border-slate-300 rounded" />
                        </td>
                        <td className="px-3 py-2">
                          <input type="date" value={l.exp_date} onChange={(e) => setRcvDraftLines((prev) => prev.map((x, i) => (i === idx ? { ...x, exp_date: e.target.value } : x)))} className="h-7 px-1.5 border border-slate-300 rounded" />
                        </td>
                        <td className="px-3 py-2">
                          <input value={l.temp_reading} onChange={(e) => setRcvDraftLines((prev) => prev.map((x, i) => (i === idx ? { ...x, temp_reading: e.target.value } : x)))} className="w-20 h-7 px-2 border border-slate-300 rounded" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <div className="text-xs text-slate-500">
                Hàng nhận sẽ vào trạng thái <strong>Chờ QC (Staging)</strong>, chưa cộng vào tồn khả dụng cho đến khi QA/QC duyệt Đạt.
              </div>
              <button type="button" onClick={submitReceipt} className="h-8 px-4 rounded bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 inline-flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5" strokeWidth={1.5} />
                Hoàn tất Nhận hàng &amp; Sinh phiếu QC
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === "discrepancies" && (
        <DataTable
          data={discrepancyRows as Array<GoodsReceipt & Record<string, unknown>>}
          columns={[
            { key: "receipt_number", label: "Phiếu nhập", render: (r) => <Link href={`/receiving/${r.id}`} className="font-mono font-semibold text-blue-700 hover:underline">{r.receipt_number}</Link> },
            { key: "po_number", label: "PO", render: (r) => <span className="font-mono">{r.po_number}</span> },
            { key: "supplier_name", label: "Nhà cung cấp", render: (r) => r.supplier_name },
            { key: "discrepancy_note", label: "Chi tiết thiếu/thừa/sai mã", render: (r) => <span className="text-red-700 font-medium">{r.discrepancy_note}</span> },
            { key: "received_at", label: "Thời gian", render: (r) => r.received_at },
            { key: "status", label: "Trạng thái", render: (r) => <StatusBadge value={r.status} /> },
          ]}
          rowKey={(r) => r.id}
          searchFields={(r) => [r.receipt_number, r.po_number, r.discrepancy_note]}
          exportFileName="maxidi-receiving-discrepancies"
        />
      )}

      {tab === "returns" && (
        <DataTable
          data={returns as Array<ReturnOrder & Record<string, unknown>>}
          columns={[
            { key: "return_number", label: "Phiếu trả NCC", render: (r) => <span className="font-mono font-semibold text-red-700">{r.return_number}</span> },
            { key: "po_number", label: "PO", render: (r) => <span className="font-mono">{r.po_number}</span> },
            { key: "receipt_number", label: "Phiếu nhập", render: (r) => <span className="font-mono">{r.receipt_number}</span> },
            { key: "supplier_name", label: "Nhà cung cấp", render: (r) => r.supplier_name },
            { key: "plu", label: "Sản phẩm / Lot", render: (r) => `${r.plu} — ${r.product_name} (${r.lot_code})` },
            { key: "return_qty", label: "SL Trả", align: "right", render: (r) => <span className="font-bold text-red-600">{formatNumber(r.return_qty)}</span> },
            { key: "reason", label: "Lý do trả", render: (r) => r.reason },
            { key: "status", label: "Trạng thái", render: (r) => <StatusBadge value={r.status} /> },
          ]}
          rowKey={(r) => r.id}
          searchFields={(r) => [r.return_number, r.po_number, r.supplier_name, r.plu]}
          exportFileName="maxidi-return-orders"
          renderActions={(r) => (
            <button
              type="button"
              onClick={() =>
                setPrintDoc({
                  title: "BIÊN BẢN TRẢ HÀNG NHÀ CUNG CẤP",
                  code: r.return_number,
                  meta: [
                    { label: "Nhà cung cấp", value: r.supplier_name },
                    { label: "PO / Phiếu nhập", value: `${r.po_number} / ${r.receipt_number}` },
                    { label: "Kho trả", value: r.warehouse_name },
                    { label: "Lý do", value: r.reason },
                  ],
                  headers: ["PLU", "Sản phẩm", "Lot", "SL Trả", "Trạng thái"],
                  rows: [[r.plu, r.product_name, r.lot_code, r.return_qty, r.status]],
                })
              }
              className="p-1 rounded hover:bg-slate-100 text-slate-600"
              title="In phiếu trả PDF"
            >
              <Printer className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          )}
        />
      )}

      {tab === "materials" && (
        <div className="space-y-3 flex-1 min-h-0 flex flex-col">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2 shrink-0">
            {materials.map((m) => (
              <div key={m.id} className="bg-white border border-slate-200 rounded-md p-3 text-xs">
                <div className="font-semibold text-slate-900 truncate">{m.name}</div>
                <div className="text-[11px] text-slate-400">{m.code} · {m.warehouse_name}</div>
                <div className="grid grid-cols-3 gap-1 mt-2 pt-2 border-t border-slate-100 text-center">
                  <div><div className="text-[10px] text-slate-400">Tại kho</div><div className="font-bold text-emerald-700">{m.in_warehouse_qty}</div></div>
                  <div><div className="text-[10px] text-slate-400">Ở NCC</div><div className="font-bold text-amber-700">{m.at_supplier_qty}</div></div>
                  <div><div className="text-[10px] text-slate-400">Ở Store</div><div className="font-bold text-blue-700">{m.at_store_qty}</div></div>
                </div>
              </div>
            ))}
          </div>

          <DataTable
            data={materialMovements as Array<MaterialMovement & Record<string, unknown>>}
            columns={[
              { key: "movement_code", label: "Mã phiếu VT", render: (r) => <span className="font-mono font-semibold">{r.movement_code}</span> },
              { key: "material_name", label: "Loại vật tư", render: (r) => r.material_name },
              { key: "direction", label: "Loại GD", render: (r) => <StatusBadge value={r.direction === "IN" ? "ACTIVE" : "PARTIAL"} customLabel={r.direction === "IN" ? "Nhập vào kho (+)" : "Xuất ra ngoài (-)"} /> },
              { key: "partner_name", label: "Đối tác (NCC / Store)", render: (r) => r.partner_name },
              { key: "ref_doc", label: "Chứng từ LK", render: (r) => <span className="font-mono">{r.ref_doc}</span> },
              { key: "qty", label: "Số lượng", align: "right", render: (r) => <span className="font-bold tabular-nums">{r.qty}</span> },
              { key: "created_by", label: "Người ghi", render: (r) => r.created_by },
            ]}
            rowKey={(r) => r.id}
            searchFields={(r) => [r.movement_code, r.material_name, r.partner_name, r.ref_doc]}
            exportFileName="maxidi-material-receiving"
          />
        </div>
      )}

      {/* Drawer */}
      <SlideOverDrawer
        open={Boolean(drawerReceipt)}
        onClose={() => setDrawerReceipt(null)}
        title={drawerReceipt ? `Phiếu nhận ${drawerReceipt.receipt_number}` : ""}
        subtitle={drawerReceipt ? `${drawerReceipt.po_number} · ${drawerReceipt.supplier_name}` : ""}
        detailHref={drawerReceipt ? `/receiving/${drawerReceipt.id}` : undefined}
      >
        {drawerReceipt && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded border border-slate-200">
              <div><span className="text-slate-500">Kho:</span> {drawerReceipt.warehouse_name}</div>
              <div><span className="text-slate-500">Trạng thái:</span> <StatusBadge value={drawerReceipt.status} /></div>
              <div><span className="text-slate-500">Người nhận:</span> {drawerReceipt.received_by}</div>
              <div><span className="text-slate-500">Thời gian:</span> {drawerReceipt.received_at}</div>
            </div>
            <div className="font-semibold text-slate-800">Chi tiết dòng hàng đã nhận</div>
            <div className="border border-slate-200 rounded overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                  <tr><th className="px-2 py-1.5 text-left">PLU</th><th className="px-2 py-1.5 text-left">Lot</th><th className="px-2 py-1.5 text-right">Thực nhận</th><th className="px-2 py-1.5 text-right">Lệch</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {receiptLines.filter((l) => l.receipt_id === drawerReceipt.id).map((l) => (
                    <tr key={String(l.id)}>
                      <td className="px-2 py-1.5 font-mono">{String(l.plu)}</td>
                      <td className="px-2 py-1.5 font-mono">{String(l.lot_code)}</td>
                      <td className="px-2 py-1.5 text-right font-semibold">{String(l.received_qty)}</td>
                      <td className="px-2 py-1.5 text-right">{String(l.variance_qty)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </SlideOverDrawer>

      {/* Appointment Modal */}
      <Modal open={apptModalOpen} onClose={() => setApptModalOpen(false)} title="Đặt lịch hẹn giao hàng tại cổng kho">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await fetch("/api/receiving", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "create_appointment", data: { ...apptForm, po_id: apptForm.po_id || receivablePos[0]?.id }, actorName: user?.full_name }),
            });
            showToast("Đã tạo lịch hẹn cổng kho");
            setApptModalOpen(false);
            loadReceiving();
          }}
          className="space-y-3 text-xs"
        >
          <div>
            <label className="block font-medium mb-1">Chọn PO</label>
            <select value={apptForm.po_id || String(receivablePos[0]?.id || "")} onChange={(e) => setApptForm({ ...apptForm, po_id: e.target.value })} className="w-full h-8 px-2 border border-slate-300 rounded">
              {receivablePos.map((p) => <option key={String(p.id)} value={String(p.id)}>{String(p.po_number)} — {String(p.supplier_name)}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="block font-medium mb-1">Cổng / Dock</label><input value={apptForm.dock_gate} onChange={(e) => setApptForm({ ...apptForm, dock_gate: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
            <div><label className="block font-medium mb-1">Giờ hẹn</label><input value={apptForm.scheduled_at} onChange={(e) => setApptForm({ ...apptForm, scheduled_at: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setApptModalOpen(false)} className="h-8 px-3 rounded border border-slate-300">Hủy</button>
            <button type="submit" className="h-8 px-4 rounded bg-slate-900 text-white font-medium">Tạo lịch hẹn</button>
          </div>
        </form>
      </Modal>

      {/* Material IN/OUT Modal */}
      <Modal open={matModalOpen} onClose={() => setMatModalOpen(false)} title="Ghi nhận Vật tư Rổ / Pallet Vào-Ra">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await fetch("/api/receiving", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "material_movement", ...matForm, actorName: user?.full_name }),
            });
            showToast("Đã cập nhật sổ lũy kế vật tư");
            setMatModalOpen(false);
            loadReceiving();
          }}
          className="space-y-3 text-xs"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Loại vật tư</label>
              <select value={matForm.materialId} onChange={(e) => setMatForm({ ...matForm, materialId: e.target.value })} className="w-full h-8 px-2 border border-slate-300 rounded">
                {materials.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.warehouse_name})</option>)}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Chiều giao dịch</label>
              <select value={matForm.direction} onChange={(e) => setMatForm({ ...matForm, direction: e.target.value })} className="w-full h-8 px-2 border border-slate-300 rounded">
                <option value="IN">Nhập vào kho (+)</option>
                <option value="OUT">Xuất cho NCC / Store (-)</option>
              </select>
            </div>
            <div><label className="block font-medium mb-1">Đối tác</label><input value={matForm.partnerName} onChange={(e) => setMatForm({ ...matForm, partnerName: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
            <div><label className="block font-medium mb-1">Số lượng</label><input type="number" min={1} value={matForm.qty} onChange={(e) => setMatForm({ ...matForm, qty: Number(e.target.value) })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setMatModalOpen(false)} className="h-8 px-3 rounded border border-slate-300">Hủy</button>
            <button type="submit" className="h-8 px-4 rounded bg-slate-900 text-white font-medium">Ghi sổ vật tư</button>
          </div>
        </form>
      </Modal>

      {printDoc && (
        <PrintPreviewModal
          open={Boolean(printDoc)}
          onClose={() => setPrintDoc(null)}
          title={printDoc.title}
          docCode={printDoc.code}
          metaRows={printDoc.meta}
          tableHeaders={printDoc.headers}
          tableRows={printDoc.rows}
        />
      )}
    </AppShell>
  );
}

"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ClipboardList, Printer, Truck, XCircle } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { DataTable, type ColumnDef } from "@/components/erp/DataTable";
import { StatusBadge } from "@/components/erp/StatusBadge";
import { Modal } from "@/components/erp/Modal";
import { PrintPreviewModal } from "@/components/erp/BarcodeQr";
import { useErp } from "@/context/ErpContext";
import { formatMoney, formatNumber } from "@/lib/excel";
import type { PurchaseOrder, PurchaseOrderLine, ReturnOrder, SupplierAsn } from "@/types/erp";

export default function SupplierPortalPage() {
  const { user, showToast } = useErp();
  const [tab, setTab] = useState<"dashboard" | "pos" | "asns" | "returns">("dashboard");
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>(user?.supplier_id || "SUP-01");
  const [loading, setLoading] = useState(true);

  const [pos, setPos] = useState<PurchaseOrder[]>([]);
  const [lines, setLines] = useState<PurchaseOrderLine[]>([]);
  const [asns, setAsns] = useState<SupplierAsn[]>([]);
  const [returns, setReturns] = useState<ReturnOrder[]>([]);
  const [suppliers, setSuppliers] = useState<Array<{ id: string; code: string; name: string; quality_score: number; on_time_rate: number }>>([]);

  // ASN & Preliminary QC Modal (#27 + #28)
  const [asnPo, setAsnPo] = useState<PurchaseOrder | null>(null);
  const [eta, setEta] = useState("2026-12-03 05:30");
  const [vehiclePlate, setVehiclePlate] = useState("49C-182.90");
  const [driverName, setDriverName] = useState("Nguyễn Văn Sơn");
  const [lineQtys, setLineQtys] = useState<Record<string, number>>({});
  const [prelimNote, setPrelimNote] = useState("Đã kiểm tra độ tươi, nhiệt độ thùng xe đạt chuẩn");
  const [prelimDateOk, setPrelimDateOk] = useState(true);
  const [prelimPackOk, setPrelimPackOk] = useState(true);

  // Reject Modal
  const [rejectPo, setRejectPo] = useState<PurchaseOrder | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  // Print PO PDF
  const [printPo, setPrintPo] = useState<PurchaseOrder | null>(null);

  useEffect(() => {
    if (user?.supplier_id) setSelectedSupplierId(user.supplier_id);
  }, [user]);

  const loadPortal = useCallback(async () => {
    setLoading(true);
    try {
      const scope = user?.role_code === "SUPPLIER" && user.supplier_id ? user.supplier_id : selectedSupplierId;
      const res = await fetch(`/api/supplier-portal?supplierId=${encodeURIComponent(scope)}`);
      if (res.ok) {
        const d = await res.json();
        setPos(d.pos || []);
        setLines(d.lines || []);
        setAsns(d.asns || []);
        setReturns(d.returns || []);
        setSuppliers(d.suppliers || []);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedSupplierId, user]);

  useEffect(() => {
    loadPortal();
  }, [loadPortal]);

  const openAsnModal = (po: PurchaseOrder) => {
    const poLs = lines.filter((l) => l.po_id === po.id);
    const map: Record<string, number> = {};
    poLs.forEach((l) => {
      map[l.id] = l.confirmed_qty || l.ordered_qty;
    });
    setLineQtys(map);
    setAsnPo(po);
  };

  const submitAsn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!asnPo) return;
    const poLs = lines.filter((l) => l.po_id === asnPo.id);
    const res = await fetch("/api/supplier-portal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "confirm_asn",
        poId: asnPo.id,
        eta,
        vehiclePlate,
        driverName,
        lineConfirmations: poLs.map((l) => ({ line_id: l.id, confirmed_qty: lineQtys[l.id] ?? l.ordered_qty })),
        preliminaryQcNote: prelimNote,
        preliminaryDateOk: prelimDateOk,
        preliminaryPackOk: prelimPackOk,
        actorName: user?.full_name,
      }),
    });
    if (res.ok) {
      const d = await res.json();
      showToast(`Đã gửi ASN ${d.asnNumber} & lịch giao tới kho MAXIDI`);
      setAsnPo(null);
      loadPortal();
    }
  };

  const activeSup = suppliers.find((s) => s.id === selectedSupplierId);

  const poColumns: ColumnDef<PurchaseOrder & Record<string, unknown>>[] = [
    { key: "po_number", label: "Số PO", render: (r) => <span className="font-mono font-semibold text-slate-900">{r.po_number}</span> },
    { key: "warehouse_name", label: "Kho nhận", render: (r) => r.warehouse_name },
    { key: "expected_date", label: "Ngày giao yêu cầu", render: (r) => r.expected_date },
    { key: "total_ordered_qty", label: "SL đặt", align: "right", render: (r) => formatNumber(r.total_ordered_qty) },
    { key: "total_confirmed_qty", label: "SL xác nhận", align: "right", render: (r) => <span className="font-semibold text-blue-700">{formatNumber(r.total_confirmed_qty)}</span> },
    { key: "total_amount", label: "Tổng tiền", align: "right", render: (r) => formatMoney(r.total_amount) },
    { key: "status", label: "Trạng thái", render: (r) => <StatusBadge value={r.status} /> },
  ];

  return (
    <AppShell
      breadcrumbSection="Cổng Nhà cung cấp"
      breadcrumbPage={activeSup ? activeSup.name : "Supplier Portal"}
      subTabs={[
        { key: "dashboard", label: "Supplier Dashboard" },
        { key: "pos", label: "PO được giao" },
        { key: "asns", label: "Lịch sử ASN & QC sơ bộ" },
        { key: "returns", label: "Phản hồi trả hàng" },
      ]}
      activeSubTab={tab}
      onSelectSubTab={(k) => setTab(k as typeof tab)}
      topActions={
        user?.role_code !== "SUPPLIER" && (
          <select
            value={selectedSupplierId}
            onChange={(e) => setSelectedSupplierId(e.target.value)}
            className="h-7 px-2.5 text-xs border border-slate-300 rounded bg-white font-medium text-slate-800"
            title="Chuyển nhanh góc nhìn NCC để demo"
          >
            <option value="ALL">Tất cả Nhà cung cấp (Admin Preview)</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
            ))}
          </select>
        )
      }
    >
      {tab === "dashboard" && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-white border border-slate-200 rounded-md p-3">
              <div className="text-[11px] text-slate-500">PO chờ NCC xác nhận</div>
              <div className="text-xl font-bold text-amber-700 mt-1">{pos.filter((p) => p.status === "SENT_TO_SUPPLIER").length}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-md p-3">
              <div className="text-[11px] text-slate-500">Đơn đang giao / ASN</div>
              <div className="text-xl font-bold text-blue-700 mt-1">{pos.filter((p) => ["SUPPLIER_CONFIRMED", "IN_TRANSIT"].includes(p.status)).length}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-md p-3">
              <div className="text-[11px] text-slate-500">Phiếu trả hàng chờ thu hồi</div>
              <div className="text-xl font-bold text-red-700 mt-1">{returns.filter((r) => r.status === "PENDING_PICKUP").length}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-md p-3">
              <div className="text-[11px] text-slate-500">Điểm chất lượng NCC</div>
              <div className="text-xl font-bold text-emerald-700 mt-1">{activeSup?.quality_score ?? 96.4}%</div>
            </div>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-md px-3 py-2 text-xs text-amber-900">
            <strong>Lưu ý phân quyền &amp; nghiệp vụ:</strong> Dữ liệu tại đây chỉ hiển thị đơn hàng thuộc phạm vi Nhà cung cấp đang đăng nhập. Báo cáo chất lượng sơ bộ do NCC nhập chỉ mang tính tham khảo, không thay thế phiếu kiểm QA/QC tại kho MAXIDI.
          </div>

          <DataTable
            data={pos as Array<PurchaseOrder & Record<string, unknown>>}
            columns={poColumns}
            rowKey={(r) => r.id}
            loading={loading}
            searchFields={(r) => [r.po_number, r.warehouse_name]}
            exportFileName="supplier-pos"
            renderActions={(r) => (
              <>
                <button type="button" onClick={() => setPrintPo(r)} className="p-1 rounded hover:bg-slate-100 text-slate-600" title="In / Tải PDF PO">
                  <Printer className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
                <button type="button" onClick={() => openAsnModal(r)} className="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] hover:bg-slate-800 inline-flex items-center gap-1">
                  <Truck className="w-3 h-3" strokeWidth={1.5} />
                  Xác nhận ASN
                </button>
                {r.status === "SENT_TO_SUPPLIER" && (
                  <button type="button" onClick={() => setRejectPo(r)} className="p-1 rounded hover:bg-red-50 text-red-600" title="Từ chối đơn">
                    <XCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>
                )}
              </>
            )}
          />
        </div>
      )}

      {tab === "pos" && (
        <DataTable
          data={pos as Array<PurchaseOrder & Record<string, unknown>>}
          columns={poColumns}
          rowKey={(r) => r.id}
          loading={loading}
          searchFields={(r) => [r.po_number, r.warehouse_name]}
          exportFileName="supplier-pos"
          renderActions={(r) => (
            <>
              <button type="button" onClick={() => setPrintPo(r)} className="p-1 rounded hover:bg-slate-100 text-slate-600" title="In PDF PO">
                <Printer className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
              <button type="button" onClick={() => openAsnModal(r)} className="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] hover:bg-slate-800">
                Xác nhận giao / ASN
              </button>
            </>
          )}
        />
      )}

      {tab === "asns" && (
        <DataTable
          data={asns as Array<SupplierAsn & Record<string, unknown>>}
          columns={[
            { key: "asn_number", label: "Mã ASN", render: (r) => <span className="font-mono font-semibold">{r.asn_number}</span> },
            { key: "po_number", label: "Số PO", render: (r) => <span className="font-mono text-blue-700">{r.po_number}</span> },
            { key: "eta", label: "ETA dự kiến", render: (r) => r.eta || "—" },
            { key: "vehicle_plate", label: "Biển số xe / Tài xế", render: (r) => `${r.vehicle_plate || "—"} (${r.driver_name || "—"})` },
            { key: "preliminary_qc_note", label: "Báo cáo QC sơ bộ NCC (Tham khảo)", render: (r) => <span title={r.preliminary_qc_note}>{r.preliminary_qc_note || r.reject_reason || "—"}</span> },
            { key: "status", label: "Trạng thái", render: (r) => <StatusBadge value={r.status} /> },
          ]}
          rowKey={(r) => r.id}
          searchFields={(r) => [r.asn_number, r.po_number, r.vehicle_plate]}
          exportFileName="supplier-asns"
        />
      )}

      {tab === "returns" && (
        <DataTable
          data={returns as Array<ReturnOrder & Record<string, unknown>>}
          columns={[
            { key: "return_number", label: "Phiếu trả", render: (r) => <span className="font-mono font-semibold text-red-700">{r.return_number}</span> },
            { key: "po_number", label: "PO", render: (r) => <span className="font-mono">{r.po_number}</span> },
            { key: "plu", label: "Sản phẩm / Lot", render: (r) => `${r.plu} — ${r.product_name} (${r.lot_code})` },
            { key: "return_qty", label: "SL Trả", align: "right", render: (r) => <span className="font-bold text-red-600">{r.return_qty}</span> },
            { key: "reason", label: "Lý do lỗi QC", render: (r) => r.reason },
            { key: "status", label: "Trạng thái", render: (r) => <StatusBadge value={r.status} /> },
          ]}
          rowKey={(r) => r.id}
          searchFields={(r) => [r.return_number, r.po_number, r.plu]}
          exportFileName="supplier-returns"
          renderActions={(r) =>
            r.status === "PENDING_PICKUP" && (
              <button
                type="button"
                onClick={async () => {
                  await fetch("/api/supplier-portal", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "ack_return", returnId: r.id, nextStatus: "SUPPLIER_ACK", actorName: user?.full_name }),
                  });
                  showToast(`Đã xác nhận thu hồi phiếu ${r.return_number}`);
                  loadPortal();
                }}
                className="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] inline-flex items-center gap-1"
              >
                <CheckCircle2 className="w-3 h-3" strokeWidth={1.5} />
                Xác nhận thu hồi
              </button>
            )
          }
        />
      )}

      {/* ASN + Preliminary QC Modal (#27 + #28) */}
      <Modal open={Boolean(asnPo)} onClose={() => setAsnPo(null)} title={`Xác nhận Giao hàng (ASN) & QC sơ bộ — ${asnPo?.po_number}`} maxWidth="max-w-2xl">
        {asnPo && (
          <form onSubmit={submitAsn} className="space-y-3 text-xs">
            <div className="grid grid-cols-3 gap-3">
              <div><label className="block font-medium mb-1">ETA dự kiến tới kho *</label><input required value={eta} onChange={(e) => setEta(e.target.value)} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
              <div><label className="block font-medium mb-1">Biển số xe lạnh *</label><input required value={vehiclePlate} onChange={(e) => setVehiclePlate(e.target.value)} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
              <div><label className="block font-medium mb-1">Tên tài xế</label><input value={driverName} onChange={(e) => setDriverName(e.target.value)} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
            </div>

            <div className="border border-slate-200 rounded overflow-hidden">
              <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-200 font-semibold">Số lượng NCC xác nhận giao theo từng dòng</div>
              <table className="w-full text-xs">
                <thead className="bg-slate-50/50 border-b border-slate-200 text-[11px] text-slate-500">
                  <tr><th className="px-3 py-1.5 text-left">PLU / Tên hàng</th><th className="px-3 py-1.5 text-right">Đặt</th><th className="px-3 py-1.5 text-right">SL Giao được</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lines.filter((l) => l.po_id === asnPo.id).map((l) => (
                    <tr key={l.id}>
                      <td className="px-3 py-1.5">{l.plu} — {l.product_name}</td>
                      <td className="px-3 py-1.5 text-right">{l.ordered_qty} {l.uom}</td>
                      <td className="px-3 py-1.5 text-right">
                        <input
                          type="number"
                          min={0}
                          max={l.ordered_qty}
                          value={lineQtys[l.id] ?? l.ordered_qty}
                          onChange={(e) => setLineQtys({ ...lineQtys, [l.id]: Number(e.target.value) })}
                          className="w-24 h-7 px-2 text-right border border-slate-300 rounded"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bg-slate-50 p-3 rounded border border-slate-200 space-y-2">
              <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                <ClipboardList className="w-3.5 h-3.5" strokeWidth={1.5} />
                Báo cáo chất lượng sơ bộ từ NCC (#28 — Dữ liệu tham khảo, không thay QC kho)
              </div>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={prelimDateOk} onChange={(e) => setPrelimDateOk(e.target.checked)} /> HSD đạt &gt;= 75%</label>
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={prelimPackOk} onChange={(e) => setPrelimPackOk(e.target.checked)} /> Bao bì &amp; Tem PLU đầy đủ</label>
              </div>
              <input value={prelimNote} onChange={(e) => setPrelimNote(e.target.value)} placeholder="Ghi chú chất lượng sơ bộ / chứng từ đính kèm..." className="w-full h-8 px-2.5 border border-slate-300 rounded bg-white" />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAsnPo(null)} className="h-8 px-3 rounded border border-slate-300">Hủy</button>
              <button type="submit" className="h-8 px-4 rounded bg-slate-900 text-white font-medium">Xác nhận &amp; Gửi ASN</button>
            </div>
          </form>
        )}
      </Modal>

      {/* Reject PO Modal */}
      <Modal open={Boolean(rejectPo)} onClose={() => setRejectPo(null)} title={`Từ chối đơn hàng ${rejectPo?.po_number}`}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await fetch("/api/supplier-portal", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "reject_po", poId: rejectPo?.id, reason: rejectReason, actorName: user?.full_name }),
            });
            showToast(`Đã gửi phản hồi từ chối đơn ${rejectPo?.po_number}`, "warning");
            setRejectPo(null);
            loadPortal();
          }}
          className="space-y-3 text-xs"
        >
          <textarea required rows={3} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Nhập lý do từ chối (thiết hụt nguồn cung, sự cố xe lạnh...)" className="w-full p-2.5 border border-slate-300 rounded" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRejectPo(null)} className="h-8 px-3 rounded border border-slate-300">Hủy</button>
            <button type="submit" className="h-8 px-4 rounded bg-red-600 text-white font-medium">Xác nhận từ chối</button>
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
          tableHeaders={["PLU", "Tên hàng hóa", "ĐVT", "SL Đặt", "Đơn giá", "Thành tiền"]}
          tableRows={lines
            .filter((l) => l.po_id === printPo.id)
            .map((l) => [l.plu, l.product_name, l.uom, l.ordered_qty, formatMoney(l.unit_price), formatMoney(l.ordered_qty * l.unit_price)])}
        />
      )}
    </AppShell>
  );
}

"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, ClipboardList, Eye, PackageCheck, Plus, Printer, XCircle } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { DataTable, type ColumnDef } from "@/components/erp/DataTable";
import { StatusBadge } from "@/components/erp/StatusBadge";
import { Modal } from "@/components/erp/Modal";
import { PrintPreviewModal } from "@/components/erp/BarcodeQr";
import { useErp } from "@/context/ErpContext";
import { formatNumber } from "@/lib/excel";
import type { PickOrder, StockCount } from "@/types/erp";

export default function PickingAndStocktakePage() {
  const { user, activeWarehouseId, allowedWarehouses, showToast } = useErp();
  const [tab, setTab] = useState<"picks" | "shipments" | "stocktake">("picks");
  const [loading, setLoading] = useState(true);

  const [pickOrders, setPickOrders] = useState<PickOrder[]>([]);
  const [pickLines, setPickLines] = useState<Array<Record<string, unknown>>>([]);
  const [stockCounts, setStockCounts] = useState<StockCount[]>([]);
  const [stockCountLines, setStockCountLines] = useState<Array<Record<string, unknown>>>([]);
  const [availableStock, setAvailableStock] = useState<Array<Record<string, unknown>>>([]);
  const [stores, setStores] = useState<Array<{ id: string; code: string; name: string }>>([]);
  const [warehouses, setWarehouses] = useState<Array<{ id: string; code: string; name: string }>>([]);

  // Create Pick Modal (#49)
  const [createPickOpen, setCreatePickOpen] = useState(false);
  const [pickWhId, setPickWhId] = useState("WH1");
  const [pickStoreId, setPickStoreId] = useState("STR-01");
  const [pickPlu, setPickPlu] = useState("PLU-1001");
  const [pickQty, setPickQty] = useState(20);

  // Stocktake Modal (#52)
  const [activeCount, setActiveCount] = useState<StockCount | null>(null);
  const [editCountLines, setEditCountLines] = useState<Array<Record<string, unknown>>>([]);

  // Print Shipment
  const [printPick, setPrintPick] = useState<PickOrder | null>(null);

  const loadPicking = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/picking?warehouseId=${encodeURIComponent(activeWarehouseId)}&userId=${encodeURIComponent(user?.id || "")}`);
      if (res.ok) {
        const d = await res.json();
        setPickOrders(d.pickOrders || []);
        setPickLines(d.pickLines || []);
        setStockCounts(d.stockCounts || []);
        setStockCountLines(d.stockCountLines || []);
        setAvailableStock(d.availableStock || []);
        setStores(d.stores || []);
        setWarehouses(d.warehouses || []);
      }
    } finally {
      setLoading(false);
    }
  }, [activeWarehouseId, user?.id]);

  useEffect(() => {
    loadPicking();
  }, [loadPicking]);

  const createPickOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/picking", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_pick_order",
        warehouseId: pickWhId,
        storeId: pickStoreId,
        items: [{ plu: pickPlu, qty: pickQty }],
        actorUserId: user?.id,
        actorName: user?.full_name,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      showToast("Không thể tạo phiếu chia hàng", "error", d.error);
      return;
    }
    showToast(`Đã tạo phiếu chia hàng FEFO ${d.pick_number} & Giữ tồn`);
    setCreatePickOpen(false);
    loadPicking();
  };

  const uniqueAvailPlus = Array.from(
    new Map(availableStock.filter((a) => a.warehouse_id === pickWhId).map((a) => [String(a.plu), a])).values()
  );

  const pickColumns: ColumnDef<PickOrder & Record<string, unknown>>[] = [
    {
      key: "pick_number",
      label: "Số phiếu chia",
      render: (r) => (
        <Link href={`/picking/${r.id}`} className="font-mono font-semibold text-blue-700 hover:underline">
          {r.pick_number}
        </Link>
      ),
    },
    { key: "store_name", label: "Cửa hàng / Điểm nhận", render: (r) => <span className="font-medium text-slate-900">{r.store_name}</span> },
    { key: "warehouse_name", label: "Kho xuất", render: (r) => r.warehouse_name },
    { key: "requested_date", label: "Ngày xuất", render: (r) => r.requested_date },
    { key: "picker_name", label: "Nhân viên Picking", render: (r) => r.picker_name },
    { key: "total_qty", label: "Đã lấy / Yêu cầu", align: "right", render: (r) => <span className="tabular-nums font-semibold">{r.picked_qty} / {r.total_qty}</span> },
    { key: "vehicle_plate", label: "Xe giao", render: (r) => r.vehicle_plate || "—" },
    { key: "status", label: "Trạng thái", render: (r) => <StatusBadge value={r.status} /> },
  ];

  return (
    <AppShell
      breadcrumbSection="Kho & Xuất hàng"
      breadcrumbPage="Chia hàng FEFO, Picking, Xuất kho & Kiểm kê"
      subTabs={[
        { key: "picks", label: "Phiếu chia hàng & Picking" },
        { key: "shipments", label: "Lịch sử Xuất kho" },
        { key: "stocktake", label: "Kiểm kê kho" },
      ]}
      activeSubTab={tab}
      onSelectSubTab={(k) => setTab(k as typeof tab)}
      topActions={
        <div className="flex items-center gap-1.5">
          {tab === "stocktake" ? (
            <button
              type="button"
              onClick={async () => {
                const res = await fetch("/api/picking", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "create_stock_count", warehouseId: activeWarehouseId === "ALL" ? "WH1" : activeWarehouseId, scope: "Kiểm kê định kỳ", actorUserId: user?.id, actorName: user?.full_name }),
                });
                const d = await res.json();
                if (res.ok) {
                  showToast(`Đã tạo đợt kiểm kê ${d.count_number}`);
                  loadPicking();
                }
              }}
              className="h-7 px-3 rounded bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1"
            >
              <ClipboardList className="w-3.5 h-3.5" strokeWidth={1.5} />
              Tạo Đợt kiểm kê mới
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCreatePickOpen(true)}
              className="h-7 px-3 rounded bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
              Tạo Phiếu chia hàng FEFO
            </button>
          )}
        </div>
      }
    >
      {tab === "picks" && (
        <DataTable
          data={pickOrders as Array<PickOrder & Record<string, unknown>>}
          columns={pickColumns}
          rowKey={(r) => r.id}
          loading={loading}
          searchFields={(r) => [r.pick_number, r.store_name, r.picker_name, r.warehouse_name]}
          filters={[
            {
              key: "warehouse",
              label: "Kho xuất",
              options: allowedWarehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` })),
              getValue: (r) => r.warehouse_id,
            },
          ]}
          onRefresh={loadPicking}
          exportFileName="maxidi-pick-orders"
          kanbanRender={(rows) => (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              {[
                { key: "RESERVED", label: "Đã giữ tồn (FEFO)" },
                { key: "PICKING", label: "Đang lấy hàng" },
                { key: "PICKED", label: "Đã lấy đủ" },
                { key: "SHIPPED", label: "Đã xuất kho" },
              ].map((st) => (
                <div key={st.key} className="bg-white border border-slate-200 rounded-md p-2 space-y-2">
                  <div className="font-semibold text-xs px-1 pb-1 border-b border-slate-100">{st.label}</div>
                  {rows.filter((x) => x.status === st.key).map((c) => (
                    <Link key={c.id} href={`/picking/${c.id}`} className="block p-2.5 rounded border border-slate-200 hover:border-slate-900 text-xs space-y-1">
                      <div className="font-mono font-bold text-blue-700">{c.pick_number}</div>
                      <div className="font-medium">{c.store_name}</div>
                      <div className="text-[11px] text-slate-500">{c.picked_qty}/{c.total_qty} · {c.picker_name}</div>
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          )}
          renderActions={(r) => (
            <>
              <Link href={`/picking/${r.id}`} className="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] inline-flex items-center gap-1">
                <PackageCheck className="w-3 h-3" strokeWidth={1.5} />
                Quét Picking
              </Link>
              <button type="button" onClick={() => setPrintPick(r)} className="p-1 rounded hover:bg-slate-100 text-slate-500" title="In phiếu xuất">
                <Printer className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
              {["RESERVED", "PICKING"].includes(r.status) && (
                <button
                  type="button"
                  onClick={async () => {
                    await fetch("/api/picking", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "cancel_pick", id: r.id, actorName: user?.full_name }),
                    });
                    showToast(`Đã hủy ${r.pick_number} và giải phóng tồn giữ`);
                    loadPicking();
                  }}
                  className="p-1 rounded hover:bg-red-50 text-red-600"
                  title="Hủy & Giải phóng tồn"
                >
                  <XCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              )}
            </>
          )}
        />
      )}

      {tab === "shipments" && (
        <DataTable
          data={pickOrders.filter((p) => p.status === "SHIPPED") as Array<PickOrder & Record<string, unknown>>}
          columns={pickColumns}
          rowKey={(r) => r.id}
          searchFields={(r) => [r.pick_number, r.store_name, r.vehicle_plate || ""]}
          exportFileName="maxidi-shipments"
          renderActions={(r) => (
            <button type="button" onClick={() => setPrintPick(r)} className="px-2 py-0.5 rounded border border-slate-200 hover:bg-slate-50 text-[11px] inline-flex items-center gap-1">
              <Printer className="w-3 h-3" strokeWidth={1.5} />
              In Phiếu xuất PDF
            </button>
          )}
        />
      )}

      {tab === "stocktake" && (
        <DataTable
          data={stockCounts as Array<StockCount & Record<string, unknown>>}
          columns={[
            { key: "count_number", label: "Mã đợt kiểm kê", render: (r) => <span className="font-mono font-semibold text-blue-700">{r.count_number}</span> },
            { key: "warehouse_name", label: "Kho", render: (r) => r.warehouse_name },
            { key: "scope", label: "Phạm vi kiểm kê", render: (r) => r.scope },
            { key: "total_items", label: "Số dòng", align: "right", render: (r) => r.total_items },
            { key: "variance_items", label: "Dòng lệch", align: "right", render: (r) => <span className={`font-bold ${r.variance_items > 0 ? "text-red-600" : "text-emerald-700"}`}>{r.variance_items}</span> },
            { key: "created_by", label: "Người tạo", render: (r) => r.created_by },
            { key: "approved_by", label: "Người duyệt", render: (r) => r.approved_by || "—" },
            { key: "status", label: "Trạng thái", render: (r) => <StatusBadge value={r.status} /> },
          ]}
          rowKey={(r) => r.id}
          searchFields={(r) => [r.count_number, r.scope, r.warehouse_name]}
          exportFileName="maxidi-stock-counts"
          renderActions={(r) => (
            <>
              <button
                type="button"
                onClick={() => {
                  setActiveCount(r);
                  setEditCountLines(stockCountLines.filter((l) => l.count_id === r.id));
                }}
                className="p-1 rounded hover:bg-slate-100 text-slate-600"
                title="Đếm thực tế / Xem chênh lệch"
              >
                <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
              {r.status !== "APPROVED" && (
                <button
                  type="button"
                  onClick={async () => {
                    await fetch("/api/picking", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "approve_stock_count", id: r.id, actorName: user?.full_name }),
                    });
                    showToast(`Đã duyệt chênh lệch ${r.count_number} & ghi Stock Movement`);
                    loadPicking();
                  }}
                  className="px-2 py-0.5 rounded bg-emerald-700 text-white text-[11px] inline-flex items-center gap-1"
                >
                  <Check className="w-3 h-3" strokeWidth={1.5} />
                  Duyệt điều chỉnh
                </button>
              )}
            </>
          )}
        />
      )}

      {/* Create FEFO Pick Modal */}
      <Modal open={createPickOpen} onClose={() => setCreatePickOpen(false)} title="Tạo Phiếu chia hàng FEFO (Ưu tiên HSD gần nhất)">
        <form onSubmit={createPickOrder} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Kho xuất</label>
              <select value={pickWhId} onChange={(e) => setPickWhId(e.target.value)} className="w-full h-8 px-2 border border-slate-300 rounded">
                {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Cửa hàng / Điểm nhận</label>
              <select value={pickStoreId} onChange={(e) => setPickStoreId(e.target.value)} className="w-full h-8 px-2 border border-slate-300 rounded">
                {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Mặt hàng Khả dụng (Đã QC Đạt)</label>
              <select value={pickPlu} onChange={(e) => setPickPlu(e.target.value)} className="w-full h-8 px-2 border border-slate-300 rounded">
                {uniqueAvailPlus.map((a) => <option key={String(a.plu)} value={String(a.plu)}>{String(a.plu)} — {String(a.product_name)} (Khả dụng: {String(a.qty_available)})</option>)}
              </select>
            </div>
            <div><label className="block font-medium mb-1">Số lượng chia</label><input type="number" min={1} value={pickQty} onChange={(e) => setPickQty(Number(e.target.value))} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
          </div>
          <div className="p-2.5 rounded bg-blue-50 border border-blue-200 text-blue-900">
            Hệ thống tự động chọn Lot có HSD sớm nhất (FEFO) và giữ tồn khả dụng. Hàng Quarantine / Chờ QC sẽ bị chặn không cho chia.
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreatePickOpen(false)} className="h-8 px-3 rounded border border-slate-300">Hủy</button>
            <button type="submit" className="h-8 px-4 rounded bg-slate-900 text-white font-medium">Tạo phiếu FEFO</button>
          </div>
        </form>
      </Modal>

      {/* Stocktake Detail Modal */}
      <Modal open={Boolean(activeCount)} onClose={() => setActiveCount(null)} title={`Chi tiết Kiểm kê — ${activeCount?.count_number}`} maxWidth="max-w-3xl">
        {activeCount && (
          <div className="space-y-3 text-xs">
            <table className="w-full border border-slate-200">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <tr><th className="px-3 py-1.5 text-left">Vị trí</th><th className="px-3 py-1.5 text-left">PLU / Lot</th><th className="px-3 py-1.5 text-right">Sổ sách</th><th className="px-3 py-1.5 text-right">Đếm thực tế</th><th className="px-3 py-1.5 text-right">Chênh lệch</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {editCountLines.map((l, idx) => {
                  const diff = Number(l.counted_qty) - Number(l.system_qty);
                  return (
                    <tr key={String(l.id)}>
                      <td className="px-3 py-1.5 font-mono">{String(l.location_code)}</td>
                      <td className="px-3 py-1.5">{String(l.plu)} · {String(l.lot_code)}</td>
                      <td className="px-3 py-1.5 text-right">{String(l.system_qty)}</td>
                      <td className="px-3 py-1.5 text-right">
                        <input
                          type="number"
                          disabled={activeCount.status === "APPROVED"}
                          value={Number(l.counted_qty)}
                          onChange={(e) => setEditCountLines((prev) => prev.map((x, i) => (i === idx ? { ...x, counted_qty: Number(e.target.value) } : x)))}
                          className="w-20 h-7 px-2 text-right border border-slate-300 rounded"
                        />
                      </td>
                      <td className={`px-3 py-1.5 text-right font-bold ${diff !== 0 ? "text-red-600" : "text-emerald-700"}`}>{diff}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {activeCount.status !== "APPROVED" && (
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await fetch("/api/picking", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "update_count_lines", countId: activeCount.id, lines: editCountLines, submitForApproval: true }),
                    });
                    showToast("Đã cập nhật số đếm thực tế & gửi duyệt");
                    setActiveCount(null);
                    loadPicking();
                  }}
                  className="h-8 px-4 rounded bg-slate-900 text-white font-medium"
                >
                  Lưu số đếm &amp; Gửi duyệt
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>

      {printPick && (
        <PrintPreviewModal
          open={Boolean(printPick)}
          onClose={() => setPrintPick(null)}
          title="PHIẾU XUẤT KHO & CHIA HÀNG CỬA HÀNG (FEFO)"
          docCode={printPick.pick_number}
          metaRows={[
            { label: "Cửa hàng nhận", value: printPick.store_name },
            { label: "Kho xuất", value: printPick.warehouse_name },
            { label: "Nhân viên Picking", value: printPick.picker_name },
            { label: "Biển số xe", value: printPick.vehicle_plate || "Chưa gán" },
          ]}
          tableHeaders={["PLU", "Sản phẩm", "Lot (FEFO)", "HSD", "Vị trí", "Yêu cầu", "Thực xuất"]}
          tableRows={pickLines.filter((l) => l.pick_id === printPick.id).map((l) => [String(l.plu), String(l.product_name), String(l.lot_code), String(l.exp_date), String(l.location_code), Number(l.requested_qty), Number(l.picked_qty || l.requested_qty)])}
        />
      )}
    </AppShell>
  );
}

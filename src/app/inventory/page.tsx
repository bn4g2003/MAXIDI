"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ArrowRightLeft, CheckCircle2, MapPin, Plus, Printer } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { DataTable, type ColumnDef } from "@/components/erp/DataTable";
import { StatusBadge } from "@/components/erp/StatusBadge";
import { Modal } from "@/components/erp/Modal";
import { SlideOverDrawer } from "@/components/erp/SlideOverDrawer";
import { PrintPreviewModal } from "@/components/erp/BarcodeQr";
import { useErp } from "@/context/ErpContext";
import { formatNumber } from "@/lib/excel";
import type { InventoryBalance, MaterialItem, MaterialMovement } from "@/types/erp";

export default function InventoryPage() {
  const { user, activeWarehouseId, allowedWarehouses, showToast } = useErp();
  const [tab, setTab] = useState<"balances" | "putaway" | "transfers" | "materials" | "movements">("balances");
  const [loading, setLoading] = useState(true);

  const [balances, setBalances] = useState<InventoryBalance[]>([]);
  const [movements, setMovements] = useState<Array<Record<string, unknown>>>([]);
  const [putaways, setPutaways] = useState<Array<Record<string, unknown>>>([]);
  const [transfers, setTransfers] = useState<Array<Record<string, unknown>>>([]);
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [materialMovements, setMaterialMovements] = useState<MaterialMovement[]>([]);
  const [locations, setLocations] = useState<Array<{ id: string; code: string; warehouse_id: string; temp_zone: string }>>([]);
  const [warehouses, setWarehouses] = useState<Array<{ id: string; code: string; name: string }>>([]);

  const [drawerBal, setDrawerBal] = useState<InventoryBalance | null>(null);
  const [trfModalOpen, setTrfModalOpen] = useState(false);
  const [trfForm, setTrfForm] = useState({ fromBalanceId: "", toWarehouseId: "WH2", qty: 10 });
  const [printMatOpen, setPrintMatOpen] = useState(false);

  const loadInv = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/inventory?warehouseId=${encodeURIComponent(activeWarehouseId)}&userId=${encodeURIComponent(user?.id || "")}`);
      if (res.ok) {
        const d = await res.json();
        setBalances(d.balances || []);
        setMovements(d.movements || []);
        setPutaways(d.putaways || []);
        setTransfers(d.transfers || []);
        setMaterials(d.materials || []);
        setMaterialMovements(d.materialMovements || []);
        setLocations(d.locations || []);
        setWarehouses(d.warehouses || []);
      }
    } finally {
      setLoading(false);
    }
  }, [activeWarehouseId, user?.id]);

  useEffect(() => {
    loadInv();
  }, [loadInv]);

  const confirmPutaway = async (task: Record<string, unknown>, locCode: string) => {
    await fetch("/api/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "confirm_putaway", id: task.id, confirmedLocation: locCode, actorName: user?.full_name }),
    });
    showToast(`Đã Putaway Lot ${task.lot_code} vào vị trí ${locCode}`);
    loadInv();
  };

  const balColumns: ColumnDef<InventoryBalance & Record<string, unknown>>[] = [
    { key: "plu", label: "PLU", render: (r) => <span className="font-mono font-semibold text-slate-900">{r.plu}</span> },
    { key: "product_name", label: "Tên sản phẩm", render: (r) => <span className="font-medium text-slate-900">{r.product_name}</span> },
    { key: "warehouse_name", label: "Kho", render: (r) => r.warehouse_name },
    { key: "location_code", label: "Vị trí", render: (r) => <span className="font-mono text-blue-700">{r.location_code}</span> },
    { key: "lot_code", label: "Lot", render: (r) => <span className="font-mono font-medium">{r.lot_code}</span> },
    {
      key: "exp_date",
      label: "HSD (FEFO)",
      render: (r) => {
        const daysLeft = Math.ceil((new Date(r.exp_date).getTime() - new Date("2026-12-02").getTime()) / 86400000);
        return (
          <span className={`tabular-nums ${daysLeft <= 5 ? "text-red-600 font-semibold" : "text-slate-700"}`}>
            {r.exp_date} ({daysLeft}n)
          </span>
        );
      },
    },
    { key: "qc_status", label: "Trạng thái QC", render: (r) => <StatusBadge value={r.qc_status} /> },
    { key: "qty_on_hand", label: "Tổng tồn", align: "right", render: (r) => <span className="tabular-nums font-semibold">{formatNumber(r.qty_on_hand)} {r.uom}</span> },
    { key: "qty_reserved", label: "Đang giữ Picking", align: "right", render: (r) => <span className="tabular-nums text-indigo-700">{formatNumber(r.qty_reserved)}</span> },
    { key: "qty_available", label: "Khả dụng", align: "right", render: (r) => <span className="tabular-nums font-bold text-emerald-700">{formatNumber(r.qty_available)}</span> },
  ];

  return (
    <AppShell
      breadcrumbSection="Kho & Xuất hàng"
      breadcrumbPage="Tồn kho, Putaway, Điều chuyển & Sổ Vật tư"
      subTabs={[
        { key: "balances", label: "Tồn kho theo Lot/HSD" },
        { key: "putaway", label: "Nhập kho / Putaway" },
        { key: "transfers", label: "Điều chuyển kho" },
        { key: "materials", label: "Sổ vật tư tổng hợp" },
        { key: "movements", label: "Nhật ký Stock Movement" },
      ]}
      activeSubTab={tab}
      onSelectSubTab={(k) => setTab(k as typeof tab)}
      topActions={
        <div className="flex items-center gap-1.5">
          {tab === "materials" && (
            <button type="button" onClick={() => setPrintMatOpen(true)} className="h-7 px-2.5 rounded border border-slate-200 bg-white text-xs inline-flex items-center gap-1">
              <Printer className="w-3.5 h-3.5" strokeWidth={1.5} />
              Đối chiếu Vật tư PDF
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const firstAvail = balances.find((b) => b.qc_status === "AVAILABLE" && b.qty_available > 0);
              setTrfForm({ fromBalanceId: firstAvail?.id || "", toWarehouseId: activeWarehouseId === "WH2" ? "WH1" : "WH2", qty: 10 });
              setTrfModalOpen(true);
            }}
            className="h-7 px-3 rounded bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            Tạo Điều chuyển kho
          </button>
        </div>
      }
    >
      {tab === "balances" && (
        <DataTable
          data={balances as Array<InventoryBalance & Record<string, unknown>>}
          columns={balColumns}
          rowKey={(r) => r.id}
          loading={loading}
          searchFields={(r) => [r.plu, r.product_name, r.lot_code, r.location_code, r.warehouse_name]}
          filters={[
            {
              key: "warehouse",
              label: "Kho",
              options: allowedWarehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` })),
              getValue: (r) => r.warehouse_id,
            },
            {
              key: "qc_status",
              label: "Trạng thái QC",
              options: [
                { value: "AVAILABLE", label: "Khả dụng" },
                { value: "PENDING_QC", label: "Chờ QC" },
                { value: "QUARANTINE", label: "Quarantine" },
              ],
              getValue: (r) => r.qc_status,
            },
          ]}
          statsStrip={[
            { label: "Tổng dòng tồn", value: balances.length },
            { label: "Tổng khả dụng", value: formatNumber(balances.reduce((s, b) => s + Number(b.qty_available || 0), 0)), tone: "emerald" },
            { label: "Chờ QC", value: formatNumber(balances.filter((b) => b.qc_status === "PENDING_QC").reduce((s, b) => s + Number(b.qty_on_hand), 0)), tone: "amber" },
            { label: "Quarantine", value: formatNumber(balances.filter((b) => b.qc_status === "QUARANTINE").reduce((s, b) => s + Number(b.qty_on_hand), 0)), tone: "red" },
          ]}
          onRowClick={(r) => setDrawerBal(r)}
          onRefresh={loadInv}
          exportFileName="maxidi-inventory-balances"
        />
      )}

      {tab === "putaway" && (
        <DataTable
          data={putaways as Array<Record<string, unknown>>}
          columns={[
            { key: "task_code", label: "Mã Putaway", render: (r) => <span className="font-mono font-semibold">{String(r.task_code)}</span> },
            { key: "lot_code", label: "Lot", render: (r) => <span className="font-mono">{String(r.lot_code)}</span> },
            { key: "product_name", label: "PLU / Sản phẩm", render: (r) => `${String(r.plu)} — ${String(r.product_name)}` },
            { key: "qty", label: "SL", align: "right", render: (r) => `${String(r.qty)} ${String(r.uom)}` },
            { key: "temp_zone", label: "Nhiệt độ", render: (r) => <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[11px]">{String(r.temp_zone)}</span> },
            { key: "suggested_location", label: "Vị trí gợi ý", render: (r) => <span className="font-mono font-semibold text-blue-700">{String(r.suggested_location)}</span> },
            { key: "confirmed_location", label: "Vị trí thực tế", render: (r) => String(r.confirmed_location || "—") },
            { key: "status", label: "Trạng thái", render: (r) => <StatusBadge value={String(r.status)} /> },
          ]}
          rowKey={(r) => String(r.id)}
          searchFields={(r) => [String(r.task_code), String(r.lot_code), String(r.plu), String(r.suggested_location)]}
          exportFileName="maxidi-putaway"
          renderActions={(r) =>
            r.status === "PENDING" && (
              <button
                type="button"
                onClick={() => confirmPutaway(r, String(r.suggested_location))}
                className="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] inline-flex items-center gap-1"
              >
                <MapPin className="w-3 h-3" strokeWidth={1.5} />
                Quét cất vào {String(r.suggested_location)}
              </button>
            )
          }
        />
      )}

      {tab === "transfers" && (
        <DataTable
          data={transfers as Array<Record<string, unknown>>}
          columns={[
            { key: "transfer_number", label: "Phiếu điều chuyển", render: (r) => <span className="font-mono font-semibold">{String(r.transfer_number)}</span> },
            { key: "from_warehouse_name", label: "Từ kho", render: (r) => String(r.from_warehouse_name) },
            { key: "to_warehouse_name", label: "Đến kho", render: (r) => String(r.to_warehouse_name) },
            { key: "plu", label: "PLU / Sản phẩm", render: (r) => `${String(r.plu)} — ${String(r.product_name)}` },
            { key: "lot_code", label: "Lot (Giữ nguyên HSD/QC)", render: (r) => <span className="font-mono">{String(r.lot_code)}</span> },
            { key: "qty", label: "SL chuyển", align: "right", render: (r) => `${String(r.qty)} ${String(r.uom)}` },
            { key: "status", label: "Trạng thái", render: (r) => <StatusBadge value={String(r.status)} /> },
          ]}
          rowKey={(r) => String(r.id)}
          searchFields={(r) => [String(r.transfer_number), String(r.plu), String(r.lot_code)]}
          exportFileName="maxidi-transfers"
          renderActions={(r) =>
            r.status === "IN_TRANSIT" && (
              <button
                type="button"
                onClick={async () => {
                  await fetch("/api/inventory", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "complete_transfer", id: r.id, actorName: user?.full_name }),
                  });
                  showToast(`Đã nhận điều chuyển ${r.transfer_number} vào kho đích`);
                  loadInv();
                }}
                className="px-2 py-0.5 rounded bg-emerald-700 text-white text-[11px] inline-flex items-center gap-1"
              >
                <CheckCircle2 className="w-3 h-3" strokeWidth={1.5} />
                Xác nhận nhập đích
              </button>
            )
          }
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
              { key: "movement_code", label: "Mã GD", render: (r) => <span className="font-mono font-semibold">{r.movement_code}</span> },
              { key: "material_name", label: "Vật tư", render: (r) => r.material_name },
              { key: "direction", label: "Chiều", render: (r) => <StatusBadge value={r.direction === "IN" ? "ACTIVE" : "PARTIAL"} customLabel={r.direction === "IN" ? "Nhập (+)" : "Xuất (-)"} /> },
              { key: "partner_name", label: "NCC / Store", render: (r) => r.partner_name },
              { key: "ref_doc", label: "Chứng từ", render: (r) => <span className="font-mono">{r.ref_doc}</span> },
              { key: "qty", label: "SL", align: "right", render: (r) => <span className="font-bold">{r.qty}</span> },
              { key: "created_by", label: "Người ghi", render: (r) => r.created_by },
            ]}
            rowKey={(r) => r.id}
            searchFields={(r) => [r.movement_code, r.material_name, r.partner_name]}
            exportFileName="maxidi-material-ledger"
          />
        </div>
      )}

      {tab === "movements" && (
        <DataTable
          data={movements as Array<Record<string, unknown>>}
          columns={[
            { key: "movement_code", label: "Mã biến động", render: (r) => <span className="font-mono font-semibold">{String(r.movement_code)}</span> },
            { key: "movement_type", label: "Nghiệp vụ", render: (r) => <span className="px-2 py-0.5 rounded bg-slate-100 font-mono text-[11px]">{String(r.movement_type)}</span> },
            { key: "ref_doc", label: "Chứng từ gốc", render: (r) => <span className="font-mono text-blue-700">{String(r.ref_doc)}</span> },
            { key: "plu", label: "PLU / Lot", render: (r) => `${String(r.plu)} · ${String(r.lot_code)}` },
            { key: "from_location", label: "Từ → Đến", render: (r) => `${String(r.from_location || "—")} → ${String(r.to_location || "—")}` },
            { key: "qty", label: "Biến động SL", align: "right", render: (r) => <span className={`font-bold ${Number(r.qty) < 0 ? "text-red-600" : "text-emerald-700"}`}>{Number(r.qty) > 0 ? `+${String(r.qty)}` : String(r.qty)} {String(r.uom)}</span> },
            { key: "actor_name", label: "Người thực hiện", render: (r) => String(r.actor_name) },
          ]}
          rowKey={(r) => String(r.id)}
          searchFields={(r) => [String(r.movement_code), String(r.ref_doc), String(r.plu), String(r.lot_code)]}
          exportFileName="maxidi-stock-movements"
        />
      )}

      {/* Drawer */}
      <SlideOverDrawer open={Boolean(drawerBal)} onClose={() => setDrawerBal(null)} title={drawerBal ? `${drawerBal.plu} · ${drawerBal.lot_code}` : ""} subtitle={drawerBal?.product_name}>
        {drawerBal && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded border border-slate-200">
              <div><span className="text-slate-500">Kho / Vị trí:</span> <strong className="font-mono">{drawerBal.location_code}</strong></div>
              <div><span className="text-slate-500">Trạng thái:</span> <StatusBadge value={drawerBal.qc_status} /></div>
              <div><span className="text-slate-500">Tồn thực tế:</span> <strong>{drawerBal.qty_on_hand} {drawerBal.uom}</strong></div>
              <div><span className="text-slate-500">Khả dụng:</span> <strong className="text-emerald-700">{drawerBal.qty_available} {drawerBal.uom}</strong></div>
              <div><span className="text-slate-500">Hạn sử dụng:</span> <strong>{drawerBal.exp_date}</strong></div>
            </div>
            <div className="font-semibold">Lịch sử biến động Lot {drawerBal.lot_code}</div>
            <div className="space-y-1.5">
              {movements.filter((m) => m.lot_code === drawerBal.lot_code).map((m) => (
                <div key={String(m.id)} className="p-2 rounded border border-slate-200 flex justify-between">
                  <div>
                    <div className="font-mono font-semibold">{String(m.movement_type)} ({String(m.ref_doc)})</div>
                    <div className="text-slate-500">{String(m.from_location)} → {String(m.to_location)}</div>
                  </div>
                  <div className="font-bold">{String(m.qty)} {String(m.uom)}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </SlideOverDrawer>

      {/* Transfer Modal */}
      <Modal open={trfModalOpen} onClose={() => setTrfModalOpen(false)} title="Tạo Phiếu Điều chuyển Kho (#48)">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await fetch("/api/inventory", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "create_transfer", ...trfForm, actorName: user?.full_name }),
            });
            const d = await res.json();
            if (!res.ok) {
              showToast("Lỗi điều chuyển", "error", d.error);
              return;
            }
            showToast(`Đã tạo phiếu điều chuyển ${d.transfer_number}`);
            setTrfModalOpen(false);
            loadInv();
          }}
          className="space-y-3 text-xs"
        >
          <div>
            <label className="block font-medium mb-1">Chọn Lot Khả dụng nguồn</label>
            <select value={trfForm.fromBalanceId} onChange={(e) => setTrfForm({ ...trfForm, fromBalanceId: e.target.value })} className="w-full h-8 px-2 border border-slate-300 rounded">
              {balances.filter((b) => b.qc_status === "AVAILABLE" && b.qty_available > 0).map((b) => (
                <option key={b.id} value={b.id}>{b.warehouse_name} · {b.plu} ({b.lot_code}) — Khả dụng: {b.qty_available}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Kho đích</label>
              <select value={trfForm.toWarehouseId} onChange={(e) => setTrfForm({ ...trfForm, toWarehouseId: e.target.value })} className="w-full h-8 px-2 border border-slate-300 rounded">
                {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </div>
            <div><label className="block font-medium mb-1">Số lượng chuyển</label><input type="number" min={1} value={trfForm.qty} onChange={(e) => setTrfForm({ ...trfForm, qty: Number(e.target.value) })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTrfModalOpen(false)} className="h-8 px-3 rounded border border-slate-300">Hủy</button>
            <button type="submit" className="h-8 px-4 rounded bg-slate-900 text-white font-medium">Tạo điều chuyển</button>
          </div>
        </form>
      </Modal>

      <PrintPreviewModal
        open={printMatOpen}
        onClose={() => setPrintMatOpen(false)}
        title="SỔ ĐỐI CHIẾU CÔNG NỢ VẬT TƯ RỔ / PALLET CUỐI NGÀY"
        docCode="VT-LEDGER-20261202"
        metaRows={[
          { label: "Phạm vi kho", value: activeWarehouseId },
          { label: "Ngày đối chiếu", value: "02/12/2026" },
        ]}
        tableHeaders={["Mã VT", "Tên vật tư", "Kho", "Tại kho", "Ở NCC", "Ở Store", "Tổng"]}
        tableRows={materials.map((m) => [m.code, m.name, m.warehouse_name, m.in_warehouse_qty, m.at_supplier_qty, m.at_store_qty, m.total_qty])}
      />
    </AppShell>
  );
}

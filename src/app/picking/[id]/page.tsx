"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Barcode, CheckCircle2, Truck } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/erp/StatusBadge";
import { useErp } from "@/context/ErpContext";

export default function PickExecutionPage() {
  const { id } = useParams<{ id: string }>();
  const { user, showToast } = useErp();

  const [pick, setPick] = useState<Record<string, unknown> | null>(null);
  const [lines, setLines] = useState<Array<Record<string, unknown>>>([]);
  const [scanInput, setScanInput] = useState("");
  const [vehiclePlate, setVehiclePlate] = useState("29C-881.20");

  const loadPick = useCallback(async () => {
    const res = await fetch(`/api/picking/${id}`);
    if (res.ok) {
      const d = await res.json();
      setPick(d.pick);
      setLines(d.lines || []);
      if (d.pick?.vehicle_plate) setVehiclePlate(d.pick.vehicle_plate);
    }
  }, [id]);

  useEffect(() => {
    loadPick();
  }, [loadPick]);

  const handleScan = (e: React.FormEvent) => {
    e.preventDefault();
    const q = scanInput.trim().toLowerCase();
    if (!q) return;
    const idx = lines.findIndex((l) => String(l.plu).toLowerCase() === q || String(l.lot_code).toLowerCase() === q);
    if (idx >= 0) {
      setLines((prev) =>
        prev.map((l, i) => (i === idx ? { ...l, picked_qty: Number(l.requested_qty), status: "PICKED" } : l))
      );
      showToast(`Đã quét đủ ${lines[idx].plu} (${lines[idx].lot_code})`);
      setScanInput("");
    } else {
      showToast(`Không khớp PLU/Lot "${scanInput}" trong phiếu này`, "warning");
    }
  };

  const savePicked = async () => {
    if (!pick) return;
    await fetch(`/api/picking/${pick.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_pick_lines", lines, actorName: user?.full_name }),
    });
    showToast("Đã lưu tiến độ lấy hàng");
    loadPick();
  };

  const dispatchShipment = async () => {
    if (!pick) return;
    const res = await fetch(`/api/picking/${pick.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "dispatch_shipment", vehiclePlate, actorUserId: user?.id, actorName: user?.full_name }),
    });
    const d = await res.json();
    if (!res.ok) {
      showToast("Không thể xuất kho", "error", d.error);
      return;
    }
    showToast(`Đã xác nhận Xuất kho ${pick.pick_number} & trừ tồn kho SQLite!`);
    loadPick();
  };

  return (
    <AppShell
      breadcrumbSection="Chia hàng / Thực hiện Picking"
      breadcrumbPage={pick ? String(pick.pick_number) : "Picking"}
      topActions={
        <Link href="/picking" className="h-7 px-2.5 rounded border border-slate-200 bg-white text-xs inline-flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
          Danh sách Picking
        </Link>
      }
    >
      {pick && (
        <div className="space-y-3 text-xs">
          <div className="bg-white border border-slate-200 rounded-md p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold px-2 py-0.5 rounded bg-slate-900 text-white">{String(pick.pick_number)}</span>
                <span className="font-bold text-sm">{String(pick.store_name)}</span>
                <StatusBadge value={String(pick.status)} />
              </div>
              <div className="text-slate-500 mt-1">Kho xuất: {String(pick.warehouse_name)} · Picker: {String(pick.picker_name)}</div>
            </div>

            {pick.status !== "SHIPPED" && pick.status !== "CANCELLED" && (
              <form onSubmit={handleScan} className="flex items-center gap-2">
                <div className="relative">
                  <Barcode className="w-4 h-4 text-slate-400 absolute left-2.5 top-2" strokeWidth={1.5} />
                  <input value={scanInput} onChange={(e) => setScanInput(e.target.value)} placeholder="Quét PLU hoặc Lot (vd: PLU-2001)..." className="h-8 pl-8 pr-3 w-64 border border-slate-300 rounded font-mono" />
                </div>
                <button type="submit" className="h-8 px-3 rounded bg-slate-900 text-white font-medium">Quét lấy đủ</button>
              </form>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2 text-left">Vị trí lấy</th>
                  <th className="px-3 py-2 text-left">PLU / Sản phẩm</th>
                  <th className="px-3 py-2 text-left">Lot (FEFO) / HSD</th>
                  <th className="px-3 py-2 text-right">Yêu cầu</th>
                  <th className="px-3 py-2 text-right">Thực lấy</th>
                  <th className="px-3 py-2 text-left">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lines.map((l, idx) => (
                  <tr key={String(l.id)}>
                    <td className="px-3 py-2 font-mono font-bold text-blue-700">{String(l.location_code)}</td>
                    <td className="px-3 py-2"><strong className="font-mono mr-1">{String(l.plu)}</strong>{String(l.product_name)}</td>
                    <td className="px-3 py-2 font-mono">{String(l.lot_code)} (HSD: {String(l.exp_date)})</td>
                    <td className="px-3 py-2 text-right font-semibold">{String(l.requested_qty)} {String(l.uom)}</td>
                    <td className="px-3 py-2 text-right">
                      <input
                        type="number"
                        disabled={pick.status === "SHIPPED"}
                        min={0}
                        max={Number(l.requested_qty)}
                        value={Number(l.picked_qty)}
                        onChange={(e) => setLines((prev) => prev.map((x, i) => (i === idx ? { ...x, picked_qty: Number(e.target.value) } : x)))}
                        className="w-20 h-7 px-2 text-right border border-slate-300 rounded font-semibold"
                      />
                    </td>
                    <td className="px-3 py-2"><StatusBadge value={String(l.status)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>

            {pick.status !== "SHIPPED" && pick.status !== "CANCELLED" && (
              <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-slate-700">Biển số xe giao hàng:</span>
                  <input value={vehiclePlate} onChange={(e) => setVehiclePlate(e.target.value)} className="h-8 px-2.5 w-36 font-mono border border-slate-300 rounded bg-white" />
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={savePicked} className="h-8 px-3.5 rounded border border-slate-300 bg-white font-medium inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Lưu tiến độ lấy hàng
                  </button>
                  <button type="button" onClick={dispatchShipment} className="h-8 px-4 rounded bg-slate-900 text-white font-semibold inline-flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Xác nhận Xuất kho &amp; Trừ tồn (#51)
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}

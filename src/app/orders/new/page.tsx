"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useErp } from "@/context/ErpContext";
import { formatMoney, formatNumber } from "@/lib/excel";

interface GridLine {
  product_id: string;
  plu: string;
  product_name: string;
  uom: string;
  unit_price: number;
  ordered_qty: number;
  notes: string;
}

export default function NewPurchaseOrderPage() {
  const router = useRouter();
  const { user, activeWarehouseId, allowedWarehouses, showToast } = useErp();

  const [warehouses, setWarehouses] = useState<Array<{ id: string; code: string; name: string }>>([]);
  const [suppliers, setSuppliers] = useState<Array<{ id: string; code: string; name: string }>>([]);
  const [products, setProducts] = useState<Array<Record<string, unknown>>>([]);

  const [poNumber, setPoNumber] = useState(`PO-2026-${Math.floor(100 + Math.random() * 899)}`);
  const [warehouseId, setWarehouseId] = useState(activeWarehouseId === "ALL" ? "WH1" : activeWarehouseId);
  const [supplierId, setSupplierId] = useState("SUP-01");
  const [expectedDate, setExpectedDate] = useState("2026-12-04");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<GridLine[]>([]);

  useEffect(() => {
    fetch("/api/orders")
      .then((r) => r.json())
      .then((d) => {
        setWarehouses(d.warehouses || []);
        setSuppliers(d.suppliers || []);
        const prods = d.products || [];
        setProducts(prods);
        if (prods.length > 0) {
          const p0 = prods[0];
          setLines([
            {
              product_id: String(p0.id),
              plu: String(p0.plu),
              product_name: String(p0.name),
              uom: String(p0.uom),
              unit_price: Number(p0.unit_price || 0),
              ordered_qty: 100,
              notes: "",
            },
          ]);
        }
      });
  }, []);

  const addRow = () => {
    const p = products[0];
    if (!p) return;
    setLines((prev) => [
      ...prev,
      {
        product_id: String(p.id),
        plu: String(p.plu),
        product_name: String(p.name),
        uom: String(p.uom),
        unit_price: Number(p.unit_price || 0),
        ordered_qty: 50,
        notes: "",
      },
    ]);
  };

  const updateProduct = (idx: number, prodId: string) => {
    const p = products.find((x) => String(x.id) === prodId);
    if (!p) return;
    setLines((prev) =>
      prev.map((l, i) =>
        i === idx
          ? {
              ...l,
              product_id: String(p.id),
              plu: String(p.plu),
              product_name: String(p.name),
              uom: String(p.uom),
              unit_price: Number(p.unit_price || 0),
            }
          : l
      )
    );
  };

  const totalQty = lines.reduce((s, l) => s + Number(l.ordered_qty || 0), 0);
  const totalAmount = lines.reduce((s, l) => s + Number(l.ordered_qty || 0) * Number(l.unit_price || 0), 0);

  const submitPo = async (submitForApproval: boolean) => {
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_po",
        actorUserId: user?.id,
        actorName: user?.full_name,
        actorRole: user?.role_name,
        data: {
          po_number: poNumber,
          warehouse_id: warehouseId,
          supplier_id: supplierId,
          expected_date: expectedDate,
          notes,
          lines,
          submitForApproval,
        },
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      showToast("Không thể tạo PO", "error", d.error);
      return;
    }
    showToast(`Đã lưu PO ${d.po_number} vào SQLite`);
    router.push(`/orders/${d.id}`);
  };

  return (
    <AppShell
      breadcrumbSection="Đặt hàng / Tạo mới"
      breadcrumbPage="Biểu mẫu Tạo PO (Master-Detail Dynamic Grid #21)"
      topActions={
        <div className="flex items-center gap-2">
          <Link href="/orders" className="h-7 px-2.5 rounded border border-slate-200 bg-white text-xs inline-flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            Quay lại
          </Link>
          <button type="button" onClick={() => submitPo(false)} className="h-7 px-3 rounded border border-slate-300 bg-white text-xs font-medium hover:bg-slate-50">
            Lưu Nháp
          </button>
          <button type="button" onClick={() => submitPo(true)} className="h-7 px-3 rounded bg-slate-900 text-white text-xs font-medium hover:bg-slate-800">
            Lưu &amp; Gửi duyệt PO
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        {/* Master Header */}
        <div className="bg-white border border-slate-200 rounded-md p-4 grid grid-cols-1 md:grid-cols-5 gap-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Số PO (Tự sinh · Cho sửa tay)</label>
            <input value={poNumber} onChange={(e) => setPoNumber(e.target.value)} className="w-full h-8 px-2.5 font-mono font-semibold border border-slate-300 rounded" />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Kho nhận đích *</label>
            <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="w-full h-8 px-2 border border-slate-300 rounded">
              {warehouses.map((w) => <option key={w.id} value={w.id}>{w.code} — {w.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Nhà cung cấp *</label>
            <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="w-full h-8 px-2 border border-slate-300 rounded">
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Ngày giao dự kiến *</label>
            <input type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} className="w-full h-8 px-2.5 border border-slate-300 rounded" />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Ghi chú đơn hàng</label>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Yêu cầu xe lạnh, giờ nhận..." className="w-full h-8 px-2.5 border border-slate-300 rounded" />
          </div>
        </div>

        {/* Dynamic Calculation Grid (Pattern 5) */}
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-3 py-2 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-800">Chi tiết dòng hàng (Nhấn Enter ở ô cuối để thêm dòng nhanh)</span>
            <button type="button" onClick={addRow} className="h-7 px-2.5 rounded border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium inline-flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
              Thêm dòng hàng
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2 text-left w-10">#</th>
                  <th className="px-3 py-2 text-left">Sản phẩm (PLU / Barcode)</th>
                  <th className="px-3 py-2 text-left w-20">ĐVT</th>
                  <th className="px-3 py-2 text-right w-28">Số lượng đặt</th>
                  <th className="px-3 py-2 text-right w-32">Đơn giá</th>
                  <th className="px-3 py-2 text-right w-36">Thành tiền (Tự tính)</th>
                  <th className="px-3 py-2 text-left">Ghi chú dòng</th>
                  <th className="px-3 py-2 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lines.map((l, idx) => (
                  <tr key={idx}>
                    <td className="px-3 py-1.5 font-mono text-slate-400">{idx + 1}</td>
                    <td className="px-3 py-1.5">
                      <select
                        value={l.product_id}
                        onChange={(e) => updateProduct(idx, e.target.value)}
                        className="w-full h-7 px-2 border border-slate-200 rounded text-xs"
                      >
                        {products.map((p) => (
                          <option key={String(p.id)} value={String(p.id)}>
                            {String(p.plu)} — {String(p.name)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-1.5">{l.uom}</td>
                    <td className="px-3 py-1.5">
                      <input
                        type="number"
                        min={1}
                        value={l.ordered_qty}
                        onChange={(e) => setLines((prev) => prev.map((x, i) => (i === idx ? { ...x, ordered_qty: Number(e.target.value) } : x)))}
                        className="w-full h-7 px-2 text-right border border-slate-200 rounded tabular-nums"
                      />
                    </td>
                    <td className="px-3 py-1.5">
                      <input
                        type="number"
                        min={0}
                        value={l.unit_price}
                        onChange={(e) => setLines((prev) => prev.map((x, i) => (i === idx ? { ...x, unit_price: Number(e.target.value) } : x)))}
                        className="w-full h-7 px-2 text-right border border-slate-200 rounded tabular-nums"
                      />
                    </td>
                    <td className="px-3 py-1.5 text-right font-semibold tabular-nums text-slate-900">
                      {formatMoney(l.ordered_qty * l.unit_price)}
                    </td>
                    <td className="px-3 py-1.5">
                      <input
                        value={l.notes}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && idx === lines.length - 1) {
                            e.preventDefault();
                            addRow();
                          }
                        }}
                        onChange={(e) => setLines((prev) => prev.map((x, i) => (i === idx ? { ...x, notes: e.target.value } : x)))}
                        placeholder="Ghi chú..."
                        className="w-full h-7 px-2 border border-slate-200 rounded"
                      />
                    </td>
                    <td className="px-3 py-1.5 text-center">
                      <button
                        type="button"
                        onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50 border-t border-slate-200 font-semibold text-xs">
                <tr>
                  <td colSpan={3} className="px-3 py-2 text-right text-slate-600">Tổng cộng ({lines.length} dòng):</td>
                  <td className="px-3 py-2 text-right tabular-nums text-slate-900">{formatNumber(totalQty)}</td>
                  <td className="px-3 py-2"></td>
                  <td className="px-3 py-2 text-right tabular-nums text-blue-700 text-sm">{formatMoney(totalAmount)}</td>
                  <td colSpan={2}></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

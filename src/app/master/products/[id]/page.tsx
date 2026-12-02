"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/erp/StatusBadge";
import { BarcodeSvg } from "@/components/erp/BarcodeQr";
import { formatMoney, formatNumber } from "@/lib/excel";

export default function ProductDetail360Page() {
  const { id } = useParams<{ id: string }>();
  const [tab, setTab] = useState<"overview" | "qc" | "inventory" | "history">("overview");
  const [data, setData] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    fetch(`/api/master/products/${id}`)
      .then((r) => r.json())
      .then(setData);
  }, [id]);

  const product = data?.product as Record<string, unknown> | undefined;
  const standard = data?.standard as Record<string, unknown> | undefined;
  const criteria = (data?.criteria || []) as Array<Record<string, unknown>>;
  const inventory = (data?.inventory || []) as Array<Record<string, unknown>>;
  const poLines = (data?.poLines || []) as Array<Record<string, unknown>>;
  const qcHistory = (data?.qcHistory || []) as Array<Record<string, unknown>>;
  const complaints = (data?.complaints || []) as Array<Record<string, unknown>>;
  const attachments = (data?.attachments || []) as Array<Record<string, unknown>>;

  return (
    <AppShell
      breadcrumbSection="Dữ liệu nền / Sản phẩm 360°"
      breadcrumbPage={product ? `${product.plu} — ${product.name}` : "Chi tiết sản phẩm"}
      topActions={
        <Link href="/master" className="h-7 px-2.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-xs inline-flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
          Danh sách PLU
        </Link>
      }
      subTabs={[
        { key: "overview", label: "Thông tin gốc & Ảnh mẫu" },
        { key: "qc", label: "Tiêu chuẩn QC & Tiêu chí" },
        { key: "inventory", label: "Tồn theo Kho / Lot" },
        { key: "history", label: "Lịch sử PO / QC / Khiếu nại" },
      ]}
      activeSubTab={tab}
      onSelectSubTab={(k) => setTab(k as typeof tab)}
    >
      {!product ? (
        <div className="p-8 text-center text-xs text-slate-400">Đang tải hồ sơ 360°...</div>
      ) : (
        <div className="space-y-3">
          {/* Sticky Entity Header */}
          <div className="bg-white border border-slate-200 rounded-md p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-900 text-white">{String(product.plu)}</span>
                <h1 className="text-base font-bold text-slate-900">{String(product.name)}</h1>
                <StatusBadge value={String(product.status)} />
              </div>
              <div className="text-xs text-slate-500">
                Danh mục: <span className="text-slate-700 font-medium">{String(product.category_path)}</span> · ĐVT: {String(product.uom)} ({String(product.uom_conversion)}) · Bảo quản: <span className="text-blue-700 font-semibold">{String(product.temp_zone)}</span>
              </div>
            </div>
            <BarcodeSvg value={String(product.barcode || product.plu)} height={38} />
          </div>

          {tab === "overview" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div className="bg-white border border-slate-200 rounded-md p-4 space-y-2 text-xs">
                <div className="font-semibold text-slate-800 pb-2 border-b border-slate-100">Thông số định danh &amp; Chuỗi cung ứng</div>
                <div className="grid grid-cols-2 gap-2">
                  <div><span className="text-slate-500">SKU:</span> <span className="font-mono">{String(product.sku)}</span></div>
                  <div><span className="text-slate-500">Barcode:</span> <span className="font-mono">{String(product.barcode)}</span></div>
                  <div><span className="text-slate-500">NCC mặc định:</span> <span className="font-medium">{String(product.default_supplier_name)}</span></div>
                  <div><span className="text-slate-500">Tiêu chuẩn QC:</span> <span className="font-mono font-semibold">{String(product.qc_standard_code)}</span></div>
                  <div><span className="text-slate-500">Hạn sử dụng chuẩn:</span> {String(product.shelf_life_days)} ngày</div>
                  <div><span className="text-slate-500">Đơn giá tham chiếu:</span> {formatMoney(Number(product.unit_price))}</div>
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-md p-4 space-y-2 text-xs">
                <div className="font-semibold text-slate-800 pb-2 border-b border-slate-100">Ảnh mẫu chuẩn kiểm tra ({attachments.length})</div>
                {attachments.length === 0 ? (
                  <div className="py-6 text-center text-slate-400">Chưa có ảnh mẫu đính kèm.</div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {attachments.map((att) => (
                      <div key={String(att.id)} className="border border-slate-200 rounded p-2">
                        <div className="h-24 rounded flex items-center justify-center text-white text-[11px] font-medium" style={{ backgroundColor: String(att.color_hex || "#2563eb") }}>
                          {String(att.file_name)}
                        </div>
                        <div className="text-[11px] text-slate-600 mt-1">{String(att.caption)}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === "qc" && (
            <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="px-3 py-2 border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800">
                Tiêu chuẩn {String(standard?.code || "")} ({String(standard?.version || "")}) — {String(standard?.name || "")}
              </div>
              <table className="w-full text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2 text-left">Mã</th>
                    <th className="px-3 py-2 text-left">Nhóm</th>
                    <th className="px-3 py-2 text-left">Tiêu chí kiểm tra</th>
                    <th className="px-3 py-2 text-left">Phương pháp</th>
                    <th className="px-3 py-2 text-left">Giới hạn đạt chuẩn</th>
                    <th className="px-3 py-2 text-center">Trọng yếu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {criteria.map((c) => (
                    <tr key={String(c.id)}>
                      <td className="px-3 py-2 font-mono font-semibold">{String(c.code)}</td>
                      <td className="px-3 py-2">{String(c.group_name)}</td>
                      <td className="px-3 py-2 font-medium text-slate-900">{String(c.name)}</td>
                      <td className="px-3 py-2 text-slate-600">{String(c.method)}</td>
                      <td className="px-3 py-2 font-mono text-emerald-700">{String(c.pass_threshold)}</td>
                      <td className="px-3 py-2 text-center">{c.is_critical ? "Bắt buộc (Critical)" : "Thường"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === "inventory" && (
            <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2 text-left">Kho</th>
                    <th className="px-3 py-2 text-left">Vị trí</th>
                    <th className="px-3 py-2 text-left">Lot</th>
                    <th className="px-3 py-2 text-left">HSD</th>
                    <th className="px-3 py-2 text-left">Trạng thái QC</th>
                    <th className="px-3 py-2 text-right">Tồn</th>
                    <th className="px-3 py-2 text-right">Khả dụng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {inventory.map((inv) => (
                    <tr key={String(inv.id)}>
                      <td className="px-3 py-2">{String(inv.warehouse_name)}</td>
                      <td className="px-3 py-2 font-mono">{String(inv.location_code)}</td>
                      <td className="px-3 py-2 font-mono font-semibold">{String(inv.lot_code)}</td>
                      <td className="px-3 py-2 tabular-nums">{String(inv.exp_date)}</td>
                      <td className="px-3 py-2"><StatusBadge value={String(inv.qc_status)} /></td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatNumber(Number(inv.qty_on_hand))}</td>
                      <td className="px-3 py-2 text-right tabular-nums font-semibold text-emerald-700">{formatNumber(Number(inv.qty_available))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === "history" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
                <div className="px-3 py-2 border-b border-slate-200 bg-slate-50 text-xs font-semibold">Lịch sử Đặt hàng (PO)</div>
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                    <tr><th className="px-3 py-1.5 text-left">PO</th><th className="px-3 py-1.5 text-right">Đặt</th><th className="px-3 py-1.5 text-right">Nhận</th><th className="px-3 py-1.5 text-left">Trạng thái</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {poLines.map((l) => (
                      <tr key={String(l.id)}>
                        <td className="px-3 py-1.5 font-mono text-blue-700"><Link href={`/orders/${l.po_id}`}>{String(l.po_number)}</Link></td>
                        <td className="px-3 py-1.5 text-right">{String(l.ordered_qty)}</td>
                        <td className="px-3 py-1.5 text-right">{String(l.received_qty)}</td>
                        <td className="px-3 py-1.5"><StatusBadge value={String(l.po_status)} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
                <div className="px-3 py-2 border-b border-slate-200 bg-slate-50 text-xs font-semibold">Lịch sử Kiểm tra QC &amp; Khiếu nại ({complaints.length})</div>
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                    <tr><th className="px-3 py-1.5 text-left">Phiếu QC</th><th className="px-3 py-1.5 text-left">Lot</th><th className="px-3 py-1.5 text-right">Đạt/Lỗi</th><th className="px-3 py-1.5 text-left">Kết quả</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {qcHistory.map((q) => (
                      <tr key={String(q.id)}>
                        <td className="px-3 py-1.5 font-mono text-blue-700"><Link href={`/qc/${q.id}`}>{String(q.qc_number)}</Link></td>
                        <td className="px-3 py-1.5 font-mono">{String(q.lot_code)}</td>
                        <td className="px-3 py-1.5 text-right">{String(q.accepted_qty)}/{String(q.rejected_qty)}</td>
                        <td className="px-3 py-1.5"><StatusBadge value={String(q.status)} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}

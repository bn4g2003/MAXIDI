"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/erp/StatusBadge";
import { formatMoney } from "@/lib/excel";

export default function SupplierDetail360Page() {
  const { id } = useParams<{ id: string }>();
  const [tab, setTab] = useState<"pos" | "qc" | "products" | "returns">("pos");
  const [data, setData] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    fetch(`/api/master/suppliers/${id}`)
      .then((r) => r.json())
      .then(setData);
  }, [id]);

  const sup = data?.supplier as Record<string, unknown> | undefined;
  const pos = (data?.pos || []) as Array<Record<string, unknown>>;
  const qcHistory = (data?.qcHistory || []) as Array<Record<string, unknown>>;
  const products = (data?.products || []) as Array<Record<string, unknown>>;
  const returns = (data?.returns || []) as Array<Record<string, unknown>>;

  return (
    <AppShell
      breadcrumbSection="Dữ liệu nền / Nhà cung cấp 360°"
      breadcrumbPage={sup ? `${sup.code} — ${sup.name}` : "Hồ sơ NCC"}
      topActions={
        <Link href="/master" className="h-7 px-2.5 rounded border border-slate-200 bg-white text-xs inline-flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
          Danh sách NCC
        </Link>
      }
      subTabs={[
        { key: "pos", label: "Lịch sử Đơn hàng (PO)" },
        { key: "qc", label: "Lịch sử Chất lượng QC" },
        { key: "products", label: "Sản phẩm cung cấp" },
        { key: "returns", label: "Phiếu trả hàng" },
      ]}
      activeSubTab={tab}
      onSelectSubTab={(k) => setTab(k as typeof tab)}
    >
      {sup && (
        <div className="space-y-3">
          <div className="bg-white border border-slate-200 rounded-md p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-900 text-white">{String(sup.code)}</span>
                <h1 className="text-base font-bold text-slate-900">{String(sup.name)}</h1>
                <StatusBadge value={String(sup.status)} />
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Liên hệ: {String(sup.contact_name)} ({String(sup.phone)}) · {String(sup.email)} · {String(sup.delivery_terms)}
              </div>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <div className="text-right">
                <div className="text-slate-400">Điểm chất lượng</div>
                <div className="text-base font-bold text-emerald-700">{String(sup.quality_score)}%</div>
              </div>
              <div className="text-right">
                <div className="text-slate-400">Giao đúng hạn</div>
                <div className="text-base font-bold text-blue-700">{String(sup.on_time_rate)}%</div>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
            {tab === "pos" && (
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <tr><th className="px-3 py-2 text-left">Số PO</th><th className="px-3 py-2 text-left">Kho</th><th className="px-3 py-2 text-left">Ngày giao</th><th className="px-3 py-2 text-right">Giá trị</th><th className="px-3 py-2 text-left">Trạng thái</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pos.map((p) => (
                    <tr key={String(p.id)}>
                      <td className="px-3 py-2 font-mono text-blue-700"><Link href={`/orders/${p.id}`}>{String(p.po_number)}</Link></td>
                      <td className="px-3 py-2">{String(p.warehouse_name)}</td>
                      <td className="px-3 py-2">{String(p.expected_date)}</td>
                      <td className="px-3 py-2 text-right">{formatMoney(Number(p.total_amount))}</td>
                      <td className="px-3 py-2"><StatusBadge value={String(p.status)} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {tab === "qc" && (
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <tr><th className="px-3 py-2 text-left">Mã QC</th><th className="px-3 py-2 text-left">PLU</th><th className="px-3 py-2 text-left">Lot</th><th className="px-3 py-2 text-right">Đạt / Lỗi</th><th className="px-3 py-2 text-left">Kết quả</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {qcHistory.map((q) => (
                    <tr key={String(q.id)}>
                      <td className="px-3 py-2 font-mono text-blue-700"><Link href={`/qc/${q.id}`}>{String(q.qc_number)}</Link></td>
                      <td className="px-3 py-2">{String(q.plu)} — {String(q.product_name)}</td>
                      <td className="px-3 py-2 font-mono">{String(q.lot_code)}</td>
                      <td className="px-3 py-2 text-right">{String(q.accepted_qty)} / {String(q.rejected_qty)}</td>
                      <td className="px-3 py-2"><StatusBadge value={String(q.status)} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {tab === "products" && (
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <tr><th className="px-3 py-2 text-left">PLU</th><th className="px-3 py-2 text-left">Sản phẩm</th><th className="px-3 py-2 text-left">ĐVT</th><th className="px-3 py-2 text-left">Bảo quản</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((pr) => (
                    <tr key={String(pr.id)}>
                      <td className="px-3 py-2 font-mono text-blue-700"><Link href={`/master/products/${pr.id}`}>{String(pr.plu)}</Link></td>
                      <td className="px-3 py-2 font-medium">{String(pr.name)}</td>
                      <td className="px-3 py-2">{String(pr.uom)}</td>
                      <td className="px-3 py-2">{String(pr.temp_zone)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {tab === "returns" && (
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <tr><th className="px-3 py-2 text-left">Phiếu trả</th><th className="px-3 py-2 text-left">PLU / Lot</th><th className="px-3 py-2 text-right">SL trả</th><th className="px-3 py-2 text-left">Lý do</th><th className="px-3 py-2 text-left">Trạng thái</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {returns.map((rt) => (
                    <tr key={String(rt.id)}>
                      <td className="px-3 py-2 font-mono font-semibold">{String(rt.return_number)}</td>
                      <td className="px-3 py-2">{String(rt.plu)} · {String(rt.lot_code)}</td>
                      <td className="px-3 py-2 text-right font-semibold text-red-600">{String(rt.return_qty)}</td>
                      <td className="px-3 py-2">{String(rt.reason)}</td>
                      <td className="px-3 py-2"><StatusBadge value={String(rt.status)} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}

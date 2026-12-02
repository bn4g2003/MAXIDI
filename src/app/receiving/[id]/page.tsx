"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/erp/StatusBadge";

export default function ReceiptDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    fetch(`/api/receiving/${id}`)
      .then((r) => r.json())
      .then(setData);
  }, [id]);

  const receipt = data?.receipt as Record<string, unknown> | undefined;
  const lines = (data?.lines || []) as Array<Record<string, unknown>>;
  const qcs = (data?.qcs || []) as Array<Record<string, unknown>>;
  const samples = (data?.samples || []) as Array<Record<string, unknown>>;

  return (
    <AppShell
      breadcrumbSection="Nhận hàng / Chi tiết phiếu nhận"
      breadcrumbPage={receipt ? String(receipt.receipt_number) : "Chi tiết"}
      topActions={
        <Link href="/receiving" className="h-7 px-2.5 rounded border border-slate-200 bg-white text-xs inline-flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
          Danh sách Nhận hàng
        </Link>
      }
    >
      {receipt && (
        <div className="space-y-3 text-xs">
          <div className="bg-white border border-slate-200 rounded-md p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold px-2 py-0.5 rounded bg-slate-900 text-white">{String(receipt.receipt_number)}</span>
                <span className="font-bold text-sm">{String(receipt.supplier_name)}</span>
                <StatusBadge value={String(receipt.status)} />
              </div>
              <div className="text-slate-500 mt-1">
                PO: <Link href={`/orders/${receipt.po_id}`} className="text-blue-700 font-mono hover:underline">{String(receipt.po_number)}</Link> · Kho: {String(receipt.warehouse_name)} · Người nhận: {String(receipt.received_by)} ({String(receipt.received_at)})
              </div>
            </div>
            {receipt.discrepancy_flag === 1 && (
              <div className="px-3 py-1.5 rounded bg-amber-50 border border-amber-200 text-amber-900 font-medium">
                Chênh lệch: {String(receipt.discrepancy_note)}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-3 py-2 border-b border-slate-200 bg-slate-50 font-semibold">Chi tiết hàng nhập &amp; Lot sinh tự động</div>
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <tr><th className="px-3 py-2 text-left">PLU</th><th className="px-3 py-2 text-left">Sản phẩm</th><th className="px-3 py-2 text-left">Lot</th><th className="px-3 py-2 text-left">NSX / HSD</th><th className="px-3 py-2 text-left">Nhiệt độ</th><th className="px-3 py-2 text-right">Dự kiến</th><th className="px-3 py-2 text-right">Thực nhận</th><th className="px-3 py-2 text-right">Mẫu</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lines.map((l) => (
                  <tr key={String(l.id)}>
                    <td className="px-3 py-2 font-mono font-semibold">{String(l.plu)}</td>
                    <td className="px-3 py-2">{String(l.product_name)}</td>
                    <td className="px-3 py-2 font-mono">{String(l.lot_code)}</td>
                    <td className="px-3 py-2 tabular-nums">{String(l.mfg_date)} → {String(l.exp_date)}</td>
                    <td className="px-3 py-2">{String(l.temp_reading)}</td>
                    <td className="px-3 py-2 text-right">{String(l.expected_qty)}</td>
                    <td className="px-3 py-2 text-right font-semibold">{String(l.received_qty)}</td>
                    <td className="px-3 py-2 text-right">{String(l.sample_qty)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-white border border-slate-200 rounded-md p-3 space-y-2">
              <div className="font-semibold">Phiếu kiểm QA/QC liên kết ({qcs.length})</div>
              {qcs.map((q) => (
                <div key={String(q.id)} className="flex items-center justify-between p-2 rounded border border-slate-100 bg-slate-50">
                  <Link href={`/qc/${q.id}`} className="font-mono font-semibold text-blue-700 hover:underline">{String(q.qc_number)} · {String(q.lot_code)}</Link>
                  <StatusBadge value={String(q.status)} />
                </div>
              ))}
            </div>
            <div className="bg-white border border-slate-200 rounded-md p-3 space-y-2">
              <div className="font-semibold">Mẫu đã lấy ({samples.length})</div>
              {samples.map((s) => (
                <div key={String(s.id)} className="flex items-center justify-between p-2 rounded border border-slate-100 bg-slate-50">
                  <span><strong className="font-mono">{String(s.sample_code)}</strong> · {String(s.sample_qty)} {String(s.uom)}</span>
                  <StatusBadge value={String(s.result)} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

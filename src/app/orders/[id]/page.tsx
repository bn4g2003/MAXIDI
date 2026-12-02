"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Check, Printer, Send } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/erp/StatusBadge";
import { PrintPreviewModal } from "@/components/erp/BarcodeQr";
import { useErp } from "@/context/ErpContext";
import { formatMoney, formatNumber } from "@/lib/excel";

export default function PoDetail360Page() {
  const { id } = useParams<{ id: string }>();
  const { user, showToast } = useErp();
  const [tab, setTab] = useState<"lines" | "docs" | "audit">("lines");
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [printOpen, setPrintOpen] = useState(false);

  const loadDetail = useCallback(async () => {
    const res = await fetch(`/api/orders/${id}`);
    if (res.ok) setData(await res.json());
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const po = data?.po as Record<string, unknown> | undefined;
  const lines = (data?.lines || []) as Array<Record<string, unknown>>;
  const asns = (data?.asns || []) as Array<Record<string, unknown>>;
  const receipts = (data?.receipts || []) as Array<Record<string, unknown>>;
  const qcs = (data?.qcs || []) as Array<Record<string, unknown>>;
  const returns = (data?.returns || []) as Array<Record<string, unknown>>;
  const auditLogs = (data?.auditLogs || []) as Array<Record<string, unknown>>;

  const updateStatus = async (nextStatus: string) => {
    if (!po) return;
    await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_status", id: po.id, nextStatus, actorName: user?.full_name }),
    });
    showToast(`Đã cập nhật trạng thái PO → ${nextStatus}`);
    loadDetail();
  };

  return (
    <AppShell
      breadcrumbSection="Đặt hàng / Chi tiết PO 360°"
      breadcrumbPage={po ? String(po.po_number) : "Chi tiết PO"}
      topActions={
        <div className="flex items-center gap-1.5">
          <Link href="/orders" className="h-7 px-2.5 rounded border border-slate-200 bg-white text-xs inline-flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            Danh sách PO
          </Link>
          {po && (
            <>
              <button type="button" onClick={() => setPrintOpen(true)} className="h-7 px-2.5 rounded border border-slate-200 bg-white text-xs inline-flex items-center gap-1">
                <Printer className="w-3.5 h-3.5" strokeWidth={1.5} />
                In PDF PO
              </button>
              {po.status === "PENDING_APPROVAL" && (
                <button type="button" onClick={() => updateStatus("APPROVED")} className="h-7 px-3 rounded bg-emerald-700 text-white text-xs font-medium inline-flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Duyệt PO
                </button>
              )}
              {po.status === "APPROVED" && (
                <button type="button" onClick={() => updateStatus("SENT_TO_SUPPLIER")} className="h-7 px-3 rounded bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1">
                  <Send className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Gửi NCC
                </button>
              )}
              {["SUPPLIER_CONFIRMED", "IN_TRANSIT", "APPROVED", "SENT_TO_SUPPLIER"].includes(String(po.status)) && (
                <Link href={`/receiving?po=${po.id}`} className="h-7 px-3 rounded bg-blue-700 text-white text-xs font-medium inline-flex items-center">
                  Nhận hàng tại kho →
                </Link>
              )}
            </>
          )}
        </div>
      }
      subTabs={[
        { key: "lines", label: "Chi tiết dòng & Tiến độ" },
        { key: "docs", label: "ASN / Phiếu nhập / QC / Trả hàng" },
        { key: "audit", label: "Lịch sử thao tác" },
      ]}
      activeSubTab={tab}
      onSelectSubTab={(k) => setTab(k as typeof tab)}
    >
      {po && (
        <div className="space-y-3">
          {/* Header */}
          <div className="bg-white border border-slate-200 rounded-md p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-900 text-white">{String(po.po_number)}</span>
                <h1 className="text-base font-bold text-slate-900">{String(po.supplier_name)}</h1>
                <StatusBadge value={String(po.status)} />
              </div>
              <div className="text-xs text-slate-500">
                Kho nhận: <strong className="text-slate-700">{String(po.warehouse_name)}</strong> · Ngày đặt: {String(po.order_date)} · Giao dự kiến: <strong>{String(po.expected_date)}</strong> · Người lập: {String(po.created_by)}
              </div>
            </div>
            <div className="flex items-center gap-5 text-xs">
              <div><div className="text-slate-400">Tổng đặt</div><div className="text-sm font-bold">{formatNumber(Number(po.total_ordered_qty))}</div></div>
              <div><div className="text-slate-400">NCC XN</div><div className="text-sm font-bold text-blue-700">{formatNumber(Number(po.total_confirmed_qty))}</div></div>
              <div><div className="text-slate-400">Đã nhận</div><div className="text-sm font-bold">{formatNumber(Number(po.total_received_qty))}</div></div>
              <div><div className="text-slate-400">QC Đạt</div><div className="text-sm font-bold text-emerald-700">{formatNumber(Number(po.total_qc_passed_qty))}</div></div>
              <div><div className="text-slate-400">Tổng tiền</div><div className="text-sm font-bold text-slate-900">{formatMoney(Number(po.total_amount))}</div></div>
            </div>
          </div>

          {tab === "lines" && (
            <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2 text-left">#</th>
                    <th className="px-3 py-2 text-left">PLU</th>
                    <th className="px-3 py-2 text-left">Sản phẩm</th>
                    <th className="px-3 py-2 text-left">ĐVT</th>
                    <th className="px-3 py-2 text-right">Đặt</th>
                    <th className="px-3 py-2 text-right">NCC XN</th>
                    <th className="px-3 py-2 text-right">Đã nhận</th>
                    <th className="px-3 py-2 text-right">QC Đạt</th>
                    <th className="px-3 py-2 text-right">QC Lỗi</th>
                    <th className="px-3 py-2 text-right">Còn thiếu</th>
                    <th className="px-3 py-2 text-right">Thành tiền</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lines.map((l) => {
                    const shortfall = Math.max(0, Number(l.ordered_qty) - Number(l.received_qty));
                    return (
                      <tr key={String(l.id)} className="hover:bg-slate-50">
                        <td className="px-3 py-2 text-slate-400">{String(l.line_no)}</td>
                        <td className="px-3 py-2 font-mono font-semibold text-blue-700">
                          <Link href={`/master/products/${l.product_id}`}>{String(l.plu)}</Link>
                        </td>
                        <td className="px-3 py-2 font-medium text-slate-900">{String(l.product_name)}</td>
                        <td className="px-3 py-2">{String(l.uom)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{formatNumber(Number(l.ordered_qty))}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-blue-700">{formatNumber(Number(l.confirmed_qty))}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{formatNumber(Number(l.received_qty))}</td>
                        <td className="px-3 py-2 text-right tabular-nums font-semibold text-emerald-700">{formatNumber(Number(l.qc_accepted_qty))}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-red-600">{formatNumber(Number(l.qc_rejected_qty))}</td>
                        <td className={`px-3 py-2 text-right tabular-nums font-semibold ${shortfall > 0 ? "text-amber-700" : "text-slate-400"}`}>
                          {formatNumber(shortfall)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{formatMoney(Number(l.ordered_qty) * Number(l.unit_price))}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {tab === "docs" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="bg-white border border-slate-200 rounded-md p-3 space-y-2">
                <div className="font-semibold text-slate-800">ASN từ Nhà cung cấp ({asns.length})</div>
                {asns.map((a) => (
                  <div key={String(a.id)} className="p-2 rounded border border-slate-100 bg-slate-50 flex justify-between">
                    <div>
                      <div className="font-mono font-semibold">{String(a.asn_number)} · Xe {String(a.vehicle_plate)}</div>
                      <div className="text-slate-500">ETA: {String(a.eta)} · {String(a.preliminary_qc_note)}</div>
                    </div>
                    <StatusBadge value={String(a.status)} />
                  </div>
                ))}
              </div>
              <div className="bg-white border border-slate-200 rounded-md p-3 space-y-2">
                <div className="font-semibold text-slate-800">Phiếu Nhận hàng &amp; QC ({receipts.length} nhận / {qcs.length} QC / {returns.length} trả)</div>
                {receipts.map((r) => (
                  <div key={String(r.id)} className="p-2 rounded border border-slate-100 bg-slate-50 flex justify-between">
                    <Link href={`/receiving/${r.id}`} className="font-mono font-semibold text-blue-700 hover:underline">{String(r.receipt_number)}</Link>
                    <StatusBadge value={String(r.status)} />
                  </div>
                ))}
                {qcs.map((q) => (
                  <div key={String(q.id)} className="p-2 rounded border border-slate-100 bg-slate-50 flex justify-between">
                    <Link href={`/qc/${q.id}`} className="font-mono font-semibold text-blue-700 hover:underline">{String(q.qc_number)} ({String(q.lot_code)})</Link>
                    <StatusBadge value={String(q.status)} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "audit" && (
            <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <tr><th className="px-3 py-2 text-left">Thời gian</th><th className="px-3 py-2 text-left">Người thực hiện</th><th className="px-3 py-2 text-left">Hành động</th><th className="px-3 py-2 text-left">Chi tiết</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.map((a) => (
                    <tr key={String(a.id)}>
                      <td className="px-3 py-2 font-mono text-slate-500">{String(a.created_at).slice(0, 19).replace("T", " ")}</td>
                      <td className="px-3 py-2 font-medium">{String(a.actor_name)}</td>
                      <td className="px-3 py-2 font-mono text-blue-700">{String(a.action)}</td>
                      <td className="px-3 py-2">{String(a.details)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {po && (
        <PrintPreviewModal
          open={printOpen}
          onClose={() => setPrintOpen(false)}
          title="ĐƠN ĐẶT HÀNG (PURCHASE ORDER)"
          docCode={String(po.po_number)}
          metaRows={[
            { label: "Nhà cung cấp", value: String(po.supplier_name) },
            { label: "Kho nhận", value: String(po.warehouse_name) },
            { label: "Ngày đặt", value: String(po.order_date) },
            { label: "Ngày giao dự kiến", value: String(po.expected_date) },
          ]}
          tableHeaders={["#", "PLU", "Sản phẩm", "ĐVT", "SL Đặt", "Đơn giá", "Thành tiền"]}
          tableRows={lines.map((l, i) => [i + 1, String(l.plu), String(l.product_name), String(l.uom), Number(l.ordered_qty), formatMoney(Number(l.unit_price)), formatMoney(Number(l.ordered_qty) * Number(l.unit_price))])}
        />
      )}
    </AppShell>
  );
}

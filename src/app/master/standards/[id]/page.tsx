"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/erp/StatusBadge";

export default function QcStandardDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    fetch(`/api/master/standards/${id}`)
      .then((r) => r.json())
      .then(setData);
  }, [id]);

  const std = data?.standard as Record<string, unknown> | undefined;
  const criteria = (data?.criteria || []) as Array<Record<string, unknown>>;
  const versions = (data?.versions || []) as Array<Record<string, unknown>>;
  const products = (data?.products || []) as Array<Record<string, unknown>>;

  return (
    <AppShell
      breadcrumbSection="Dữ liệu nền / Tiêu chuẩn QC"
      breadcrumbPage={std ? `${std.code} (${std.version})` : "Chi tiết tiêu chuẩn"}
      topActions={
        <Link href="/master" className="h-7 px-2.5 rounded border border-slate-200 bg-white text-xs inline-flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
          Danh sách Tiêu chuẩn
        </Link>
      }
    >
      {std && (
        <div className="space-y-3">
          <div className="bg-white border border-slate-200 rounded-md p-4">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-900 text-white">{String(std.code)}</span>
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">{String(std.version)}</span>
              <h1 className="text-base font-bold text-slate-900">{String(std.name)}</h1>
              <StatusBadge value={String(std.status)} />
            </div>
            <p className="text-xs text-slate-600 mt-2">{String(std.inspection_guide)}</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-3 py-2 border-b border-slate-200 bg-slate-50 text-xs font-semibold">Checklist Tiêu chí 1.1 – 9.1</div>
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <tr><th className="px-3 py-2 text-left">Mã</th><th className="px-3 py-2 text-left">Nhóm</th><th className="px-3 py-2 text-left">Tiêu chí</th><th className="px-3 py-2 text-left">Phương pháp</th><th className="px-3 py-2 text-left">Ngưỡng đạt</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {criteria.map((c) => (
                  <tr key={String(c.id)}>
                    <td className="px-3 py-2 font-mono font-semibold">{String(c.code)}</td>
                    <td className="px-3 py-2">{String(c.group_name)}</td>
                    <td className="px-3 py-2 font-medium">{String(c.name)}</td>
                    <td className="px-3 py-2">{String(c.method)}</td>
                    <td className="px-3 py-2 font-mono text-emerald-700">{String(c.pass_threshold)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-white border border-slate-200 rounded-md p-3 text-xs">
              <div className="font-semibold mb-2">Lịch sử Version (Phiếu QC cũ giữ nguyên version tại thời điểm kiểm)</div>
              <div className="space-y-1.5">
                {versions.map((v) => (
                  <div key={String(v.id)} className="flex items-center justify-between p-2 rounded border border-slate-100">
                    <span className="font-mono font-semibold">{String(v.version)}</span>
                    <StatusBadge value={String(v.status)} />
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-md p-3 text-xs">
              <div className="font-semibold mb-2">Sản phẩm áp dụng ({products.length})</div>
              <div className="space-y-1">
                {products.map((p) => (
                  <div key={String(p.id)} className="flex items-center justify-between py-1 border-b border-slate-100">
                    <Link href={`/master/products/${p.id}`} className="text-blue-700 hover:underline font-mono">{String(p.plu)}</Link>
                    <span>{String(p.name)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

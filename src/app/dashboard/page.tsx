"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CheckCircle2,
  ClipboardCheck,
  PackageCheck,
  RefreshCw,
  ShoppingCart,
  Truck,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/layout/AppShell";
import { useErp } from "@/context/ErpContext";
import { StatusBadge } from "@/components/erp/StatusBadge";
import { formatMoney, formatNumber } from "@/lib/excel";

interface DashboardData {
  kpis: {
    poIncoming: number;
    rcvPending: number;
    qcQueue: number;
    qcPassRate: number;
    quarantineQty: number;
    pickingToday: number;
    materialAtPartner: number;
  };
  poByStatus: Array<{ status: string; label: string; count: number; qty: number; amount: number }>;
  inventoryByZone: Array<{
    temp_zone: string;
    available_qty: number;
    reserved_qty: number;
    quarantine_qty: number;
    lot_count: number;
  }>;
  warehouseUsage: Array<{
    id: string;
    code: string;
    name: string;
    capacity_pallet: number;
    used_pallet: number;
    occupancy_rate: number;
    on_hand_qty: number;
    qc_pending: number;
  }>;
  pickByStatus: Array<{ status: string; label: string; count: number; total_qty: number; picked_qty: number }>;
  recentPos: Array<Record<string, unknown>>;
  pendingQcs: Array<Record<string, unknown>>;
  activePicks: Array<Record<string, unknown>>;
  defectPareto: Array<{ code: string; count: number; qty: number }>;
  supplierQuality: Array<{
    id: string;
    code: string;
    name: string;
    quality_score: number;
    on_time_rate: number;
    qc_count: number;
    accepted_qty: number;
    rejected_qty: number;
  }>;
  categoryDefects: Array<{ category: string; inspections: number; rejected_qty: number }>;
  qcTrend: Array<{ period: string; passRate: number; failRate: number; total: number }>;
}

const PIE_COLORS = ["#0f172a", "#2563eb", "#059669", "#d97706", "#dc2626", "#7c3aed"];

export default function DashboardPage() {
  const { activeWarehouseId, user } = useErp();
  const [tab, setTab] = useState<"ops" | "quality">("ops");
  const [periodFilter, setPeriodFilter] = useState<"day" | "week" | "month" | "year">("week");
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/dashboard?warehouseId=${encodeURIComponent(activeWarehouseId)}&userId=${encodeURIComponent(user?.id || "")}&period=${periodFilter}`
      );
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [activeWarehouseId, user?.id, periodFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <AppShell
      breadcrumbSection="Tổng quan"
      breadcrumbPage={tab === "ops" ? "Dashboard Vận hành" : "Dashboard Chất lượng QA/QC"}
      subTabs={[
        { key: "ops", label: "Dashboard Vận hành" },
        { key: "quality", label: "Dashboard Chất lượng" },
      ]}
      activeSubTab={tab}
      onSelectSubTab={(k) => setTab(k as "ops" | "quality")}
      topActions={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={loadData}
            className="h-7 px-2.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-xs text-slate-700 inline-flex items-center gap-1"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} strokeWidth={1.5} />
            Làm mới
          </button>
          <Link
            href="/orders/new"
            className="h-7 px-3 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium inline-flex items-center gap-1"
          >
            + Tạo PO mới
          </Link>
        </div>
      }
    >
      {tab === "ops" ? (
        <div className="space-y-3">
          {/* Compact Operational KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {[
              { label: "PO sắp giao", val: data?.kpis.poIncoming ?? 0, icon: ShoppingCart, href: "/orders", tone: "text-slate-950" },
              { label: "Xe chờ nhận", val: data?.kpis.rcvPending ?? 0, icon: Truck, href: "/receiving", tone: "text-blue-700" },
              { label: "Hàng chờ QC", val: data?.kpis.qcQueue ?? 0, icon: ClipboardCheck, href: "/qc", tone: "text-amber-700" },
              { label: "Tỷ lệ QC đạt", val: `${data?.kpis.qcPassRate ?? 100}%`, icon: CheckCircle2, href: "/qc", tone: "text-emerald-700" },
              { label: "Tồn Quarantine", val: formatNumber(data?.kpis.quarantineQty ?? 0), icon: AlertTriangle, href: "/inventory", tone: "text-red-700" },
              { label: "Picking hôm nay", val: data?.kpis.pickingToday ?? 0, icon: PackageCheck, href: "/picking", tone: "text-indigo-700" },
              { label: "Vật tư ngoài kho", val: formatNumber(data?.kpis.materialAtPartner ?? 0), icon: Boxes, href: "/inventory?tab=materials", tone: "text-slate-800" },
            ].map((kpi, idx) => {
              const Icon = kpi.icon;
              return (
                <Link
                  key={idx}
                  href={kpi.href}
                  className="bg-white border border-slate-300 rounded-md p-3 hover:border-slate-900 transition-colors shadow-xs"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                    <span className="truncate">{kpi.label}</span>
                    <Icon className="w-4 h-4 text-slate-500 shrink-0" strokeWidth={1.75} />
                  </div>
                  <div className={`text-xl font-bold mt-1 tabular-nums ${kpi.tone}`}>{kpi.val}</div>
                </Link>
              );
            })}
          </div>

          {/* Operational Charts Grid (Row 1) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* Chart 1: PO Pipeline Status */}
            <div className="bg-white border border-slate-300 rounded-md p-3.5 shadow-xs min-w-0">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h3 className="text-[13px] font-bold text-slate-900">Biểu đồ Trạng thái Đơn đặt hàng (PO)</h3>
                  <p className="text-[11px] text-slate-500">Số lượng đơn hàng và tổng sản lượng đặt theo từng trạng thái</p>
                </div>
                <Link href="/orders" className="text-xs font-semibold text-blue-700 hover:underline">
                  Chi tiết PO
                </Link>
              </div>
              <div className="w-full h-[250px] min-w-0">
                {(data?.poByStatus || []).length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">Chưa có dữ liệu đơn hàng.</div>
                ) : (
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={data?.poByStatus || []} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#334155" }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#334155" }} />
                      <Tooltip
                        contentStyle={{ fontSize: "12px", borderRadius: "6px", borderColor: "#cbd5e1" }}
                        formatter={(val, name) => [
                          name === "Số lượng PO" ? `${val} đơn` : formatNumber(Number(val)),
                          String(name),
                        ]}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar dataKey="count" name="Số lượng PO" fill="#0f172a" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Chart 2: Inventory Stock by Temperature Zone & QC Status */}
            <div className="bg-white border border-slate-300 rounded-md p-3.5 shadow-xs min-w-0">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h3 className="text-[13px] font-bold text-slate-900">Phân bổ Tồn kho theo Khu vực Nhiệt độ</h3>
                  <p className="text-[11px] text-slate-500">So sánh tồn khả dụng, đã giữ chỗ Picking và hàng cách ly Quarantine</p>
                </div>
                <Link href="/inventory" className="text-xs font-semibold text-blue-700 hover:underline">
                  Xem Tồn kho
                </Link>
              </div>
              <div className="w-full h-[250px] min-w-0">
                {(data?.inventoryByZone || []).length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">Chưa có dữ liệu tồn kho.</div>
                ) : (
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={data?.inventoryByZone || []} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="temp_zone" tick={{ fontSize: 11, fill: "#334155" }} />
                      <YAxis tick={{ fontSize: 11, fill: "#334155" }} />
                      <Tooltip
                        contentStyle={{ fontSize: "12px", borderRadius: "6px", borderColor: "#cbd5e1" }}
                        formatter={(val, name) => [formatNumber(Number(val)), String(name)]}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar dataKey="available_qty" name="Khả dụng" stackId="a" fill="#059669" />
                      <Bar dataKey="reserved_qty" name="Đã giữ chỗ" stackId="a" fill="#2563eb" />
                      <Bar dataKey="quarantine_qty" name="Cách ly (Quarantine)" stackId="a" fill="#dc2626" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>

          {/* Operational Charts Grid (Row 2) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* Chart 3: Warehouse Pallet Capacity vs Used */}
            <div className="bg-white border border-slate-300 rounded-md p-3.5 shadow-xs min-w-0">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h3 className="text-[13px] font-bold text-slate-900">Công suất Pallet &amp; Mức sử dụng theo Kho</h3>
                  <p className="text-[11px] text-slate-500">So sánh sức chứa thiết kế và số pallet đang lưu trữ thực tế</p>
                </div>
                <Link href="/warehouses" className="text-xs font-semibold text-blue-700 hover:underline">
                  Quản trị Kho
                </Link>
              </div>
              <div className="w-full h-[250px] min-w-0">
                {(data?.warehouseUsage || []).length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">Chưa có dữ liệu vị trí kho.</div>
                ) : (
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={data?.warehouseUsage || []} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="code" tick={{ fontSize: 11, fill: "#334155" }} />
                      <YAxis tick={{ fontSize: 11, fill: "#334155" }} />
                      <Tooltip
                        contentStyle={{ fontSize: "12px", borderRadius: "6px", borderColor: "#cbd5e1" }}
                        formatter={(val, name) => [`${formatNumber(Number(val))} pallet`, String(name)]}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar dataKey="capacity_pallet" name="Tổng sức chứa (Pallet)" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="used_pallet" name="Đang sử dụng (Pallet)" fill="#2563eb" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Chart 4: Picking Orders Distribution Donut */}
            <div className="bg-white border border-slate-300 rounded-md p-3.5 shadow-xs min-w-0">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h3 className="text-[13px] font-bold text-slate-900">Cơ cấu Lệnh Chia hàng &amp; Xuất kho (Picking)</h3>
                  <p className="text-[11px] text-slate-500">Tỷ trọng phiếu Picking theo trạng thái xử lý</p>
                </div>
                <Link href="/picking" className="text-xs font-semibold text-blue-700 hover:underline">
                  Mở Picking
                </Link>
              </div>
              <div className="w-full h-[250px] min-w-0">
                {(data?.pickByStatus || []).length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">Chưa có lệnh Picking.</div>
                ) : (
                  <ResponsiveContainer width="100%" height={250}>
                    <PieChart>
                      <Pie
                        data={data?.pickByStatus || []}
                        dataKey="count"
                        nameKey="label"
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={88}
                        paddingAngle={3}
                        label={({ name, value }) => `${name}: ${value}`}
                      >
                        {(data?.pickByStatus || []).map((entry, index) => (
                          <Cell key={entry.status} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ fontSize: "12px", borderRadius: "6px", borderColor: "#cbd5e1" }}
                        formatter={(val) => [`${val} phiếu`, "Số lệnh"]}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>

          {/* Operational Queues in High-Density Tables */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* Queue 1: Pending QC */}
            <div className="bg-white border border-slate-300 rounded-md overflow-hidden flex flex-col shadow-xs">
              <div className="px-3.5 py-2.5 border-b border-slate-200 bg-slate-100 flex items-center justify-between">
                <span className="text-[13px] font-bold text-slate-900">Hàng chờ kiểm QA/QC ưu tiên</span>
                <Link href="/qc" className="text-xs font-semibold text-blue-700 hover:underline inline-flex items-center gap-0.5">
                  Xem toàn bộ <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[13px] border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                    <tr>
                      <th className="px-3 py-2 text-left">Mã QC</th>
                      <th className="px-3 py-2 text-left">PLU / Sản phẩm</th>
                      <th className="px-3 py-2 text-left">Lot</th>
                      <th className="px-3 py-2 text-right">SL kiểm</th>
                      <th className="px-3 py-2 text-left">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {(data?.pendingQcs || []).length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                          Không có lô hàng chờ QC.
                        </td>
                      </tr>
                    ) : (
                      (data?.pendingQcs || []).map((q) => (
                        <tr key={String(q.id)} className="hover:bg-slate-50">
                          <td className="px-3 py-2 font-mono font-semibold whitespace-nowrap">
                            <Link href={`/qc/${q.id}`} className="text-blue-700 hover:underline">
                              {String(q.qc_number)}
                            </Link>
                          </td>
                          <td className="px-3 py-2 max-w-[200px] truncate whitespace-nowrap text-slate-900 font-medium">
                            <span className="font-mono text-slate-600 mr-1">{String(q.plu)}</span>
                            {String(q.product_name)}
                          </td>
                          <td className="px-3 py-2 font-mono text-xs text-slate-700 whitespace-nowrap">{String(q.lot_code)}</td>
                          <td className="px-3 py-2 text-right font-semibold tabular-nums whitespace-nowrap">{formatNumber(Number(q.inspected_qty))}</td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <StatusBadge value={String(q.status)} />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Queue 2: Picking Orders */}
            <div className="bg-white border border-slate-300 rounded-md overflow-hidden flex flex-col shadow-xs">
              <div className="px-3.5 py-2.5 border-b border-slate-200 bg-slate-100 flex items-center justify-between">
                <span className="text-[13px] font-bold text-slate-900">Lệnh chia hàng FEFO &amp; Xuất kho hôm nay</span>
                <Link href="/picking" className="text-xs font-semibold text-blue-700 hover:underline inline-flex items-center gap-0.5">
                  Quản lý Picking <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[13px] border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                    <tr>
                      <th className="px-3 py-2 text-left">Mã Picking</th>
                      <th className="px-3 py-2 text-left">Điểm nhận / Store</th>
                      <th className="px-3 py-2 text-right">Đã lấy / Tổng</th>
                      <th className="px-3 py-2 text-left">Nhân viên</th>
                      <th className="px-3 py-2 text-left">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {(data?.activePicks || []).map((p) => (
                      <tr key={String(p.id)} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono font-semibold whitespace-nowrap">
                          <Link href={`/picking/${p.id}`} className="text-blue-700 hover:underline">
                            {String(p.pick_number)}
                          </Link>
                        </td>
                        <td className="px-3 py-2 max-w-[180px] truncate whitespace-nowrap font-medium text-slate-900">{String(p.store_name)}</td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums whitespace-nowrap">
                          {Number(p.picked_qty)}/{Number(p.total_qty)}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap text-slate-700">{String(p.picker_name)}</td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <StatusBadge value={String(p.status)} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Queue 3: Recent Purchase Orders */}
          <div className="bg-white border border-slate-300 rounded-md overflow-hidden shadow-xs">
            <div className="px-3.5 py-2.5 border-b border-slate-200 bg-slate-100 flex items-center justify-between">
              <span className="text-[13px] font-bold text-slate-900">Đơn đặt hàng (PO) &amp; Tiến độ giao nhận</span>
              <Link href="/orders" className="text-xs font-semibold text-blue-700 hover:underline inline-flex items-center gap-0.5">
                Danh sách PO <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[13px] border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                  <tr>
                    <th className="px-3 py-2 text-left">Số PO</th>
                    <th className="px-3 py-2 text-left">Kho đích</th>
                    <th className="px-3 py-2 text-left">Nhà cung cấp</th>
                    <th className="px-3 py-2 text-left">Ngày giao DK</th>
                    <th className="px-3 py-2 text-right">Đặt</th>
                    <th className="px-3 py-2 text-right">NCC XN</th>
                    <th className="px-3 py-2 text-right">Đã nhận</th>
                    <th className="px-3 py-2 text-right">QC Đạt</th>
                    <th className="px-3 py-2 text-right">Giá trị</th>
                    <th className="px-3 py-2 text-left">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {(data?.recentPos || []).map((po) => (
                    <tr key={String(po.id)} className="hover:bg-slate-50">
                      <td className="px-3 py-2 font-mono font-semibold whitespace-nowrap">
                        <Link href={`/orders/${po.id}`} className="text-blue-700 hover:underline">
                          {String(po.po_number)}
                        </Link>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-slate-700">{String(po.warehouse_name)}</td>
                      <td className="px-3 py-2 max-w-[220px] truncate whitespace-nowrap font-medium text-slate-900">{String(po.supplier_name)}</td>
                      <td className="px-3 py-2 whitespace-nowrap tabular-nums text-slate-700">{String(po.expected_date)}</td>
                      <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{formatNumber(Number(po.total_ordered_qty))}</td>
                      <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap text-blue-700 font-medium">{formatNumber(Number(po.total_confirmed_qty))}</td>
                      <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{formatNumber(Number(po.total_received_qty))}</td>
                      <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap font-bold text-emerald-700">
                        {formatNumber(Number(po.total_qc_passed_qty))}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap font-semibold text-slate-900">{formatMoney(Number(po.total_amount))}</td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <StatusBadge value={String(po.status)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* Quality Dashboard with Recharts */
        <div className="space-y-3">
          <div className="flex items-center justify-between bg-white border border-slate-300 rounded-md px-3.5 py-2.5 shadow-xs">
            <div className="text-[13px] font-bold text-slate-900">Phân tích Chất lượng Hàng nhập &amp; Pareto Lỗi</div>
            <div className="inline-flex rounded border border-slate-300 overflow-hidden">
              {(
                [
                  { k: "day", l: "Ngày" },
                  { k: "week", l: "Tuần" },
                  { k: "month", l: "Tháng" },
                  { k: "year", l: "Năm" },
                ] as const
              ).map((p) => (
                <button
                  key={p.k}
                  type="button"
                  onClick={() => setPeriodFilter(p.k)}
                  className={`px-3 py-1 text-xs ${
                    periodFilter === p.k ? "bg-slate-950 text-white font-semibold" : "bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {p.l}
                </button>
              ))}
            </div>
          </div>

          {/* Quality Charts Row 1 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* Pass/Fail Trend Composed Chart */}
            <div className="bg-white border border-slate-300 rounded-md p-3.5 shadow-xs min-w-0">
              <div className="text-[13px] font-bold text-slate-900 mb-0.5">
                Xu hướng Tỷ lệ QC Đạt / Không đạt theo{" "}
                {periodFilter === "day" ? "Khung giờ hôm nay" : periodFilter === "week" ? "7 ngày gần nhất" : periodFilter === "month" ? "Tuần trong tháng" : "Các tháng trong năm"}
              </div>
              <p className="text-[11px] text-slate-500 mb-2">Tỷ lệ % đạt chuẩn kết hợp sản lượng số lô đã kiểm tra</p>
              <div className="w-full h-[260px] min-w-0">
                <ResponsiveContainer width="100%" height={260}>
                  <ComposedChart data={data?.qcTrend || []} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="period" tick={{ fontSize: 11, fill: "#334155" }} />
                    <YAxis yAxisId="left" domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: "#334155" }} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: "#334155" }} />
                    <Tooltip contentStyle={{ fontSize: "12px", borderRadius: "6px", borderColor: "#cbd5e1" }} />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar yAxisId="left" dataKey="passRate" name="Đạt (%)" stackId="rate" fill="#059669" />
                    <Bar yAxisId="left" dataKey="failRate" name="Không đạt (%)" stackId="rate" fill="#dc2626" radius={[4, 4, 0, 0]} />
                    <Line yAxisId="right" type="monotone" dataKey="total" name="Tổng số lô" stroke="#0f172a" strokeWidth={2} dot={{ r: 3 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Pareto Defect Chart */}
            <div className="bg-white border border-slate-300 rounded-md p-3.5 shadow-xs min-w-0">
              <div className="text-[13px] font-bold text-slate-900 mb-0.5">Pareto Mã lỗi phát hiện (Cao → Thấp)</div>
              <p className="text-[11px] text-slate-500 mb-2">Số đơn vị hàng không đạt theo từng mã lỗi QA/QC</p>
              <div className="w-full h-[260px] min-w-0">
                {(data?.defectPareto || []).length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">Chưa có dữ liệu lỗi phát sinh.</div>
                ) : (
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={data?.defectPareto || []} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="code" tick={{ fontSize: 11, fill: "#334155" }} />
                      <YAxis tick={{ fontSize: 11, fill: "#334155" }} />
                      <Tooltip
                        contentStyle={{ fontSize: "12px", borderRadius: "6px", borderColor: "#cbd5e1" }}
                        formatter={(val, name) => [formatNumber(Number(val)), String(name)]}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar dataKey="qty" name="SL không đạt" fill="#dc2626" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="count" name="Số phiếu lỗi" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>

          {/* Quality Charts Row 2 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* Supplier Quality vs On-time Rate */}
            <div className="bg-white border border-slate-300 rounded-md p-3.5 shadow-xs min-w-0">
              <div className="text-[13px] font-bold text-slate-900 mb-0.5">So sánh Chất lượng &amp; Giao đúng hạn theo Nhà cung cấp</div>
              <p className="text-[11px] text-slate-500 mb-2">Chỉ số điểm QC (%) và tỷ lệ giao hàng đúng hẹn (%)</p>
              <div className="w-full h-[250px] min-w-0">
                {(data?.supplierQuality || []).length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">Chưa có dữ liệu NCC.</div>
                ) : (
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={data?.supplierQuality || []} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="code" tick={{ fontSize: 11, fill: "#334155" }} />
                      <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: "#334155" }} />
                      <Tooltip
                        contentStyle={{ fontSize: "12px", borderRadius: "6px", borderColor: "#cbd5e1" }}
                        formatter={(val, name) => [`${val}%`, String(name)]}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar dataKey="quality_score" name="Điểm QC (%)" fill="#0f172a" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="on_time_rate" name="Đúng hạn (%)" fill="#2563eb" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Category Defects Horizontal Bar Chart */}
            <div className="bg-white border border-slate-300 rounded-md p-3.5 shadow-xs min-w-0">
              <div className="text-[13px] font-bold text-slate-900 mb-0.5">Phân bổ Lỗi theo Nhóm hàng (Category)</div>
              <p className="text-[11px] text-slate-500 mb-2">Số lượng hàng bị từ chối/loại bỏ theo ngành hàng</p>
              <div className="w-full h-[250px] min-w-0">
                {(data?.categoryDefects || []).length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">Chưa có dữ liệu theo nhóm hàng.</div>
                ) : (
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart
                      layout="vertical"
                      data={data?.categoryDefects || []}
                      margin={{ top: 10, right: 20, left: 20, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis type="number" tick={{ fontSize: 11, fill: "#334155" }} />
                      <YAxis
                        type="category"
                        dataKey="category"
                        width={140}
                        tick={{ fontSize: 11, fill: "#334155" }}
                      />
                      <Tooltip
                        contentStyle={{ fontSize: "12px", borderRadius: "6px", borderColor: "#cbd5e1" }}
                        formatter={(val, name) => [formatNumber(Number(val)), String(name)]}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar dataKey="rejected_qty" name="SL Không đạt" fill="#dc2626" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* Weakest Suppliers Table */}
            <div className="bg-white border border-slate-300 rounded-md overflow-hidden shadow-xs">
              <div className="px-3.5 py-2.5 border-b border-slate-200 bg-slate-100 text-[13px] font-bold text-slate-900">
                Xếp hạng Nhà cung cấp (Thấp → Cao theo điểm chất lượng)
              </div>
              <table className="w-full text-[13px] border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                  <tr>
                    <th className="px-3 py-2 text-left">Mã NCC</th>
                    <th className="px-3 py-2 text-left">Nhà cung cấp</th>
                    <th className="px-3 py-2 text-right">Điểm QC</th>
                    <th className="px-3 py-2 text-right">Đúng hạn</th>
                    <th className="px-3 py-2 text-right">SL Lỗi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {(data?.supplierQuality || []).map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2 font-mono font-semibold">
                        <Link href={`/master/suppliers/${s.id}`} className="text-blue-700 hover:underline">
                          {s.code}
                        </Link>
                      </td>
                      <td className="px-3 py-2 truncate max-w-[180px] text-slate-900">{s.name}</td>
                      <td className={`px-3 py-2 text-right font-bold tabular-nums ${s.quality_score < 90 ? "text-red-600" : "text-emerald-700"}`}>
                        {s.quality_score}%
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-slate-700">{s.on_time_rate}%</td>
                      <td className="px-3 py-2 text-right tabular-nums font-semibold text-red-600">{formatNumber(s.rejected_qty)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Category Defects Table */}
            <div className="bg-white border border-slate-300 rounded-md overflow-hidden shadow-xs">
              <div className="px-3.5 py-2.5 border-b border-slate-200 bg-slate-100 text-[13px] font-bold text-slate-900">
                Nhóm hàng có tỷ lệ lỗi cao
              </div>
              <table className="w-full text-[13px] border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                  <tr>
                    <th className="px-3 py-2 text-left">Nhóm hàng (Category)</th>
                    <th className="px-3 py-2 text-right">Số lần kiểm</th>
                    <th className="px-3 py-2 text-right">SL Không đạt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {(data?.categoryDefects || []).map((c, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="px-3 py-2 truncate max-w-[260px] text-slate-900 font-medium">{c.category}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-slate-700">{c.inspections}</td>
                      <td className="px-3 py-2 text-right tabular-nums font-bold text-red-600">
                        {formatNumber(c.rejected_qty)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

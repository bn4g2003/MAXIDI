"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  Boxes,
  Building2,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Database,
  Gauge,
  Home,
  LogOut,
  PackageCheck,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShoppingCart,
  Store,
  Truck,
  Warehouse as WarehouseIcon,
} from "lucide-react";
import { useErp } from "@/context/ErpContext";
import { Modal } from "@/components/erp/Modal";

interface NavGroup {
  group: string;
  items: Array<{
    href: string;
    label: string;
    moduleKey: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    group: "TỔNG QUAN",
    items: [
      { href: "/", label: "Tổng quan", moduleKey: "dashboard", icon: Home },
      { href: "/dashboard", label: "Dashboard", moduleKey: "dashboard", icon: Gauge },
    ],
  },
  {
    group: "ĐẶT HÀNG & NCC",
    items: [
      { href: "/orders", label: "Đặt hàng (PO)", moduleKey: "ordering", icon: ShoppingCart },
      { href: "/supplier-portal", label: "Cổng Nhà cung cấp", moduleKey: "supplier", icon: Store },
    ],
  },
  {
    group: "NHẬN HÀNG & QA/QC",
    items: [
      { href: "/receiving", label: "Nhận hàng tại kho", moduleKey: "receiving", icon: Truck },
      { href: "/qc", label: "Kiểm tra QA/QC", moduleKey: "qc", icon: ClipboardCheck },
    ],
  },
  {
    group: "KHO & XUẤT HÀNG",
    items: [
      { href: "/warehouses", label: "Kho & Vị trí", moduleKey: "warehouses", icon: WarehouseIcon },
      { href: "/inventory", label: "Tồn kho & Putaway", moduleKey: "inventory", icon: Boxes },
      { href: "/picking", label: "Chia hàng & Kiểm kê", moduleKey: "picking", icon: PackageCheck },
    ],
  },
  {
    group: "DỮ LIỆU & BÁO CÁO",
    items: [
      { href: "/reports", label: "Báo cáo & Xuất file", moduleKey: "reports", icon: BarChart3 },
      { href: "/master", label: "Dữ liệu nền", moduleKey: "master", icon: Database },
    ],
  },
  {
    group: "HỆ THỐNG",
    items: [{ href: "/admin", label: "Quản trị hệ thống", moduleKey: "admin", icon: Settings }],
  },
];

export interface SubTabItem {
  key: string;
  label: string;
}

export function AppShell({
  breadcrumbSection,
  breadcrumbPage,
  savedViews,
  activeView,
  onSelectView,
  topActions,
  subTabs,
  activeSubTab,
  onSelectSubTab,
  children,
}: {
  breadcrumbSection: string;
  breadcrumbPage: string;
  savedViews?: Array<{ key: string; label: string }>;
  activeView?: string;
  onSelectView?: (key: string) => void;
  topActions?: React.ReactNode;
  subTabs?: SubTabItem[];
  activeSubTab?: string;
  onSelectSubTab?: (key: string) => void;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    activeWarehouseId,
    setActiveWarehouseId,
    warehouses,
    allowedWarehouses,
    canSelectAllWarehouses,
    notifications,
    unreadCount,
    markNotificationRead,
    sidebarCollapsed,
    setSidebarCollapsed,
    warehousePickerOpen,
    setWarehousePickerOpen,
    logoutUser,
    can,
  } = useErp();

  const [viewMenuOpen, setViewMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const activeWhObj = warehouses.find((w) => w.id === activeWarehouseId);
  const activeWhLabel =
    activeWarehouseId === "ALL"
      ? `Tất cả kho (${allowedWarehouses.length || warehouses.length})`
      : activeWhObj
      ? `${activeWhObj.code} — ${activeWhObj.name}`
      : activeWarehouseId;

  const isActiveHref = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-slate-100 text-slate-900">
      {/* 4.1 Collapsible Sidebar */}
      <aside
        className={`${
          sidebarCollapsed ? "w-16" : "w-64"
        } shrink-0 bg-white border-r border-slate-300 flex flex-col transition-all duration-150 select-none no-print`}
      >
        {/* Brand */}
        <div className="h-13 px-3.5 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-md bg-slate-950 text-white flex items-center justify-center font-bold text-sm shrink-0">
              M
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <div className="text-sm font-bold tracking-tight text-slate-950 truncate">MAXIDI ERP</div>
                <div className="text-[11px] font-medium text-slate-500 truncate">WMS &amp; QA/QC Multi-Kho</div>
              </div>
            )}
          </Link>
        </div>

        {/* Nav Groups */}
        <nav className="flex-1 overflow-y-auto py-2.5 px-2.5 space-y-3.5">
          {NAV_GROUPS.map((grp) => {
            const visibleItems = grp.items.filter((it) => it.href === "/" || can(it.moduleKey, "view"));
            if (visibleItems.length === 0) return null;
            return (
              <div key={grp.group}>
                {!sidebarCollapsed && (
                  <div className="px-2.5 mb-1.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                    {grp.group}
                  </div>
                )}
                <div className="space-y-0.5">
                  {visibleItems.map((it) => {
                    const Icon = it.icon;
                    const active = isActiveHref(it.href);
                    return (
                      <Link
                        key={it.href}
                        href={it.href}
                        title={sidebarCollapsed ? it.label : undefined}
                        className={`flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] transition-colors ${
                          active
                            ? "bg-slate-900 text-white font-semibold shadow-xs"
                            : "text-slate-700 font-medium hover:bg-slate-100 hover:text-slate-950"
                        } ${sidebarCollapsed ? "justify-center" : ""}`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${active ? "text-white" : "text-slate-600"}`}
                          strokeWidth={1.75}
                        />
                        {!sidebarCollapsed && <span className="truncate">{it.label}</span>}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Bottom User + Collapse */}
        <div className="border-t border-slate-200 p-2.5 space-y-2 shrink-0 bg-slate-50">
          {user && !sidebarCollapsed && (
            <div
              onClick={() => router.push("/admin?tab=profile")}
              className="flex items-center gap-2.5 px-2 py-1.5 rounded-md hover:bg-slate-200/70 cursor-pointer"
              title="Hồ sơ cá nhân"
            >
              <div className="w-8 h-8 rounded-full bg-slate-900 text-white text-xs font-bold flex items-center justify-center shrink-0">
                {user.full_name.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-semibold text-slate-950 truncate">{user.full_name}</div>
                <div className="text-xs font-medium text-slate-600 truncate">{user.role_name}</div>
              </div>
            </div>
          )}

          <div className={`flex items-center ${sidebarCollapsed ? "flex-col gap-1" : "justify-between"} px-1`}>
            <button
              type="button"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="h-7 px-2 rounded text-xs font-medium text-slate-700 hover:bg-slate-200/70 inline-flex items-center gap-1.5"
              title={sidebarCollapsed ? "Mở rộng menu" : "Thu gọn menu"}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" strokeWidth={1.75} />
              ) : (
                <>
                  <PanelLeftClose className="w-4 h-4" strokeWidth={1.75} />
                  <span>Thu gọn</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                logoutUser();
                router.push("/login");
              }}
              className="h-7 px-2 rounded text-xs font-medium text-red-700 hover:bg-red-100/70 inline-flex items-center gap-1"
              title="Đăng xuất / Đổi tài khoản Demo"
            >
              <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
              {!sidebarCollapsed && <span>Đăng xuất</span>}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* 4.2 Slim Top Bar */}
        <header className="h-13 px-4 bg-white border-b border-slate-300 flex items-center justify-between gap-3 shrink-0 no-print">
          {/* Left: Slim Breadcrumb with optional Saved View Dropdown */}
          <div className="flex items-center gap-1.5 min-w-0 text-[13px]">
            <span className="text-slate-500 font-medium truncate">{breadcrumbSection}</span>
            <span className="text-slate-400">/</span>
            <div className="relative">
              <button
                type="button"
                onClick={() => savedViews && setViewMenuOpen((v) => !v)}
                className={`font-bold text-slate-950 inline-flex items-center gap-1 px-1.5 py-1 rounded ${
                  savedViews ? "hover:bg-slate-100 cursor-pointer" : "cursor-default"
                }`}
              >
                <span className="truncate">{breadcrumbPage}</span>
                {savedViews && <ChevronDown className="w-4 h-4 text-slate-500" strokeWidth={1.75} />}
              </button>

              {viewMenuOpen && savedViews && (
                <div className="absolute left-0 top-9 z-50 w-60 bg-white border border-slate-300 rounded-md shadow-xl p-1">
                  <div className="px-2.5 py-1 text-[11px] font-bold uppercase text-slate-500">
                    Chế độ xem nhanh
                  </div>
                  {savedViews.map((sv) => (
                    <button
                      key={sv.key}
                      type="button"
                      onClick={() => {
                        onSelectView?.(sv.key);
                        setViewMenuOpen(false);
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded text-[13px] flex items-center justify-between ${
                        activeView === sv.key
                          ? "bg-slate-100 font-semibold text-slate-950"
                          : "text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span>{sv.label}</span>
                      {activeView === sv.key && <CheckCircle2 className="w-4 h-4 text-slate-900" strokeWidth={1.75} />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Warehouse Selector + Notifications + Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setWarehousePickerOpen(true)}
              className="h-8 px-3 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[13px] text-slate-800 inline-flex items-center gap-1.5"
              title="Chuyển kho làm việc (Multi-Warehouse)"
            >
              <WarehouseIcon className="w-4 h-4 text-slate-600" strokeWidth={1.75} />
              <span className="font-semibold">{activeWhLabel}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500" strokeWidth={1.75} />
            </button>

            <Link
              href="/login"
              className="h-8 px-3 rounded border border-slate-300 bg-white hover:bg-slate-50 text-[13px] font-medium text-slate-800 inline-flex items-center gap-1"
              title="Màn hình Đăng nhập / Đổi vai trò Demo"
            >
              <span>{user?.role_name || "Đăng nhập"}</span>
            </Link>

            {/* Notifications Bell (#9) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="h-8 w-8 rounded border border-slate-300 bg-white hover:bg-slate-50 inline-flex items-center justify-center relative text-slate-700"
                title="Thông báo vận hành"
              >
                <Bell className="w-4 h-4" strokeWidth={1.75} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 h-4 min-w-4 px-1 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-10 z-50 w-84 bg-white border border-slate-300 rounded-md shadow-2xl overflow-hidden">
                  <div className="px-3.5 py-2.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                    <span className="text-[13px] font-bold text-slate-900">Thông báo ({unreadCount} mới)</span>
                    <button
                      type="button"
                      onClick={() => markNotificationRead("ALL")}
                      className="text-xs font-medium text-blue-700 hover:underline"
                    >
                      Đánh dấu đã đọc hết
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-200">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        onClick={() => {
                          markNotificationRead(n.id);
                          setNotifOpen(false);
                          router.push(n.module_link || "/");
                        }}
                        className={`px-3.5 py-2.5 cursor-pointer hover:bg-slate-50 ${
                          n.is_read === 0 ? "bg-blue-50/50" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold text-slate-900 truncate">{n.title}</span>
                          <span
                            className={`text-[11px] px-1.5 py-0.5 rounded font-semibold ${
                              n.severity === "URGENT"
                                ? "bg-red-100 text-red-800"
                                : n.severity === "WARNING"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {n.severity}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 mt-0.5 line-clamp-2">{n.message}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {topActions}
          </div>
        </header>

        {/* 5.4 Sub-Tabs Bar */}
        {subTabs && subTabs.length > 0 && (
          <div className="px-4 bg-white border-b border-slate-300 flex items-center gap-1 overflow-x-auto shrink-0 no-print">
            {subTabs.map((tab) => {
              const active = activeSubTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => onSelectSubTab?.(tab.key)}
                  className={`px-3.5 py-2.5 text-[13px] whitespace-nowrap border-b-2 transition-colors inline-flex items-center gap-1.5 ${
                    active
                      ? "border-slate-950 text-slate-950 font-bold"
                      : "border-transparent text-slate-600 font-medium hover:text-slate-950 hover:border-slate-300"
                  }`}
                >
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Workspace Content */}
        <main className="flex-1 min-h-0 flex flex-col p-3 overflow-auto">{children}</main>
      </div>

      {/* Screen #2: Warehouse Picker Modal */}
      <Modal
        open={warehousePickerOpen}
        onClose={() => setWarehousePickerOpen(false)}
        title="Chọn kho làm việc (Multi-Warehouse Scope)"
        subtitle="Mọi dữ liệu PO, Nhận hàng, QA/QC, Tồn kho và Báo cáo sẽ tự động lọc theo kho được chọn."
        maxWidth="max-w-lg"
      >
        <div className="space-y-2.5">
          {canSelectAllWarehouses && (
            <button
              type="button"
              onClick={() => {
                setActiveWarehouseId("ALL");
                setWarehousePickerOpen(false);
              }}
              className={`w-full text-left p-3.5 rounded-md border transition-colors flex items-center justify-between ${
                activeWarehouseId === "ALL"
                  ? "border-slate-950 bg-slate-100"
                  : "border-slate-300 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center gap-3">
                <Building2 className="w-5 h-5 text-slate-800" strokeWidth={1.75} />
                <div>
                  <div className="text-sm font-bold text-slate-950">Tất cả kho (Toàn hệ thống)</div>
                  <div className="text-xs text-slate-600">
                    Tổng hợp dữ liệu {allowedWarehouses.map((w) => w.code).join(", ")}
                  </div>
                </div>
              </div>
              {activeWarehouseId === "ALL" && <CheckCircle2 className="w-5 h-5 text-slate-950" strokeWidth={1.75} />}
            </button>
          )}

          {allowedWarehouses.map((wh) => (
            <button
              key={wh.id}
              type="button"
              onClick={() => {
                setActiveWarehouseId(wh.id);
                setWarehousePickerOpen(false);
              }}
              className={`w-full text-left p-3.5 rounded-md border transition-colors flex items-center justify-between ${
                activeWarehouseId === wh.id
                  ? "border-slate-950 bg-slate-100"
                  : "border-slate-300 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <WarehouseIcon className="w-5 h-5 text-slate-700 shrink-0" strokeWidth={1.75} />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-950 truncate flex items-center gap-2">
                    <span>{wh.code} — {wh.name}</span>
                    {wh.status === "LOCKED" && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-100 text-red-700 font-semibold">ĐÃ KHÓA</span>
                    )}
                  </div>
                  <div className="text-xs text-slate-600 truncate">
                    {wh.address} · Zones: {wh.temp_zone_summary}
                  </div>
                </div>
              </div>
              {activeWarehouseId === wh.id && <CheckCircle2 className="w-5 h-5 text-slate-950 shrink-0" strokeWidth={1.75} />}
            </button>
          ))}
        </div>
      </Modal>
    </div>
  );
}

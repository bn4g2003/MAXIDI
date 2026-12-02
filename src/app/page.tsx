"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BarChart3,
  Bookmark,
  Boxes,
  Building2,
  ClipboardCheck,
  Database,
  FilePlus2,
  Gauge,
  PackageCheck,
  Search,
  Settings,
  ShoppingCart,
  Store,
  Truck,
  Warehouse as WarehouseIcon,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useErp } from "@/context/ErpContext";

interface FeatureCardItem {
  id: string;
  category: "ops" | "data";
  title: string;
  description: string;
  href: string;
  moduleKey: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  iconStyle: string;
}

const FEATURE_CARDS: FeatureCardItem[] = [
  {
    id: "dashboard",
    category: "ops",
    title: "Dashboard",
    description: "Biểu đồ KPI vận hành đa kho, xu hướng QA/QC và Pareto lỗi.",
    href: "/dashboard",
    moduleKey: "dashboard",
    icon: Gauge,
    iconStyle: "bg-sky-50/70 border-sky-300 text-sky-600 group-hover:border-sky-500",
  },
  {
    id: "orders",
    category: "ops",
    title: "Đặt hàng (PO)",
    description: "Danh sách đơn mua hàng, lịch đặt định kỳ và import Excel.",
    href: "/orders",
    moduleKey: "ordering",
    icon: ShoppingCart,
    iconStyle: "bg-orange-50/70 border-orange-300 text-orange-600 group-hover:border-orange-500",
  },
  {
    id: "orders-new",
    category: "ops",
    title: "Tạo PO mới",
    description: "Lập đơn đặt hàng mới theo kho đích, nhà cung cấp và PLU.",
    href: "/orders/new",
    moduleKey: "ordering",
    icon: FilePlus2,
    iconStyle: "bg-amber-50/70 border-amber-300 text-amber-600 group-hover:border-amber-500",
  },
  {
    id: "supplier-portal",
    category: "ops",
    title: "Cổng Nhà cung cấp",
    description: "Xác nhận PO, tạo phiếu giao ASN và phản hồi trả hàng.",
    href: "/supplier-portal",
    moduleKey: "supplier",
    icon: Store,
    iconStyle: "bg-indigo-50/70 border-indigo-300 text-indigo-600 group-hover:border-indigo-500",
  },
  {
    id: "receiving",
    category: "ops",
    title: "Nhận hàng tại kho",
    description: "Lịch hẹn cổng xe, nhận barcode, chênh lệch và rổ/pallet.",
    href: "/receiving",
    moduleKey: "receiving",
    icon: Truck,
    iconStyle: "bg-blue-50/70 border-blue-300 text-blue-600 group-hover:border-blue-500",
  },
  {
    id: "qc",
    category: "ops",
    title: "Kiểm tra QA/QC",
    description: "Chấm tiêu chí chất lượng, QR phản hồi, CAPA và truy xuất.",
    href: "/qc",
    moduleKey: "qc",
    icon: ClipboardCheck,
    iconStyle: "bg-emerald-50/70 border-emerald-300 text-emerald-600 group-hover:border-emerald-500",
  },
  {
    id: "warehouses",
    category: "ops",
    title: "Kho & Vị trí",
    description: "Quản trị kho, khu vực nhiệt độ (Zone) và vị trí Bin/Pallet.",
    href: "/warehouses",
    moduleKey: "warehouses",
    icon: WarehouseIcon,
    iconStyle: "bg-cyan-50/70 border-cyan-300 text-cyan-700 group-hover:border-cyan-500",
  },
  {
    id: "inventory",
    category: "ops",
    title: "Tồn kho & Putaway",
    description: "Tồn kho Lot/HSD, hàng Quarantine, Putaway và điều chuyển.",
    href: "/inventory",
    moduleKey: "inventory",
    icon: Boxes,
    iconStyle: "bg-teal-50/70 border-teal-300 text-teal-600 group-hover:border-teal-500",
  },
  {
    id: "picking",
    category: "ops",
    title: "Chia hàng & Kiểm kê",
    description: "Chia hàng FEFO cho cửa hàng, xuất kho và kiểm kê định kỳ.",
    href: "/picking",
    moduleKey: "picking",
    icon: PackageCheck,
    iconStyle: "bg-violet-50/70 border-violet-300 text-violet-600 group-hover:border-violet-500",
  },
  {
    id: "reports",
    category: "data",
    title: "Báo cáo & Xuất file",
    description: "Báo cáo NCC, lấy mẫu, năng suất nhân viên và xuất Excel.",
    href: "/reports",
    moduleKey: "reports",
    icon: BarChart3,
    iconStyle: "bg-rose-50/70 border-rose-300 text-rose-600 group-hover:border-rose-500",
  },
  {
    id: "master",
    category: "data",
    title: "Dữ liệu nền",
    description: "Danh mục PLU/SKU, nhà cung cấp, cửa hàng và tiêu chuẩn QC.",
    href: "/master",
    moduleKey: "master",
    icon: Database,
    iconStyle: "bg-lime-50/70 border-lime-400 text-lime-700 group-hover:border-lime-600",
  },
  {
    id: "admin",
    category: "data",
    title: "Quản trị hệ thống",
    description: "Tài khoản, phạm vi nhiều kho, phân quyền RBAC và Audit Log.",
    href: "/admin",
    moduleKey: "admin",
    icon: Settings,
    iconStyle: "bg-slate-100 border-slate-400 text-slate-700 group-hover:border-slate-700",
  },
];

const DEFAULT_BOOKMARKS = ["dashboard", "orders", "receiving", "qc", "warehouses", "picking"];

export default function OverviewPage() {
  const { user, warehouses, allowedWarehouses, activeWarehouseId, setWarehousePickerOpen, can } = useErp();
  const [filterMode, setFilterMode] = useState<"features" | "bookmarked" | "all">("features");
  const [search, setSearch] = useState("");
  const [bookmarks, setBookmarks] = useState<string[]>(DEFAULT_BOOKMARKS);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("maxidi_overview_bookmarks");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setBookmarks(parsed.map(String));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleBookmark = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    setBookmarks((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        window.localStorage.setItem("maxidi_overview_bookmarks", JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const activeWhObj = warehouses.find((w) => w.id === activeWarehouseId);
  const currentWhLabel =
    activeWarehouseId === "ALL"
      ? `Tất cả kho (${allowedWarehouses.length || warehouses.length})`
      : activeWhObj
      ? `${activeWhObj.code} — ${activeWhObj.name}`
      : activeWarehouseId;

  const visibleCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return FEATURE_CARDS.filter((card) => {
      if (!can(card.moduleKey, "view")) return false;
      if (filterMode === "bookmarked" && !bookmarks.includes(card.id)) return false;
      if (!q) return true;
      return card.title.toLowerCase().includes(q) || card.description.toLowerCase().includes(q);
    });
  }, [can, filterMode, bookmarks, search]);

  return (
    <AppShell
      breadcrumbSection="Tổng quan"
      breadcrumbPage="Trung tâm Chức năng"
      topActions={
        <button
          type="button"
          onClick={() => setWarehousePickerOpen(true)}
          className="h-8 px-2.5 rounded border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <Building2 className="w-3.5 h-3.5 text-slate-600" strokeWidth={1.75} />
          {currentWhLabel}
        </button>
      }
    >
      <div className="space-y-4 py-1">
        {/* Top Segmented Tabs & Quick Search */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center p-1 rounded-lg bg-slate-200/70 border border-slate-300/80">
            {(
              [
                { key: "features", label: "Chức năng" },
                { key: "bookmarked", label: "Đánh dấu" },
                { key: "all", label: "Tất cả" },
              ] as const
            ).map((t) => {
              const active = filterMode === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setFilterMode(t.key)}
                  className={`px-3.5 py-1.5 rounded-md text-[13px] transition-all whitespace-nowrap ${
                    active
                      ? "bg-white text-blue-700 font-semibold shadow-xs"
                      : "text-slate-600 font-medium hover:text-slate-950"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            {user && (
              <span className="hidden md:inline text-xs text-slate-500 whitespace-nowrap">
                Xin chào, <strong className="text-slate-800">{user.full_name}</strong>
              </span>
            )}
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.75} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm nhanh tính năng..."
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Clean Centered Feature Launcher Cards Grid */}
        {visibleCards.length === 0 ? (
          <div className="bg-white border border-slate-300 rounded-2xl p-12 text-center text-sm text-slate-500">
            {filterMode === "bookmarked"
              ? "Chưa có tính năng nào được đánh dấu. Nhấn biểu tượng đánh dấu trên thẻ để ghim."
              : "Không tìm thấy tính năng phù hợp."}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {visibleCards.map((card) => {
              const Icon = card.icon;
              const isBookmarked = bookmarks.includes(card.id);
              return (
                <Link
                  key={card.id}
                  href={card.href}
                  className="group relative bg-white border border-slate-200 hover:border-blue-400 hover:shadow-md rounded-2xl p-6 flex flex-col items-center text-center transition-all duration-150"
                >
                  {/* Top-left Bookmark button */}
                  <button
                    type="button"
                    onClick={(e) => toggleBookmark(e, card.id)}
                    title={isBookmarked ? "Bỏ đánh dấu" : "Đánh dấu"}
                    className={`absolute top-3 left-3 w-7 h-7 rounded-full flex items-center justify-center transition-opacity ${
                      isBookmarked
                        ? "text-amber-500 opacity-100 bg-amber-50"
                        : "text-slate-400 opacity-0 group-hover:opacity-100 hover:bg-slate-100 hover:text-slate-600"
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5" strokeWidth={1.75} fill={isBookmarked ? "currentColor" : "none"} />
                  </button>

                  {/* Top-right Open arrow indicator on hover */}
                  <span className="absolute top-3 right-3 w-7 h-7 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </span>

                  {/* Outlined & Tinted Icon Box (border + icon color, NOT full solid fill) */}
                  <div
                    className={`w-13 h-13 rounded-2xl border-2 flex items-center justify-center mb-4 transition-colors ${card.iconStyle}`}
                  >
                    <Icon className="w-6 h-6" strokeWidth={1.9} />
                  </div>

                  {/* Title & Short Description */}
                  <h2 className="text-[15px] font-bold text-slate-950 leading-snug">{card.title}</h2>
                  <p className="mt-1.5 text-xs text-slate-500 leading-relaxed line-clamp-2">{card.description}</p>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}

"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Barcode, Edit3, Eye, GitBranch, Lock, Plus, Unlock } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { DataTable, type ColumnDef } from "@/components/erp/DataTable";
import { InitialAvatar, StatusBadge } from "@/components/erp/StatusBadge";
import { Modal } from "@/components/erp/Modal";
import { SlideOverDrawer } from "@/components/erp/SlideOverDrawer";
import { BarcodeSvg } from "@/components/erp/BarcodeQr";
import { useErp } from "@/context/ErpContext";
import { formatMoney, formatNumber } from "@/lib/excel";
import type { Category, DefectCode, MaterialItem, Product, QcStandard, SamplingRule, Store, Supplier } from "@/types/erp";

export default function MasterDataPage() {
  const { user, activeWarehouseId, showToast } = useErp();
  const [tab, setTab] = useState<"products" | "categories" | "suppliers" | "stores" | "materials" | "standards" | "sampling" | "defects">("products");
  const [loading, setLoading] = useState(true);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [standards, setStandards] = useState<QcStandard[]>([]);
  const [samplingRules, setSamplingRules] = useState<SamplingRule[]>([]);
  const [defectCodes, setDefectCodes] = useState<DefectCode[]>([]);

  // Drawers & Modals
  const [drawerProduct, setDrawerProduct] = useState<Product | null>(null);
  const [barcodeProduct, setBarcodeProduct] = useState<Product | null>(null);
  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [editingProd, setEditingProd] = useState<Partial<Product>>({});

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Partial<Category>>({});

  const [supModalOpen, setSupModalOpen] = useState(false);
  const [editingSup, setEditingSup] = useState<Partial<Supplier>>({});

  const [storeModalOpen, setStoreModalOpen] = useState(false);
  const [editingStore, setEditingStore] = useState<Partial<Store>>({});

  const [stdModalOpen, setStdModalOpen] = useState(false);
  const [editingStd, setEditingStd] = useState<{ id?: string; code: string; name: string; category_id: string; version: string; inspection_guide: string; createNewVersion?: boolean }>({
    code: "",
    name: "",
    category_id: "CAT-01-01",
    version: "v1.0",
    inspection_guide: "",
  });

  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<Partial<SamplingRule>>({});

  const [defModalOpen, setDefModalOpen] = useState(false);
  const [editingDef, setEditingDef] = useState<Partial<DefectCode>>({});

  const loadMaster = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/master?warehouseId=${encodeURIComponent(activeWarehouseId)}`);
      if (res.ok) {
        const d = await res.json();
        setProducts(d.products || []);
        setCategories(d.categories || []);
        setSuppliers(d.suppliers || []);
        setStores(d.stores || []);
        setMaterials(d.materials || []);
        setStandards(d.standards || []);
        setSamplingRules(d.samplingRules || []);
        setDefectCodes(d.defectCodes || []);
      }
    } finally {
      setLoading(false);
    }
  }, [activeWarehouseId]);

  useEffect(() => {
    loadMaster();
  }, [loadMaster]);

  const postMaster = async (entity: string, data: unknown, msg: string) => {
    const res = await fetch("/api/master", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity, data, actorName: user?.full_name, actorRole: user?.role_name }),
    });
    if (res.ok) {
      showToast(msg);
      loadMaster();
      return true;
    }
    return false;
  };

  const productColumns: ColumnDef<Product & Record<string, unknown>>[] = [
    {
      key: "plu",
      label: "Mã PLU",
      render: (r) => (
        <Link
          href={`/master/products/${r.id}`}
          onClick={(e) => e.stopPropagation()}
          className="font-mono font-semibold text-blue-700 hover:underline"
        >
          {r.plu}
        </Link>
      ),
    },
    {
      key: "name",
      label: "Tên sản phẩm",
      render: (r) => (
        <div className="flex items-center gap-2">
          <InitialAvatar text={r.name} />
          <Link
            href={`/master/products/${r.id}`}
            onClick={(e) => e.stopPropagation()}
            className="font-medium text-slate-900 hover:text-blue-700 truncate"
            title={r.name}
          >
            {r.name}
          </Link>
        </div>
      ),
    },
    { key: "barcode", label: "Barcode", render: (r) => <span className="font-mono text-[11px]">{r.barcode}</span> },
    { key: "category_path", label: "Danh mục", render: (r) => <span title={r.category_path}>{r.category_path}</span> },
    { key: "uom", label: "ĐVT / Quy đổi", render: (r) => `${r.uom} (${r.uom_conversion})` },
    { key: "temp_zone", label: "Bảo quản", render: (r) => <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[11px]">{r.temp_zone}</span> },
    { key: "shelf_life_days", label: "HSD (ngày)", align: "right", render: (r) => <span className="tabular-nums">{r.shelf_life_days} ngày</span> },
    { key: "default_supplier_name", label: "NCC mặc định", render: (r) => r.default_supplier_name },
    { key: "qc_standard_code", label: "Tiêu chuẩn QC", render: (r) => <span className="font-mono text-[11px] text-slate-700">{r.qc_standard_code}</span> },
    { key: "unit_price", label: "Đơn giá tham chiếu", align: "right", render: (r) => <span className="tabular-nums">{formatMoney(r.unit_price)}</span> },
    { key: "status", label: "Trạng thái", render: (r) => <StatusBadge value={r.status} /> },
  ];

  const supplierColumns: ColumnDef<Supplier & Record<string, unknown>>[] = [
    {
      key: "code",
      label: "Mã NCC",
      render: (r) => (
        <Link href={`/master/suppliers/${r.id}`} onClick={(e) => e.stopPropagation()} className="font-mono font-semibold text-blue-700 hover:underline">
          {r.code}
        </Link>
      ),
    },
    {
      key: "name",
      label: "Tên Nhà cung cấp",
      render: (r) => (
        <div className="flex items-center gap-2">
          <InitialAvatar text={r.name} />
          <Link href={`/master/suppliers/${r.id}`} onClick={(e) => e.stopPropagation()} className="font-medium text-slate-900 hover:text-blue-700 truncate">
            {r.name}
          </Link>
        </div>
      ),
    },
    { key: "contact_name", label: "Người liên hệ", render: (r) => r.contact_name },
    { key: "phone", label: "Số điện thoại", render: (r) => r.phone },
    { key: "delivery_terms", label: "Điều kiện giao hàng", render: (r) => <span title={r.delivery_terms}>{r.delivery_terms}</span> },
    { key: "quality_score", label: "Điểm QC", align: "right", render: (r) => <span className={`font-semibold tabular-nums ${r.quality_score < 90 ? "text-red-600" : "text-emerald-700"}`}>{r.quality_score}%</span> },
    { key: "on_time_rate", label: "Đúng hạn", align: "right", render: (r) => <span className="tabular-nums">{r.on_time_rate}%</span> },
    { key: "portal_enabled", label: "Portal NCC", render: (r) => (r.portal_enabled ? "Đã kích hoạt" : "Chưa bật") },
    { key: "status", label: "Trạng thái", render: (r) => <StatusBadge value={r.status} /> },
  ];

  const standardColumns: ColumnDef<QcStandard & Record<string, unknown>>[] = [
    {
      key: "code",
      label: "Mã tiêu chuẩn",
      render: (r) => (
        <Link href={`/master/standards/${r.id}`} onClick={(e) => e.stopPropagation()} className="font-mono font-semibold text-blue-700 hover:underline">
          {r.code}
        </Link>
      ),
    },
    { key: "name", label: "Tên tiêu chuẩn QC", render: (r) => <Link href={`/master/standards/${r.id}`} className="font-medium text-slate-900 hover:text-blue-700">{r.name}</Link> },
    { key: "version", label: "Version", render: (r) => <span className="font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-100">{r.version}</span> },
    { key: "category_name", label: "Nhóm hàng áp dụng", render: (r) => r.category_name },
    { key: "criteria_count", label: "Số tiêu chí", align: "right", render: (r) => `${(r.criteria || []).length} tiêu chí` },
    { key: "inspection_guide", label: "Hướng dẫn kiểm tra", render: (r) => <span title={r.inspection_guide}>{r.inspection_guide}</span> },
    { key: "status", label: "Trạng thái", render: (r) => <StatusBadge value={r.status} /> },
  ];

  const handleTopAdd = () => {
    if (tab === "products") {
      setEditingProd({ plu: `PLU-${Math.floor(1000 + Math.random() * 8999)}`, category_id: categories[0]?.id || "CAT-01", default_supplier_id: suppliers[0]?.id || "SUP-01", qc_standard_id: standards[0]?.id || "STD-01", temp_zone: "4°C", uom: "Kg", shelf_life_days: 7 });
      setProdModalOpen(true);
    } else if (tab === "categories") {
      setEditingCat({ parent_id: null, default_temp_zone: "4°C" });
      setCatModalOpen(true);
    } else if (tab === "suppliers") {
      setEditingSup({ code: `NCC-${Math.floor(100 + Math.random() * 899)}`, portal_enabled: 1, lead_time_days: 1 });
      setSupModalOpen(true);
    } else if (tab === "stores") {
      setEditingStore({ code: `STR-${Math.floor(10 + Math.random() * 89)}`, region: "Miền Bắc" });
      setStoreModalOpen(true);
    } else if (tab === "standards") {
      setEditingStd({ code: `QC-STD-${Math.floor(10 + Math.random() * 89)}`, name: "", category_id: "CAT-01-01", version: "v1.0", inspection_guide: "" });
      setStdModalOpen(true);
    } else if (tab === "sampling") {
      setEditingRule({ code: `SMP-${Math.floor(100 + Math.random() * 899)}`, min_qty: 1, max_qty: 500, sample_qty: 5, frequency: "EVERY_RECEIPT" });
      setRuleModalOpen(true);
    } else if (tab === "defects") {
      setEditingDef({ code: `ERR-${Math.floor(100 + Math.random() * 899)}`, group_name: "Cảm quan", severity: "MAJOR", default_action: "QUARANTINE" });
      setDefModalOpen(true);
    }
  };

  return (
    <AppShell
      breadcrumbSection="Dữ liệu nền"
      breadcrumbPage="Master Data & Tiêu chuẩn QC"
      subTabs={[
        { key: "products", label: "Sản phẩm PLU/SKU" },
        { key: "categories", label: "Cây Danh mục" },
        { key: "suppliers", label: "Nhà cung cấp" },
        { key: "stores", label: "Cửa hàng / Store" },
        { key: "materials", label: "Vật tư Rổ/Pallet" },
        { key: "standards", label: "Tiêu chuẩn QC" },
        { key: "sampling", label: "Quy tắc lấy mẫu" },
        { key: "defects", label: "Mã lỗi & Xử lý" },
      ]}
      activeSubTab={tab}
      onSelectSubTab={(k) => setTab(k as typeof tab)}
      topActions={
        tab !== "materials" && (
          <button
            type="button"
            onClick={handleTopAdd}
            className="h-7 px-3 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
            Thêm mới
          </button>
        )
      }
    >
      {tab === "products" && (
        <DataTable
          data={products as Array<Product & Record<string, unknown>>}
          columns={productColumns}
          rowKey={(r) => r.id}
          loading={loading}
          searchPlaceholder="Tìm theo PLU, barcode, tên hàng, NCC..."
          searchFields={(r) => [r.plu, r.sku, r.barcode, r.name, r.default_supplier_name, r.category_path]}
          filters={[
            {
              key: "temp",
              label: "Nhiệt độ",
              options: ["20°C", "4°C", "Frozen -18°C", "Ambient"].map((z) => ({ value: z, label: z })),
              getValue: (r) => r.temp_zone,
            },
            {
              key: "status",
              label: "Trạng thái",
              options: [
                { value: "ACTIVE", label: "Hoạt động" },
                { value: "LOCKED", label: "Đã khóa" },
              ],
              getValue: (r) => r.status,
            },
          ]}
          statsStrip={[
            { label: "Tổng mã PLU", value: products.length },
            { label: "Đang hoạt động", value: products.filter((p) => p.status === "ACTIVE").length, tone: "emerald" },
            { label: "Kho mát 4°C", value: products.filter((p) => p.temp_zone === "4°C").length, tone: "blue" },
            { label: "Đã khóa", value: products.filter((p) => p.status === "LOCKED").length, tone: "red" },
          ]}
          onRowClick={(r) => setDrawerProduct(r)}
          onRefresh={loadMaster}
          exportFileName="maxidi-products-plu"
          renderActions={(r) => (
            <>
              <button type="button" onClick={() => setBarcodeProduct(r)} className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900" title="Xem mã vạch">
                <Barcode className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
              <Link href={`/master/products/${r.id}`} className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900" title="Trang 360° Sản phẩm">
                <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
              </Link>
              <button
                type="button"
                onClick={() => {
                  setEditingProd(r);
                  setProdModalOpen(true);
                }}
                className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900"
                title="Chỉnh sửa"
              >
                <Edit3 className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
              <button
                type="button"
                onClick={async () => {
                  await fetch("/api/master", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ entity: "product_toggle_status", id: r.id, plu: r.plu, status: r.status, actorName: user?.full_name }),
                  });
                  showToast(`Đã cập nhật trạng thái ${r.plu}`);
                  loadMaster();
                }}
                className="p-1 rounded hover:bg-red-50 text-slate-500 hover:text-red-600"
                title={r.status === "LOCKED" ? "Mở khóa PLU" : "Khóa ngừng dùng (Soft Lock)"}
              >
                {r.status === "LOCKED" ? <Unlock className="w-3.5 h-3.5" strokeWidth={1.5} /> : <Lock className="w-3.5 h-3.5" strokeWidth={1.5} />}
              </button>
            </>
          )}
        />
      )}

      {tab === "categories" && (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden flex-1 flex flex-col">
          <div className="px-3 py-2 border-b border-slate-200 bg-slate-50 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-800 flex items-center gap-1.5">
              <GitBranch className="w-4 h-4 text-slate-500" strokeWidth={1.5} />
              Cây Danh mục nhiều cấp (Thay thế Category1–Category6 dạng cột AppSheet cũ)
            </span>
          </div>
          <div className="overflow-auto flex-1">
            <table className="w-full text-xs border-collapse">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2 text-left">Cấp / Đường dẫn cây danh mục</th>
                  <th className="px-3 py-2 text-left">Mã danh mục</th>
                  <th className="px-3 py-2 text-left">Nhiệt độ mặc định</th>
                  <th className="px-3 py-2 text-right">Số PLU</th>
                  <th className="px-3 py-2 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categories.map((c) => {
                  const cnt = products.filter((p) => p.category_id === c.id).length;
                  return (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1.5" style={{ paddingLeft: `${(c.level - 1) * 20}px` }}>
                          <span className="text-slate-400">{c.level > 1 ? "└─" : "■"}</span>
                          <span className={c.level === 1 ? "font-bold text-slate-900" : "font-medium text-slate-800"}>{c.name}</span>
                          <span className="text-[11px] text-slate-400 ml-2">{c.path}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2 font-mono">{c.code}</td>
                      <td className="px-3 py-2"><span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[11px]">{c.default_temp_zone}</span></td>
                      <td className="px-3 py-2 text-right tabular-nums">{cnt}</td>
                      <td className="px-3 py-2 text-right">
                        <button type="button" onClick={() => { setEditingCat(c); setCatModalOpen(true); }} className="p-1 rounded hover:bg-slate-100 text-slate-500">
                          <Edit3 className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "suppliers" && (
        <DataTable
          data={suppliers as Array<Supplier & Record<string, unknown>>}
          columns={supplierColumns}
          rowKey={(r) => r.id}
          loading={loading}
          searchFields={(r) => [r.code, r.name, r.contact_name, r.phone, r.email]}
          onRefresh={loadMaster}
          exportFileName="maxidi-suppliers"
          renderActions={(r) => (
            <>
              <Link href={`/master/suppliers/${r.id}`} className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900" title="Hồ sơ 360° NCC">
                <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
              </Link>
              <button type="button" onClick={() => { setEditingSup(r); setSupModalOpen(true); }} className="p-1 rounded hover:bg-slate-100 text-slate-500">
                <Edit3 className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            </>
          )}
        />
      )}

      {tab === "stores" && (
        <DataTable
          data={stores as Array<Store & Record<string, unknown>>}
          columns={[
            { key: "code", label: "Mã Store", render: (r) => <span className="font-mono font-semibold">{r.code}</span> },
            { key: "name", label: "Tên Cửa hàng / Điểm nhận", render: (r) => <span className="font-medium text-slate-900">{r.name}</span> },
            { key: "region", label: "Khu vực", render: (r) => r.region },
            { key: "address", label: "Địa chỉ giao hàng", render: (r) => r.address },
            { key: "contact_name", label: "Người nhận", render: (r) => r.contact_name },
            { key: "phone", label: "Điện thoại", render: (r) => r.phone },
            { key: "status", label: "Trạng thái", render: (r) => <StatusBadge value={r.status} /> },
          ]}
          rowKey={(r) => r.id}
          searchFields={(r) => [r.code, r.name, r.region, r.address]}
          exportFileName="maxidi-stores"
          renderActions={(r) => (
            <button type="button" onClick={() => { setEditingStore(r); setStoreModalOpen(true); }} className="p-1 rounded hover:bg-slate-100 text-slate-500">
              <Edit3 className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          )}
        />
      )}

      {tab === "materials" && (
        <DataTable
          data={materials as Array<MaterialItem & Record<string, unknown>>}
          columns={[
            { key: "code", label: "Mã vật tư", render: (r) => <span className="font-mono font-semibold">{r.code}</span> },
            { key: "name", label: "Tên vật tư / Rổ / Pallet", render: (r) => <span className="font-medium text-slate-900">{r.name}</span> },
            { key: "type", label: "Phân loại", render: (r) => r.type },
            { key: "warehouse_name", label: "Kho quản lý", render: (r) => r.warehouse_name },
            { key: "total_qty", label: "Tổng sở hữu", align: "right", render: (r) => <span className="tabular-nums font-semibold">{formatNumber(r.total_qty)}</span> },
            { key: "in_warehouse_qty", label: "Đang tại kho", align: "right", render: (r) => <span className="tabular-nums text-emerald-700 font-semibold">{formatNumber(r.in_warehouse_qty)}</span> },
            { key: "at_supplier_qty", label: "Đang ở NCC", align: "right", render: (r) => <span className="tabular-nums text-amber-700">{formatNumber(r.at_supplier_qty)}</span> },
            { key: "at_store_qty", label: "Đang ở Store", align: "right", render: (r) => <span className="tabular-nums text-blue-700">{formatNumber(r.at_store_qty)}</span> },
            {
              key: "min_threshold",
              label: "Cảnh báo ngưỡng",
              render: (r) =>
                r.in_warehouse_qty < r.min_threshold ? (
                  <StatusBadge value="FAILED" customLabel={`Dưới ngưỡng (${r.min_threshold})`} />
                ) : (
                  <StatusBadge value="ACTIVE" customLabel="Đủ định mức" />
                ),
            },
          ]}
          rowKey={(r) => r.id}
          searchFields={(r) => [r.code, r.name, r.type]}
          exportFileName="maxidi-materials"
        />
      )}

      {tab === "standards" && (
        <DataTable
          data={standards as Array<QcStandard & Record<string, unknown>>}
          columns={standardColumns}
          rowKey={(r) => r.id}
          searchFields={(r) => [r.code, r.name, r.category_name, r.version]}
          exportFileName="maxidi-qc-standards"
          renderActions={(r) => (
            <>
              <Link href={`/master/standards/${r.id}`} className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900" title="Chi tiết tiêu chuẩn & Tiêu chí 1.1-9.1">
                <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
              </Link>
              <button
                type="button"
                onClick={() => {
                  const nextVer = `v${(parseFloat(r.version.replace("v", "")) + 0.1).toFixed(1)}`;
                  setEditingStd({ id: r.id, code: r.code, name: r.name, category_id: r.category_id, version: nextVer, inspection_guide: r.inspection_guide, createNewVersion: true });
                  setStdModalOpen(true);
                }}
                className="px-2 py-0.5 rounded border border-slate-200 text-[11px] hover:bg-slate-50 text-slate-700"
                title="Tạo version mới (phiếu QC cũ vẫn giữ snapshot version cũ)"
              >
                + Version mới
              </button>
            </>
          )}
        />
      )}

      {tab === "sampling" && (
        <DataTable
          data={samplingRules as Array<SamplingRule & Record<string, unknown>>}
          columns={[
            { key: "code", label: "Mã quy tắc", render: (r) => <span className="font-mono font-semibold">{r.code}</span> },
            { key: "name", label: "Tên quy tắc lấy mẫu", render: (r) => <span className="font-medium text-slate-900">{r.name}</span> },
            { key: "target_name", label: "Áp dụng cho", render: (r) => r.target_name },
            { key: "min_qty", label: "SL nhập (Từ - Đến)", align: "right", render: (r) => `${r.min_qty} - ${r.max_qty}` },
            { key: "sample_qty", label: "Cỡ mẫu bắt buộc", align: "right", render: (r) => <span className="font-bold text-blue-700">{r.sample_qty} đơn vị</span> },
            { key: "frequency", label: "Tần suất", render: (r) => r.frequency },
            { key: "status", label: "Trạng thái", render: (r) => <StatusBadge value={r.status} /> },
          ]}
          rowKey={(r) => r.id}
          searchFields={(r) => [r.code, r.name, r.target_name]}
          exportFileName="maxidi-sampling-rules"
          renderActions={(r) => (
            <button type="button" onClick={() => { setEditingRule(r); setRuleModalOpen(true); }} className="p-1 rounded hover:bg-slate-100 text-slate-500">
              <Edit3 className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          )}
        />
      )}

      {tab === "defects" && (
        <DataTable
          data={defectCodes as Array<DefectCode & Record<string, unknown>>}
          columns={[
            { key: "code", label: "Mã lỗi", render: (r) => <span className="font-mono font-semibold text-red-700">{r.code}</span> },
            { key: "name", label: "Mô tả lỗi", render: (r) => <span className="font-medium text-slate-900">{r.name}</span> },
            { key: "group_name", label: "Nhóm lỗi", render: (r) => r.group_name },
            { key: "severity", label: "Mức độ", render: (r) => <StatusBadge value={r.severity} /> },
            { key: "default_action", label: "Hành động mặc định", render: (r) => <span className="font-mono text-[11px] font-semibold">{r.default_action}</span> },
            { key: "status", label: "Trạng thái", render: (r) => <StatusBadge value={r.status} /> },
          ]}
          rowKey={(r) => r.id}
          searchFields={(r) => [r.code, r.name, r.group_name]}
          exportFileName="maxidi-defect-codes"
          renderActions={(r) => (
            <button type="button" onClick={() => { setEditingDef(r); setDefModalOpen(true); }} className="p-1 rounded hover:bg-slate-100 text-slate-500">
              <Edit3 className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          )}
        />
      )}

      {/* Tier 2 Product Quick Drawer */}
      <SlideOverDrawer
        open={Boolean(drawerProduct)}
        onClose={() => setDrawerProduct(null)}
        title={drawerProduct ? `${drawerProduct.plu} — ${drawerProduct.name}` : ""}
        subtitle={drawerProduct?.category_path}
        detailHref={drawerProduct ? `/master/products/${drawerProduct.id}` : undefined}
      >
        {drawerProduct && (
          <div className="space-y-4 text-xs">
            <div className="flex justify-center py-2 bg-slate-50 rounded border border-slate-200">
              <BarcodeSvg value={drawerProduct.barcode || drawerProduct.plu} />
            </div>
            <div className="grid grid-cols-2 gap-2.5 bg-slate-50 p-3 rounded border border-slate-200">
              <div><span className="text-slate-500">SKU nội bộ:</span> <span className="font-mono font-medium">{drawerProduct.sku}</span></div>
              <div><span className="text-slate-500">ĐVT:</span> <span className="font-medium">{drawerProduct.uom} ({drawerProduct.uom_conversion})</span></div>
              <div><span className="text-slate-500">Nhiệt độ bảo quản:</span> <span className="font-semibold text-blue-700">{drawerProduct.temp_zone}</span></div>
              <div><span className="text-slate-500">Hạn sử dụng chuẩn:</span> <span className="font-semibold">{drawerProduct.shelf_life_days} ngày</span></div>
              <div className="col-span-2"><span className="text-slate-500">NCC mặc định:</span> <span className="font-medium">{drawerProduct.default_supplier_name}</span></div>
              <div className="col-span-2"><span className="text-slate-500">Tiêu chuẩn QC áp dụng:</span> <span className="font-mono font-semibold">{drawerProduct.qc_standard_code}</span></div>
            </div>
          </div>
        )}
      </SlideOverDrawer>

      {/* Barcode Preview Modal */}
      <Modal open={Boolean(barcodeProduct)} onClose={() => setBarcodeProduct(null)} title={`Tem Barcode sản phẩm ${barcodeProduct?.plu}`}>
        {barcodeProduct && (
          <div className="flex flex-col items-center gap-3 py-3">
            <div className="text-sm font-bold text-slate-900 text-center">{barcodeProduct.name}</div>
            <BarcodeSvg value={barcodeProduct.barcode || barcodeProduct.plu} height={56} />
            <div className="text-xs text-slate-500">PLU: {barcodeProduct.plu} · ĐVT: {barcodeProduct.uom} · {barcodeProduct.temp_zone}</div>
          </div>
        )}
      </Modal>

      {/* Product Modal */}
      <Modal open={prodModalOpen} onClose={() => setProdModalOpen(false)} title={editingProd.id ? `Chỉnh sửa ${editingProd.plu}` : "Thêm sản phẩm PLU mới"} maxWidth="max-w-xl">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await postMaster("product_save", editingProd, "Đã lưu sản phẩm PLU vào SQLite")) setProdModalOpen(false);
          }}
          className="space-y-3 text-xs"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Mã PLU *</label>
              <input required disabled={Boolean(editingProd.id)} value={editingProd.plu || ""} onChange={(e) => setEditingProd({ ...editingProd, plu: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded disabled:bg-slate-100" />
            </div>
            <div>
              <label className="block font-medium mb-1">Barcode *</label>
              <input required value={editingProd.barcode || ""} onChange={(e) => setEditingProd({ ...editingProd, barcode: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" />
            </div>
            <div className="col-span-2">
              <label className="block font-medium mb-1">Tên sản phẩm *</label>
              <input required value={editingProd.name || ""} onChange={(e) => setEditingProd({ ...editingProd, name: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" />
            </div>
            <div>
              <label className="block font-medium mb-1">Danh mục</label>
              <select value={editingProd.category_id || ""} onChange={(e) => setEditingProd({ ...editingProd, category_id: e.target.value })} className="w-full h-8 px-2 border border-slate-300 rounded">
                {categories.map((c) => <option key={c.id} value={c.id}>{c.path}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Nhà cung cấp mặc định</label>
              <select value={editingProd.default_supplier_id || ""} onChange={(e) => setEditingProd({ ...editingProd, default_supplier_id: e.target.value })} className="w-full h-8 px-2 border border-slate-300 rounded">
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Tiêu chuẩn QC</label>
              <select value={editingProd.qc_standard_id || ""} onChange={(e) => setEditingProd({ ...editingProd, qc_standard_id: e.target.value })} className="w-full h-8 px-2 border border-slate-300 rounded">
                {standards.filter((s) => s.status === "ACTIVE").map((s) => <option key={s.id} value={s.id}>{s.code} ({s.version})</option>)}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Khu vực nhiệt độ</label>
              <select value={editingProd.temp_zone || "4°C"} onChange={(e) => setEditingProd({ ...editingProd, temp_zone: e.target.value as Product["temp_zone"] })} className="w-full h-8 px-2 border border-slate-300 rounded">
                <option value="20°C">20°C</option>
                <option value="4°C">4°C</option>
                <option value="Frozen -18°C">Frozen -18°C</option>
                <option value="Ambient">Ambient</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">ĐVT &amp; Quy đổi</label>
              <input value={editingProd.uom || "Kg"} onChange={(e) => setEditingProd({ ...editingProd, uom: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" />
            </div>
            <div>
              <label className="block font-medium mb-1">HSD chuẩn (ngày) / Giá</label>
              <input type="number" value={editingProd.shelf_life_days || 7} onChange={(e) => setEditingProd({ ...editingProd, shelf_life_days: Number(e.target.value) })} className="w-full h-8 px-2.5 border border-slate-300 rounded" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setProdModalOpen(false)} className="h-8 px-3 rounded border border-slate-300">Hủy</button>
            <button type="submit" className="h-8 px-4 rounded bg-slate-900 text-white font-medium">Lưu sản phẩm</button>
          </div>
        </form>
      </Modal>

      {/* Category Modal */}
      <Modal open={catModalOpen} onClose={() => setCatModalOpen(false)} title="Thêm / Sửa Danh mục hàng">
        <form onSubmit={async (e) => { e.preventDefault(); if (await postMaster("category_save", editingCat, "Đã lưu danh mục")) setCatModalOpen(false); }} className="space-y-3 text-xs">
          <div><label className="block font-medium mb-1">Mã danh mục *</label><input required value={editingCat.code || ""} onChange={(e) => setEditingCat({ ...editingCat, code: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
          <div><label className="block font-medium mb-1">Tên danh mục *</label><input required value={editingCat.name || ""} onChange={(e) => setEditingCat({ ...editingCat, name: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
          <div>
            <label className="block font-medium mb-1">Danh mục cha</label>
            <select value={editingCat.parent_id || ""} onChange={(e) => setEditingCat({ ...editingCat, parent_id: e.target.value || null })} className="w-full h-8 px-2 border border-slate-300 rounded">
              <option value="">-- Cấp cao nhất (Level 1) --</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.path}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCatModalOpen(false)} className="h-8 px-3 rounded border border-slate-300">Hủy</button>
            <button type="submit" className="h-8 px-4 rounded bg-slate-900 text-white font-medium">Lưu danh mục</button>
          </div>
        </form>
      </Modal>

      {/* Supplier Modal */}
      <Modal open={supModalOpen} onClose={() => setSupModalOpen(false)} title="Thông tin Nhà cung cấp">
        <form onSubmit={async (e) => { e.preventDefault(); if (await postMaster("supplier_save", editingSup, "Đã lưu nhà cung cấp")) setSupModalOpen(false); }} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="block font-medium mb-1">Mã NCC *</label><input required disabled={Boolean(editingSup.id)} value={editingSup.code || ""} onChange={(e) => setEditingSup({ ...editingSup, code: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded disabled:bg-slate-100" /></div>
            <div><label className="block font-medium mb-1">Tên NCC *</label><input required value={editingSup.name || ""} onChange={(e) => setEditingSup({ ...editingSup, name: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
            <div><label className="block font-medium mb-1">Người liên hệ</label><input value={editingSup.contact_name || ""} onChange={(e) => setEditingSup({ ...editingSup, contact_name: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
            <div><label className="block font-medium mb-1">Điện thoại</label><input value={editingSup.phone || ""} onChange={(e) => setEditingSup({ ...editingSup, phone: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
            <div className="col-span-2"><label className="block font-medium mb-1">Email Portal</label><input value={editingSup.email || ""} onChange={(e) => setEditingSup({ ...editingSup, email: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
            <div className="col-span-2"><label className="block font-medium mb-1">Điều kiện giao hàng</label><input value={editingSup.delivery_terms || ""} onChange={(e) => setEditingSup({ ...editingSup, delivery_terms: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSupModalOpen(false)} className="h-8 px-3 rounded border border-slate-300">Hủy</button>
            <button type="submit" className="h-8 px-4 rounded bg-slate-900 text-white font-medium">Lưu NCC</button>
          </div>
        </form>
      </Modal>

      {/* Store Modal */}
      <Modal open={storeModalOpen} onClose={() => setStoreModalOpen(false)} title="Thông tin Cửa hàng / Điểm nhận">
        <form onSubmit={async (e) => { e.preventDefault(); if (await postMaster("store_save", editingStore, "Đã lưu Store")) setStoreModalOpen(false); }} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="block font-medium mb-1">Mã Store *</label><input required value={editingStore.code || ""} onChange={(e) => setEditingStore({ ...editingStore, code: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
            <div><label className="block font-medium mb-1">Tên Cửa hàng *</label><input required value={editingStore.name || ""} onChange={(e) => setEditingStore({ ...editingStore, name: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
            <div><label className="block font-medium mb-1">Khu vực</label><input value={editingStore.region || ""} onChange={(e) => setEditingStore({ ...editingStore, region: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
            <div><label className="block font-medium mb-1">Liên hệ</label><input value={editingStore.contact_name || ""} onChange={(e) => setEditingStore({ ...editingStore, contact_name: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
            <div className="col-span-2"><label className="block font-medium mb-1">Địa chỉ</label><input value={editingStore.address || ""} onChange={(e) => setEditingStore({ ...editingStore, address: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setStoreModalOpen(false)} className="h-8 px-3 rounded border border-slate-300">Hủy</button>
            <button type="submit" className="h-8 px-4 rounded bg-slate-900 text-white font-medium">Lưu Store</button>
          </div>
        </form>
      </Modal>

      {/* QC Standard Version Modal */}
      <Modal open={stdModalOpen} onClose={() => setStdModalOpen(false)} title={editingStd.createNewVersion ? `Phát hành Version mới (${editingStd.code})` : "Tạo Tiêu chuẩn QC mới"}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const existing = standards.find((s) => s.id === editingStd.id);
            const payload = {
              ...editingStd,
              criteria: existing?.criteria || [
                { code: "1.1", name: "Nhiệt độ sản phẩm", group_name: "Nhiệt độ", method: "Nhiệt kế đầu dò", pass_threshold: "Đạt dải chuẩn", is_critical: 1 },
                { code: "2.1", name: "Cảm quan màu sắc & độ tươi", group_name: "Cảm quan", method: "Quan sát mẫu", pass_threshold: "Lỗi < 3%", is_critical: 1 },
              ],
            };
            if (await postMaster("standard_save", payload, `Đã phát hành tiêu chuẩn ${editingStd.code} ${editingStd.version}`)) setStdModalOpen(false);
          }}
          className="space-y-3 text-xs"
        >
          <div className="grid grid-cols-2 gap-3">
            <div><label className="block font-medium mb-1">Mã tiêu chuẩn</label><input required value={editingStd.code} onChange={(e) => setEditingStd({ ...editingStd, code: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
            <div><label className="block font-medium mb-1">Phiên bản (Version)</label><input required value={editingStd.version} onChange={(e) => setEditingStd({ ...editingStd, version: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
            <div className="col-span-2"><label className="block font-medium mb-1">Tên tiêu chuẩn *</label><input required value={editingStd.name} onChange={(e) => setEditingStd({ ...editingStd, name: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
            <div className="col-span-2"><label className="block font-medium mb-1">Hướng dẫn kiểm tra</label><textarea rows={3} value={editingStd.inspection_guide} onChange={(e) => setEditingStd({ ...editingStd, inspection_guide: e.target.value })} className="w-full p-2 border border-slate-300 rounded" /></div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setStdModalOpen(false)} className="h-8 px-3 rounded border border-slate-300">Hủy</button>
            <button type="submit" className="h-8 px-4 rounded bg-slate-900 text-white font-medium">Lưu tiêu chuẩn</button>
          </div>
        </form>
      </Modal>

      {/* Sampling Rule Modal */}
      <Modal open={ruleModalOpen} onClose={() => setRuleModalOpen(false)} title="Quy tắc lấy mẫu QC">
        <form onSubmit={async (e) => { e.preventDefault(); if (await postMaster("sampling_rule_save", editingRule, "Đã lưu quy tắc lấy mẫu")) setRuleModalOpen(false); }} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="block font-medium mb-1">Mã quy tắc *</label><input required value={editingRule.code || ""} onChange={(e) => setEditingRule({ ...editingRule, code: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
            <div><label className="block font-medium mb-1">Cỡ mẫu *</label><input type="number" required value={editingRule.sample_qty || 5} onChange={(e) => setEditingRule({ ...editingRule, sample_qty: Number(e.target.value) })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
            <div className="col-span-2"><label className="block font-medium mb-1">Tên quy tắc *</label><input required value={editingRule.name || ""} onChange={(e) => setEditingRule({ ...editingRule, name: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRuleModalOpen(false)} className="h-8 px-3 rounded border border-slate-300">Hủy</button>
            <button type="submit" className="h-8 px-4 rounded bg-slate-900 text-white font-medium">Lưu quy tắc</button>
          </div>
        </form>
      </Modal>

      {/* Defect Code Modal */}
      <Modal open={defModalOpen} onClose={() => setDefModalOpen(false)} title="Mã lỗi & Hành động xử lý">
        <form onSubmit={async (e) => { e.preventDefault(); if (await postMaster("defect_save", editingDef, "Đã lưu mã lỗi")) setDefModalOpen(false); }} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="block font-medium mb-1">Mã lỗi *</label><input required value={editingDef.code || ""} onChange={(e) => setEditingDef({ ...editingDef, code: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
            <div>
              <label className="block font-medium mb-1">Hành động mặc định</label>
              <select value={editingDef.default_action || "QUARANTINE"} onChange={(e) => setEditingDef({ ...editingDef, default_action: e.target.value as DefectCode["default_action"] })} className="w-full h-8 px-2 border border-slate-300 rounded">
                <option value="RETURN">Trả NCC (RETURN)</option>
                <option value="QUARANTINE">Cách ly (QUARANTINE)</option>
                <option value="REINSPECT">Kiểm lại (REINSPECT)</option>
                <option value="ACCEPT_NOTE">Nhận kèm ghi chú</option>
              </select>
            </div>
            <div className="col-span-2"><label className="block font-medium mb-1">Tên lỗi *</label><input required value={editingDef.name || ""} onChange={(e) => setEditingDef({ ...editingDef, name: e.target.value })} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setDefModalOpen(false)} className="h-8 px-3 rounded border border-slate-300">Hủy</button>
            <button type="submit" className="h-8 px-4 rounded bg-slate-900 text-white font-medium">Lưu mã lỗi</button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}

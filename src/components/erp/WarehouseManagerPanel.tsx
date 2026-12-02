"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Edit3, Layers, Lock, MapPin, Plus, Unlock, Warehouse as WarehouseIcon } from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/erp/DataTable";
import { StatusBadge } from "@/components/erp/StatusBadge";
import { Modal } from "@/components/erp/Modal";
import { useErp } from "@/context/ErpContext";
import type { Warehouse, WarehouseLocation, WarehouseZone } from "@/types/erp";

export function WarehouseManagerPanel({
  subMode,
  onChangeSubMode,
}: {
  subMode?: "warehouses" | "zones" | "locations";
  onChangeSubMode?: (m: "warehouses" | "zones" | "locations") => void;
}) {
  const { user, activeWarehouseId, showToast, refreshBootstrap } = useErp();
  const [internalMode, setInternalMode] = useState<"warehouses" | "zones" | "locations">("warehouses");
  const mode = subMode || internalMode;
  const setMode = onChangeSubMode || setInternalMode;

  const [loading, setLoading] = useState(true);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [zones, setZones] = useState<WarehouseZone[]>([]);
  const [locations, setLocations] = useState<WarehouseLocation[]>([]);

  const [whModalOpen, setWhModalOpen] = useState(false);
  const [editingWh, setEditingWh] = useState<Partial<Warehouse>>({});

  const [zoneModalOpen, setZoneModalOpen] = useState(false);
  const [editingZone, setEditingZone] = useState<Partial<WarehouseZone>>({});

  const [locModalOpen, setLocModalOpen] = useState(false);
  const [editingLoc, setEditingLoc] = useState<Partial<WarehouseLocation>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin?warehouseId=${encodeURIComponent(activeWarehouseId)}`);
      if (res.ok) {
        const d = await res.json();
        setWarehouses(d.warehouses || []);
        setZones(d.zones || []);
        setLocations(d.locations || []);
      }
    } finally {
      setLoading(false);
    }
  }, [activeWarehouseId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const saveWarehouse = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "warehouse_save",
        data: editingWh,
        actorName: user?.full_name,
        actorRole: user?.role_name,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      showToast("Không thể lưu kho", "error", d.error);
      return;
    }
    showToast(editingWh.id ? `Đã cập nhật kho ${editingWh.code}` : `Đã tạo kho mới ${d.id}`);
    setWhModalOpen(false);
    loadData();
    refreshBootstrap();
  };

  const toggleWarehouseLock = async (w: Warehouse) => {
    await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "warehouse_toggle_lock",
        id: w.id,
        status: w.status,
        actorName: user?.full_name,
        actorRole: user?.role_name,
      }),
    });
    showToast(w.status === "LOCKED" ? `Đã mở khóa kho ${w.code}` : `Đã khóa kho ${w.code} (chặn tạo chứng từ mới)`);
    loadData();
    refreshBootstrap();
  };

  const saveZone = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "zone_save",
        data: editingZone,
        actorName: user?.full_name,
        actorRole: user?.role_name,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      showToast("Lỗi lưu Zone", "error", d.error);
      return;
    }
    showToast("Đã lưu Khu vực (Zone) và đồng bộ dải nhiệt độ kho");
    setZoneModalOpen(false);
    loadData();
    refreshBootstrap();
  };

  const saveLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "location_save",
        data: editingLoc,
        actorName: user?.full_name,
        actorRole: user?.role_name,
      }),
    });
    if (res.ok) {
      showToast("Đã lưu Vị trí lưu trữ (Bin)");
      setLocModalOpen(false);
      loadData();
    }
  };

  const whColumns: ColumnDef<Warehouse & Record<string, unknown>>[] = [
    {
      key: "code",
      label: "Mã kho",
      render: (r) => <span className="font-mono font-bold text-slate-950">{r.code}</span>,
    },
    { key: "name", label: "Tên kho", render: (r) => <span className="font-semibold text-slate-900">{r.name}</span> },
    { key: "address", label: "Địa chỉ", render: (r) => r.address },
    { key: "manager_name", label: "Quản lý kho", render: (r) => r.manager_name },
    {
      key: "temp_zone_summary",
      label: "Nhiệt độ (Tổng hợp từ Zone)",
      render: (r) => <span className="text-xs font-medium text-blue-700">{r.temp_zone_summary}</span>,
    },
    { key: "zone_count", label: "Số Zone", align: "right", render: (r) => r.zone_count ?? 0 },
    { key: "location_count", label: "Số Vị trí", align: "right", render: (r) => r.location_count ?? 0 },
    { key: "status", label: "Trạng thái", render: (r) => <StatusBadge value={r.status} /> },
  ];

  const zoneColumns: ColumnDef<WarehouseZone & Record<string, unknown>>[] = [
    { key: "warehouse_id", label: "Mã kho", render: (r) => <span className="font-mono font-bold">{r.warehouse_id}</span> },
    { key: "code", label: "Mã Zone", render: (r) => <span className="font-mono font-semibold text-slate-900">{r.code}</span> },
    { key: "name", label: "Tên Khu vực (Zone / Area)", render: (r) => <span className="font-medium">{r.name}</span> },
    {
      key: "temp_zone",
      label: "Dải nhiệt độ",
      render: (r) => <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-300 text-xs font-semibold">{r.temp_zone}</span>,
    },
    { key: "description", label: "Mô tả công năng", render: (r) => r.description || "—" },
    { key: "status", label: "Trạng thái", render: (r) => <StatusBadge value={r.status} /> },
  ];

  const locationColumns: ColumnDef<WarehouseLocation & Record<string, unknown>>[] = [
    { key: "warehouse_id", label: "Mã kho", render: (r) => <span className="font-mono font-bold">{r.warehouse_id}</span> },
    { key: "code", label: "Mã Vị trí (Bin)", render: (r) => <span className="font-mono font-semibold text-blue-700">{r.code}</span> },
    { key: "zone", label: "Thuộc Zone", render: (r) => r.zone },
    {
      key: "temp_zone",
      label: "Nhiệt độ (theo Zone)",
      render: (r) => <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-300 text-xs font-semibold">{r.temp_zone}</span>,
    },
    { key: "aisle", label: "Dãy / Kệ / Ô", render: (r) => `${r.aisle} · ${r.rack} · ${r.bin}` },
    {
      key: "capacity_pallet",
      label: "Sức chứa (Pallet)",
      align: "right",
      render: (r) => <span className="tabular-nums font-medium">{r.used_pallet} / {r.capacity_pallet}</span>,
    },
    { key: "status", label: "Trạng thái", render: (r) => <StatusBadge value={r.status} /> },
  ];

  const defaultWhForCreate = activeWarehouseId === "ALL" ? warehouses[0]?.id || "WH1" : activeWarehouseId;
  const zonesForSelectedLocWh = zones.filter((z) => z.warehouse_id === (editingLoc.warehouse_id || defaultWhForCreate));

  return (
    <div className="space-y-3 flex-1 min-h-0 flex flex-col">
      {/* Sub-navigation & Action Buttons */}
      <div className="bg-white border border-slate-300 rounded-md px-3 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMode("warehouses")}
            className={`h-8 px-3 rounded text-[13px] inline-flex items-center gap-1.5 ${
              mode === "warehouses" ? "bg-slate-950 text-white font-semibold" : "bg-slate-100 text-slate-700 font-medium hover:bg-slate-200"
            }`}
          >
            <WarehouseIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
            1. Danh sách Kho ({warehouses.length})
          </button>
          <button
            type="button"
            onClick={() => setMode("zones")}
            className={`h-8 px-3 rounded text-[13px] inline-flex items-center gap-1.5 ${
              mode === "zones" ? "bg-slate-950 text-white font-semibold" : "bg-slate-100 text-slate-700 font-medium hover:bg-slate-200"
            }`}
          >
            <Layers className="w-3.5 h-3.5" strokeWidth={1.75} />
            2. Khu vực / Zones ({zones.length})
          </button>
          <button
            type="button"
            onClick={() => setMode("locations")}
            className={`h-8 px-3 rounded text-[13px] inline-flex items-center gap-1.5 ${
              mode === "locations" ? "bg-slate-950 text-white font-semibold" : "bg-slate-100 text-slate-700 font-medium hover:bg-slate-200"
            }`}
          >
            <MapPin className="w-3.5 h-3.5" strokeWidth={1.75} />
            3. Vị trí / Bins ({locations.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditingWh({ code: `WH${warehouses.length + 1}`, status: "ACTIVE", manager_name: user?.full_name || "" });
              setWhModalOpen(true);
            }}
            className="h-8 px-3 rounded bg-slate-950 hover:bg-slate-800 text-white text-[13px] font-semibold inline-flex items-center gap-1"
          >
            <Plus className="w-4 h-4" strokeWidth={1.75} />
            Thêm kho mới
          </button>
          <button
            type="button"
            onClick={() => {
              const whId = defaultWhForCreate;
              setEditingZone({ warehouse_id: whId, code: `${whId}-Z-NEW`, temp_zone: "4°C", status: "ACTIVE" });
              setZoneModalOpen(true);
            }}
            className="h-8 px-3 rounded border border-slate-300 bg-white hover:bg-slate-50 text-[13px] font-semibold text-slate-800 inline-flex items-center gap-1"
          >
            <Plus className="w-4 h-4" strokeWidth={1.75} />
            Thêm Zone
          </button>
          <button
            type="button"
            onClick={() => {
              const whId = defaultWhForCreate;
              const firstZ = zones.find((z) => z.warehouse_id === whId);
              setEditingLoc({
                warehouse_id: whId,
                zone_id: firstZ?.id || "",
                code: `${whId}-BIN-01`,
                aisle: "A1",
                rack: "R1",
                bin: "B01",
                capacity_pallet: 25,
              });
              setLocModalOpen(true);
            }}
            className="h-8 px-3 rounded border border-slate-300 bg-white hover:bg-slate-50 text-[13px] font-semibold text-slate-800 inline-flex items-center gap-1"
          >
            <Plus className="w-4 h-4" strokeWidth={1.75} />
            Thêm Vị trí Bin
          </button>
        </div>
      </div>

      {mode === "warehouses" && (
        <DataTable
          data={warehouses as Array<Warehouse & Record<string, unknown>>}
          columns={whColumns}
          rowKey={(r) => r.id}
          loading={loading}
          searchFields={(r) => [r.code, r.name, r.address, r.manager_name]}
          filters={[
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
          onRefresh={loadData}
          exportFileName="maxidi-warehouses"
          renderActions={(r) => (
            <>
              <button
                type="button"
                onClick={() => {
                  setEditingWh(r);
                  setWhModalOpen(true);
                }}
                className="p-1.5 rounded hover:bg-slate-100 text-slate-700"
                title="Chỉnh sửa thông tin kho"
              >
                <Edit3 className="w-4 h-4" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={() => toggleWarehouseLock(r)}
                className="p-1.5 rounded hover:bg-red-50 text-slate-700 hover:text-red-700"
                title={r.status === "LOCKED" ? "Mở khóa kho" : "Khóa kho (chặn tạo chứng từ mới)"}
              >
                {r.status === "LOCKED" ? <Unlock className="w-4 h-4" strokeWidth={1.75} /> : <Lock className="w-4 h-4" strokeWidth={1.75} />}
              </button>
            </>
          )}
        />
      )}

      {mode === "zones" && (
        <DataTable
          data={zones as Array<WarehouseZone & Record<string, unknown>>}
          columns={zoneColumns}
          rowKey={(r) => r.id}
          loading={loading}
          searchFields={(r) => [r.warehouse_id, r.code, r.name, r.temp_zone]}
          filters={[
            {
              key: "warehouse",
              label: "Kho",
              options: warehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` })),
              getValue: (r) => r.warehouse_id,
            },
            {
              key: "temp_zone",
              label: "Nhiệt độ",
              options: ["20°C", "4°C", "Frozen -18°C", "Ambient"].map((z) => ({ value: z, label: z })),
              getValue: (r) => r.temp_zone,
            },
          ]}
          onRefresh={loadData}
          exportFileName="maxidi-warehouse-zones"
          renderActions={(r) => (
            <button
              type="button"
              onClick={() => {
                setEditingZone(r);
                setZoneModalOpen(true);
              }}
              className="p-1.5 rounded hover:bg-slate-100 text-slate-700"
              title="Sửa Zone"
            >
              <Edit3 className="w-4 h-4" strokeWidth={1.75} />
            </button>
          )}
        />
      )}

      {mode === "locations" && (
        <DataTable
          data={locations as Array<WarehouseLocation & Record<string, unknown>>}
          columns={locationColumns}
          rowKey={(r) => r.id}
          loading={loading}
          searchFields={(r) => [r.warehouse_id, r.code, r.zone, r.temp_zone]}
          filters={[
            {
              key: "warehouse",
              label: "Kho",
              options: warehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` })),
              getValue: (r) => r.warehouse_id,
            },
            {
              key: "temp_zone",
              label: "Nhiệt độ",
              options: ["20°C", "4°C", "Frozen -18°C", "Ambient"].map((z) => ({ value: z, label: z })),
              getValue: (r) => r.temp_zone,
            },
          ]}
          onRefresh={loadData}
          exportFileName="maxidi-warehouse-locations"
          renderActions={(r) => (
            <button
              type="button"
              onClick={() => {
                setEditingLoc(r);
                setLocModalOpen(true);
              }}
              className="p-1.5 rounded hover:bg-slate-100 text-slate-700"
              title="Sửa Vị trí"
            >
              <Edit3 className="w-4 h-4" strokeWidth={1.75} />
            </button>
          )}
        />
      )}

      {/* Create / Edit Warehouse Modal (NO free-text temp zone!) */}
      <Modal
        open={whModalOpen}
        onClose={() => setWhModalOpen(false)}
        title={editingWh.id ? `Chỉnh sửa Kho ${editingWh.code}` : "Tạo Kho (Warehouse) mới"}
        subtitle="Nhiệt độ của kho được tổng hợp tự động từ các Khu vực (Zone) bên dưới."
      >
        <form onSubmit={saveWarehouse} className="space-y-3 text-[13px]">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Mã kho duy nhất *</label>
              <input
                required
                disabled={Boolean(editingWh.id)}
                placeholder="VD: WH3"
                value={editingWh.code || ""}
                onChange={(e) => setEditingWh({ ...editingWh, code: e.target.value.toUpperCase() })}
                className="w-full h-9 px-3 font-mono font-bold border border-slate-300 rounded disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Trạng thái kho</label>
              <select
                value={editingWh.status || "ACTIVE"}
                onChange={(e) => setEditingWh({ ...editingWh, status: e.target.value as "ACTIVE" | "LOCKED" })}
                className="w-full h-9 px-2.5 border border-slate-300 rounded"
              >
                <option value="ACTIVE">Hoạt động (ACTIVE)</option>
                <option value="LOCKED">Khóa tạo chứng từ (LOCKED)</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-800 mb-1">Tên kho *</label>
            <input
              required
              placeholder="VD: MAXIDI Ware House 3 (Đà Nẵng)"
              value={editingWh.name || ""}
              onChange={(e) => setEditingWh({ ...editingWh, name: e.target.value })}
              className="w-full h-9 px-3 border border-slate-300 rounded"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-800 mb-1">Địa chỉ kho *</label>
            <input
              required
              placeholder="Số nhà, đường, KCN, Tỉnh/Thành..."
              value={editingWh.address || ""}
              onChange={(e) => setEditingWh({ ...editingWh, address: e.target.value })}
              className="w-full h-9 px-3 border border-slate-300 rounded"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-800 mb-1">Người quản lý kho *</label>
            <input
              required
              value={editingWh.manager_name || ""}
              onChange={(e) => setEditingWh({ ...editingWh, manager_name: e.target.value })}
              className="w-full h-9 px-3 border border-slate-300 rounded"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setWhModalOpen(false)} className="h-9 px-4 rounded border border-slate-300 font-medium">
              Hủy
            </button>
            <button type="submit" className="h-9 px-5 rounded bg-slate-950 text-white font-semibold">
              {editingWh.id ? "Lưu thay đổi" : "Tạo kho mới"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Structured Zone Modal */}
      <Modal open={zoneModalOpen} onClose={() => setZoneModalOpen(false)} title={editingZone.id ? "Chỉnh sửa Khu vực (Zone)" : "Tạo Khu vực (Zone) trong Kho"}>
        <form onSubmit={saveZone} className="space-y-3 text-[13px]">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Thuộc Kho *</label>
              <select
                disabled={Boolean(editingZone.id)}
                value={editingZone.warehouse_id || defaultWhForCreate}
                onChange={(e) => setEditingZone({ ...editingZone, warehouse_id: e.target.value })}
                className="w-full h-9 px-2.5 border border-slate-300 rounded disabled:bg-slate-100"
              >
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>{w.code} — {w.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Mã Zone *</label>
              <input
                required
                placeholder="VD: WH1-Z-4C"
                value={editingZone.code || ""}
                onChange={(e) => setEditingZone({ ...editingZone, code: e.target.value.toUpperCase() })}
                className="w-full h-9 px-3 font-mono border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Tên Khu vực *</label>
              <input
                required
                placeholder="VD: Khu Lạnh Mát 4°C"
                value={editingZone.name || ""}
                onChange={(e) => setEditingZone({ ...editingZone, name: e.target.value })}
                className="w-full h-9 px-3 border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Dải nhiệt độ Zone *</label>
              <select
                value={editingZone.temp_zone || "4°C"}
                onChange={(e) => setEditingZone({ ...editingZone, temp_zone: e.target.value as WarehouseZone["temp_zone"] })}
                className="w-full h-9 px-2.5 border border-slate-300 rounded"
              >
                <option value="20°C">20°C (Rau củ / Tiếp nhận)</option>
                <option value="4°C">4°C (Mát)</option>
                <option value="Frozen -18°C">Frozen -18°C (Đông lạnh)</option>
                <option value="Ambient">Ambient (Khô)</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-800 mb-1">Mô tả công năng</label>
            <input
              value={editingZone.description || ""}
              onChange={(e) => setEditingZone({ ...editingZone, description: e.target.value })}
              className="w-full h-9 px-3 border border-slate-300 rounded"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setZoneModalOpen(false)} className="h-9 px-4 rounded border border-slate-300 font-medium">
              Hủy
            </button>
            <button type="submit" className="h-9 px-5 rounded bg-slate-950 text-white font-semibold">
              Lưu Zone
            </button>
          </div>
        </form>
      </Modal>

      {/* Structured Location/Bin Modal */}
      <Modal open={locModalOpen} onClose={() => setLocModalOpen(false)} title="Thêm / Sửa Vị trí Bin (Thuộc Kho & Zone)">
        <form onSubmit={saveLocation} className="space-y-3 text-[13px]">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Thuộc Kho *</label>
              <select
                disabled={Boolean(editingLoc.id)}
                value={editingLoc.warehouse_id || defaultWhForCreate}
                onChange={(e) => {
                  const wh = e.target.value;
                  const z = zones.find((x) => x.warehouse_id === wh);
                  setEditingLoc({ ...editingLoc, warehouse_id: wh, zone_id: z?.id || "", code: `${wh}-BIN-01` });
                }}
                className="w-full h-9 px-2.5 border border-slate-300 rounded disabled:bg-slate-100"
              >
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>{w.code} — {w.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Thuộc Zone (Kế thừa nhiệt độ) *</label>
              <select
                required
                value={editingLoc.zone_id || zonesForSelectedLocWh[0]?.id || ""}
                onChange={(e) => setEditingLoc({ ...editingLoc, zone_id: e.target.value })}
                className="w-full h-9 px-2.5 border border-slate-300 rounded"
              >
                {zonesForSelectedLocWh.map((z) => (
                  <option key={z.id} value={z.id}>{z.name} ({z.temp_zone})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Mã vị trí Bin *</label>
              <input
                required
                placeholder="WH1-4C-A2-01"
                value={editingLoc.code || ""}
                onChange={(e) => setEditingLoc({ ...editingLoc, code: e.target.value.toUpperCase() })}
                className="w-full h-9 px-3 font-mono font-semibold border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Sức chứa (Pallet)</label>
              <input
                type="number"
                min={1}
                value={editingLoc.capacity_pallet || 20}
                onChange={(e) => setEditingLoc({ ...editingLoc, capacity_pallet: Number(e.target.value) })}
                className="w-full h-9 px-3 border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Dãy (Aisle)</label>
              <input value={editingLoc.aisle || "A1"} onChange={(e) => setEditingLoc({ ...editingLoc, aisle: e.target.value })} className="w-full h-9 px-3 border border-slate-300 rounded" />
            </div>
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Kệ / Ô (Rack · Bin)</label>
              <div className="flex gap-2">
                <input value={editingLoc.rack || "R1"} onChange={(e) => setEditingLoc({ ...editingLoc, rack: e.target.value })} className="w-1/2 h-9 px-2.5 border border-slate-300 rounded" placeholder="Rack" />
                <input value={editingLoc.bin || "B01"} onChange={(e) => setEditingLoc({ ...editingLoc, bin: e.target.value })} className="w-1/2 h-9 px-2.5 border border-slate-300 rounded" placeholder="Bin" />
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setLocModalOpen(false)} className="h-9 px-4 rounded border border-slate-300 font-medium">
              Hủy
            </button>
            <button type="submit" className="h-9 px-5 rounded bg-slate-950 text-white font-semibold">
              Lưu vị trí
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

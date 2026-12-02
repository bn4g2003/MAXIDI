"use client";

import React, { useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { WarehouseManagerPanel } from "@/components/erp/WarehouseManagerPanel";

export default function WarehousesPage() {
  const [subMode, setSubMode] = useState<"warehouses" | "zones" | "locations">("warehouses");

  return (
    <AppShell
      breadcrumbSection="Kho & Xuất hàng"
      breadcrumbPage="Quản trị Kho, Khu vực (Zone) & Vị trí Bin"
      subTabs={[
        { key: "warehouses", label: "Danh sách Kho (Warehouses)" },
        { key: "zones", label: "Khu vực nhiệt độ (Zones)" },
        { key: "locations", label: "Vị trí lưu trữ (Locations / Bins)" },
      ]}
      activeSubTab={subMode}
      onSelectSubTab={(k) => setSubMode(k as typeof subMode)}
    >
      <WarehouseManagerPanel subMode={subMode} onChangeSubMode={setSubMode} />
    </AppShell>
  );
}

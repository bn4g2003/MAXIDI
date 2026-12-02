"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { NotificationItem, RolePermission, User, Warehouse } from "@/types/erp";

export interface ToastMessage {
  id: string;
  type: "success" | "error" | "info" | "warning";
  title: string;
  description?: string;
}

interface ErpContextValue {
  user: User | null;
  activeWarehouseId: string;
  setActiveWarehouseId: (id: string) => void;
  warehouses: Warehouse[];
  allowedWarehouses: Warehouse[];
  canSelectAllWarehouses: boolean;
  roles: RolePermission[];
  notifications: NotificationItem[];
  unreadCount: number;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean) => void;
  warehousePickerOpen: boolean;
  setWarehousePickerOpen: (v: boolean) => void;
  loginUser: (u: User) => void;
  logoutUser: () => void;
  refreshBootstrap: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  showToast: (title: string, type?: ToastMessage["type"], description?: string) => void;
  can: (module: string, action: "view" | "create_edit" | "approve" | "cancel_adjust" | "export_print" | "admin") => boolean;
}

const DEFAULT_DEMO_USER: User = {
  id: "USR-01",
  email: "admin@maxidi.vn",
  full_name: "Phạm Gia Bảo",
  phone: "0901 234 567",
  role_code: "SUPER_ADMIN",
  role_name: "Super Admin",
  warehouse_ids: ["WH1", "WH2"],
  default_warehouse_id: "WH1",
  supplier_id: null,
  status: "ACTIVE",
  failed_attempts: 0,
  last_login_at: "2026-12-02T07:45:00.000Z",
  created_at: "2026-12-02T07:45:00.000Z",
};

const ErpContext = createContext<ErpContextValue | null>(null);

export function ErpProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(DEFAULT_DEMO_USER);
  const [activeWarehouseId, setActiveWarehouseIdState] = useState<string>("ALL");
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [roles, setRoles] = useState<RolePermission[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [warehousePickerOpen, setWarehousePickerOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      const savedUser = localStorage.getItem("maxidi_user");
      if (savedUser) {
        const parsed = JSON.parse(savedUser) as User;
        // Migrate legacy WH-01/WH-02 if stored in browser
        if (parsed.default_warehouse_id === "WH-01") parsed.default_warehouse_id = "WH1";
        if (parsed.default_warehouse_id === "WH-02") parsed.default_warehouse_id = "WH2";
        parsed.warehouse_ids = (parsed.warehouse_ids || []).map((id) =>
          id === "WH-01" ? "WH1" : id === "WH-02" ? "WH2" : id
        );
        setUser(parsed);
      }
      const savedWh = localStorage.getItem("maxidi_warehouse");
      if (savedWh) {
        setActiveWarehouseIdState(savedWh === "WH-01" ? "WH1" : savedWh === "WH-02" ? "WH2" : savedWh);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const showToast = useCallback((title: string, type: ToastMessage["type"] = "success", description?: string) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, type, title, description }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const refreshBootstrap = useCallback(async () => {
    try {
      const res = await fetch(`/api/bootstrap?warehouseId=${encodeURIComponent(activeWarehouseId)}`);
      if (!res.ok) return;
      const data = await res.json();
      setWarehouses(data.warehouses || []);
      setRoles(data.roles || []);
      setNotifications(data.notifications || []);
    } catch {
      // silent
    }
  }, [activeWarehouseId]);

  useEffect(() => {
    refreshBootstrap();
  }, [refreshBootstrap]);

  const setActiveWarehouseId = useCallback((id: string) => {
    setActiveWarehouseIdState(id);
    try {
      localStorage.setItem("maxidi_warehouse", id);
    } catch {
      // ignore
    }
  }, []);

  const canSelectAllWarehouses = useMemo(() => {
    if (!user) return false;
    if (user.role_code === "SUPER_ADMIN") return true;
    const r = roles.find((item) => item.role_code === user.role_code);
    return r?.scope_type === "ALL_WAREHOUSES";
  }, [user, roles]);

  const allowedWarehouses = useMemo(() => {
    if (canSelectAllWarehouses) return warehouses;
    const ids = user?.warehouse_ids || [];
    return warehouses.filter((w) => ids.includes(w.id));
  }, [warehouses, user, canSelectAllWarehouses]);

  // Enforce warehouse scope on client when user switches role
  useEffect(() => {
    if (!user || warehouses.length === 0) return;
    if (!canSelectAllWarehouses) {
      const allowedIds = user.warehouse_ids || [];
      if (activeWarehouseId === "ALL" || (allowedIds.length > 0 && !allowedIds.includes(activeWarehouseId))) {
        setActiveWarehouseId(user.default_warehouse_id || allowedIds[0] || "WH1");
      }
    }
  }, [user, warehouses, canSelectAllWarehouses, activeWarehouseId, setActiveWarehouseId]);

  const loginUser = useCallback(
    (u: User) => {
      setUser(u);
      const isGlobal = u.role_code === "SUPER_ADMIN" || u.role_code === "PURCHASING" || u.role_code === "QA_LEAD" || u.role_code === "VIEWER";
      const defaultWh = isGlobal ? "ALL" : u.default_warehouse_id || u.warehouse_ids?.[0] || "WH1";
      setActiveWarehouseId(defaultWh);
      try {
        localStorage.setItem("maxidi_user", JSON.stringify(u));
      } catch {
        // ignore
      }
    },
    [setActiveWarehouseId]
  );

  const logoutUser = useCallback(() => {
    setUser(null);
    try {
      localStorage.removeItem("maxidi_user");
    } catch {
      // ignore
    }
  }, []);

  const markNotificationRead = useCallback(async (id: string) => {
    setNotifications((prev) => prev.map((n) => (id === "ALL" || n.id === id ? { ...n, is_read: 1 } : n)));
    await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "notif_mark_read", id }),
    });
  }, []);

  const can = useCallback(
    (module: string, action: "view" | "create_edit" | "approve" | "cancel_adjust" | "export_print" | "admin") => {
      if (!user) return false;
      if (user.role_code === "SUPER_ADMIN") return true;
      const r = roles.find((item) => item.role_code === user.role_code);
      if (!r || !r.permissions || !r.permissions[module]) return true;
      return Boolean(r.permissions[module][action]);
    },
    [roles, user]
  );

  const unreadCount = notifications.filter((n) => n.is_read === 0).length;

  return (
    <ErpContext.Provider
      value={{
        user,
        activeWarehouseId,
        setActiveWarehouseId,
        warehouses,
        allowedWarehouses,
        canSelectAllWarehouses,
        roles,
        notifications,
        unreadCount,
        sidebarCollapsed,
        setSidebarCollapsed,
        warehousePickerOpen,
        setWarehousePickerOpen,
        loginUser,
        logoutUser,
        refreshBootstrap,
        markNotificationRead,
        showToast,
        can,
      }}
    >
      {children}
      <div className="fixed top-3 right-4 z-[100] flex flex-col gap-2 pointer-events-none max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-md border px-3.5 py-2.5 shadow-lg text-[13px] bg-white transition-all ${
              t.type === "error"
                ? "border-red-300 text-red-900"
                : t.type === "warning"
                ? "border-amber-300 text-amber-900"
                : t.type === "info"
                ? "border-blue-300 text-blue-900"
                : "border-emerald-300 text-emerald-900"
            }`}
          >
            <span
              className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                t.type === "error"
                  ? "bg-red-500"
                  : t.type === "warning"
                  ? "bg-amber-500"
                  : t.type === "info"
                  ? "bg-blue-500"
                  : "bg-emerald-500"
              }`}
            />
            <div className="min-w-0">
              <div className="font-bold text-slate-950">{t.title}</div>
              {t.description && <div className="text-slate-700 text-xs mt-0.5">{t.description}</div>}
            </div>
          </div>
        ))}
      </div>
    </ErpContext.Provider>
  );
}

export function useErp() {
  const ctx = useContext(ErpContext);
  if (!ctx) throw new Error("useErp must be used inside ErpProvider");
  return ctx;
}

"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Edit3, KeyRound, Lock, Plus, Printer, RotateCcw, Shield, Unlock } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { DataTable, type ColumnDef } from "@/components/erp/DataTable";
import { InitialAvatar, StatusBadge } from "@/components/erp/StatusBadge";
import { Modal } from "@/components/erp/Modal";
import { SlideOverDrawer } from "@/components/erp/SlideOverDrawer";
import { PrintPreviewModal } from "@/components/erp/BarcodeQr";
import { WarehouseManagerPanel } from "@/components/erp/WarehouseManagerPanel";
import { useErp } from "@/context/ErpContext";
import type { AuditLog, RolePermission, User, Warehouse } from "@/types/erp";

const MODULE_LABELS: Array<{ key: string; label: string }> = [
  { key: "dashboard", label: "Dashboard" },
  { key: "ordering", label: "Đặt hàng (PO)" },
  { key: "supplier", label: "Cổng NCC" },
  { key: "receiving", label: "Nhận hàng" },
  { key: "qc", label: "QA/QC" },
  { key: "warehouses", label: "Kho & Vị trí" },
  { key: "inventory", label: "Tồn kho" },
  { key: "picking", label: "Picking & Kiểm kê" },
  { key: "reports", label: "Báo cáo" },
  { key: "master", label: "Dữ liệu nền" },
  { key: "admin", label: "Quản trị" },
];

export default function AdminPage() {
  const { user, activeWarehouseId, showToast, refreshBootstrap } = useErp();
  const [tab, setTab] = useState<"users" | "rbac" | "warehouses" | "configs" | "templates" | "audit" | "profile">("users");
  const [loading, setLoading] = useState(true);

  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<RolePermission[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [configs, setConfigs] = useState<Array<Record<string, string>>>([]);
  const [templates, setTemplates] = useState<Array<Record<string, unknown>>>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  // Modals & Drawers
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<Partial<User>>({});
  const [drawerUser, setDrawerUser] = useState<User | null>(null);
  const [selectedRoleCode, setSelectedRoleCode] = useState<string>("WAREHOUSE_MANAGER");
  const [previewTpl, setPreviewTpl] = useState<Record<string, unknown> | null>(null);
  const [newPassword, setNewPassword] = useState("");

  const loadAdmin = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin?warehouseId=${encodeURIComponent(activeWarehouseId)}`);
      if (res.ok) {
        const d = await res.json();
        setUsers(d.users || []);
        setRoles(d.roles || []);
        setWarehouses(d.warehouses || []);
        setConfigs(d.configs || []);
        setTemplates(d.templates || []);
        setAuditLogs(d.auditLogs || []);
      }
    } finally {
      setLoading(false);
    }
  }, [activeWarehouseId]);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  const saveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "user_save",
        data: editingUser,
        actorName: user?.full_name,
        actorRole: user?.role_name,
      }),
    });
    if (res.ok) {
      showToast("Đã lưu thông tin người dùng vào SQLite");
      setUserModalOpen(false);
      loadAdmin();
      refreshBootstrap();
    }
  };

  const toggleUserLock = async (u: User) => {
    await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "user_toggle_lock", id: u.id, status: u.status, actorName: user?.full_name }),
    });
    showToast(u.status === "LOCKED" ? `Đã mở khóa ${u.full_name}` : `Đã khóa tài khoản ${u.full_name}`);
    loadAdmin();
  };

  const resetUserPassword = async (u: User) => {
    await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "user_reset_pw", id: u.id, actorName: user?.full_name }),
    });
    showToast(`Đã reset mật khẩu ${u.email} về 123456`);
  };

  const activeRole = roles.find((r) => r.role_code === selectedRoleCode) || roles[0];

  const togglePerm = async (modKey: string, actionKey: string) => {
    if (!activeRole) return;
    const nextPerms = {
      ...activeRole.permissions,
      [modKey]: {
        ...activeRole.permissions[modKey],
        [actionKey]: !activeRole.permissions[modKey]?.[actionKey as keyof (typeof activeRole.permissions)[string]],
      },
    };
    setRoles((prev) => prev.map((r) => (r.role_code === activeRole.role_code ? { ...r, permissions: nextPerms } : r)));
    await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "role_permissions",
        role_code: activeRole.role_code,
        scope_type: activeRole.scope_type,
        permissions: nextPerms,
        actorName: user?.full_name,
      }),
    });
    showToast(`Đã cập nhật quyền [${modKey}.${actionKey}] cho ${activeRole.role_name}`);
  };

  const saveConfig = async (key: string, value: string) => {
    await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "config_save", key, value, actorName: user?.full_name }),
    });
    showToast(`Đã lưu cấu hình ${key}`);
    loadAdmin();
  };

  const handleResetDemoDb = async () => {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "reset_demo" }),
    });
    const d = await res.json();
    showToast("Khôi phục dữ liệu mẫu", "info", d.message);
    loadAdmin();
    refreshBootstrap();
  };

  const userColumns: ColumnDef<User & Record<string, unknown>>[] = [
    {
      key: "full_name",
      label: "Họ tên / Email",
      render: (r) => (
        <div className="flex items-center gap-2">
          <InitialAvatar text={r.full_name} />
          <div className="min-w-0">
            <div className="font-semibold text-slate-900 truncate">{r.full_name}</div>
            <div className="text-[11px] text-slate-500 truncate">{r.email}</div>
          </div>
        </div>
      ),
    },
    {
      key: "role_name",
      label: "Vai trò RBAC",
      render: (r) => <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium text-[11px]">{r.role_name}</span>,
    },
    {
      key: "warehouse_ids",
      label: "Phạm vi kho",
      render: (r) => <span className="font-mono text-[11px]">{(r.warehouse_ids || []).join(", ")}</span>,
    },
    {
      key: "default_warehouse_id",
      label: "Kho mặc định",
      render: (r) => <span className="font-mono text-[11px]">{r.default_warehouse_id}</span>,
    },
    { key: "phone", label: "Điện thoại", render: (r) => r.phone || "—" },
    {
      key: "status",
      label: "Trạng thái",
      render: (r) => <StatusBadge value={r.status} />,
    },
    {
      key: "last_login_at",
      label: "Đăng nhập gần nhất",
      render: (r) => <span className="text-slate-500 tabular-nums">{String(r.last_login_at).slice(0, 16).replace("T", " ")}</span>,
    },
  ];

  const auditColumns: ColumnDef<AuditLog & Record<string, unknown>>[] = [
    { key: "created_at", label: "Thời gian", render: (r) => <span className="font-mono text-[11px] text-slate-500">{String(r.created_at).slice(0, 19).replace("T", " ")}</span> },
    { key: "actor_name", label: "Người thực hiện", render: (r) => <span className="font-medium text-slate-900">{r.actor_name}</span> },
    { key: "actor_role", label: "Vai trò", render: (r) => r.actor_role },
    { key: "module", label: "Phân hệ", render: (r) => <span className="px-2 py-0.5 rounded bg-slate-100 text-[11px]">{r.module}</span> },
    { key: "action", label: "Hành động", render: (r) => <span className="font-mono text-[11px] text-blue-700">{r.action}</span> },
    { key: "entity_code", label: "Chứng từ / Mã", render: (r) => <span className="font-mono font-semibold">{r.entity_code}</span> },
    { key: "warehouse_id", label: "Kho", render: (r) => <span className="font-mono">{r.warehouse_id}</span> },
    { key: "details", label: "Chi tiết thay đổi", render: (r) => <span title={r.details}>{r.details}</span> },
  ];

  return (
    <AppShell
      breadcrumbSection="Hệ thống"
      breadcrumbPage="Quản trị & Cấu hình"
      subTabs={[
        { key: "users", label: "Người dùng" },
        { key: "rbac", label: "Vai trò & RBAC" },
        { key: "warehouses", label: "Kho & Vị trí" },
        { key: "configs", label: "Cấu hình" },
        { key: "templates", label: "Mẫu in & Xuất" },
        { key: "audit", label: "Nhật ký Audit" },
        { key: "profile", label: "Hồ sơ cá nhân" },
      ]}
      activeSubTab={tab}
      onSelectSubTab={(k) => setTab(k as typeof tab)}
      topActions={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleResetDemoDb}
            className="h-8 px-2.5 rounded border border-slate-300 bg-white hover:bg-slate-50 text-[13px] font-medium text-slate-800 inline-flex items-center gap-1"
            title="Khôi phục toàn bộ SQLite về dữ liệu demo ban đầu"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
            Reset Demo DB
          </button>
          {tab === "users" && (
            <button
              type="button"
              onClick={() => {
                setEditingUser({ role_code: "QA_INSPECTOR", default_warehouse_id: warehouses[0]?.id || "WH1", warehouse_ids: [warehouses[0]?.id || "WH1"], status: "ACTIVE" });
                setUserModalOpen(true);
              }}
              className="h-8 px-3 rounded bg-slate-950 hover:bg-slate-800 text-white text-[13px] font-semibold inline-flex items-center gap-1"
            >
              <Plus className="w-4 h-4" strokeWidth={1.75} />
              Thêm người dùng
            </button>
          )}
        </div>
      }
    >
      {tab === "users" && (
        <DataTable
          data={users as Array<User & Record<string, unknown>>}
          columns={userColumns}
          rowKey={(r) => r.id}
          loading={loading}
          searchFields={(r) => [r.full_name, r.email, r.role_name, r.phone]}
          filters={[
            {
              key: "role",
              label: "Vai trò",
              options: roles.map((ro) => ({ value: ro.role_code, label: ro.role_name })),
              getValue: (r) => r.role_code,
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
            { label: "Tổng tài khoản", value: users.length },
            { label: "Đang hoạt động", value: users.filter((u) => u.status === "ACTIVE").length, tone: "emerald" },
            { label: "Đang khóa", value: users.filter((u) => u.status === "LOCKED").length, tone: "red" },
          ]}
          onRowClick={(r) => setDrawerUser(r)}
          onRefresh={loadAdmin}
          exportFileName="maxidi-users"
          renderActions={(r) => (
            <>
              <button
                type="button"
                onClick={() => {
                  setEditingUser(r);
                  setUserModalOpen(true);
                }}
                className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900"
                title="Chỉnh sửa"
              >
                <Edit3 className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
              <button
                type="button"
                onClick={() => resetUserPassword(r)}
                className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900"
                title="Reset mật khẩu về 123456"
              >
                <KeyRound className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
              <button
                type="button"
                onClick={() => toggleUserLock(r)}
                className="p-1 rounded hover:bg-red-50 text-slate-500 hover:text-red-600"
                title={r.status === "LOCKED" ? "Mở khóa" : "Khóa tài khoản"}
              >
                {r.status === "LOCKED" ? <Unlock className="w-3.5 h-3.5" strokeWidth={1.5} /> : <Lock className="w-3.5 h-3.5" strokeWidth={1.5} />}
              </button>
            </>
          )}
        />
      )}

      {tab === "rbac" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1 min-h-0">
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-md overflow-hidden flex flex-col">
            <div className="px-3 py-2 border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800">
              Danh sách Vai trò (9 Roles)
            </div>
            <div className="divide-y divide-slate-100 overflow-y-auto">
              {roles.map((r) => (
                <button
                  key={r.role_code}
                  type="button"
                  onClick={() => setSelectedRoleCode(r.role_code)}
                  className={`w-full text-left px-3 py-2.5 transition-colors ${
                    activeRole?.role_code === r.role_code ? "bg-slate-900 text-white" : "hover:bg-slate-50 text-slate-800"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">{r.role_name}</span>
                    <span className={`text-[10px] font-mono ${activeRole?.role_code === r.role_code ? "text-slate-300" : "text-slate-400"}`}>
                      {r.scope_type}
                    </span>
                  </div>
                  <div className={`text-[11px] mt-0.5 ${activeRole?.role_code === r.role_code ? "text-slate-300" : "text-slate-500"}`}>
                    {r.description}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-md overflow-hidden flex flex-col">
            <div className="px-3 py-2 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                <Shield className="w-4 h-4 text-slate-600" strokeWidth={1.5} />
                Ma trận phân quyền hành động: {activeRole?.role_name}
              </div>
              <span className="text-[11px] text-slate-500">Tick vào ô để lưu trực tiếp vào SQLite</span>
            </div>
            <div className="overflow-auto flex-1">
              <table className="w-full text-xs border-collapse">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2 text-left">Module nghiệp vụ</th>
                    <th className="px-3 py-2 text-center">Xem</th>
                    <th className="px-3 py-2 text-center">Tạo / Sửa</th>
                    <th className="px-3 py-2 text-center">Duyệt</th>
                    <th className="px-3 py-2 text-center">Hủy / Đ.Chỉnh</th>
                    <th className="px-3 py-2 text-center">Xuất / In</th>
                    <th className="px-3 py-2 text-center">Quản trị</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {MODULE_LABELS.map((m) => {
                    const p = activeRole?.permissions?.[m.key];
                    return (
                      <tr key={m.key} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-medium text-slate-800">{m.label}</td>
                        {(["view", "create_edit", "approve", "cancel_adjust", "export_print", "admin"] as const).map((act) => (
                          <td key={act} className="px-3 py-2 text-center">
                            <input
                              type="checkbox"
                              checked={Boolean(p?.[act])}
                              onChange={() => togglePerm(m.key, act)}
                              className="rounded border-slate-300 cursor-pointer"
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "warehouses" && <WarehouseManagerPanel />}

      {tab === "configs" && (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-3 py-2 border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800">
            Tham số cấu hình hệ thống (Đánh số chứng từ, Ngưỡng QC, Bảo mật &amp; QR)
          </div>
          <div className="divide-y divide-slate-100">
            {configs.map((c) => (
              <div key={c.key} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">{c.group_name}</span>
                    <span className="text-xs font-semibold text-slate-900">{c.label}</span>
                    <span className="text-[11px] font-mono text-slate-400">{c.key}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{c.description}</div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    defaultValue={c.value}
                    onBlur={(e) => {
                      if (e.target.value !== c.value) saveConfig(c.key, e.target.value);
                    }}
                    className="h-7 w-40 px-2.5 text-xs font-mono border border-slate-300 rounded focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "templates" && (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-3 py-2 border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800">
            Mẫu in PDF &amp; Mẫu xuất Excel (Version hóa)
          </div>
          <table className="w-full text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2 text-left">Mã mẫu</th>
                <th className="px-3 py-2 text-left">Tên biểu mẫu</th>
                <th className="px-3 py-2 text-left">Loại chứng từ</th>
                <th className="px-3 py-2 text-left">Định dạng</th>
                <th className="px-3 py-2 text-left">Version</th>
                <th className="px-3 py-2 text-center">QR / Chữ ký</th>
                <th className="px-3 py-2 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {templates.map((t) => (
                <tr key={String(t.id)} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-mono font-semibold">{String(t.code)}</td>
                  <td className="px-3 py-2 font-medium text-slate-900">{String(t.name)}</td>
                  <td className="px-3 py-2">{String(t.doc_type)}</td>
                  <td className="px-3 py-2">{String(t.format)}</td>
                  <td className="px-3 py-2 font-mono">{String(t.version)}</td>
                  <td className="px-3 py-2 text-center">{t.include_qr ? "Có QR" : "Không"} · {t.include_signature ? "Có chữ ký" : ""}</td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => setPreviewTpl(t)}
                      className="h-7 px-2.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-xs inline-flex items-center gap-1"
                    >
                      <Printer className="w-3.5 h-3.5" strokeWidth={1.5} />
                      Xem trước PDF
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "audit" && (
        <DataTable
          data={auditLogs as Array<AuditLog & Record<string, unknown>>}
          columns={auditColumns}
          rowKey={(r) => r.id}
          searchFields={(r) => [r.actor_name, r.module, r.action, r.entity_code, r.details]}
          onRefresh={loadAdmin}
          exportFileName="maxidi-audit-log"
        />
      )}

      {tab === "profile" && (
        <div className="max-w-2xl bg-white border border-slate-200 rounded-md p-5 space-y-4">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-200">
            <div className="w-12 h-12 rounded-full bg-slate-900 text-white font-bold text-base flex items-center justify-center">
              {user?.full_name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">{user?.full_name}</h2>
              <div className="text-xs text-slate-500">{user?.email} · {user?.role_name}</div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Phạm vi kho được cấp: {user?.warehouse_ids?.join(", ")} · Kho mặc định: {user?.default_warehouse_id}
              </div>
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await fetch("/api/auth", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "change_password",
                  userId: user?.id,
                  newPassword,
                  actorName: user?.full_name,
                  actorRole: user?.role_name,
                }),
              });
              if (res.ok) {
                showToast("Đã cập nhật mật khẩu mới");
                setNewPassword("");
              }
            }}
            className="space-y-3 max-w-sm"
          >
            <div className="text-xs font-semibold text-slate-800">Đổi mật khẩu tài khoản</div>
            <input
              type="password"
              required
              minLength={4}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Nhập mật khẩu mới (>= 4 ký tự)"
              className="w-full h-8 px-3 text-xs border border-slate-300 rounded"
            />
            <button type="submit" className="h-8 px-3.5 rounded bg-slate-900 text-white text-xs font-medium">
              Cập nhật mật khẩu
            </button>
          </form>
        </div>
      )}

      {/* User Drawer */}
      <SlideOverDrawer
        open={Boolean(drawerUser)}
        onClose={() => setDrawerUser(null)}
        title={drawerUser?.full_name || ""}
        subtitle={`${drawerUser?.email} · ${drawerUser?.role_name}`}
      >
        {drawerUser && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded border border-slate-200">
              <div><span className="text-slate-500">Vai trò:</span> <span className="font-semibold">{drawerUser.role_name}</span></div>
              <div><span className="text-slate-500">Trạng thái:</span> <StatusBadge value={drawerUser.status} /></div>
              <div><span className="text-slate-500">Kho được cấp:</span> <span className="font-mono">{drawerUser.warehouse_ids.join(", ")}</span></div>
              <div><span className="text-slate-500">Kho mặc định:</span> <span className="font-mono">{drawerUser.default_warehouse_id}</span></div>
              <div><span className="text-slate-500">Điện thoại:</span> {drawerUser.phone}</div>
              <div><span className="text-slate-500">Đăng nhập cuối:</span> {String(drawerUser.last_login_at).slice(0, 16)}</div>
            </div>
          </div>
        )}
      </SlideOverDrawer>

      {/* Create/Edit User Modal with Multi-select Warehouse Scope & Default Warehouse Validation */}
      <Modal open={userModalOpen} onClose={() => setUserModalOpen(false)} title={editingUser.id ? "Cập nhật người dùng & Phạm vi Kho" : "Thêm người dùng mới"} maxWidth="max-w-xl">
        <form onSubmit={saveUser} className="space-y-3.5 text-[13px]">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Họ và tên *</label>
              <input required value={editingUser.full_name || ""} onChange={(e) => setEditingUser({ ...editingUser, full_name: e.target.value })} className="w-full h-9 px-2.5 border border-slate-300 rounded" />
            </div>
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Email *</label>
              <input required type="email" disabled={Boolean(editingUser.id)} value={editingUser.email || ""} onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })} className="w-full h-9 px-2.5 border border-slate-300 rounded disabled:bg-slate-100" />
            </div>
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Vai trò RBAC</label>
              <select value={editingUser.role_code || "QA_INSPECTOR"} onChange={(e) => setEditingUser({ ...editingUser, role_code: e.target.value as User["role_code"] })} className="w-full h-9 px-2 border border-slate-300 rounded">
                {roles.map((r) => (
                  <option key={r.role_code} value={r.role_code}>{r.role_name} ({r.scope_type})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Số điện thoại</label>
              <input value={editingUser.phone || ""} onChange={(e) => setEditingUser({ ...editingUser, phone: e.target.value })} className="w-full h-9 px-2.5 border border-slate-300 rounded" />
            </div>
          </div>

          {/* Multi-select Warehouse Scope */}
          <div className="p-3 rounded-md border border-slate-300 bg-slate-50 space-y-2.5">
            <div>
              <label className="block font-semibold text-slate-900 mb-1.5">Phạm vi Kho được phân quyền (Multi-select) *</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {warehouses.map((w) => {
                  const selectedIds = editingUser.warehouse_ids || [];
                  const checked = selectedIds.includes(w.id);
                  return (
                    <label
                      key={w.id}
                      className={`flex items-center gap-2 p-2 rounded border cursor-pointer text-xs ${
                        checked ? "border-slate-900 bg-white font-semibold text-slate-950" : "border-slate-200 bg-white/60 text-slate-700"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          let next = checked
                            ? selectedIds.filter((x) => x !== w.id)
                            : [...selectedIds, w.id];
                          if (next.length === 0) next = [w.id]; // Require at least 1 warehouse
                          const nextDefault = next.includes(editingUser.default_warehouse_id || "")
                            ? editingUser.default_warehouse_id
                            : next[0];
                          setEditingUser({ ...editingUser, warehouse_ids: next, default_warehouse_id: nextDefault });
                        }}
                      />
                      <span className="truncate">{w.code} — {w.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-900 mb-1">Kho mặc định (Phải nằm trong phạm vi đã chọn)</label>
              <select
                value={editingUser.default_warehouse_id || editingUser.warehouse_ids?.[0] || "WH1"}
                onChange={(e) => setEditingUser({ ...editingUser, default_warehouse_id: e.target.value })}
                className="w-full h-9 px-2.5 border border-slate-300 rounded bg-white font-medium"
              >
                {warehouses
                  .filter((w) => (editingUser.warehouse_ids || []).includes(w.id))
                  .map((w) => (
                    <option key={w.id} value={w.id}>{w.code} — {w.name}</option>
                  ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setUserModalOpen(false)} className="h-9 px-4 rounded border border-slate-300 font-medium">Hủy</button>
            <button type="submit" className="h-9 px-5 rounded bg-slate-950 text-white font-semibold">Lưu người dùng</button>
          </div>
        </form>
      </Modal>

      {/* Print Template Preview */}
      {previewTpl && (
        <PrintPreviewModal
          open={Boolean(previewTpl)}
          onClose={() => setPreviewTpl(null)}
          title={String(previewTpl.name)}
          docCode={`${String(previewTpl.code)} (${String(previewTpl.version)})`}
          headerNote={String(previewTpl.header_note)}
          footerNote={String(previewTpl.footer_note)}
          metaRows={[
            { label: "Loại chứng từ", value: String(previewTpl.doc_type) },
            { label: "Phiên bản mẫu", value: String(previewTpl.version) },
            { label: "Kho áp dụng", value: "MAXIDI Ware House 1 & 2" },
            { label: "Ngày hiệu lực", value: "02/12/2026" },
          ]}
          tableHeaders={["STT", "Mã PLU", "Tên hàng hóa / Nội dung mẫu", "ĐVT", "Số lượng"]}
          tableRows={[
            [1, "PLU-1001", "Cà chua Beef Đà Lạt Loại 1 (Mẫu minh họa)", "Kg", 300],
            [2, "PLU-2001", "Thịt Ba Rọi Heo Mát MEATDeli (Khay 400g)", "Khay", 250],
          ]}
        />
      )}
    </AppShell>
  );
}

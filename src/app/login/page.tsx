"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Lock, Mail, ShieldCheck, UserCheck, Warehouse as WarehouseIcon } from "lucide-react";
import { useErp } from "@/context/ErpContext";
import { Modal } from "@/components/erp/Modal";
import type { User } from "@/types/erp";

export default function LoginPage() {
  const router = useRouter();
  const { loginUser, setWarehousePickerOpen, showToast } = useErp();

  const [email, setEmail] = useState("admin@maxidi.vn");
  const [password, setPassword] = useState("123456");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [demoUsers, setDemoUsers] = useState<User[]>([]);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");

  useEffect(() => {
    fetch("/api/bootstrap")
      .then((r) => r.json())
      .then((d) => setDemoUsers(d.users || []))
      .catch(() => {});
  }, []);

  const handleLogin = async (e?: React.FormEvent, override?: { email: string; quickDemo?: boolean; googleSso?: boolean }) => {
    e?.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "login",
          email: override?.email || email,
          password,
          quickDemo: override?.quickDemo,
          googleSso: override?.googleSso,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Đăng nhập thất bại");
        return;
      }
      loginUser(data.user);
      showToast(`Đăng nhập thành công: ${data.user.full_name}`, "success", `Vai trò: ${data.user.role_name}`);
      if (data.user.role_code === "SUPPLIER") {
        router.push("/supplier-portal");
      } else {
        setWarehousePickerOpen(true);
        router.push("/");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "forgot_password", email: forgotEmail }),
    });
    const d = await res.json();
    showToast("Yêu cầu đặt lại mật khẩu", "info", d.message);
    setForgotOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-200/70 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl bg-white border border-slate-300 rounded-lg shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Login Form (#1) */}
        <div className="lg:col-span-5 p-7 border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-9 h-9 rounded-md bg-slate-950 text-white flex items-center justify-center font-bold text-base">
                M
              </div>
              <div>
                <div className="text-base font-bold text-slate-950">MAXIDI WMS &amp; QA/QC</div>
                <div className="text-xs text-slate-600">Hệ thống Quản trị Kho &amp; Kiểm soát Chất lượng</div>
              </div>
            </div>

            <h1 className="text-lg font-bold text-slate-950">Đăng nhập hệ thống</h1>
            <p className="text-[13px] text-slate-600 mt-1">
              Phân quyền theo Vai trò + Kho làm việc + Nhà cung cấp. Tự khóa sau 5 lần sai mật khẩu.
            </p>

            {error && (
              <div className="mt-4 p-3 rounded bg-red-50 border border-red-300 text-[13px] text-red-800 font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleLogin} className="mt-5 space-y-4">
              <div>
                <label className="block text-[13px] font-semibold text-slate-800 mb-1">Email đăng nhập</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" strokeWidth={1.75} />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-9 pl-9 pr-3 text-[13px] text-slate-900 border border-slate-300 rounded focus:outline-none focus:border-slate-950"
                    placeholder="name@maxidi.vn"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[13px] font-semibold text-slate-800">Mật khẩu</label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotEmail(email);
                      setForgotOpen(true);
                    }}
                    className="text-xs font-medium text-blue-700 hover:underline"
                  >
                    Quên mật khẩu?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" strokeWidth={1.75} />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full h-9 pl-9 pr-3 text-[13px] text-slate-900 border border-slate-300 rounded focus:outline-none focus:border-slate-950"
                    placeholder="••••••"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-9 rounded bg-slate-950 text-white text-[13px] font-semibold hover:bg-slate-800 disabled:opacity-50"
              >
                {loading ? "Đang xác thực..." : "Đăng nhập"}
              </button>

              <button
                type="button"
                onClick={() => handleLogin(undefined, { email: "admin@maxidi.vn", quickDemo: true, googleSso: true })}
                className="w-full h-9 rounded border border-slate-300 bg-white hover:bg-slate-50 text-[13px] font-semibold text-slate-800 inline-flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4 text-slate-700" strokeWidth={1.75} />
                Đăng nhập nhanh qua Google Workspace (Demo)
              </button>
            </form>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-200 text-xs text-slate-500 flex items-center justify-between">
            <span>Mật khẩu demo mặc định: <code className="font-mono font-semibold text-slate-800">123456</code></span>
            <span>SQLite Persistent Demo</span>
          </div>
        </div>

        {/* Right: Quick Demo Role Switcher */}
        <div className="lg:col-span-7 p-6 bg-slate-50">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Chọn nhanh tài khoản theo Vai trò (Thuyết trình Demo)
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Click bất kỳ tài khoản bên dưới để kiểm chứng phân quyền RBAC đa kho &amp; Cổng NCC
              </p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded bg-white border border-slate-300 text-slate-700">
              {demoUsers.length} tài khoản
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[440px] overflow-y-auto pr-1">
            {demoUsers.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => handleLogin(undefined, { email: u.email, quickDemo: true })}
                className="text-left p-3 rounded-md border border-slate-300 bg-white hover:border-slate-950 hover:shadow-sm transition-all flex items-start gap-2.5"
              >
                <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-800 flex items-center justify-center shrink-0 mt-0.5">
                  <UserCheck className="w-4 h-4" strokeWidth={1.75} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[13px] font-bold text-slate-950 truncate">{u.full_name}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-800 font-semibold shrink-0">
                      {u.role_code}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 truncate mt-0.5">{u.email}</div>
                  <div className="flex items-center gap-2 mt-1 text-[11px] font-medium text-slate-500">
                    <span className="inline-flex items-center gap-0.5">
                      <WarehouseIcon className="w-3 h-3" strokeWidth={1.75} />
                      {u.warehouse_ids?.join(", ") || u.default_warehouse_id}
                    </span>
                    <span>· {u.role_name}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      <Modal open={forgotOpen} onClose={() => setForgotOpen(false)} title="Khôi phục mật khẩu">
        <form onSubmit={handleForgot} className="space-y-3">
          <p className="text-xs text-slate-600">Nhập email tài khoản để nhận liên kết đặt lại mật khẩu và ghi nhật ký bảo mật.</p>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-2.5 top-2" strokeWidth={1.5} />
              <input
                type="email"
                required
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                className="w-full h-8 pl-9 pr-3 text-xs border border-slate-300 rounded"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setForgotOpen(false)} className="h-8 px-3 rounded border border-slate-300 text-xs">
              Hủy
            </button>
            <button type="submit" className="h-8 px-3 rounded bg-slate-900 text-white text-xs font-medium">
              Gửi yêu cầu
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

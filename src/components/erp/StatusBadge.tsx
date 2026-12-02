"use client";

import React from "react";

const STATUS_MAP: Record<string, { label: string; cls: string }> = {
  ACTIVE: { label: "Hoạt động", cls: "bg-emerald-50 text-emerald-800 border-emerald-300" },
  LOCKED: { label: "Đã khóa", cls: "bg-red-50 text-red-800 border-red-300" },
  INACTIVE: { label: "Ngừng dùng", cls: "bg-slate-100 text-slate-700 border-slate-300" },
  SUSPENDED: { label: "Tạm ngừng", cls: "bg-red-50 text-red-800 border-red-300" },
  ARCHIVED: { label: "Lưu trữ", cls: "bg-slate-100 text-slate-600 border-slate-300" },
  DRAFT: { label: "Nháp", cls: "bg-slate-100 text-slate-800 border-slate-300" },
  PENDING_APPROVAL: { label: "Chờ duyệt", cls: "bg-amber-50 text-amber-800 border-amber-300" },
  APPROVED: { label: "Đã duyệt", cls: "bg-blue-50 text-blue-800 border-blue-300" },
  SENT_TO_SUPPLIER: { label: "Đã gửi NCC", cls: "bg-indigo-50 text-indigo-800 border-indigo-300" },
  SUPPLIER_CONFIRMED: { label: "NCC xác nhận", cls: "bg-cyan-50 text-cyan-800 border-cyan-300" },
  IN_TRANSIT: { label: "Đang giao", cls: "bg-violet-50 text-violet-800 border-violet-300" },
  PARTIALLY_RECEIVED: { label: "Nhận một phần", cls: "bg-orange-50 text-orange-800 border-orange-300" },
  COMPLETED: { label: "Hoàn tất", cls: "bg-emerald-50 text-emerald-800 border-emerald-300" },
  CANCELLED: { label: "Đã hủy", cls: "bg-red-50 text-red-800 border-red-300" },
  CONFIRMED: { label: "Đủ 100%", cls: "bg-emerald-50 text-emerald-800 border-emerald-300" },
  PARTIAL: { label: "Một phần", cls: "bg-amber-50 text-amber-800 border-amber-300" },
  REJECTED: { label: "Từ chối", cls: "bg-red-50 text-red-800 border-red-300" },
  ARRIVED: { label: "Đã tới kho", cls: "bg-blue-50 text-blue-800 border-blue-300" },
  WAITING: { label: "Chờ xe", cls: "bg-slate-100 text-slate-800 border-slate-300" },
  RECEIVING: { label: "Đang nhận", cls: "bg-blue-50 text-blue-800 border-blue-300" },
  LATE: { label: "Trễ hẹn", cls: "bg-red-50 text-red-800 border-red-300" },
  PENDING_QC: { label: "Chờ QC", cls: "bg-amber-50 text-amber-800 border-amber-300" },
  PARTIAL_QC: { label: "QC một phần", cls: "bg-orange-50 text-orange-800 border-orange-300" },
  PENDING: { label: "Chờ kiểm", cls: "bg-amber-50 text-amber-800 border-amber-300" },
  IN_PROGRESS: { label: "Đang xử lý", cls: "bg-blue-50 text-blue-800 border-blue-300" },
  PASSED: { label: "Đạt chuẩn", cls: "bg-emerald-50 text-emerald-800 border-emerald-300" },
  PASS: { label: "Đạt", cls: "bg-emerald-50 text-emerald-800 border-emerald-300" },
  PARTIAL_PASS: { label: "Đạt một phần", cls: "bg-orange-50 text-orange-800 border-orange-300" },
  PARTIAL_FAIL: { label: "Lỗi nhẹ", cls: "bg-orange-50 text-orange-800 border-orange-300" },
  FAILED: { label: "Không đạt", cls: "bg-red-50 text-red-800 border-red-300" },
  FAIL: { label: "Không đạt", cls: "bg-red-50 text-red-800 border-red-300" },
  REINSPECT: { label: "Kiểm lại", cls: "bg-purple-50 text-purple-800 border-purple-300" },
  AVAILABLE: { label: "Khả dụng", cls: "bg-emerald-50 text-emerald-800 border-emerald-300" },
  QUARANTINE: { label: "Quarantine", cls: "bg-red-50 text-red-800 border-red-300" },
  RESERVED: { label: "Đã giữ tồn", cls: "bg-indigo-50 text-indigo-800 border-indigo-300" },
  PICKING: { label: "Đang lấy hàng", cls: "bg-blue-50 text-blue-800 border-blue-300" },
  PICKED: { label: "Đã lấy đủ", cls: "bg-cyan-50 text-cyan-800 border-cyan-300" },
  SHIPPED: { label: "Đã xuất kho", cls: "bg-emerald-50 text-emerald-800 border-emerald-300" },
  PENDING_PICKUP: { label: "Chờ NCC thu hồi", cls: "bg-amber-50 text-amber-800 border-amber-300" },
  SUPPLIER_ACK: { label: "NCC đã xác nhận", cls: "bg-blue-50 text-blue-800 border-blue-300" },
  RETURNED: { label: "Đã trả xong", cls: "bg-emerald-50 text-emerald-800 border-emerald-300" },
  NEW: { label: "Mới tiếp nhận", cls: "bg-amber-50 text-amber-800 border-amber-300" },
  TRIAGING: { label: "Đang phân loại", cls: "bg-blue-50 text-blue-800 border-blue-300" },
  CAPA_IN_PROGRESS: { label: "Đang xử lý CAPA", cls: "bg-purple-50 text-purple-800 border-purple-300" },
  CLOSED: { label: "Đã đóng", cls: "bg-emerald-50 text-emerald-800 border-emerald-300" },
  CRITICAL: { label: "Nghiêm trọng", cls: "bg-red-50 text-red-800 border-red-300" },
  MAJOR: { label: "Lớn", cls: "bg-orange-50 text-orange-800 border-orange-300" },
  MINOR: { label: "Nhẹ", cls: "bg-slate-100 text-slate-700 border-slate-300" },
  HIGH: { label: "Ưu tiên cao", cls: "bg-red-50 text-red-800 border-red-300" },
  NORMAL: { label: "Bình thường", cls: "bg-slate-100 text-slate-700 border-slate-300" },
  LOW: { label: "Thấp", cls: "bg-slate-100 text-slate-600 border-slate-300" },
};

export function StatusBadge({ value, customLabel }: { value: string; customLabel?: string }) {
  const m = STATUS_MAP[value] || { label: value, cls: "bg-slate-100 text-slate-800 border-slate-300" };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${m.cls}`}>
      {customLabel || m.label}
    </span>
  );
}

const AVATAR_COLORS = [
  "bg-blue-600",
  "bg-indigo-600",
  "bg-emerald-600",
  "bg-cyan-600",
  "bg-violet-600",
  "bg-amber-600",
  "bg-rose-600",
];

export function InitialAvatar({ text }: { text: string }) {
  const clean = (text || "M").trim();
  const char = clean.charAt(0).toUpperCase();
  let sum = 0;
  for (let i = 0; i < clean.length; i++) sum += clean.charCodeAt(i);
  const color = AVATAR_COLORS[sum % AVATAR_COLORS.length];
  return (
    <span
      className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold text-white shrink-0 ${color}`}
    >
      {char}
    </span>
  );
}

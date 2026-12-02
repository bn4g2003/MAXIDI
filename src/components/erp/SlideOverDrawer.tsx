"use client";

import React, { useEffect } from "react";
import { ExternalLink, X } from "lucide-react";
import Link from "next/link";

export function SlideOverDrawer({
  open,
  onClose,
  title,
  subtitle,
  detailHref,
  detailLabel = "Mở trang chi tiết 360°",
  widthClass = "max-w-xl",
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  detailHref?: string;
  detailLabel?: string;
  widthClass?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/30" onClick={onClose}>
      <div
        className={`w-full ${widthClass} bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col animate-in slide-in-from-right duration-150`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50">
          <div className="min-w-0">
            <div className="text-base font-bold text-slate-950 truncate">{title}</div>
            {subtitle && <div className="text-[13px] text-slate-600 truncate">{subtitle}</div>}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {detailHref && (
              <Link
                href={detailHref}
                onClick={onClose}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
              >
                <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
                {detailLabel}
              </Link>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded hover:bg-slate-200/70 text-slate-500 hover:text-slate-800"
              title="Đóng (Esc)"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-4">{children}</div>
        {footer && (
          <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

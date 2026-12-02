"use client";

import React from "react";
import { Printer } from "lucide-react";
import { Modal } from "./Modal";

export function BarcodeSvg({ value, height = 44 }: { value: string; height?: number }) {
  const chars = (value || "MAXIDI").split("");
  const bars: Array<{ x: number; w: number }> = [];
  let x = 8;
  chars.forEach((ch, idx) => {
    const code = ch.charCodeAt(0) + idx * 7;
    const w1 = (code % 3) + 1;
    const g1 = ((code >> 1) % 2) + 1;
    const w2 = ((code >> 2) % 3) + 1;
    const g2 = ((code >> 3) % 2) + 1.5;
    bars.push({ x, w: w1 });
    x += w1 + g1;
    bars.push({ x, w: w2 });
    x += w2 + g2;
  });
  const totalWidth = Math.max(180, x + 8);

  return (
    <div className="inline-flex flex-col items-center bg-white border border-slate-200 rounded p-2">
      <svg width={totalWidth} height={height} viewBox={`0 0 ${totalWidth} ${height}`}>
        {bars.map((b, i) => (
          <rect key={i} x={b.x} y={2} width={b.w} height={height - 4} fill="#0f172a" />
        ))}
      </svg>
      <span className="text-[11px] font-mono tracking-widest text-slate-700 mt-1">{value}</span>
    </div>
  );
}

export function QrSvg({ value, size = 112 }: { value: string; size?: number }) {
  const grid = 21;
  const cell = size / grid;
  const cells: Array<{ r: number; c: number }> = [];

  const inFinder = (r: number, c: number) =>
    (r < 7 && c < 7) || (r < 7 && c >= grid - 7) || (r >= grid - 7 && c < 7);

  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      if (inFinder(r, c)) {
        const lr = r >= grid - 7 ? r - (grid - 7) : r;
        const lc = c >= grid - 7 ? c - (grid - 7) : c;
        const border = lr === 0 || lr === 6 || lc === 0 || lc === 6;
        const center = lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4;
        if (border || center) cells.push({ r, c });
      } else {
        const bit = ((hash >>> ((r * grid + c) % 24)) ^ (r * 31 + c * 17)) & 1;
        if (bit === 1) cells.push({ r, c });
      }
    }
  }

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="bg-white border border-slate-200 p-1 rounded">
      {cells.map((pt, idx) => (
        <rect key={idx} x={pt.c * cell} y={pt.r * cell} width={cell} height={cell} fill="#0f172a" />
      ))}
    </svg>
  );
}

export function PrintPreviewModal({
  open,
  onClose,
  title,
  docCode,
  headerNote = "CÔNG TY CỔ PHẦN MAXIDI VIỆT NAM — HỆ THỐNG QUẢN TRỊ KHO & CHẤT LƯỢNG",
  footerNote = "Chứng từ được khởi tạo từ MAXIDI WMS/QMS Enterprise. Đã ghi nhật ký truy xuất.",
  metaRows,
  tableHeaders,
  tableRows,
  signatures = ["Người lập phiếu", "Bộ phận QA/QC", "Trưởng kho / NCC"],
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  docCode: string;
  headerNote?: string;
  footerNote?: string;
  metaRows: Array<{ label: string; value: string }>;
  tableHeaders: string[];
  tableRows: Array<Array<string | number>>;
  signatures?: string[];
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Xem trước bản in PDF — ${docCode}`}
      maxWidth="max-w-3xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3 rounded border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Đóng
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="h-8 px-3.5 rounded bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 inline-flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" strokeWidth={1.5} />
            In / Lưu PDF
          </button>
        </>
      }
    >
      <div className="bg-white border border-slate-300 rounded p-6 text-slate-900 text-xs space-y-4">
        <div className="flex items-start justify-between border-b border-slate-300 pb-3">
          <div>
            <div className="text-[11px] font-semibold text-slate-500 uppercase">{headerNote}</div>
            <h2 className="text-base font-bold text-slate-900 mt-1">{title}</h2>
            <div className="text-xs text-slate-600 mt-0.5">Mã chứng từ: <span className="font-mono font-semibold">{docCode}</span></div>
          </div>
          <QrSvg value={`MAXIDI:${docCode}`} size={72} />
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 bg-slate-50 p-3 rounded border border-slate-200">
          {metaRows.map((m, i) => (
            <div key={i} className="flex items-center justify-between gap-2 border-b border-dashed border-slate-200 pb-1">
              <span className="text-slate-500">{m.label}:</span>
              <span className="font-medium text-slate-900 text-right">{m.value}</span>
            </div>
          ))}
        </div>

        <table className="w-full border-collapse border border-slate-300 text-xs">
          <thead className="bg-slate-100">
            <tr>
              {tableHeaders.map((h, i) => (
                <th key={i} className="border border-slate-300 px-2.5 py-1.5 text-left font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tableRows.map((r, idx) => (
              <tr key={idx}>
                {r.map((cell, ci) => (
                  <td key={ci} className="border border-slate-300 px-2.5 py-1.5">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        <div className="grid grid-cols-3 gap-4 pt-4 text-center">
          {signatures.map((s, idx) => (
            <div key={idx} className="space-y-10">
              <div className="font-semibold text-slate-700">{s}</div>
              <div className="text-[11px] text-slate-400">(Ký và ghi rõ họ tên)</div>
            </div>
          ))}
        </div>

        <div className="pt-3 border-t border-slate-200 text-[11px] text-slate-500 flex items-center justify-between">
          <span>{footerNote}</span>
          <span>Ngày in: {new Date().toLocaleDateString("vi-VN")}</span>
        </div>
      </div>
    </Modal>
  );
}

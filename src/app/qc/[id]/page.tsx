"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Camera, CheckCircle2, Lock, Printer, ShieldAlert } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/erp/StatusBadge";
import { PrintPreviewModal } from "@/components/erp/BarcodeQr";
import { useErp } from "@/context/ErpContext";

export default function QcInspectionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, showToast } = useErp();

  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [results, setResults] = useState<Array<Record<string, unknown>>>([]);
  const [decision, setDecision] = useState<"ACCEPT_ALL" | "ACCEPT_PARTIAL" | "RETURN" | "QUARANTINE" | "REINSPECT">("ACCEPT_ALL");
  const [acceptedQty, setAcceptedQty] = useState(0);
  const [rejectedQty, setRejectedQty] = useState(0);
  const [defectCode, setDefectCode] = useState("ERR-CQ01");
  const [defectNote, setDefectNote] = useState("");
  const [printOpen, setPrintOpen] = useState(false);

  const loadQc = useCallback(async () => {
    const res = await fetch(`/api/qc/${id}`);
    if (res.ok) {
      const d = await res.json();
      setData(d);
      setResults(d.results || []);
      const qc = d.qc;
      if (qc) {
        const total = Number(qc.inspected_qty || 0);
        setAcceptedQty(qc.accepted_qty || total);
        setRejectedQty(qc.rejected_qty || 0);
        setDefectCode(qc.defect_code || "ERR-CQ01");
        setDefectNote(qc.defect_note || "");
        if (qc.decision && qc.decision !== "NONE") setDecision(qc.decision);
      }
    }
  }, [id]);

  useEffect(() => {
    loadQc();
  }, [loadQc]);

  const qc = data?.qc as Record<string, unknown> | undefined;
  const standard = data?.standard as Record<string, unknown> | undefined;
  const attachments = (data?.attachments || []) as Array<Record<string, unknown>>;
  const defectCodes = (data?.defectCodes || []) as Array<Record<string, unknown>>;

  const handleDecisionChange = (val: typeof decision) => {
    setDecision(val);
    const total = Number(qc?.inspected_qty || 0);
    if (val === "ACCEPT_ALL") {
      setAcceptedQty(total);
      setRejectedQty(0);
    } else if (val === "RETURN" || val === "QUARANTINE") {
      setAcceptedQty(0);
      setRejectedQty(total);
    } else if (val === "ACCEPT_PARTIAL") {
      const rej = Math.max(1, Math.round(total * 0.1));
      setAcceptedQty(total - rej);
      setRejectedQty(rej);
    }
  };

  const submitDecision = async () => {
    if (!qc) return;
    const res = await fetch(`/api/qc/${qc.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "submit_decision",
        decision,
        acceptedQty,
        rejectedQty,
        defectCode: rejectedQty > 0 ? defectCode : null,
        defectNote,
        results,
        actorUserId: user?.id,
        actorName: user?.full_name,
        actorRole: user?.role_name,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      showToast(`Đã chốt quyết định QA (${decision}) cho ${qc.qc_number}`, "success", "Tồn kho, Putaway và Phiếu trả NCC đã tự động cập nhật trong SQLite!");
      loadQc();
    } else {
      showToast("Không thể chốt quyết định QC", "error", d.error);
    }
  };

  const addBatchPhoto = async () => {
    if (!qc) return;
    await fetch(`/api/qc/${qc.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add_photo",
        file_name: `qc-${qc.lot_code}-${attachments.length + 1}.jpg`,
        caption: `Ảnh kiểm tra thực tế ${qc.plu} bởi ${user?.full_name}`,
        actorName: user?.full_name,
      }),
    });
    showToast("Đã đính kèm ảnh bằng chứng QC");
    loadQc();
  };

  return (
    <AppShell
      breadcrumbSection="QA/QC / Phiếu kiểm & Quyết định QA"
      breadcrumbPage={qc ? String(qc.qc_number) : "Phiếu kiểm QC"}
      topActions={
        <div className="flex items-center gap-1.5">
          <Link href="/qc" className="h-7 px-2.5 rounded border border-slate-200 bg-white text-xs inline-flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            Hàng chờ QC
          </Link>
          {qc && (
            <button type="button" onClick={() => setPrintOpen(true)} className="h-7 px-2.5 rounded border border-slate-200 bg-white text-xs inline-flex items-center gap-1">
              <Printer className="w-3.5 h-3.5" strokeWidth={1.5} />
              In Phiếu QC PDF
            </button>
          )}
        </div>
      }
    >
      {qc && (
        <div className="space-y-3">
          {/* Sticky Header */}
          <div className="bg-white border border-slate-200 rounded-md p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-900 text-white">{String(qc.qc_number)}</span>
                <h1 className="text-sm font-bold text-slate-900">{String(qc.plu)} — {String(qc.product_name)}</h1>
                <StatusBadge value={String(qc.status)} />
                {qc.is_locked === 1 && (
                  <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                    <Lock className="w-3 h-3" strokeWidth={1.5} /> Đã chốt &amp; Khóa phiếu
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Lot: <strong className="font-mono text-slate-800">{String(qc.lot_code)}</strong> · PO: <span className="font-mono">{String(qc.po_number)}</span> · NCC: {String(qc.supplier_name)} · Tiêu chuẩn: <strong>{String(standard?.code)} ({String(qc.standard_version)})</strong>
              </div>
            </div>
            <div className="text-xs text-right">
              <div className="text-slate-400">Tổng lượng cần kiểm</div>
              <div className="text-base font-bold text-slate-900 tabular-nums">{String(qc.inspected_qty)}</div>
            </div>
          </div>

          {/* Dual-Pane Inspection + QA Decision (#37 & #38) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            {/* Left Pane: Checklist Criteria 1.1 - 9.1 */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="px-3 py-2 border-b border-slate-200 bg-slate-50 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">Bảng tiêu chí kiểm tra ({String(standard?.code)} {String(qc.standard_version)})</span>
                <span className="text-[11px] text-slate-500">{String(standard?.inspection_guide || "")}</span>
              </div>
              <table className="w-full text-xs border-collapse">
                <thead className="bg-slate-50/70 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2 text-left">Mã / Tiêu chí</th>
                    <th className="px-3 py-2 text-left">Ngưỡng chuẩn</th>
                    <th className="px-3 py-2 text-left">Giá trị đo thực tế</th>
                    <th className="px-3 py-2 text-left">Kết quả</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {results.map((r, idx) => (
                    <tr key={String(r.id)}>
                      <td className="px-3 py-2">
                        <div className="font-semibold text-slate-900">
                          <span className="font-mono text-slate-500 mr-1.5">{String(r.criterion_code)}</span>
                          {String(r.criterion_name)}
                        </div>
                        <div className="text-[10px] text-slate-400">{String(r.group_name)}</div>
                      </td>
                      <td className="px-3 py-2 font-mono text-emerald-700">{String(r.pass_threshold)}</td>
                      <td className="px-3 py-2">
                        <input
                          disabled={qc.is_locked === 1}
                          value={String(r.measured_value || "")}
                          onChange={(e) => setResults((prev) => prev.map((x, i) => (i === idx ? { ...x, measured_value: e.target.value } : x)))}
                          placeholder="Nhập giá trị đo..."
                          className="w-full h-7 px-2 border border-slate-300 rounded disabled:bg-slate-100"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <select
                          disabled={qc.is_locked === 1}
                          value={String(r.result || "PASS")}
                          onChange={(e) => setResults((prev) => prev.map((x, i) => (i === idx ? { ...x, result: e.target.value } : x)))}
                          className={`h-7 px-2 border rounded font-medium ${
                            r.result === "FAIL" ? "border-red-300 bg-red-50 text-red-700" : r.result === "PASS" ? "border-emerald-300 bg-emerald-50 text-emerald-700" : "border-slate-300"
                          }`}
                        >
                          <option value="PASS">ĐẠT (PASS)</option>
                          <option value="FAIL">LỖI (FAIL)</option>
                          <option value="NA">N/A</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Right Pane: Batch Photos + QA Decision (#38) */}
            <div className="lg:col-span-5 space-y-3">
              {/* Photos */}
              <div className="bg-white border border-slate-200 rounded-md p-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-800">Ảnh bằng chứng hàng loạt ({attachments.length})</span>
                  <button type="button" onClick={addBatchPhoto} className="h-7 px-2.5 rounded border border-slate-300 hover:bg-slate-50 inline-flex items-center gap-1">
                    <Camera className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Chụp / Đính kèm ảnh
                  </button>
                </div>
                {attachments.length === 0 ? (
                  <div className="py-4 text-center text-slate-400 border border-dashed border-slate-200 rounded">Chưa có ảnh kiểm tra. Bấm nút trên để chụp/đính kèm.</div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {attachments.map((att) => (
                      <div key={String(att.id)} className="border border-slate-200 rounded p-1.5">
                        <div className="h-16 rounded flex items-center justify-center text-white text-[10px] font-mono px-2 text-center" style={{ backgroundColor: String(att.color_hex || "#2563eb") }}>
                          {String(att.file_name)}
                        </div>
                        <div className="text-[10px] text-slate-600 mt-1 truncate" title={String(att.caption)}>{String(att.caption)}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* QA Decision Panel */}
              <div className="bg-white border border-slate-200 rounded-md p-3.5 space-y-3 text-xs">
                <div className="font-semibold text-slate-900 flex items-center gap-1.5 pb-2 border-b border-slate-100">
                  <ShieldAlert className="w-4 h-4 text-slate-700" strokeWidth={1.5} />
                  Quyết định QA/QC Lead (#38)
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Hình thức xử lý lô hàng</label>
                  <select
                    disabled={qc.is_locked === 1}
                    value={decision}
                    onChange={(e) => handleDecisionChange(e.target.value as typeof decision)}
                    className="w-full h-8 px-2 border border-slate-300 rounded font-semibold disabled:bg-slate-100"
                  >
                    <option value="ACCEPT_ALL">Nhận toàn bộ → Đưa vào Tồn khả dụng &amp; Putaway</option>
                    <option value="ACCEPT_PARTIAL">Nhận một phần → Tách phần đạt / phần trả NCC</option>
                    <option value="RETURN">Trả hàng toàn bộ NCC → Tạo Phiếu trả hàng</option>
                    <option value="QUARANTINE">Cách ly (Quarantine) → Chờ xử lý đặc biệt</option>
                    <option value="REINSPECT">Yêu cầu kiểm lại (Re-inspect)</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Số lượng Đạt (Vào tồn)</label>
                    <input type="number" disabled={qc.is_locked === 1} min={0} max={Number(qc.inspected_qty)} value={acceptedQty} onChange={(e) => { const v = Number(e.target.value); setAcceptedQty(v); setRejectedQty(Math.max(0, Number(qc.inspected_qty) - v)); }} className="w-full h-8 px-2.5 border border-slate-300 rounded font-bold text-emerald-700 disabled:bg-slate-100" />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Số lượng Lỗi (Trả / Quarantine)</label>
                    <input type="number" disabled={qc.is_locked === 1} min={0} max={Number(qc.inspected_qty)} value={rejectedQty} onChange={(e) => setRejectedQty(Number(e.target.value))} className="w-full h-8 px-2.5 border border-slate-300 rounded font-bold text-red-600 disabled:bg-slate-100" />
                  </div>
                </div>

                {rejectedQty > 0 && (
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Mã lỗi chính</label>
                    <select disabled={qc.is_locked === 1} value={defectCode} onChange={(e) => setDefectCode(e.target.value)} className="w-full h-8 px-2 border border-slate-300 rounded disabled:bg-slate-100">
                      {defectCodes.map((d) => <option key={String(d.id)} value={String(d.code)}>{String(d.code)} — {String(d.name)}</option>)}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Ghi chú quyết định &amp; Hướng dẫn xử lý</label>
                  <textarea rows={2} disabled={qc.is_locked === 1} value={defectNote} onChange={(e) => setDefectNote(e.target.value)} placeholder="Ghi rõ lý do đạt / trả / cách ly..." className="w-full p-2 border border-slate-300 rounded disabled:bg-slate-100" />
                </div>

                {qc.is_locked === 0 ? (
                  <button
                    type="button"
                    onClick={submitDecision}
                    className="w-full h-9 rounded bg-slate-900 hover:bg-slate-800 text-white font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
                    Chốt Quyết định QA &amp; Cập nhật Tồn kho
                  </button>
                ) : (
                  <div className="p-2.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-center font-medium">
                    Phiếu đã chốt bởi {String(qc.approved_by || "QA Lead")} lúc {String(qc.completed_at || "")}.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {qc && (
        <PrintPreviewModal
          open={printOpen}
          onClose={() => setPrintOpen(false)}
          title="PHIẾU KIỂM TRA CHẤT LƯỢNG ĐẦU VÀO (QA/QC)"
          docCode={String(qc.qc_number)}
          metaRows={[
            { label: "Sản phẩm", value: `${String(qc.plu)} — ${String(qc.product_name)}` },
            { label: "Mã Lot / PO", value: `${String(qc.lot_code)} / ${String(qc.po_number)}` },
            { label: "Nhà cung cấp", value: String(qc.supplier_name) },
            { label: "Kết luận QA", value: `${String(qc.decision)} (Đạt ${String(qc.accepted_qty)} / Lỗi ${String(qc.rejected_qty)})` },
          ]}
          tableHeaders={["Mã TC", "Tiêu chí kiểm tra", "Ngưỡng chuẩn", "Giá trị đo", "Kết quả"]}
          tableRows={results.map((r) => [String(r.criterion_code), String(r.criterion_name), String(r.pass_threshold), String(r.measured_value || "—"), String(r.result)])}
        />
      )}
    </AppShell>
  );
}

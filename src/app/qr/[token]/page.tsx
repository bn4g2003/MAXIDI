"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, QrCode } from "lucide-react";

export default function PublicQrFormPage() {
  const { token } = useParams<{ token: string }>();
  const [formInfo, setFormInfo] = useState<Record<string, unknown> | null>(null);
  const [product, setProduct] = useState<Record<string, unknown> | null>(null);
  const [stores, setStores] = useState<Array<{ id: string; name: string }>>([]);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const [respondentName, setRespondentName] = useState("");
  const [respondentPhone, setRespondentPhone] = useState("");
  const [storeName, setStoreName] = useState("MAXIDI Store Hoàn Kiếm");
  const [issueType, setIssueType] = useState("Cảm quan / Độ tươi");
  const [rating, setRating] = useState(4);
  const [comment, setComment] = useState("");

  useEffect(() => {
    fetch(`/api/qr/${token}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) {
          setError(d.error || "QR không hợp lệ");
          return;
        }
        setFormInfo(d.form);
        setProduct(d.product);
        setStores(d.stores || []);
        if (d.stores?.[0]?.name) setStoreName(d.stores[0].name);
      })
      .catch(() => setError("Không thể tải form QR"));
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/qr/${token}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        respondent_name: respondentName,
        respondent_phone: respondentPhone,
        store_name: storeName,
        issue_type: issueType,
        rating,
        comment,
      }),
    });
    if (res.ok) setSubmitted(true);
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg shadow-lg p-5 space-y-4">
        <div className="flex items-center gap-2.5 border-b border-slate-200 pb-3">
          <div className="w-8 h-8 rounded bg-slate-900 text-white flex items-center justify-center">
            <QrCode className="w-4 h-4" strokeWidth={1.5} />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-900">MAXIDI — Phản hồi Chất lượng QR</div>
            <div className="text-[11px] text-slate-500">Không cần đăng nhập nội bộ · Token: {token}</div>
          </div>
        </div>

        {error ? (
          <div className="p-3 rounded bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
        ) : submitted ? (
          <div className="py-8 text-center space-y-2">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" strokeWidth={1.5} />
            <div className="text-sm font-bold text-slate-900">Đã ghi nhận phản hồi thành công!</div>
            <p className="text-xs text-slate-500">Dữ liệu đã được đưa vào hàng chờ duyệt QA/QC tại kho MAXIDI.</p>
          </div>
        ) : formInfo ? (
          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
              <div className="font-semibold text-slate-900">{String(formInfo.title)}</div>
              <div className="text-[11px] text-slate-600 mt-0.5">
                Sản phẩm: <strong>{String(formInfo.plu)}</strong> {product ? `— ${String(product.name)}` : ""} · Lot: <span className="font-mono">{String(formInfo.lot_code)}</span>
              </div>
            </div>

            <div><label className="block font-medium mb-1">Họ tên / Nhân viên quầy *</label><input required value={respondentName} onChange={(e) => setRespondentName(e.target.value)} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
            <div><label className="block font-medium mb-1">Số điện thoại</label><input value={respondentPhone} onChange={(e) => setRespondentPhone(e.target.value)} className="w-full h-8 px-2.5 border border-slate-300 rounded" /></div>
            <div>
              <label className="block font-medium mb-1">Cửa hàng / Điểm bán</label>
              <select value={storeName} onChange={(e) => setStoreName(e.target.value)} className="w-full h-8 px-2 border border-slate-300 rounded">
                {stores.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-medium mb-1">Loại vấn đề</label>
                <select value={issueType} onChange={(e) => setIssueType(e.target.value)} className="w-full h-8 px-2 border border-slate-300 rounded">
                  <option>Cảm quan / Độ tươi</option>
                  <option>Bao bì / Tem nhãn</option>
                  <option>Date / HSD</option>
                  <option>Trọng lượng</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Đánh giá (1-5 ★)</label>
                <select value={rating} onChange={(e) => setRating(Number(e.target.value))} className="w-full h-8 px-2 border border-slate-300 rounded">
                  {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} Sao</option>)}
                </select>
              </div>
            </div>
            <div><label className="block font-medium mb-1">Mô tả chi tiết *</label><textarea required rows={3} value={comment} onChange={(e) => setComment(e.target.value)} className="w-full p-2 border border-slate-300 rounded" /></div>
            <button type="submit" className="w-full h-9 rounded bg-slate-900 text-white font-semibold">Gửi phản hồi chất lượng</button>
          </form>
        ) : (
          <div className="py-6 text-center text-xs text-slate-400">Đang tải biểu mẫu QR...</div>
        )}
      </div>
    </div>
  );
}

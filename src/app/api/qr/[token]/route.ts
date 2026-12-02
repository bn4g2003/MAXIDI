import { NextRequest, NextResponse } from "next/server";
import { getDb, writeAuditLog } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const db = getDb();
  const form = db.prepare("SELECT * FROM qr_forms WHERE token = ?").get(token) as Record<string, unknown> | undefined;
  if (!form) return NextResponse.json({ error: "Mã QR không tồn tại hoặc đã hết hạn." }, { status: 404 });
  const product = db.prepare("SELECT plu, name, uom FROM products WHERE plu = ?").get(String(form.plu));
  const stores = db.prepare("SELECT id, name FROM stores ORDER BY name").all();
  return NextResponse.json({ form, product, stores });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const db = getDb();
  const body = await req.json();
  const form = db.prepare("SELECT * FROM qr_forms WHERE token = ? AND status = 'ACTIVE'").get(token) as Record<string, unknown> | undefined;
  if (!form) return NextResponse.json({ error: "Mã QR không hợp lệ hoặc đã ngừng nhận phản hồi." }, { status: 404 });

  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO qr_submissions (id, token, respondent_name, respondent_phone, store_name, plu, lot_code, issue_type, rating, comment, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_REVIEW', ?)`
  ).run(
    `QRS-${Date.now().toString().slice(-5)}`, token,
    body.respondent_name || "Khách hàng", body.respondent_phone || "",
    body.store_name || "MAXIDI Store", String(form.plu), String(form.lot_code || body.lot_code || ""),
    body.issue_type || "Cảm quan", Number(body.rating || 4), body.comment || "", now
  );
  db.prepare("UPDATE qr_forms SET submission_count = submission_count + 1 WHERE token = ?").run(token);

  writeAuditLog(db, { actor_name: body.respondent_name || "External QR", actor_role: "External QR Respondent", module: "QR Chất lượng", action: "QR_SUBMIT", entity_code: token, warehouse_id: String(form.warehouse_id), details: `Gửi phản hồi chất lượng qua QR (${form.plu})` });
  return NextResponse.json({ ok: true });
}

import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getDb();
  const po = db.prepare("SELECT * FROM purchase_orders WHERE id = ? OR po_number = ?").get(id, id) as Record<string, unknown> | undefined;
  if (!po) return NextResponse.json({ error: "Không tìm thấy PO" }, { status: 404 });

  const lines = db.prepare("SELECT * FROM purchase_order_lines WHERE po_id = ? ORDER BY line_no").all(String(po.id));
  const asns = db.prepare("SELECT * FROM supplier_asns WHERE po_id = ? ORDER BY created_at DESC").all(String(po.id));
  const appointments = db.prepare("SELECT * FROM delivery_appointments WHERE po_id = ? ORDER BY scheduled_at DESC").all(String(po.id));
  const receipts = db.prepare("SELECT * FROM goods_receipts WHERE po_id = ? ORDER BY received_at DESC").all(String(po.id));
  const qcs = db.prepare("SELECT * FROM qc_inspections WHERE po_number = ? ORDER BY due_at DESC").all(String(po.po_number));
  const returns = db.prepare("SELECT * FROM return_orders WHERE po_number = ? ORDER BY created_at DESC").all(String(po.po_number));
  const auditLogs = db.prepare("SELECT * FROM audit_logs WHERE entity_code = ? ORDER BY created_at DESC").all(String(po.po_number));

  return NextResponse.json({ po, lines, asns, appointments, receipts, qcs, returns, auditLogs });
}

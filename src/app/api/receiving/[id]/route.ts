import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getDb();
  const receipt = db.prepare("SELECT * FROM goods_receipts WHERE id = ? OR receipt_number = ?").get(id, id) as Record<string, unknown> | undefined;
  if (!receipt) return NextResponse.json({ error: "Không tìm thấy phiếu nhận hàng" }, { status: 404 });

  const lines = db.prepare("SELECT * FROM goods_receipt_lines WHERE receipt_id = ?").all(String(receipt.id));
  const qcs = db.prepare("SELECT * FROM qc_inspections WHERE receipt_id = ?").all(String(receipt.id));
  const samples = db.prepare("SELECT * FROM samples WHERE receipt_number = ?").all(String(receipt.receipt_number));
  const returns = db.prepare("SELECT * FROM return_orders WHERE receipt_number = ?").all(String(receipt.receipt_number));
  const materials = db.prepare("SELECT * FROM material_movements WHERE ref_doc = ?").all(String(receipt.receipt_number));

  return NextResponse.json({ receipt, lines, qcs, samples, returns, materials });
}

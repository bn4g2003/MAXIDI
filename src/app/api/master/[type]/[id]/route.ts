import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ type: string; id: string }> }
) {
  const { type, id } = await context.params;
  const db = getDb();

  if (type === "products") {
    const product = db.prepare("SELECT * FROM products WHERE id = ? OR plu = ?").get(id, id) as Record<string, unknown> | undefined;
    if (!product) return NextResponse.json({ error: "Không tìm thấy sản phẩm" }, { status: 404 });
    const standard = db.prepare("SELECT * FROM qc_standards WHERE id = ?").get(String(product.qc_standard_id));
    const criteria = db.prepare("SELECT * FROM qc_criteria WHERE standard_id = ? ORDER BY sort_order").all(String(product.qc_standard_id));
    const samplingRules = db.prepare("SELECT * FROM sampling_rules WHERE target_id = ? OR target_id = ?").all(String(product.id), String(product.category_id));
    const inventory = db.prepare("SELECT * FROM inventory_balances WHERE product_id = ?").all(String(product.id));
    const poLines = db.prepare("SELECT pol.*, po.po_number, po.order_date, po.status as po_status, po.warehouse_name FROM purchase_order_lines pol JOIN purchase_orders po ON po.id = pol.po_id WHERE pol.product_id = ? ORDER BY po.created_at DESC LIMIT 20").all(String(product.id));
    const qcHistory = db.prepare("SELECT * FROM qc_inspections WHERE product_id = ? ORDER BY due_at DESC LIMIT 20").all(String(product.id));
    const complaints = db.prepare("SELECT * FROM complaints WHERE plu = ? ORDER BY created_at DESC").all(String(product.plu));
    const attachments = db.prepare("SELECT * FROM attachments WHERE entity_type = 'PRODUCT' AND entity_id = ?").all(String(product.id));
    return NextResponse.json({ product, standard, criteria, samplingRules, inventory, poLines, qcHistory, complaints, attachments });
  }

  if (type === "suppliers") {
    const supplier = db.prepare("SELECT * FROM suppliers WHERE id = ? OR code = ?").get(id, id) as Record<string, unknown> | undefined;
    if (!supplier) return NextResponse.json({ error: "Không tìm thấy nhà cung cấp" }, { status: 404 });
    const products = db.prepare("SELECT * FROM products WHERE default_supplier_id = ?").all(String(supplier.id));
    const pos = db.prepare("SELECT * FROM purchase_orders WHERE supplier_id = ? ORDER BY created_at DESC").all(String(supplier.id));
    const qcHistory = db.prepare("SELECT * FROM qc_inspections WHERE supplier_id = ? ORDER BY due_at DESC").all(String(supplier.id));
    const returns = db.prepare("SELECT * FROM return_orders WHERE supplier_id = ? ORDER BY created_at DESC").all(String(supplier.id));
    const asns = db.prepare("SELECT * FROM supplier_asns WHERE supplier_id = ? ORDER BY created_at DESC").all(String(supplier.id));
    return NextResponse.json({ supplier, products, pos, qcHistory, returns, asns });
  }

  if (type === "standards") {
    const standard = db.prepare("SELECT * FROM qc_standards WHERE id = ?").get(id) as Record<string, unknown> | undefined;
    if (!standard) return NextResponse.json({ error: "Không tìm thấy tiêu chuẩn QC" }, { status: 404 });
    const criteria = db.prepare("SELECT * FROM qc_criteria WHERE standard_id = ? ORDER BY sort_order").all(String(standard.id));
    const versions = db.prepare("SELECT * FROM qc_standards WHERE code = ? ORDER BY version DESC").all(String(standard.code));
    const products = db.prepare("SELECT * FROM products WHERE qc_standard_id = ?").all(String(standard.id));
    const recentQcs = db.prepare("SELECT * FROM qc_inspections WHERE standard_id = ? ORDER BY due_at DESC LIMIT 15").all(String(standard.id));
    return NextResponse.json({ standard, criteria, versions, products, recentQcs });
  }

  return NextResponse.json({ error: "Unsupported type" }, { status: 400 });
}

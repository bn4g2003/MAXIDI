import { NextRequest, NextResponse } from "next/server";
import { assertWarehouseAccess, buildScopeWhere, getDb, resolveWarehouseScope, writeAuditLog } from "@/lib/db";

export async function GET(req: NextRequest) {
  const db = getDb();
  const whId = req.nextUrl.searchParams.get("warehouseId") || "ALL";
  const userId = req.nextUrl.searchParams.get("userId");
  const scope = resolveWarehouseScope(db, userId, whId);
  const w = buildScopeWhere(scope, "warehouse_id", "WHERE");

  const pos = db.prepare(`SELECT * FROM purchase_orders ${w.sql} ORDER BY created_at DESC`).all(...w.params);
  const schedules = db.prepare(`SELECT * FROM order_schedules ${w.sql} ORDER BY id`).all(...w.params);

  const products = db.prepare("SELECT id, plu, sku, barcode, name, uom, unit_price, default_supplier_id, default_supplier_name, status FROM products WHERE status = 'ACTIVE' ORDER BY plu").all();
  const suppliers = db.prepare("SELECT id, code, name, status FROM suppliers WHERE status = 'ACTIVE' ORDER BY code").all();
  const warehouses = db.prepare("SELECT id, code, name, status FROM warehouses WHERE status = 'ACTIVE' ORDER BY code").all();

  return NextResponse.json({ pos, schedules, products, suppliers, warehouses });
}

export async function POST(req: NextRequest) {
  const db = getDb();
  const body = await req.json();
  const action = body.action as string;
  const actorName = String(body.actorName || "Phạm Thị Lan");
  const actorRole = String(body.actorRole || "Purchasing");
  const now = new Date().toISOString();

  if (action === "create_po") {
    const d = body.data;
    const access = assertWarehouseAccess(db, { actorUserId: body.actorUserId, warehouseId: String(d.warehouse_id) });
    if (!access.ok) {
      return NextResponse.json({ error: access.error }, { status: access.status });
    }
    const wh = db.prepare("SELECT name, status FROM warehouses WHERE id = ?").get(d.warehouse_id) as { name: string; status: string } | undefined;
    const sup = db.prepare("SELECT name, status FROM suppliers WHERE id = ?").get(d.supplier_id) as { name: string; status: string } | undefined;
    if (!sup || sup.status === "SUSPENDED") {
      return NextResponse.json({ error: "Nhà cung cấp đang bị khóa, không thể tạo PO." }, { status: 400 });
    }

    const lines = Array.isArray(d.lines) ? d.lines : [];
    if (lines.length === 0) {
      return NextResponse.json({ error: "PO phải có ít nhất 1 dòng sản phẩm." }, { status: 400 });
    }

    const countRow = db.prepare("SELECT COUNT(*) as c FROM purchase_orders").get() as { c: number };
    const poNumber = d.po_number || `PO-2026-${String(countRow.c + 1).padStart(4, "0")}`;
    const poId = `PO-${Date.now().toString().slice(-6)}`;

    let totalQty = 0;
    let totalAmount = 0;
    for (const l of lines) {
      const q = Number(l.ordered_qty || 0);
      const p = Number(l.unit_price || 0);
      totalQty += q;
      totalAmount += q * p;
    }

    const status = d.submitForApproval ? "PENDING_APPROVAL" : "DRAFT";

    db.prepare(
      `INSERT INTO purchase_orders (id, po_number, warehouse_id, warehouse_name, supplier_id, supplier_name, order_date, expected_date, status, total_lines, total_ordered_qty, total_confirmed_qty, total_received_qty, total_qc_passed_qty, total_amount, created_by, approved_by, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, ?, ?, NULL, ?, ?)`
    ).run(
      poId, poNumber, d.warehouse_id, wh?.name || String(d.warehouse_id), d.supplier_id, sup.name,
      d.order_date || now.slice(0, 10), d.expected_date || now.slice(0, 10),
      status, lines.length, totalQty, totalAmount, actorName, d.notes || "", now
    );

    const insLine = db.prepare(
      `INSERT INTO purchase_order_lines (id, po_id, line_no, product_id, plu, product_name, uom, unit_price, ordered_qty, confirmed_qty, received_qty, qc_accepted_qty, qc_rejected_qty, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0, ?)`
    );
    lines.forEach((l: Record<string, unknown>, idx: number) => {
      insLine.run(
        `POL-${Date.now()}-${idx}`, poId, idx + 1, String(l.product_id), String(l.plu),
        String(l.product_name), String(l.uom || "Kg"), Number(l.unit_price || 0),
        Number(l.ordered_qty || 0), String(l.notes || "")
      );
    });

    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Đặt hàng", action: "CREATE_PO", entity_code: poNumber, warehouse_id: d.warehouse_id, details: `Tạo PO ${poNumber} (${lines.length} dòng, ${totalQty} đơn vị)` });
    return NextResponse.json({ ok: true, id: poId, po_number: poNumber });
  }

  if (action === "update_status") {
    const { id, nextStatus, reason } = body;
    const po = db.prepare("SELECT * FROM purchase_orders WHERE id = ?").get(id) as Record<string, string | number | null> | undefined;
    if (!po) return NextResponse.json({ error: "Không tìm thấy PO" }, { status: 404 });

    const approvedBy = nextStatus === "APPROVED" ? actorName : (po.approved_by ?? null);
    const notes = reason ? `${po.notes ? po.notes + " | " : ""}${reason}` : String(po.notes || "");
    db.prepare("UPDATE purchase_orders SET status = ?, approved_by = ?, notes = ? WHERE id = ?").run(String(nextStatus), approvedBy, notes, String(id));

    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Đặt hàng", action: `PO_${nextStatus}`, entity_code: String(po.po_number), warehouse_id: String(po.warehouse_id), details: `Chuyển trạng thái PO sang ${nextStatus}` });
    return NextResponse.json({ ok: true });
  }

  if (action === "import_po_batch") {
    const rows = Array.isArray(body.rows) ? body.rows : [];
    const errors: Array<{ row: number; message: string }> = [];
    const validByGroup = new Map<string, Array<Record<string, unknown>>>();

    rows.forEach((r: Record<string, unknown>, idx: number) => {
      const plu = String(r.plu || "").trim();
      const qty = Number(r.ordered_qty || 0);
      const whCode = String(r.warehouse_id || "WH1").trim();
      const prod = db.prepare("SELECT * FROM products WHERE plu = ? AND status = 'ACTIVE'").get(plu) as Record<string, unknown> | undefined;
      if (!prod) {
        errors.push({ row: idx + 1, message: `PLU "${plu}" không tồn tại hoặc đang bị khóa` });
        return;
      }
      if (!qty || qty <= 0) {
        errors.push({ row: idx + 1, message: `Số lượng đặt (${r.ordered_qty}) phải > 0` });
        return;
      }
      const key = `${whCode}__${prod.default_supplier_id}__${r.expected_date || "2026-12-04"}`;
      const arr = validByGroup.get(key) || [];
      arr.push({ ...r, prod });
      validByGroup.set(key, arr);
    });

    if (errors.length > 0 && !body.allowPartial) {
      return NextResponse.json({ ok: false, errors, message: `Phát hiện ${errors.length} dòng lỗi. Đã chặn ghi dữ liệu nửa vời.` }, { status: 400 });
    }

    const createdPos: string[] = [];
    let counter = (db.prepare("SELECT COUNT(*) as c FROM purchase_orders").get() as { c: number }).c;
    for (const [key, groupRows] of validByGroup.entries()) {
      const [whId, supId, expDate] = key.split("__");
      const wh = db.prepare("SELECT name FROM warehouses WHERE id = ? OR code = ?").get(whId, whId) as { name: string } | undefined;
      const sup = db.prepare("SELECT name FROM suppliers WHERE id = ?").get(supId) as { name: string } | undefined;
      counter += 1;
      const poId = `PO-IMP-${Date.now()}-${counter}`;
      const poNumber = `PO-2026-${String(counter).padStart(4, "0")}`;
      let totalQty = 0;
      let totalAmount = 0;
      groupRows.forEach((gr) => {
        const p = gr.prod as Record<string, unknown>;
        const q = Number(gr.ordered_qty);
        totalQty += q;
        totalAmount += q * Number(p.unit_price || 0);
      });
      db.prepare(
        `INSERT INTO purchase_orders (id, po_number, warehouse_id, warehouse_name, supplier_id, supplier_name, order_date, expected_date, status, total_lines, total_ordered_qty, total_confirmed_qty, total_received_qty, total_qc_passed_qty, total_amount, created_by, approved_by, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_APPROVAL', ?, ?, 0, 0, 0, ?, ?, NULL, 'Import từ Excel PO Wizard', ?)`
      ).run(poId, poNumber, whId, wh?.name || whId, supId, sup?.name || supId, now.slice(0, 10), expDate, groupRows.length, totalQty, totalAmount, actorName, now);

      const insLine = db.prepare(
        `INSERT INTO purchase_order_lines (id, po_id, line_no, product_id, plu, product_name, uom, unit_price, ordered_qty, confirmed_qty, received_qty, qc_accepted_qty, qc_rejected_qty, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0, '')`
      );
      groupRows.forEach((gr, i) => {
        const p = gr.prod as Record<string, unknown>;
        insLine.run(`POL-IMP-${Date.now()}-${counter}-${i}`, poId, i + 1, String(p.id), String(p.plu), String(p.name), String(p.uom), Number(p.unit_price || 0), Number(gr.ordered_qty));
      });
      createdPos.push(poNumber);
    }

    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Import PO", action: "IMPORT_PO_EXCEL", entity_code: createdPos.join(", "), details: `Import thành công ${createdPos.length} PO từ file Excel` });
    return NextResponse.json({ ok: true, createdPos, errors });
  }

  if (action === "schedule_save") {
    const d = body.data;
    const wh = db.prepare("SELECT name FROM warehouses WHERE id = ?").get(d.warehouse_id) as { name: string } | undefined;
    const sup = db.prepare("SELECT name FROM suppliers WHERE id = ?").get(d.supplier_id) as { name: string } | undefined;
    const id = d.id || `SCH-${Date.now().toString().slice(-4)}`;
    db.prepare(
      `INSERT OR REPLACE INTO order_schedules (id, schedule_code, warehouse_id, warehouse_name, supplier_id, supplier_name, order_day, cutoff_time, expected_delivery_day, category_scope, prep_status, linked_po_number, owner_name)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, d.schedule_code, d.warehouse_id, wh?.name || d.warehouse_id, d.supplier_id, sup?.name || d.supplier_id, d.order_day, d.cutoff_time, d.expected_delivery_day, d.category_scope, d.prep_status || "CHUA_TAO", d.linked_po_number || null, actorName);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

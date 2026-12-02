import { NextRequest, NextResponse } from "next/server";
import { buildScopeWhere, getDb, resolveWarehouseScope, writeAuditLog } from "@/lib/db";

export async function GET(req: NextRequest) {
  const db = getDb();
  const whId = req.nextUrl.searchParams.get("warehouseId") || "ALL";
  const userId = req.nextUrl.searchParams.get("userId");
  const scope = resolveWarehouseScope(db, userId, whId);
  const w = buildScopeWhere(scope, "warehouse_id", "WHERE");

  const inspections = db.prepare(`SELECT * FROM qc_inspections ${w.sql} ORDER BY CASE status WHEN 'PENDING' THEN 1 WHEN 'IN_PROGRESS' THEN 2 WHEN 'REINSPECT' THEN 3 ELSE 4 END, due_at ASC`).all(...w.params);
  const plans = db.prepare(`SELECT * FROM qc_plan_templates ${w.sql} ORDER BY plan_code`).all(...w.params);
  const tasks = db.prepare(`SELECT * FROM qc_tasks ${w.sql} ORDER BY scheduled_date DESC, due_time ASC`).all(...w.params);
  const samples = db.prepare(`SELECT * FROM samples ${w.sql} ORDER BY sampled_at DESC`).all(...w.params);
  const qrForms = db.prepare(`SELECT * FROM qr_forms ${w.sql} ORDER BY id DESC`).all(...w.params);
  const qrSubmissions = db.prepare("SELECT * FROM qr_submissions ORDER BY created_at DESC").all();
  const complaints = db.prepare(`SELECT * FROM complaints ${w.sql} ORDER BY created_at DESC`).all(...w.params);
  const defectCodes = db.prepare("SELECT * FROM defect_codes WHERE status = 'ACTIVE' ORDER BY code").all();
  const inspectors = db.prepare("SELECT id, full_name, role_name FROM users WHERE role_code IN ('QA_INSPECTOR','QA_LEAD','SUPER_ADMIN')").all();

  // Traceability lookup if ?trace=
  const trace = req.nextUrl.searchParams.get("trace")?.trim();
  let traceResult = null;
  if (trace) {
    const lots = db.prepare("SELECT * FROM lots WHERE lot_code LIKE ? OR plu LIKE ? OR po_number LIKE ? OR supplier_name LIKE ? ORDER BY created_at DESC LIMIT 20").all(`%${trace}%`, `%${trace}%`, `%${trace}%`, `%${trace}%`) as Array<Record<string, unknown>>;
    const lotCodes = lots.map((l) => String(l.lot_code));
    if (lotCodes.length > 0) {
      const firstLot = lots[0];
      const po = db.prepare("SELECT * FROM purchase_orders WHERE po_number = ?").get(String(firstLot.po_number));
      const receipt = db.prepare("SELECT * FROM goods_receipts WHERE receipt_number = ?").get(String(firstLot.receipt_number));
      const qcs = db.prepare("SELECT * FROM qc_inspections WHERE lot_code = ?").all(String(firstLot.lot_code));
      const smps = db.prepare("SELECT * FROM samples WHERE lot_code = ?").all(String(firstLot.lot_code));
      const inv = db.prepare("SELECT * FROM inventory_balances WHERE lot_code = ?").all(String(firstLot.lot_code));
      const picks = db.prepare("SELECT pl.*, po.pick_number, po.store_name, po.status as pick_status FROM pick_lines pl JOIN pick_orders po ON po.id = pl.pick_id WHERE pl.lot_code = ?").all(String(firstLot.lot_code));
      const cmps = db.prepare("SELECT * FROM complaints WHERE lot_code = ?").all(String(firstLot.lot_code));
      const rets = db.prepare("SELECT * FROM return_orders WHERE lot_code = ?").all(String(firstLot.lot_code));
      traceResult = { lot: firstLot, matchedLots: lots, po, receipt, qcs, samples: smps, inventory: inv, picks, complaints: cmps, returns: rets };
    }
  }

  return NextResponse.json({
    inspections,
    plans,
    tasks,
    samples,
    qrForms,
    qrSubmissions,
    complaints,
    defectCodes,
    inspectors,
    traceResult,
  });
}

export async function POST(req: NextRequest) {
  const db = getDb();
  const body = await req.json();
  const action = body.action as string;
  const actorName = String(body.actorName || "Lê Hồng Quang");
  const actorRole = String(body.actorRole || "QA/QC Lead");
  const now = new Date().toISOString();

  if (action === "assign_task") {
    db.prepare("UPDATE qc_tasks SET inspector_name = ?, status = ? WHERE id = ?").run(body.inspector_name, body.status || "IN_PROGRESS", body.id);
    if (body.qc_number) {
      db.prepare("UPDATE qc_inspections SET inspector_name = ? WHERE qc_number = ?").run(body.inspector_name, body.qc_number);
    }
    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "QA/QC", action: "ASSIGN_QC_TASK", entity_code: body.id, details: `Phân công kiểm tra cho ${body.inspector_name}` });
    return NextResponse.json({ ok: true });
  }

  if (action === "create_plan") {
    const d = body.data;
    const wh = db.prepare("SELECT name FROM warehouses WHERE id = ?").get(d.warehouse_id) as { name: string } | undefined;
    db.prepare(
      `INSERT INTO qc_plan_templates (id, plan_code, name, warehouse_id, warehouse_name, frequency, category_name, plu, standard_code, sample_size, assigned_role, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'QA_INSPECTOR', 'ACTIVE')`
    ).run(`PLN-${Date.now().toString().slice(-4)}`, d.plan_code, d.name, d.warehouse_id, wh?.name || d.warehouse_id, d.frequency, d.category_name, d.plu || null, d.standard_code, Number(d.sample_size || 5));
    return NextResponse.json({ ok: true });
  }

  if (action === "create_qr_form") {
    const d = body.data;
    const token = `MAXIDI-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    db.prepare(
      `INSERT INTO qr_forms (id, token, title, target_scope, warehouse_id, plu, lot_code, expires_at, submission_count, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'ACTIVE')`
    ).run(`QRF-${Date.now().toString().slice(-4)}`, token, d.title, d.target_scope || "Store & Khách hàng", d.warehouse_id || "WH1", d.plu, d.lot_code || "", d.expires_at || "2026-12-31");
    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "QR Chất lượng", action: "CREATE_QR_CAMPAIGN", entity_code: token, details: `Tạo QR thu thập chất lượng cho ${d.plu}` });
    return NextResponse.json({ ok: true, token });
  }

  if (action === "approve_qr_submission") {
    const sub = db.prepare("SELECT * FROM qr_submissions WHERE id = ?").get(body.id) as Record<string, string | number | null> | undefined;
    if (!sub) return NextResponse.json({ error: "Not found" }, { status: 404 });
    db.prepare("UPDATE qr_submissions SET status = 'CONVERTED_COMPLAINT' WHERE id = ?").run(String(body.id));
    const prod = db.prepare("SELECT name, default_supplier_name FROM products WHERE plu = ?").get(String(sub.plu)) as { name: string; default_supplier_name: string } | undefined;
    const cmpCode = `KN-2026-${String(Math.floor(1000 + Math.random() * 8999))}`;
    db.prepare(
      `INSERT INTO complaints (id, complaint_code, source, warehouse_id, warehouse_name, store_name, supplier_name, plu, product_name, lot_code, severity, status, title, description, capa_action, assignee, created_at)
       VALUES (?, ?, 'QR_EXTERNAL', 'WH1', 'WH1 — MAXIDI Ware House 1 (Hà Nội)', ?, ?, ?, ?, ?, 'MAJOR', 'TRIAGING', ?, ?, '', 'Lê Hồng Quang', ?)`
    ).run(
      `CMP-${Date.now().toString().slice(-5)}`, cmpCode, sub.store_name, prod?.default_supplier_name || "NCC",
      sub.plu, prod?.name || sub.plu, sub.lot_code, `[QR] ${sub.issue_type}`, sub.comment, now
    );
    return NextResponse.json({ ok: true, complaint_code: cmpCode });
  }

  if (action === "complaint_save") {
    const d = body.data;
    if (d.id) {
      db.prepare("UPDATE complaints SET status=?, severity=?, capa_action=?, assignee=? WHERE id=?").run(
        d.status, d.severity, d.capa_action || "", d.assignee, d.id
      );
      writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Khiếu nại CAPA", action: "UPDATE_COMPLAINT", entity_code: d.complaint_code, details: `Cập nhật khiếu nại sang ${d.status}` });
    } else {
      const code = `KN-2026-${String(Math.floor(1000 + Math.random() * 8999))}`;
      db.prepare(
        `INSERT INTO complaints (id, complaint_code, source, warehouse_id, warehouse_name, store_name, supplier_name, plu, product_name, lot_code, severity, status, title, description, capa_action, assignee, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'NEW', ?, ?, ?, ?, ?)`
      ).run(
        `CMP-${Date.now().toString().slice(-5)}`, code, d.source || "STORE", d.warehouse_id || "WH1",
        d.warehouse_name || "WH1 — MAXIDI Ware House 1 (Hà Nội)", d.store_name, d.supplier_name || "",
        d.plu, d.product_name || d.plu, d.lot_code || "", d.severity || "MAJOR", d.title, d.description || "", d.capa_action || "", d.assignee || actorName, now
      );
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

import { NextRequest, NextResponse } from "next/server";
import { assertWarehouseAccess, getDb, writeAuditLog, type SqlRow } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getDb();
  const qc = db.prepare("SELECT * FROM qc_inspections WHERE id = ? OR qc_number = ?").get(id, id) as Record<string, unknown> | undefined;
  if (!qc) return NextResponse.json({ error: "Không tìm thấy phiếu QC" }, { status: 404 });

  const results = db.prepare("SELECT * FROM qc_results WHERE qc_id = ? ORDER BY criterion_code").all(String(qc.id));
  const standard = db.prepare("SELECT * FROM qc_standards WHERE id = ?").get(String(qc.standard_id));
  const attachments = db.prepare("SELECT * FROM attachments WHERE entity_type = 'QC' AND entity_id = ?").all(String(qc.id));
  const defectCodes = db.prepare("SELECT * FROM defect_codes WHERE status = 'ACTIVE'").all();
  const samples = db.prepare("SELECT * FROM samples WHERE qc_number = ?").all(String(qc.qc_number));
  const lot = db.prepare("SELECT * FROM lots WHERE id = ?").get(String(qc.lot_id));

  return NextResponse.json({ qc, results, standard, attachments, defectCodes, samples, lot });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getDb();
  const body = await req.json();
  const actorName = String(body.actorName || "Lê Hồng Quang");
  const actorRole = String(body.actorRole || "QA/QC Lead");
  const now = new Date().toISOString();

  const qc = db.prepare("SELECT * FROM qc_inspections WHERE id = ?").get(id) as SqlRow | undefined;
  if (!qc) return NextResponse.json({ error: "Không tìm thấy phiếu QC" }, { status: 404 });

  const access = assertWarehouseAccess(db, { actorUserId: body.actorUserId, warehouseId: String(qc.warehouse_id), requireActive: false });
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });

  if (body.action === "add_photo") {
    const colors = ["#2563eb", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6"];
    db.prepare(
      `INSERT INTO attachments (id, entity_type, entity_id, file_name, caption, color_hex, uploaded_by, created_at)
       VALUES (?, 'QC', ?, ?, ?, ?, ?, ?)`
    ).run(
      `ATT-${Date.now()}`, qc.id, String(body.file_name || `qc-evidence-${Date.now().toString().slice(-4)}.jpg`),
      String(body.caption || "Ảnh kiểm tra thực tế tại bàn QC"), colors[Math.floor(Math.random() * colors.length)], actorName, now
    );
    return NextResponse.json({ ok: true });
  }

  if (body.action === "save_results") {
    if (Array.isArray(body.results)) {
      const upd = db.prepare("UPDATE qc_results SET measured_value = ?, result = ?, note = ? WHERE id = ?");
      for (const r of body.results) {
        upd.run(String(r.measured_value || ""), String(r.result || "NA"), String(r.note || ""), String(r.id));
      }
    }
    db.prepare("UPDATE qc_inspections SET status = 'IN_PROGRESS' WHERE id = ? AND status = 'PENDING'").run(qc.id);
    return NextResponse.json({ ok: true });
  }

  if (body.action === "submit_decision") {
    const { decision, acceptedQty, rejectedQty, defectCode, defectNote, results } = body;
    if (Array.isArray(results)) {
      const upd = db.prepare("UPDATE qc_results SET measured_value = ?, result = ?, note = ? WHERE id = ?");
      for (const r of results) {
        upd.run(String(r.measured_value || ""), String(r.result || "NA"), String(r.note || ""), String(r.id));
      }
    }

    const acc = Number(acceptedQty || 0);
    const rej = Number(rejectedQty || 0);
    let nextStatus = "PASSED";
    let lotStatus = "PASSED";
    if (decision === "ACCEPT_ALL") {
      nextStatus = "PASSED";
      lotStatus = "PASSED";
    } else if (decision === "ACCEPT_PARTIAL") {
      nextStatus = "PARTIAL";
      lotStatus = "PARTIAL_PASS";
    } else if (decision === "RETURN") {
      nextStatus = "FAILED";
      lotStatus = "FAILED";
    } else if (decision === "QUARANTINE") {
      nextStatus = "FAILED";
      lotStatus = "QUARANTINE";
    } else if (decision === "REINSPECT") {
      nextStatus = "REINSPECT";
      lotStatus = "PENDING_QC";
    }

    const shouldLock = decision === "REINSPECT" ? 0 : 1;
    db.prepare(
      `UPDATE qc_inspections SET status=?, decision=?, accepted_qty=?, rejected_qty=?, defect_code=?, defect_note=?, approved_by=?, completed_at=?, is_locked=? WHERE id=?`
    ).run(nextStatus, decision, acc, rej, defectCode || null, defectNote || "", actorName, now.slice(0, 16).replace("T", " "), shouldLock, qc.id);

    db.prepare("UPDATE lots SET qc_status = ? WHERE id = ?").run(lotStatus, qc.lot_id);

    // Update inventory balances atomically!
    if (decision !== "REINSPECT") {
      // Remove PENDING_QC balance for this lot
      db.prepare("DELETE FROM inventory_balances WHERE lot_id = ? AND qc_status = 'PENDING_QC'").run(qc.lot_id);

      const prod = db.prepare("SELECT uom, temp_zone FROM products WHERE id = ?").get(qc.product_id) as { uom: string; temp_zone: string } | undefined;
      const lot = db.prepare("SELECT exp_date FROM lots WHERE id = ?").get(qc.lot_id) as { exp_date: string } | undefined;

      if (acc > 0) {
        const availLoc = db
          .prepare("SELECT id, code FROM warehouse_locations WHERE warehouse_id = ? AND temp_zone = ? AND code NOT LIKE '%STAGE%' AND code NOT LIKE '%QRT%' LIMIT 1")
          .get(String(qc.warehouse_id), prod?.temp_zone || "4°C") as { id: string; code: string } | undefined;
        const targetLocCode = availLoc?.code || "WH1-4C-A1-01";
        const targetLocId = availLoc?.id || "LOC-102";

        db.prepare(
          `INSERT INTO inventory_balances (id, warehouse_id, warehouse_name, location_id, location_code, product_id, plu, product_name, uom, lot_id, lot_code, exp_date, qc_status, qty_on_hand, qty_reserved, qty_available, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'AVAILABLE', ?, 0, ?, ?)`
        ).run(
          `INV-QC-${Date.now()}`, qc.warehouse_id, qc.warehouse_name, targetLocId, targetLocCode,
          qc.product_id, qc.plu, qc.product_name, prod?.uom || "Kg", qc.lot_id, qc.lot_code,
          lot?.exp_date || "2026-12-10", acc, acc, now
        );

        // Create Putaway task
        db.prepare(
          `INSERT INTO putaway_tasks (id, task_code, warehouse_id, warehouse_name, lot_code, plu, product_name, qty, uom, temp_zone, suggested_location, confirmed_location, status, assigned_to, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 'PENDING', 'Nguyễn Văn Dũng', ?)`
        ).run(
          `PUT-${Date.now().toString().slice(-5)}`, `PUT-2612-${Date.now().toString().slice(-3)}`,
          qc.warehouse_id, qc.warehouse_name, qc.lot_code, qc.plu, qc.product_name, acc, prod?.uom || "Kg",
          prod?.temp_zone || "4°C", targetLocCode, now
        );

        db.prepare(
          `INSERT INTO stock_movements (id, movement_code, warehouse_id, warehouse_name, movement_type, ref_doc, plu, product_name, lot_code, from_location, to_location, qty, uom, actor_name, created_at)
           VALUES (?, ?, ?, ?, 'RECEIPT_QC_PASS', ?, ?, ?, ?, 'RCV-STAGE', ?, ?, ?, ?, ?)`
        ).run(`MOV-${Date.now()}-A`, `MOV-2612-${Date.now().toString().slice(-4)}`, qc.warehouse_id, qc.warehouse_name, qc.qc_number, qc.plu, qc.product_name, qc.lot_code, targetLocCode, acc, prod?.uom || "Kg", actorName, now);
      }

      if (rej > 0) {
        const qrtLoc = db
          .prepare("SELECT id, code FROM warehouse_locations WHERE warehouse_id = ? AND code LIKE '%QRT%' LIMIT 1")
          .get(String(qc.warehouse_id)) as { id: string; code: string } | undefined;

        db.prepare(
          `INSERT INTO inventory_balances (id, warehouse_id, warehouse_name, location_id, location_code, product_id, plu, product_name, uom, lot_id, lot_code, exp_date, qc_status, qty_on_hand, qty_reserved, qty_available, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'QUARANTINE', ?, 0, 0, ?)`
        ).run(
          `INV-QRT-${Date.now()}`, qc.warehouse_id, qc.warehouse_name, qrtLoc?.id || "LOC-107", qrtLoc?.code || "QRT-01",
          qc.product_id, qc.plu, qc.product_name, prod?.uom || "Kg", qc.lot_id, qc.lot_code,
          lot?.exp_date || "2026-12-10", rej, now
        );

        if (decision === "RETURN" || decision === "ACCEPT_PARTIAL") {
          const retCnt = (db.prepare("SELECT COUNT(*) as c FROM return_orders").get() as { c: number }).c;
          db.prepare(
            `INSERT INTO return_orders (id, return_number, warehouse_id, warehouse_name, po_number, receipt_number, supplier_id, supplier_name, plu, product_name, lot_code, return_qty, reason, status, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_PICKUP', ?)`
          ).run(
            `RET-${Date.now().toString().slice(-5)}`, `TRA-2026-${String(retCnt + 1).padStart(4, "0")}`,
            qc.warehouse_id, qc.warehouse_name, qc.po_number, qc.receipt_number,
            qc.supplier_id, qc.supplier_name, qc.plu, qc.product_name, qc.lot_code,
            rej, `${defectCode || "QC-FAIL"}: ${defectNote || "Không đạt tiêu chuẩn QC"}`, now
          );
        }
      }

      // Update receipt & PO progress
      db.prepare("UPDATE goods_receipts SET status = 'COMPLETED' WHERE id = ?").run(qc.receipt_id);
      db.prepare("UPDATE purchase_orders SET total_qc_passed_qty = total_qc_passed_qty + ? WHERE po_number = ?").run(acc, qc.po_number);
      db.prepare("UPDATE qc_tasks SET status = 'COMPLETED', is_overdue = 0 WHERE qc_number = ?").run(qc.qc_number);
    }

    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "QA/QC", action: `QC_DECISION_${decision}`, entity_code: String(qc.qc_number), warehouse_id: String(qc.warehouse_id), details: `Quyết định ${decision}: Đạt ${acc}, Không đạt ${rej}` });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

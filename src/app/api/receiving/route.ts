import { NextRequest, NextResponse } from "next/server";
import { assertWarehouseAccess, buildScopeWhere, getDb, resolveWarehouseScope, writeAuditLog, type SqlRow } from "@/lib/db";

export async function GET(req: NextRequest) {
  const db = getDb();
  const whId = req.nextUrl.searchParams.get("warehouseId") || "ALL";
  const userId = req.nextUrl.searchParams.get("userId");
  const scope = resolveWarehouseScope(db, userId, whId);
  const w = buildScopeWhere(scope, "warehouse_id", "WHERE");
  const wAnd = buildScopeWhere(scope, "warehouse_id", "AND");

  const appointments = db.prepare(`SELECT * FROM delivery_appointments ${w.sql} ORDER BY scheduled_at ASC`).all(...w.params);
  const receipts = db.prepare(`SELECT * FROM goods_receipts ${w.sql} ORDER BY received_at DESC`).all(...w.params);
  const receiptLines = db.prepare("SELECT * FROM goods_receipt_lines ORDER BY id").all();
  const returns = db.prepare(`SELECT * FROM return_orders ${w.sql} ORDER BY created_at DESC`).all(...w.params);
  const materials = db.prepare(`SELECT * FROM materials ${w.sql} ORDER BY code`).all(...w.params);
  const materialMovements = db.prepare(`SELECT * FROM material_movements ${w.sql} ORDER BY created_at DESC LIMIT 50`).all(...w.params);
  const receivablePos = db
    .prepare(
      `SELECT * FROM purchase_orders WHERE status IN ('APPROVED','SENT_TO_SUPPLIER','SUPPLIER_CONFIRMED','IN_TRANSIT','PARTIALLY_RECEIVED') ${wAnd.sql} ORDER BY expected_date ASC`
    )
    .all(...wAnd.params);
  const poLines = db.prepare("SELECT * FROM purchase_order_lines ORDER BY line_no").all();
  const products = db.prepare("SELECT id, plu, barcode, name, uom, qc_standard_id, shelf_life_days, temp_zone FROM products").all();

  return NextResponse.json({
    appointments,
    receipts,
    receiptLines,
    returns,
    materials,
    materialMovements,
    receivablePos,
    poLines,
    products,
  });
}

export async function POST(req: NextRequest) {
  const db = getDb();
  const body = await req.json();
  const action = body.action as string;
  const actorName = String(body.actorName || "Đặng Văn Nam");
  const actorRole = String(body.actorRole || "Receiving");
  const now = new Date().toISOString();

  if (action === "create_appointment") {
    const d = body.data;
    const po = db.prepare("SELECT * FROM purchase_orders WHERE id = ?").get(d.po_id) as SqlRow | undefined;
    if (!po) return NextResponse.json({ error: "Không tìm thấy PO" }, { status: 404 });
    const cnt = (db.prepare("SELECT COUNT(*) as c FROM delivery_appointments").get() as { c: number }).c;
    const code = `DOCK-2612-${String(cnt + 1).padStart(2, "0")}`;
    db.prepare(
      `INSERT INTO delivery_appointments (id, appointment_code, po_id, po_number, warehouse_id, warehouse_name, supplier_name, dock_gate, scheduled_at, status, vehicle_plate, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'WAITING', ?, ?)`
    ).run(
      `APT-${Date.now().toString().slice(-5)}`, code, po.id, po.po_number, po.warehouse_id, po.warehouse_name,
      po.supplier_name, String(d.dock_gate || "Cổng 01 (Lạnh/Mát)"), String(d.scheduled_at), String(d.vehicle_plate || ""), String(d.notes || "")
    );
    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Nhận hàng", action: "CREATE_APPOINTMENT", entity_code: code, warehouse_id: String(po.warehouse_id), details: `Đặt lịch hẹn giao cổng kho cho ${po.po_number}` });
    return NextResponse.json({ ok: true, code });
  }

  if (action === "update_appointment_status") {
    db.prepare("UPDATE delivery_appointments SET status = ? WHERE id = ?").run(body.status, body.id);
    return NextResponse.json({ ok: true });
  }

  if (action === "create_receipt") {
    const { poId, preliminaryResult, notes, lines } = body;
    const po = db.prepare("SELECT * FROM purchase_orders WHERE id = ?").get(poId) as SqlRow | undefined;
    if (!po) return NextResponse.json({ error: "Không tìm thấy PO" }, { status: 404 });
    const access = assertWarehouseAccess(db, { actorUserId: body.actorUserId, warehouseId: String(po.warehouse_id) });
    if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });

    const rcvCnt = (db.prepare("SELECT COUNT(*) as c FROM goods_receipts").get() as { c: number }).c;
    const rcvNumber = `RCV-2026-${String(rcvCnt + 1).padStart(4, "0")}`;
    const rcvId = `RCV-${Date.now().toString().slice(-6)}`;

    let discrepancyFlag = 0;
    const discrepancyNotes: string[] = [];
    for (const l of lines) {
      const diff = Number(l.received_qty) - Number(l.expected_qty);
      if (diff !== 0) {
        discrepancyFlag = 1;
        discrepancyNotes.push(`${l.plu}: lệch ${diff > 0 ? "+" : ""}${diff}`);
      }
    }

    db.prepare(
      `INSERT INTO goods_receipts (id, receipt_number, po_id, po_number, warehouse_id, warehouse_name, supplier_id, supplier_name, received_by, received_at, preliminary_result, status, discrepancy_flag, discrepancy_note, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_QC', ?, ?, ?)`
    ).run(
      rcvId, rcvNumber, po.id, po.po_number, po.warehouse_id, po.warehouse_name,
      po.supplier_id, po.supplier_name, actorName, now.slice(0, 16).replace("T", " "),
      String(preliminaryResult || "SEND_QC"), discrepancyFlag, discrepancyNotes.join("; "), String(notes || "")
    );

    const stagingLoc = db
      .prepare("SELECT id, code FROM warehouse_locations WHERE warehouse_id = ? AND code LIKE '%STAGE%' LIMIT 1")
      .get(String(po.warehouse_id)) as { id: string; code: string } | undefined;

    let totalRcvPo = Number(po.total_received_qty || 0);
    let lotIdx = (db.prepare("SELECT COUNT(*) as c FROM lots").get() as { c: number }).c;
    let qcIdx = (db.prepare("SELECT COUNT(*) as c FROM qc_inspections").get() as { c: number }).c;
    let smpIdx = (db.prepare("SELECT COUNT(*) as c FROM samples").get() as { c: number }).c;

    for (const l of lines) {
      const rcvQty = Number(l.received_qty || 0);
      if (rcvQty <= 0) continue;
      totalRcvPo += rcvQty;
      lotIdx += 1;
      qcIdx += 1;
      const lotId = `LOT-${Date.now()}-${lotIdx}`;
      const lotCode = String(l.lot_code || `LOT-2612-${String(lotIdx).padStart(3, "0")}`);

      db.prepare(
        `INSERT INTO goods_receipt_lines (id, receipt_id, po_line_id, product_id, plu, product_name, uom, expected_qty, received_qty, sample_qty, lot_code, mfg_date, exp_date, temp_reading, variance_qty)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        `RCVL-${Date.now()}-${lotIdx}`, rcvId, String(l.po_line_id || ""), String(l.product_id), String(l.plu), String(l.product_name), String(l.uom),
        Number(l.expected_qty || 0), rcvQty, Number(l.sample_qty || 0), lotCode,
        String(l.mfg_date || now.slice(0, 10)), String(l.exp_date || "2026-12-10"), String(l.temp_reading || "4.0°C"),
        rcvQty - Number(l.expected_qty || 0)
      );

      db.prepare(
        `INSERT INTO lots (id, lot_code, product_id, plu, product_name, warehouse_id, warehouse_name, supplier_id, supplier_name, po_number, receipt_number, mfg_date, exp_date, initial_qty, qc_status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_QC', ?)`
      ).run(
        lotId, lotCode, String(l.product_id), String(l.plu), String(l.product_name), po.warehouse_id, po.warehouse_name,
        po.supplier_id, po.supplier_name, po.po_number, rcvNumber,
        String(l.mfg_date || now.slice(0, 10)), String(l.exp_date || "2026-12-10"), rcvQty, now
      );

      if (l.po_line_id) {
        db.prepare("UPDATE purchase_order_lines SET received_qty = received_qty + ? WHERE id = ?").run(rcvQty, String(l.po_line_id));
      }

      // Inventory balance in PENDING_QC
      db.prepare(
        `INSERT INTO inventory_balances (id, warehouse_id, warehouse_name, location_id, location_code, product_id, plu, product_name, uom, lot_id, lot_code, exp_date, qc_status, qty_on_hand, qty_reserved, qty_available, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_QC', ?, 0, 0, ?)`
      ).run(
        `INV-${Date.now()}-${lotIdx}`, po.warehouse_id, po.warehouse_name,
        stagingLoc?.id || "LOC-101", stagingLoc?.code || "RCV-STAGE",
        String(l.product_id), String(l.plu), String(l.product_name), String(l.uom), lotId, lotCode, String(l.exp_date || "2026-12-10"), rcvQty, now
      );

      // Snapshot active QC standard for product
      const prod = db.prepare("SELECT qc_standard_id FROM products WHERE id = ?").get(String(l.product_id)) as { qc_standard_id: string } | undefined;
      const std = db.prepare("SELECT * FROM qc_standards WHERE id = ?").get(prod?.qc_standard_id || "STD-01") as SqlRow | undefined;
      const qcId = `QC-${Date.now()}-${qcIdx}`;
      const qcNumber = `QC-2026-${String(qcIdx).padStart(4, "0")}`;

      db.prepare(
        `INSERT INTO qc_inspections (id, qc_number, warehouse_id, warehouse_name, receipt_id, receipt_number, po_number, supplier_id, supplier_name, lot_id, lot_code, product_id, plu, product_name, standard_id, standard_version, inspector_name, priority, status, decision, inspected_qty, accepted_qty, rejected_qty, due_at, is_locked)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Nguyễn Thùy Linh', 'HIGH', 'PENDING', 'NONE', ?, 0, 0, ?, 0)`
      ).run(
        qcId, qcNumber, po.warehouse_id, po.warehouse_name, rcvId, rcvNumber, po.po_number,
        po.supplier_id, po.supplier_name, lotId, lotCode, String(l.product_id), String(l.plu), String(l.product_name),
        String(std?.id || "STD-01"), String(std?.version || "v2.0"), rcvQty, now.slice(0, 10) + " 12:00"
      );

      // Pre-populate criteria
      const crits = db.prepare("SELECT * FROM qc_criteria WHERE standard_id = ? ORDER BY sort_order").all(String(std?.id || "STD-01")) as Array<SqlRow>;
      const insCrit = db.prepare("INSERT INTO qc_results (id, qc_id, criterion_code, criterion_name, group_name, pass_threshold, measured_value, result, note) VALUES (?, ?, ?, ?, ?, ?, '', 'NA', '')");
      crits.forEach((c, idx) => {
        insCrit.run(`QCR-${Date.now()}-${qcIdx}-${idx}`, qcId, String(c.code), String(c.name), String(c.group_name), String(c.pass_threshold));
      });

      if (Number(l.sample_qty || 0) > 0) {
        smpIdx += 1;
        db.prepare(
          `INSERT INTO samples (id, sample_code, warehouse_id, warehouse_name, receipt_number, qc_number, plu, product_name, lot_code, sample_qty, uom, sampled_by, sampled_at, result, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', 'Lấy mẫu tại cổng nhận hàng')`
        ).run(
          `SMP-${Date.now()}-${smpIdx}`, `SMP-2612-${String(smpIdx).padStart(3, "0")}`, po.warehouse_id, po.warehouse_name,
          rcvNumber, qcNumber, String(l.plu), String(l.product_name), lotCode, Number(l.sample_qty), String(l.uom), actorName, now.slice(0, 16).replace("T", " ")
        );
      }
    }

    db.prepare("UPDATE purchase_orders SET total_received_qty = ?, status = 'PARTIALLY_RECEIVED' WHERE id = ?").run(totalRcvPo, po.id);
    db.prepare("UPDATE delivery_appointments SET status = 'COMPLETED' WHERE po_id = ?").run(po.id);

    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Nhận hàng", action: "CREATE_RECEIPT", entity_code: rcvNumber, warehouse_id: String(po.warehouse_id), details: `Nhận hàng ${rcvNumber} cho ${po.po_number}, sinh Lot và chuyển hàng chờ QC` });
    return NextResponse.json({ ok: true, id: rcvId, receipt_number: rcvNumber });
  }

  if (action === "material_movement") {
    const { materialId, direction, partnerType, partnerName, refDoc, qty } = body;
    const mat = db.prepare("SELECT * FROM materials WHERE id = ?").get(materialId) as SqlRow | undefined;
    if (!mat) return NextResponse.json({ error: "Không tìm thấy vật tư" }, { status: 404 });
    const q = Number(qty || 0);
    if (q <= 0) return NextResponse.json({ error: "Số lượng phải > 0" }, { status: 400 });

    const mvCode = `VTM-${Date.now().toString().slice(-5)}`;
    db.prepare(
      `INSERT INTO material_movements (id, movement_code, material_id, material_name, warehouse_id, direction, partner_type, partner_name, ref_doc, qty, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(`MM-${Date.now().toString().slice(-5)}`, mvCode, mat.id, mat.name, mat.warehouse_id, String(direction), String(partnerType), String(partnerName), String(refDoc || "MANUAL"), q, actorName, now);

    // Update running ledger balances
    let inWh = Number(mat.in_warehouse_qty);
    let atSup = Number(mat.at_supplier_qty);
    let atStore = Number(mat.at_store_qty);

    if (direction === "IN") {
      inWh += q;
      if (partnerType === "SUPPLIER") atSup = Math.max(0, atSup - q);
      if (partnerType === "STORE") atStore = Math.max(0, atStore - q);
    } else {
      inWh = Math.max(0, inWh - q);
      if (partnerType === "SUPPLIER") atSup += q;
      if (partnerType === "STORE") atStore += q;
    }
    db.prepare("UPDATE materials SET in_warehouse_qty = ?, at_supplier_qty = ?, at_store_qty = ? WHERE id = ?").run(inWh, atSup, atStore, mat.id);

    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Sổ vật tư", action: `MATERIAL_${direction}`, entity_code: mvCode, warehouse_id: String(mat.warehouse_id), details: `${direction === "IN" ? "Nhận vào" : "Xuất ra"} ${q} ${mat.name} (${partnerName})` });
    return NextResponse.json({ ok: true, movement_code: mvCode });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

import { NextRequest, NextResponse } from "next/server";
import { assertWarehouseAccess, buildScopeWhere, getDb, resolveWarehouseScope, writeAuditLog, type SqlRow } from "@/lib/db";

export async function GET(req: NextRequest) {
  const db = getDb();
  const whId = req.nextUrl.searchParams.get("warehouseId") || "ALL";
  const userId = req.nextUrl.searchParams.get("userId");
  const scope = resolveWarehouseScope(db, userId, whId);
  const w = buildScopeWhere(scope, "warehouse_id", "WHERE");

  const balances = db.prepare(`SELECT * FROM inventory_balances ${w.sql} ORDER BY exp_date ASC, plu ASC`).all(...w.params);
  const movements = db.prepare(`SELECT * FROM stock_movements ${w.sql} ORDER BY created_at DESC LIMIT 60`).all(...w.params);
  const putaways = db.prepare(`SELECT * FROM putaway_tasks ${w.sql} ORDER BY created_at DESC`).all(...w.params);
  const transfers =
    scope.mode === "ALL"
      ? db.prepare("SELECT * FROM transfer_orders ORDER BY created_at DESC").all()
      : db.prepare(`SELECT * FROM transfer_orders WHERE from_warehouse_id IN (${scope.ids.map(() => "?").join(",")}) OR to_warehouse_id IN (${scope.ids.map(() => "?").join(",")}) ORDER BY created_at DESC`).all(...scope.ids, ...scope.ids);
  const materials = db.prepare(`SELECT * FROM materials ${w.sql} ORDER BY code`).all(...w.params);
  const materialMovements = db.prepare(`SELECT * FROM material_movements ${w.sql} ORDER BY created_at DESC LIMIT 60`).all(...w.params);
  const locations = db.prepare(`SELECT * FROM warehouse_locations ${w.sql} ORDER BY code`).all(...w.params);
  const warehouses = db.prepare("SELECT * FROM warehouses WHERE status = 'ACTIVE' ORDER BY code").all();

  return NextResponse.json({
    balances,
    movements,
    putaways,
    transfers,
    materials,
    materialMovements,
    locations,
    warehouses,
  });
}

export async function POST(req: NextRequest) {
  const db = getDb();
  const body = await req.json();
  const action = body.action as string;
  const actorName = String(body.actorName || "Nguyễn Văn Dũng");
  const actorRole = String(body.actorRole || "Picker");
  const now = new Date().toISOString();

  if (action === "confirm_putaway") {
    const { id, confirmedLocation } = body;
    const task = db.prepare("SELECT * FROM putaway_tasks WHERE id = ?").get(id) as SqlRow | undefined;
    if (!task) return NextResponse.json({ error: "Không tìm thấy task putaway" }, { status: 404 });

    const loc = db.prepare("SELECT id, code FROM warehouse_locations WHERE code = ? AND warehouse_id = ?").get(String(confirmedLocation), String(task.warehouse_id)) as { id: string; code: string } | undefined;
    db.prepare("UPDATE putaway_tasks SET status = 'COMPLETED', confirmed_location = ? WHERE id = ?").run(String(confirmedLocation), String(id));

    if (loc) {
      db.prepare("UPDATE inventory_balances SET location_id = ?, location_code = ?, updated_at = ? WHERE lot_code = ? AND warehouse_id = ? AND qc_status = 'AVAILABLE'").run(
        loc.id, loc.code, now, task.lot_code, task.warehouse_id
      );
    }

    db.prepare(
      `INSERT INTO stock_movements (id, movement_code, warehouse_id, warehouse_name, movement_type, ref_doc, plu, product_name, lot_code, from_location, to_location, qty, uom, actor_name, created_at)
       VALUES (?, ?, ?, ?, 'PUTAWAY', ?, ?, ?, ?, 'RCV-STAGE', ?, ?, ?, ?, ?)`
    ).run(`MOV-PUT-${Date.now()}`, `MOV-2612-${Date.now().toString().slice(-4)}`, task.warehouse_id, task.warehouse_name, task.task_code, task.plu, task.product_name, task.lot_code, String(confirmedLocation), task.qty, task.uom, actorName, now);

    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Putaway", action: "CONFIRM_PUTAWAY", entity_code: String(task.task_code), warehouse_id: String(task.warehouse_id), details: `Đưa Lot ${task.lot_code} vào vị trí ${confirmedLocation}` });
    return NextResponse.json({ ok: true });
  }

  if (action === "create_transfer") {
    const { fromBalanceId, toWarehouseId, qty } = body;
    const bal = db.prepare("SELECT * FROM inventory_balances WHERE id = ?").get(fromBalanceId) as SqlRow | undefined;
    if (!bal) return NextResponse.json({ error: "Không tìm thấy dòng tồn kho" }, { status: 404 });
    const srcAccess = assertWarehouseAccess(db, { actorUserId: body.actorUserId, warehouseId: String(bal.warehouse_id) });
    if (!srcAccess.ok) return NextResponse.json({ error: srcAccess.error }, { status: srcAccess.status });
    const dstAccess = assertWarehouseAccess(db, { actorUserId: undefined, warehouseId: String(toWarehouseId) });
    if (!dstAccess.ok) return NextResponse.json({ error: dstAccess.error }, { status: dstAccess.status });
    const q = Number(qty || 0);
    if (q <= 0 || q > Number(bal.qty_available)) {
      return NextResponse.json({ error: `Số lượng chuyển không hợp lệ (khả dụng: ${bal.qty_available})` }, { status: 400 });
    }
    const toWh = db.prepare("SELECT name FROM warehouses WHERE id = ?").get(toWarehouseId) as { name: string } | undefined;
    const cnt = (db.prepare("SELECT COUNT(*) as c FROM transfer_orders").get() as { c: number }).c;
    const trfNum = `TRF-2026-${String(cnt + 1).padStart(4, "0")}`;

    db.prepare(
      `INSERT INTO transfer_orders (id, transfer_number, from_warehouse_id, from_warehouse_name, to_warehouse_id, to_warehouse_name, plu, product_name, lot_code, qty, uom, status, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'IN_TRANSIT', ?, ?)`
    ).run(`TRF-${Date.now().toString().slice(-5)}`, trfNum, bal.warehouse_id, bal.warehouse_name, String(toWarehouseId), toWh?.name || String(toWarehouseId), bal.plu, bal.product_name, bal.lot_code, q, bal.uom, actorName, now);

    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Điều chuyển", action: "CREATE_TRANSFER", entity_code: trfNum, warehouse_id: String(bal.warehouse_id), details: `Tạo phiếu điều chuyển ${q} ${bal.uom} ${bal.plu} (${bal.lot_code}) sang ${toWh?.name}` });
    return NextResponse.json({ ok: true, transfer_number: trfNum });
  }

  if (action === "complete_transfer") {
    const trf = db.prepare("SELECT * FROM transfer_orders WHERE id = ?").get(body.id) as SqlRow | undefined;
    if (!trf || trf.status === "COMPLETED") return NextResponse.json({ error: "Phiếu điều chuyển không hợp lệ" }, { status: 400 });
    db.prepare("UPDATE transfer_orders SET status = 'COMPLETED' WHERE id = ?").run(trf.id);

    // Deduct source, add target preserving lot & exp_date
    const srcBal = db.prepare("SELECT * FROM inventory_balances WHERE warehouse_id = ? AND lot_code = ? AND qc_status = 'AVAILABLE' LIMIT 1").get(String(trf.from_warehouse_id), String(trf.lot_code)) as SqlRow | undefined;
    if (srcBal) {
      db.prepare("UPDATE inventory_balances SET qty_on_hand = MAX(0, qty_on_hand - ?), qty_available = MAX(0, qty_available - ?), updated_at = ? WHERE id = ?").run(trf.qty, trf.qty, now, srcBal.id);
      const dstLoc = db.prepare("SELECT id, code FROM warehouse_locations WHERE warehouse_id = ? AND code NOT LIKE '%STAGE%' AND code NOT LIKE '%QRT%' LIMIT 1").get(String(trf.to_warehouse_id)) as { id: string; code: string } | undefined;
      db.prepare(
        `INSERT INTO inventory_balances (id, warehouse_id, warehouse_name, location_id, location_code, product_id, plu, product_name, uom, lot_id, lot_code, exp_date, qc_status, qty_on_hand, qty_reserved, qty_available, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'AVAILABLE', ?, 0, ?, ?)`
      ).run(`INV-TRF-${Date.now()}`, trf.to_warehouse_id, trf.to_warehouse_name, dstLoc?.id || "LOC-202", dstLoc?.code || "WH2-4C-A1-01", srcBal.product_id, srcBal.plu, srcBal.product_name, srcBal.uom, srcBal.lot_id, srcBal.lot_code, srcBal.exp_date, trf.qty, trf.qty, now);
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

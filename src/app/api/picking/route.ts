import { NextRequest, NextResponse } from "next/server";
import { assertWarehouseAccess, buildScopeWhere, getDb, resolveWarehouseScope, writeAuditLog, type SqlRow } from "@/lib/db";

export async function GET(req: NextRequest) {
  const db = getDb();
  const whId = req.nextUrl.searchParams.get("warehouseId") || "ALL";
  const userId = req.nextUrl.searchParams.get("userId");
  const scope = resolveWarehouseScope(db, userId, whId);
  const w = buildScopeWhere(scope, "warehouse_id", "WHERE");
  const wAnd = buildScopeWhere(scope, "warehouse_id", "AND");

  const pickOrders = db.prepare(`SELECT * FROM pick_orders ${w.sql} ORDER BY created_at DESC`).all(...w.params);
  const pickLines = db.prepare("SELECT * FROM pick_lines ORDER BY id").all();
  const stockCounts = db.prepare(`SELECT * FROM stock_counts ${w.sql} ORDER BY created_at DESC`).all(...w.params);
  const stockCountLines = db.prepare("SELECT * FROM stock_count_lines ORDER BY id").all();
  const availableStock = db
    .prepare(
      `SELECT * FROM inventory_balances WHERE qc_status = 'AVAILABLE' AND qty_available > 0 ${wAnd.sql} ORDER BY exp_date ASC`
    )
    .all(...wAnd.params);
  const stores = db.prepare("SELECT * FROM stores WHERE status = 'ACTIVE' ORDER BY code").all();
  const warehouses = db.prepare("SELECT * FROM warehouses WHERE status = 'ACTIVE' ORDER BY code").all();

  return NextResponse.json({
    pickOrders,
    pickLines,
    stockCounts,
    stockCountLines,
    availableStock,
    stores,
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

  if (action === "create_pick_order") {
    const { warehouseId, storeId, requestedDate, items } = body;
    const access = assertWarehouseAccess(db, { actorUserId: body.actorUserId, warehouseId: String(warehouseId) });
    if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });
    const wh = db.prepare("SELECT name FROM warehouses WHERE id = ?").get(warehouseId) as { name: string } | undefined;
    const store = db.prepare("SELECT name FROM stores WHERE id = ?").get(storeId) as { name: string } | undefined;

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Cần chọn ít nhất 1 mặt hàng cần chia." }, { status: 400 });
    }

    const cnt = (db.prepare("SELECT COUNT(*) as c FROM pick_orders").get() as { c: number }).c;
    const pickNumber = `PCK-2026-${String(cnt + 1).padStart(4, "0")}`;
    const pickId = `PCK-${Date.now().toString().slice(-5)}`;

    // FEFO allocation by earliest exp_date
    const allocatedLines: Array<SqlRow> = [];
    let totalQty = 0;

    for (const reqItem of items) {
      let remaining = Number(reqItem.qty || 0);
      if (remaining <= 0) continue;

      const lots = db
        .prepare(
          `SELECT * FROM inventory_balances
           WHERE warehouse_id = ? AND plu = ? AND qc_status = 'AVAILABLE' AND qty_available > 0
           ORDER BY exp_date ASC`
        )
        .all(String(warehouseId), String(reqItem.plu)) as Array<SqlRow>;

      const totalAvail = lots.reduce((sum, l) => sum + Number(l.qty_available), 0);
      if (totalAvail < remaining) {
        return NextResponse.json(
          { error: `Tồn khả dụng của ${reqItem.plu} không đủ (cần ${remaining}, khả dụng ${totalAvail}). Chỉ hàng đã QC Đạt mới được chia hàng.` },
          { status: 400 }
        );
      }

      for (const lot of lots) {
        if (remaining <= 0) break;
        const take = Math.min(remaining, Number(lot.qty_available));
        db.prepare("UPDATE inventory_balances SET qty_reserved = qty_reserved + ?, qty_available = qty_available - ?, updated_at = ? WHERE id = ?").run(
          take, take, now, lot.id
        );
        allocatedLines.push({
          product_id: lot.product_id,
          plu: lot.plu,
          product_name: lot.product_name,
          uom: lot.uom,
          lot_code: lot.lot_code,
          exp_date: lot.exp_date,
          location_code: lot.location_code,
          requested_qty: take,
        });
        totalQty += take;
        remaining -= take;
      }
    }

    db.prepare(
      `INSERT INTO pick_orders (id, pick_number, warehouse_id, warehouse_name, store_id, store_name, requested_date, status, picker_name, total_lines, total_qty, picked_qty, vehicle_plate, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'RESERVED', ?, ?, ?, 0, NULL, ?)`
    ).run(pickId, pickNumber, String(warehouseId), wh?.name || String(warehouseId), String(storeId), store?.name || String(storeId), String(requestedDate || now.slice(0, 10)), actorName, allocatedLines.length, totalQty, now);

    const insLine = db.prepare(
      `INSERT INTO pick_lines (id, pick_id, product_id, plu, product_name, uom, lot_code, exp_date, location_code, requested_qty, picked_qty, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'PENDING')`
    );
    allocatedLines.forEach((al, idx) => {
      insLine.run(`PCKL-${Date.now()}-${idx}`, pickId, al.product_id, al.plu, al.product_name, al.uom, al.lot_code, al.exp_date, al.location_code, al.requested_qty);
    });

    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Picking", action: "CREATE_PICK_FEFO", entity_code: pickNumber, warehouse_id: String(warehouseId), details: `Tạo phiếu chia hàng FEFO ${pickNumber} cho ${store?.name} (${totalQty} đơn vị)` });
    return NextResponse.json({ ok: true, id: pickId, pick_number: pickNumber });
  }

  if (action === "cancel_pick") {
    const pick = db.prepare("SELECT * FROM pick_orders WHERE id = ?").get(body.id) as SqlRow | undefined;
    if (!pick || pick.status === "SHIPPED" || pick.status === "CANCELLED") {
      return NextResponse.json({ error: "Không thể hủy phiếu này" }, { status: 400 });
    }
    const lines = db.prepare("SELECT * FROM pick_lines WHERE pick_id = ?").all(String(pick.id)) as Array<SqlRow>;
    for (const l of lines) {
      db.prepare("UPDATE inventory_balances SET qty_reserved = MAX(0, qty_reserved - ?), qty_available = qty_available + ? WHERE warehouse_id = ? AND lot_code = ? AND qc_status = 'AVAILABLE'").run(
        l.requested_qty, l.requested_qty, pick.warehouse_id, l.lot_code
      );
    }
    db.prepare("UPDATE pick_orders SET status = 'CANCELLED' WHERE id = ?").run(pick.id);
    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Picking", action: "CANCEL_PICK", entity_code: String(pick.pick_number), warehouse_id: String(pick.warehouse_id), details: "Hủy phiếu chia hàng và giải phóng tồn đã giữ" });
    return NextResponse.json({ ok: true });
  }

  if (action === "create_stock_count") {
    const { warehouseId, scope } = body;
    const access = assertWarehouseAccess(db, { actorUserId: body.actorUserId, warehouseId: String(warehouseId) });
    if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });
    const wh = db.prepare("SELECT name FROM warehouses WHERE id = ?").get(warehouseId) as { name: string } | undefined;
    const balances = db.prepare("SELECT * FROM inventory_balances WHERE warehouse_id = ? AND qty_on_hand > 0").all(warehouseId) as Array<SqlRow>;
    if (balances.length === 0) {
      return NextResponse.json({ error: "Kho chưa có tồn để kiểm kê" }, { status: 400 });
    }
    const cnt = (db.prepare("SELECT COUNT(*) as c FROM stock_counts").get() as { c: number }).c;
    const countNum = `KK-2026-${String(cnt + 1).padStart(4, "0")}`;
    const countId = `CNT-${Date.now().toString().slice(-5)}`;

    db.prepare(
      `INSERT INTO stock_counts (id, count_number, warehouse_id, warehouse_name, scope, status, total_items, variance_items, created_by, approved_by, created_at)
       VALUES (?, ?, ?, ?, ?, 'IN_PROGRESS', ?, 0, ?, NULL, ?)`
    ).run(countId, countNum, String(warehouseId), wh?.name || String(warehouseId), String(scope || "Toàn bộ tồn khả dụng"), balances.length, actorName, now);

    const insL = db.prepare(
      `INSERT INTO stock_count_lines (id, count_id, location_code, plu, product_name, lot_code, uom, system_qty, counted_qty, variance_qty, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, '')`
    );
    balances.forEach((b, idx) => {
      insL.run(`CNTL-${Date.now()}-${idx}`, countId, b.location_code, b.plu, b.product_name, b.lot_code, b.uom, b.qty_on_hand, b.qty_on_hand);
    });

    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Kiểm kê", action: "CREATE_STOCK_COUNT", entity_code: countNum, warehouse_id: String(warehouseId), details: `Tạo đợt kiểm kê ${countNum} (${balances.length} dòng)` });
    return NextResponse.json({ ok: true, id: countId, count_number: countNum });
  }

  if (action === "update_count_lines") {
    const { countId, lines, submitForApproval } = body;
    let varCount = 0;
    const upd = db.prepare("UPDATE stock_count_lines SET counted_qty = ?, variance_qty = ?, note = ? WHERE id = ?");
    for (const l of lines) {
      const diff = Number(l.counted_qty) - Number(l.system_qty);
      if (diff !== 0) varCount += 1;
      upd.run(Number(l.counted_qty), diff, String(l.note || ""), String(l.id));
    }
    db.prepare("UPDATE stock_counts SET variance_items = ?, status = ? WHERE id = ?").run(
      varCount,
      submitForApproval ? "PENDING_APPROVAL" : "IN_PROGRESS",
      String(countId)
    );
    return NextResponse.json({ ok: true });
  }

  if (action === "approve_stock_count") {
    const sc = db.prepare("SELECT * FROM stock_counts WHERE id = ?").get(body.id) as SqlRow | undefined;
    if (!sc || sc.status === "APPROVED") return NextResponse.json({ error: "Đợt kiểm kê đã duyệt hoặc không tồn tại" }, { status: 400 });
    const lines = db.prepare("SELECT * FROM stock_count_lines WHERE count_id = ?").all(String(sc.id)) as Array<SqlRow>;

    for (const l of lines) {
      const diff = Number(l.variance_qty || 0);
      if (diff !== 0) {
        db.prepare("UPDATE inventory_balances SET qty_on_hand = MAX(0, qty_on_hand + ?), qty_available = MAX(0, qty_available + ?), updated_at = ? WHERE warehouse_id = ? AND lot_code = ? AND location_code = ?").run(
          diff, diff, now, sc.warehouse_id, l.lot_code, l.location_code
        );
        db.prepare(
          `INSERT INTO stock_movements (id, movement_code, warehouse_id, warehouse_name, movement_type, ref_doc, plu, product_name, lot_code, from_location, to_location, qty, uom, actor_name, created_at)
           VALUES (?, ?, ?, ?, 'STOCK_COUNT_ADJ', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(`MOV-KK-${Date.now()}-${Math.floor(Math.random() * 100)}`, `MOV-2612-${Date.now().toString().slice(-4)}`, sc.warehouse_id, sc.warehouse_name, sc.count_number, l.plu, l.product_name, l.lot_code, l.location_code, l.location_code, diff, l.uom, actorName, now);
      }
    }

    db.prepare("UPDATE stock_counts SET status = 'APPROVED', approved_by = ? WHERE id = ?").run(actorName, sc.id);
    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Kiểm kê", action: "APPROVE_STOCK_COUNT", entity_code: String(sc.count_number), warehouse_id: String(sc.warehouse_id), details: `Duyệt chênh lệch kiểm kê ${sc.count_number} và ghi Stock Movement` });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

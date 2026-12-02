import { NextRequest, NextResponse } from "next/server";
import { assertWarehouseAccess, getDb, writeAuditLog } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getDb();
  const pick = db.prepare("SELECT * FROM pick_orders WHERE id = ? OR pick_number = ?").get(id, id) as Record<string, string | number | null> | undefined;
  if (!pick) return NextResponse.json({ error: "Không tìm thấy phiếu chia hàng" }, { status: 404 });
  const lines = db.prepare("SELECT * FROM pick_lines WHERE pick_id = ? ORDER BY id").all(String(pick.id));
  const store = db.prepare("SELECT * FROM stores WHERE id = ?").get(String(pick.store_id));
  return NextResponse.json({ pick, lines, store });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getDb();
  const body = await req.json();
  const actorName = String(body.actorName || "Nguyễn Văn Dũng");
  const actorRole = String(body.actorRole || "Picker");
  const now = new Date().toISOString();

  const pick = db.prepare("SELECT * FROM pick_orders WHERE id = ?").get(id) as Record<string, string | number | null> | undefined;
  if (!pick) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const access = assertWarehouseAccess(db, { actorUserId: body.actorUserId, warehouseId: String(pick.warehouse_id), requireActive: false });
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });

  if (body.action === "update_pick_lines") {
    let totalPicked = 0;
    const upd = db.prepare("UPDATE pick_lines SET picked_qty = ?, status = ? WHERE id = ?");
    for (const l of body.lines) {
      const pQty = Number(l.picked_qty || 0);
      totalPicked += pQty;
      const st = pQty >= Number(l.requested_qty) ? "PICKED" : pQty > 0 ? "SHORT" : "PENDING";
      upd.run(pQty, st, String(l.id));
    }
    const allDone = totalPicked >= Number(pick.total_qty);
    db.prepare("UPDATE pick_orders SET picked_qty = ?, status = ? WHERE id = ?").run(
      totalPicked,
      allDone ? "PICKED" : "PICKING",
      pick.id
    );
    return NextResponse.json({ ok: true });
  }

  if (body.action === "dispatch_shipment") {
    const { vehiclePlate } = body;
    const lines = db.prepare("SELECT * FROM pick_lines WHERE pick_id = ?").all(String(pick.id)) as Array<Record<string, string | number | null>>;
    for (const l of lines) {
      const qtyOut = Number(l.picked_qty || l.requested_qty);
      db.prepare(
        `UPDATE inventory_balances
         SET qty_on_hand = MAX(0, qty_on_hand - ?),
             qty_reserved = MAX(0, qty_reserved - ?)
         WHERE warehouse_id = ? AND lot_code = ? AND qc_status = 'AVAILABLE'`
      ).run(qtyOut, l.requested_qty, pick.warehouse_id, l.lot_code);

      db.prepare(
        `INSERT INTO stock_movements (id, movement_code, warehouse_id, warehouse_name, movement_type, ref_doc, plu, product_name, lot_code, from_location, to_location, qty, uom, actor_name, created_at)
         VALUES (?, ?, ?, ?, 'SHIPMENT_OUT', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(`MOV-SHP-${Date.now()}-${Math.floor(Math.random() * 100)}`, `MOV-2612-${Date.now().toString().slice(-4)}`, pick.warehouse_id, pick.warehouse_name, pick.pick_number, l.plu, l.product_name, l.lot_code, l.location_code, pick.store_name, -qtyOut, l.uom, actorName, now);
    }

    db.prepare("UPDATE pick_orders SET status = 'SHIPPED', vehicle_plate = ? WHERE id = ?").run(String(vehiclePlate || "29C-881.20"), pick.id);
    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Xuất kho", action: "SHIP_PICK_ORDER", entity_code: String(pick.pick_number), warehouse_id: String(pick.warehouse_id), details: `Xuất kho giao ${pick.store_name}, xe ${vehiclePlate || "29C-881.20"}` });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

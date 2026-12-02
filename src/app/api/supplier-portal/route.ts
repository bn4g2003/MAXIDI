import { NextRequest, NextResponse } from "next/server";
import { getDb, writeAuditLog } from "@/lib/db";

export async function GET(req: NextRequest) {
  const db = getDb();
  const supplierId = req.nextUrl.searchParams.get("supplierId") || "ALL";

  const whereSup = supplierId === "ALL" ? "" : " AND supplier_id = ?";
  const params = supplierId === "ALL" ? [] : [supplierId];

  const pos = db
    .prepare(`SELECT * FROM purchase_orders WHERE status IN ('SENT_TO_SUPPLIER','SUPPLIER_CONFIRMED','IN_TRANSIT','PARTIALLY_RECEIVED','COMPLETED') ${whereSup} ORDER BY created_at DESC`)
    .all(...params) as Array<Record<string, unknown>>;

  const poIds = pos.map((p) => String(p.id));
  const lines =
    poIds.length > 0
      ? db.prepare(`SELECT * FROM purchase_order_lines WHERE po_id IN (${poIds.map(() => "?").join(",")})`).all(...poIds)
      : [];

  const asns =
    supplierId === "ALL"
      ? db.prepare("SELECT * FROM supplier_asns ORDER BY created_at DESC").all()
      : db.prepare("SELECT * FROM supplier_asns WHERE supplier_id = ? ORDER BY created_at DESC").all(supplierId);

  const returns =
    supplierId === "ALL"
      ? db.prepare("SELECT * FROM return_orders ORDER BY created_at DESC").all()
      : db.prepare("SELECT * FROM return_orders WHERE supplier_id = ? ORDER BY created_at DESC").all(supplierId);

  const suppliers = db.prepare("SELECT id, code, name, quality_score, on_time_rate FROM suppliers ORDER BY code").all();

  return NextResponse.json({ pos, lines, asns, returns, suppliers });
}

export async function POST(req: NextRequest) {
  const db = getDb();
  const body = await req.json();
  const action = body.action as string;
  const actorName = String(body.actorName || "Nhà cung cấp");
  const now = new Date().toISOString();

  if (action === "confirm_asn") {
    const { poId, eta, vehiclePlate, driverName, driverPhone, lineConfirmations, preliminaryQcNote, preliminaryDateOk, preliminaryPackOk } = body;
    const po = db.prepare("SELECT * FROM purchase_orders WHERE id = ?").get(poId) as Record<string, string | number | null> | undefined;
    if (!po) return NextResponse.json({ error: "Không tìm thấy PO" }, { status: 404 });

    let totalConfirmed = 0;
    if (Array.isArray(lineConfirmations)) {
      const updLine = db.prepare("UPDATE purchase_order_lines SET confirmed_qty = ? WHERE id = ?");
      for (const lc of lineConfirmations) {
        const q = Number(lc.confirmed_qty || 0);
        totalConfirmed += q;
        updLine.run(q, String(lc.line_id));
      }
    }

    const asnCount = (db.prepare("SELECT COUNT(*) as c FROM supplier_asns").get() as { c: number }).c;
    const asnNumber = `ASN-2026-${String(asnCount + 1).padStart(3, "0")}`;
    const isPartial = totalConfirmed < Number(po.total_ordered_qty);

    db.prepare(
      `INSERT INTO supplier_asns (id, asn_number, po_id, po_number, supplier_id, supplier_name, warehouse_id, eta, vehicle_plate, driver_name, driver_phone, status, preliminary_qc_note, preliminary_qc_date_ok, preliminary_qc_pack_ok, reject_reason, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`
    ).run(
      `ASN-${Date.now().toString().slice(-5)}`, asnNumber, po.id, po.po_number, po.supplier_id, po.supplier_name,
      po.warehouse_id, String(eta), String(vehiclePlate), String(driverName), String(driverPhone || ""), isPartial ? "PARTIAL" : "CONFIRMED",
      String(preliminaryQcNote || ""), preliminaryDateOk ? 1 : 0, preliminaryPackOk ? 1 : 0, now
    );

    db.prepare("UPDATE purchase_orders SET status = 'SUPPLIER_CONFIRMED', total_confirmed_qty = ? WHERE id = ?").run(totalConfirmed, po.id);

    // Also auto-create or update delivery appointment
    const apptCount = (db.prepare("SELECT COUNT(*) as c FROM delivery_appointments").get() as { c: number }).c;
    db.prepare(
      `INSERT INTO delivery_appointments (id, appointment_code, po_id, po_number, warehouse_id, warehouse_name, supplier_name, dock_gate, scheduled_at, status, vehicle_plate, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'Cổng 01 (Lạnh/Mát)', ?, 'WAITING', ?, 'Tự động đặt lịch từ ASN NCC')`
    ).run(`APT-${Date.now().toString().slice(-5)}`, `DOCK-2612-${String(apptCount + 1).padStart(2, "0")}`, po.id, po.po_number, po.warehouse_id, po.warehouse_name, po.supplier_name, String(eta), String(vehiclePlate));

    writeAuditLog(db, { actor_name: actorName, actor_role: "Supplier", module: "Cổng NCC", action: "CONFIRM_ASN", entity_code: asnNumber, warehouse_id: String(po.warehouse_id), details: `NCC xác nhận giao ${totalConfirmed} đơn vị cho ${po.po_number}, ETA ${eta}` });
    return NextResponse.json({ ok: true, asnNumber });
  }

  if (action === "reject_po") {
    const { poId, reason } = body;
    const po = db.prepare("SELECT * FROM purchase_orders WHERE id = ?").get(poId) as Record<string, string | number | null> | undefined;
    if (!po) return NextResponse.json({ error: "Không tìm thấy PO" }, { status: 404 });
    db.prepare(
      `INSERT INTO supplier_asns (id, asn_number, po_id, po_number, supplier_id, supplier_name, warehouse_id, eta, vehicle_plate, driver_name, driver_phone, status, preliminary_qc_note, preliminary_qc_date_ok, preliminary_qc_pack_ok, reject_reason, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, '', '', '', '', 'REJECTED', '', 0, 0, ?, ?)`
    ).run(`ASN-${Date.now().toString().slice(-5)}`, `REJ-${Date.now().toString().slice(-4)}`, po.id, po.po_number, po.supplier_id, po.supplier_name, po.warehouse_id, String(reason || "Hết hàng"), now);
    writeAuditLog(db, { actor_name: actorName, actor_role: "Supplier", module: "Cổng NCC", action: "REJECT_PO", entity_code: String(po.po_number), details: `NCC từ chối đơn: ${reason}` });
    return NextResponse.json({ ok: true });
  }

  if (action === "ack_return") {
    const { returnId, nextStatus } = body;
    db.prepare("UPDATE return_orders SET status = ? WHERE id = ?").run(nextStatus || "SUPPLIER_ACK", returnId);
    writeAuditLog(db, { actor_name: actorName, actor_role: "Supplier", module: "Cổng NCC", action: "ACK_RETURN", entity_code: returnId, details: `NCC xác nhận thu hồi hàng trả (${nextStatus})` });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

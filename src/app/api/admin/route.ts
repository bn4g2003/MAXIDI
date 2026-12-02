import { NextRequest, NextResponse } from "next/server";
import { getDb, resetAndReseedDb, syncWarehouseZoneSummary, writeAuditLog, type SqlRow } from "@/lib/db";

export async function GET(req: NextRequest) {
  const db = getDb();
  const whId = req.nextUrl.searchParams.get("warehouseId") || "ALL";

  const users = db
    .prepare("SELECT id, email, full_name, phone, role_code, role_name, warehouse_ids_json, default_warehouse_id, supplier_id, status, failed_attempts, last_login_at, created_at FROM users ORDER BY created_at DESC")
    .all()
    .map((u: Record<string, unknown>) => ({
      ...u,
      warehouse_ids: JSON.parse(String(u.warehouse_ids_json || "[]")),
    }));

  const roles = db.prepare("SELECT * FROM roles").all().map((r: Record<string, unknown>) => ({
    ...r,
    permissions: JSON.parse(String(r.permissions_json || "{}")),
  }));

  const warehouses = db
    .prepare(
      `SELECT w.*,
              (SELECT COUNT(*) FROM warehouse_zones z WHERE z.warehouse_id = w.id) as zone_count,
              (SELECT COUNT(*) FROM warehouse_locations l WHERE l.warehouse_id = w.id) as location_count
       FROM warehouses w ORDER BY w.code`
    )
    .all();

  const zones =
    whId === "ALL"
      ? db.prepare("SELECT z.*, w.code as warehouse_code FROM warehouse_zones z JOIN warehouses w ON w.id = z.warehouse_id ORDER BY w.code, z.code").all()
      : db.prepare("SELECT z.*, w.code as warehouse_code FROM warehouse_zones z JOIN warehouses w ON w.id = z.warehouse_id WHERE z.warehouse_id = ? ORDER BY z.code").all(whId);

  const locations =
    whId === "ALL"
      ? db.prepare("SELECT * FROM warehouse_locations ORDER BY warehouse_id, code").all()
      : db.prepare("SELECT * FROM warehouse_locations WHERE warehouse_id = ? ORDER BY code").all(whId);

  const configs = db.prepare("SELECT * FROM system_configs ORDER BY group_name, key").all();
  const templates = db.prepare("SELECT * FROM print_templates ORDER BY code").all();
  const auditLogs =
    whId === "ALL"
      ? db.prepare("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100").all()
      : db.prepare("SELECT * FROM audit_logs WHERE warehouse_id = ? OR warehouse_id = 'ALL' ORDER BY created_at DESC LIMIT 100").all(whId);
  const notifications =
    whId === "ALL"
      ? db.prepare("SELECT * FROM notifications ORDER BY created_at DESC LIMIT 50").all()
      : db.prepare("SELECT * FROM notifications WHERE warehouse_id = ? OR warehouse_id = 'ALL' ORDER BY created_at DESC LIMIT 50").all(whId);

  return NextResponse.json({
    users,
    roles,
    warehouses,
    zones,
    locations,
    configs,
    templates,
    auditLogs,
    notifications,
  });
}

export async function POST(req: NextRequest) {
  const db = getDb();
  const body = await req.json();
  const entity = body.entity as string;
  const actorName = String(body.actorName || "Super Admin");
  const actorRole = String(body.actorRole || "Super Admin");
  const now = new Date().toISOString();

  if (entity === "reset_demo") {
    resetAndReseedDb();
    return NextResponse.json({ ok: true, message: "Đã khôi phục toàn bộ dữ liệu mẫu SQLite ban đầu." });
  }

  if (entity === "user_save") {
    const d = body.data;
    const roleRow = db.prepare("SELECT role_name, scope_type FROM roles WHERE role_code = ?").get(String(d.role_code)) as
      | { role_name: string; scope_type: string }
      | undefined;
    const roleName = roleRow?.role_name || d.role_name || d.role_code;

    const rawWhIds: string[] = Array.isArray(d.warehouse_ids) && d.warehouse_ids.length > 0
      ? d.warehouse_ids.map(String)
      : [String(d.default_warehouse_id || "WH1")];
    const defaultWh = rawWhIds.includes(String(d.default_warehouse_id))
      ? String(d.default_warehouse_id)
      : rawWhIds[0];

    if (d.id) {
      db.prepare(
        `UPDATE users SET full_name=?, phone=?, role_code=?, role_name=?, warehouse_ids_json=?, default_warehouse_id=?, supplier_id=?, status=? WHERE id=?`
      ).run(
        String(d.full_name),
        String(d.phone || ""),
        String(d.role_code),
        String(roleName),
        JSON.stringify(rawWhIds),
        defaultWh,
        d.supplier_id ? String(d.supplier_id) : null,
        String(d.status || "ACTIVE"),
        String(d.id)
      );
      writeAuditLog(db, {
        actor_name: actorName,
        actor_role: actorRole,
        module: "Quản trị",
        action: "UPDATE_USER",
        entity_code: String(d.email),
        details: `Cập nhật ${d.full_name} (${roleName}), Kho: [${rawWhIds.join(", ")}], Mặc định: ${defaultWh}`,
      });
    } else {
      const id = `USR-${Date.now().toString().slice(-4)}`;
      db.prepare(
        `INSERT INTO users (id, email, password_hash, full_name, phone, role_code, role_name, warehouse_ids_json, default_warehouse_id, supplier_id, status, failed_attempts, last_login_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', 0, ?, ?)`
      ).run(
        id,
        String(d.email),
        String(d.password || "123456"),
        String(d.full_name),
        String(d.phone || ""),
        String(d.role_code),
        String(roleName),
        JSON.stringify(rawWhIds),
        defaultWh,
        d.supplier_id ? String(d.supplier_id) : null,
        now,
        now
      );
      writeAuditLog(db, {
        actor_name: actorName,
        actor_role: actorRole,
        module: "Quản trị",
        action: "CREATE_USER",
        entity_code: String(d.email),
        details: `Tạo tài khoản ${d.full_name} (${roleName}), Kho: [${rawWhIds.join(", ")}]`,
      });
    }
    return NextResponse.json({ ok: true });
  }

  if (entity === "user_toggle_lock") {
    const newStatus = body.status === "LOCKED" ? "ACTIVE" : "LOCKED";
    db.prepare("UPDATE users SET status = ?, failed_attempts = 0 WHERE id = ?").run(newStatus, String(body.id));
    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Quản trị", action: newStatus === "LOCKED" ? "LOCK_USER" : "UNLOCK_USER", entity_code: String(body.id), details: `Đổi trạng thái user sang ${newStatus}` });
    return NextResponse.json({ ok: true });
  }

  if (entity === "user_reset_pw") {
    db.prepare("UPDATE users SET password_hash = '123456', failed_attempts = 0, status = 'ACTIVE' WHERE id = ?").run(String(body.id));
    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Quản trị", action: "RESET_PASSWORD", entity_code: String(body.id), details: "Reset mật khẩu về mặc định 123456" });
    return NextResponse.json({ ok: true });
  }

  if (entity === "role_permissions") {
    db.prepare("UPDATE roles SET permissions_json = ?, scope_type = ? WHERE role_code = ?").run(
      JSON.stringify(body.permissions),
      String(body.scope_type),
      String(body.role_code)
    );
    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "RBAC", action: "UPDATE_ROLE_MATRIX", entity_code: String(body.role_code), details: `Cập nhật ma trận phân quyền cho vai trò ${body.role_code}` });
    return NextResponse.json({ ok: true });
  }

  if (entity === "warehouse_save") {
    const d = body.data;
    const code = String(d.code || "").trim().toUpperCase().replace(/\s+/g, "");
    if (!code || !d.name || !d.address) {
      return NextResponse.json({ error: "Mã kho, Tên kho và Địa chỉ là bắt buộc." }, { status: 400 });
    }
    if (d.id) {
      db.prepare("UPDATE warehouses SET name=?, address=?, status=?, manager_name=? WHERE id=?").run(
        String(d.name), String(d.address), String(d.status || "ACTIVE"), String(d.manager_name || ""), String(d.id)
      );
      syncWarehouseZoneSummary(db, String(d.id));
      writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Kho & Vị trí", action: "UPDATE_WAREHOUSE", entity_code: code, warehouse_id: String(d.id), details: `Cập nhật kho ${code} — ${d.name}` });
    } else {
      const dup = db.prepare("SELECT id FROM warehouses WHERE code = ? OR id = ?").get(code, code);
      if (dup) {
        return NextResponse.json({ error: `Mã kho "${code}" đã tồn tại. Vui lòng chọn mã kho duy nhất.` }, { status: 400 });
      }
      // Canonical id = code for total consistency across system!
      db.prepare("INSERT INTO warehouses (id, code, name, address, temp_zone_summary, status, manager_name, created_at) VALUES (?, ?, ?, ?, 'Chưa khai báo Zone', ?, ?, ?)").run(
        code, code, String(d.name), String(d.address), String(d.status || "ACTIVE"), String(d.manager_name || actorName), now
      );
      // Optionally seed default Receiving Zone + Location for immediate usability
      const rcvZoneId = `Z-${code}-RCV`;
      db.prepare("INSERT INTO warehouse_zones (id, warehouse_id, code, name, temp_zone, description, status) VALUES (?, ?, ?, ?, '20°C', 'Khu tiếp nhận cổng kho mặc định', 'ACTIVE')").run(
        rcvZoneId, code, `${code}-Z-RCV`, `Khu Tiếp nhận ${code}`
      );
      db.prepare("INSERT INTO warehouse_locations (id, warehouse_id, zone_id, code, zone, aisle, rack, bin, temp_zone, capacity_pallet, used_pallet, status) VALUES (?, ?, ?, ?, ?, 'A0', 'R0', 'B01', '20°C', 30, 0, 'ACTIVE')").run(
        `LOC-${code}-STAGE`, code, rcvZoneId, `${code}-RCV-STAGE`, `Khu Tiếp nhận ${code}`
      );
      syncWarehouseZoneSummary(db, code);
      writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Kho & Vị trí", action: "CREATE_WAREHOUSE", entity_code: code, warehouse_id: code, details: `Tạo kho mới ${code} — ${d.name} (tự tạo Zone tiếp nhận mặc định)` });
    }
    return NextResponse.json({ ok: true, id: d.id || code });
  }

  if (entity === "warehouse_toggle_lock") {
    const next = body.status === "LOCKED" ? "ACTIVE" : "LOCKED";
    db.prepare("UPDATE warehouses SET status = ? WHERE id = ?").run(next, String(body.id));
    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Kho & Vị trí", action: next === "LOCKED" ? "LOCK_WAREHOUSE" : "UNLOCK_WAREHOUSE", entity_code: String(body.id), warehouse_id: String(body.id), details: `Chuyển trạng thái kho ${body.id} sang ${next}` });
    return NextResponse.json({ ok: true });
  }

  if (entity === "zone_save") {
    const d = body.data;
    const whId = String(d.warehouse_id);
    const zoneCode = String(d.code || "").trim().toUpperCase();
    if (!whId || !zoneCode || !d.name) {
      return NextResponse.json({ error: "Cần nhập đủ Kho, Mã Zone và Tên Zone." }, { status: 400 });
    }
    if (d.id) {
      db.prepare("UPDATE warehouse_zones SET code=?, name=?, temp_zone=?, description=?, status=? WHERE id=?").run(
        zoneCode, String(d.name), String(d.temp_zone || "4°C"), String(d.description || ""), String(d.status || "ACTIVE"), String(d.id)
      );
      db.prepare("UPDATE warehouse_locations SET zone=?, temp_zone=? WHERE zone_id=?").run(
        String(d.name), String(d.temp_zone || "4°C"), String(d.id)
      );
    } else {
      const zId = `Z-${whId}-${Date.now().toString().slice(-4)}`;
      db.prepare("INSERT INTO warehouse_zones (id, warehouse_id, code, name, temp_zone, description, status) VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE')").run(
        zId, whId, zoneCode, String(d.name), String(d.temp_zone || "4°C"), String(d.description || "")
      );
    }
    syncWarehouseZoneSummary(db, whId);
    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Kho & Vị trí", action: "SAVE_ZONE", entity_code: zoneCode, warehouse_id: whId, details: `Lưu Zone ${zoneCode} (${d.temp_zone}) thuộc kho ${whId}` });
    return NextResponse.json({ ok: true });
  }

  if (entity === "location_save") {
    const d = body.data;
    const whId = String(d.warehouse_id);
    const zRow = d.zone_id
      ? (db.prepare("SELECT id, name, temp_zone FROM warehouse_zones WHERE id = ?").get(String(d.zone_id)) as SqlRow | undefined)
      : undefined;
    const zoneName = zRow ? String(zRow.name) : String(d.zone || "");
    const tempZone = zRow ? String(zRow.temp_zone) : String(d.temp_zone || "4°C");
    const locCode = String(d.code || "").trim().toUpperCase();

    if (d.id) {
      db.prepare("UPDATE warehouse_locations SET zone_id=?, code=?, zone=?, aisle=?, rack=?, bin=?, temp_zone=?, capacity_pallet=?, status=? WHERE id=?").run(
        zRow ? String(zRow.id) : String(d.zone_id || ""),
        locCode,
        zoneName,
        String(d.aisle || "A1"),
        String(d.rack || "R1"),
        String(d.bin || "B01"),
        tempZone,
        Number(d.capacity_pallet || 20),
        String(d.status || "ACTIVE"),
        String(d.id)
      );
    } else {
      const id = `LOC-${Date.now().toString().slice(-5)}`;
      db.prepare("INSERT INTO warehouse_locations (id, warehouse_id, zone_id, code, zone, aisle, rack, bin, temp_zone, capacity_pallet, used_pallet, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'ACTIVE')").run(
        id,
        whId,
        zRow ? String(zRow.id) : "",
        locCode,
        zoneName,
        String(d.aisle || "A1"),
        String(d.rack || "R1"),
        String(d.bin || "B01"),
        tempZone,
        Number(d.capacity_pallet || 20)
      );
    }
    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Kho & Vị trí", action: "SAVE_LOCATION", entity_code: locCode, warehouse_id: whId, details: `Lưu vị trí ${locCode} (Zone: ${zoneName}, ${tempZone})` });
    return NextResponse.json({ ok: true });
  }

  if (entity === "config_save") {
    db.prepare("UPDATE system_configs SET value = ?, updated_at = ? WHERE key = ?").run(String(body.value), now, String(body.key));
    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Cấu hình", action: "UPDATE_CONFIG", entity_code: String(body.key), details: `Cập nhật cấu hình ${body.key} = ${body.value}` });
    return NextResponse.json({ ok: true });
  }

  if (entity === "template_save") {
    const d = body.data;
    db.prepare("UPDATE print_templates SET version = ?, include_qr = ?, include_signature = ?, header_note = ?, footer_note = ?, updated_at = ? WHERE id = ?").run(
      String(d.version), d.include_qr ? 1 : 0, d.include_signature ? 1 : 0, String(d.header_note), String(d.footer_note), now, String(d.id)
    );
    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Mẫu in", action: "UPDATE_TEMPLATE", entity_code: String(d.code), details: `Cập nhật mẫu in ${d.name} (${d.version})` });
    return NextResponse.json({ ok: true });
  }

  if (entity === "notif_mark_read") {
    if (body.id === "ALL") {
      db.prepare("UPDATE notifications SET is_read = 1").run();
    } else {
      db.prepare("UPDATE notifications SET is_read = 1 WHERE id = ?").run(String(body.id));
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown entity" }, { status: 400 });
}

import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(req: NextRequest) {
  const db = getDb();
  const whId = req.nextUrl.searchParams.get("warehouseId") || "ALL";

  const warehouses = db.prepare("SELECT * FROM warehouses ORDER BY code").all();
  const roles = db.prepare("SELECT * FROM roles").all().map((r: Record<string, unknown>) => ({
    ...r,
    permissions: JSON.parse(String(r.permissions_json || "{}")),
  }));
  const users = db
    .prepare("SELECT id, email, full_name, phone, role_code, role_name, warehouse_ids_json, default_warehouse_id, supplier_id, status, failed_attempts, last_login_at, created_at FROM users ORDER BY id")
    .all()
    .map((u: Record<string, unknown>) => ({
      ...u,
      warehouse_ids: JSON.parse(String(u.warehouse_ids_json || "[]")),
    }));

  const notifications =
    whId === "ALL"
      ? db.prepare("SELECT * FROM notifications ORDER BY created_at DESC LIMIT 30").all()
      : db.prepare("SELECT * FROM notifications WHERE warehouse_id = ? OR warehouse_id = 'ALL' ORDER BY created_at DESC LIMIT 30").all(whId);

  const suppliers = db.prepare("SELECT id, code, name, status FROM suppliers ORDER BY code").all();
  const stores = db.prepare("SELECT id, code, name, region FROM stores ORDER BY code").all();

  return NextResponse.json({
    warehouses,
    roles,
    users,
    notifications,
    suppliers,
    stores,
  });
}

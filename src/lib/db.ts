import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { seedDatabase } from "./seed";

export type SqlRow = Record<string, string | number | null>;

function resolveDbTarget(): { dbPath: string; useWal: boolean } {
  const isServerless = Boolean(
    process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
  );

  if (!isServerless) {
    const localDir = path.join(process.cwd(), "data");
    try {
      if (!fs.existsSync(localDir)) {
        fs.mkdirSync(localDir, { recursive: true });
      }
      fs.accessSync(localDir, fs.constants.W_OK);
      return { dbPath: path.join(localDir, "maxidi.db"), useWal: true };
    } catch {
      // Fall back to OS temp directory when cwd is read-only
    }
  }

  const tmpDir = path.join(os.tmpdir(), "maxidi-data");
  try {
    if (!fs.existsSync(tmpDir)) {
      fs.mkdirSync(tmpDir, { recursive: true });
    }
    fs.accessSync(tmpDir, fs.constants.W_OK);
    return { dbPath: path.join(tmpDir, "maxidi.db"), useWal: false };
  } catch {
    return { dbPath: ":memory:", useWal: false };
  }
}

declare global {
  var __maxidiDb: DatabaseSync | undefined;
  var __maxidiInitialized: boolean | undefined;
}

function createSchema(db: DatabaseSync, useWal = true) {
  try {
    db.exec(useWal ? "PRAGMA journal_mode = WAL;" : "PRAGMA journal_mode = DELETE;");
  } catch {
    // Ignore journal_mode errors on in-memory or restricted filesystems
  }
  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS warehouses (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      address TEXT NOT NULL,
      temp_zone_summary TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      manager_name TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS warehouse_zones (
      id TEXT PRIMARY KEY,
      warehouse_id TEXT NOT NULL,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      temp_zone TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      UNIQUE(warehouse_id, code)
    );

    CREATE TABLE IF NOT EXISTS warehouse_locations (
      id TEXT PRIMARY KEY,
      warehouse_id TEXT NOT NULL,
      zone_id TEXT NOT NULL DEFAULT '',
      code TEXT NOT NULL,
      zone TEXT NOT NULL,
      aisle TEXT NOT NULL,
      rack TEXT NOT NULL,
      bin TEXT NOT NULL,
      temp_zone TEXT NOT NULL,
      capacity_pallet INTEGER NOT NULL DEFAULT 20,
      used_pallet INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      UNIQUE(warehouse_id, code)
    );

    CREATE TABLE IF NOT EXISTS roles (
      role_code TEXT PRIMARY KEY,
      role_name TEXT NOT NULL,
      description TEXT NOT NULL,
      scope_type TEXT NOT NULL,
      permissions_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      role_code TEXT NOT NULL,
      role_name TEXT NOT NULL,
      warehouse_ids_json TEXT NOT NULL,
      default_warehouse_id TEXT NOT NULL,
      supplier_id TEXT,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      last_login_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS system_configs (
      key TEXT PRIMARY KEY,
      group_name TEXT NOT NULL,
      label TEXT NOT NULL,
      value TEXT NOT NULL,
      description TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS print_templates (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      doc_type TEXT NOT NULL,
      format TEXT NOT NULL,
      version TEXT NOT NULL,
      include_qr INTEGER NOT NULL DEFAULT 1,
      include_signature INTEGER NOT NULL DEFAULT 1,
      header_note TEXT NOT NULL,
      footer_note TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      parent_id TEXT,
      level INTEGER NOT NULL,
      path TEXT NOT NULL,
      default_temp_zone TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS suppliers (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      tax_code TEXT NOT NULL,
      contact_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL,
      address TEXT NOT NULL,
      delivery_terms TEXT NOT NULL,
      lead_time_days INTEGER NOT NULL DEFAULT 1,
      quality_score REAL NOT NULL DEFAULT 95.0,
      on_time_rate REAL NOT NULL DEFAULT 94.0,
      portal_enabled INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS stores (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      region TEXT NOT NULL,
      address TEXT NOT NULL,
      contact_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE'
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      plu TEXT UNIQUE NOT NULL,
      sku TEXT NOT NULL,
      barcode TEXT NOT NULL,
      name TEXT NOT NULL,
      category_id TEXT NOT NULL,
      category_path TEXT NOT NULL,
      uom TEXT NOT NULL,
      uom_conversion TEXT NOT NULL,
      default_supplier_id TEXT NOT NULL,
      default_supplier_name TEXT NOT NULL,
      qc_standard_id TEXT NOT NULL,
      qc_standard_code TEXT NOT NULL,
      shelf_life_days INTEGER NOT NULL DEFAULT 7,
      temp_zone TEXT NOT NULL DEFAULT '4°C',
      unit_price REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS qc_standards (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      category_id TEXT NOT NULL,
      category_name TEXT NOT NULL,
      product_id TEXT,
      version TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      inspection_guide TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS qc_criteria (
      id TEXT PRIMARY KEY,
      standard_id TEXT NOT NULL,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      group_name TEXT NOT NULL,
      method TEXT NOT NULL,
      pass_threshold TEXT NOT NULL,
      is_critical INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS sampling_rules (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      target_name TEXT NOT NULL,
      min_qty INTEGER NOT NULL,
      max_qty INTEGER NOT NULL,
      sample_qty INTEGER NOT NULL,
      frequency TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE'
    );

    CREATE TABLE IF NOT EXISTS defect_codes (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      group_name TEXT NOT NULL,
      severity TEXT NOT NULL,
      default_action TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE'
    );

    CREATE TABLE IF NOT EXISTS purchase_orders (
      id TEXT PRIMARY KEY,
      po_number TEXT UNIQUE NOT NULL,
      warehouse_id TEXT NOT NULL,
      warehouse_name TEXT NOT NULL,
      supplier_id TEXT NOT NULL,
      supplier_name TEXT NOT NULL,
      order_date TEXT NOT NULL,
      expected_date TEXT NOT NULL,
      status TEXT NOT NULL,
      total_lines INTEGER NOT NULL DEFAULT 0,
      total_ordered_qty REAL NOT NULL DEFAULT 0,
      total_confirmed_qty REAL NOT NULL DEFAULT 0,
      total_received_qty REAL NOT NULL DEFAULT 0,
      total_qc_passed_qty REAL NOT NULL DEFAULT 0,
      total_amount REAL NOT NULL DEFAULT 0,
      created_by TEXT NOT NULL,
      approved_by TEXT,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS purchase_order_lines (
      id TEXT PRIMARY KEY,
      po_id TEXT NOT NULL,
      line_no INTEGER NOT NULL,
      product_id TEXT NOT NULL,
      plu TEXT NOT NULL,
      product_name TEXT NOT NULL,
      uom TEXT NOT NULL,
      unit_price REAL NOT NULL DEFAULT 0,
      ordered_qty REAL NOT NULL,
      confirmed_qty REAL NOT NULL DEFAULT 0,
      received_qty REAL NOT NULL DEFAULT 0,
      qc_accepted_qty REAL NOT NULL DEFAULT 0,
      qc_rejected_qty REAL NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS order_schedules (
      id TEXT PRIMARY KEY,
      schedule_code TEXT UNIQUE NOT NULL,
      warehouse_id TEXT NOT NULL,
      warehouse_name TEXT NOT NULL,
      supplier_id TEXT NOT NULL,
      supplier_name TEXT NOT NULL,
      order_day TEXT NOT NULL,
      cutoff_time TEXT NOT NULL,
      expected_delivery_day TEXT NOT NULL,
      category_scope TEXT NOT NULL,
      prep_status TEXT NOT NULL,
      linked_po_number TEXT,
      owner_name TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS supplier_asns (
      id TEXT PRIMARY KEY,
      asn_number TEXT UNIQUE NOT NULL,
      po_id TEXT NOT NULL,
      po_number TEXT NOT NULL,
      supplier_id TEXT NOT NULL,
      supplier_name TEXT NOT NULL,
      warehouse_id TEXT NOT NULL,
      eta TEXT NOT NULL,
      vehicle_plate TEXT NOT NULL,
      driver_name TEXT NOT NULL,
      driver_phone TEXT NOT NULL,
      status TEXT NOT NULL,
      preliminary_qc_note TEXT NOT NULL DEFAULT '',
      preliminary_qc_date_ok INTEGER NOT NULL DEFAULT 1,
      preliminary_qc_pack_ok INTEGER NOT NULL DEFAULT 1,
      reject_reason TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS delivery_appointments (
      id TEXT PRIMARY KEY,
      appointment_code TEXT UNIQUE NOT NULL,
      po_id TEXT NOT NULL,
      po_number TEXT NOT NULL,
      warehouse_id TEXT NOT NULL,
      warehouse_name TEXT NOT NULL,
      supplier_name TEXT NOT NULL,
      dock_gate TEXT NOT NULL,
      scheduled_at TEXT NOT NULL,
      status TEXT NOT NULL,
      vehicle_plate TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS goods_receipts (
      id TEXT PRIMARY KEY,
      receipt_number TEXT UNIQUE NOT NULL,
      po_id TEXT NOT NULL,
      po_number TEXT NOT NULL,
      warehouse_id TEXT NOT NULL,
      warehouse_name TEXT NOT NULL,
      supplier_id TEXT NOT NULL,
      supplier_name TEXT NOT NULL,
      received_by TEXT NOT NULL,
      received_at TEXT NOT NULL,
      preliminary_result TEXT NOT NULL,
      status TEXT NOT NULL,
      discrepancy_flag INTEGER NOT NULL DEFAULT 0,
      discrepancy_note TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS goods_receipt_lines (
      id TEXT PRIMARY KEY,
      receipt_id TEXT NOT NULL,
      po_line_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      plu TEXT NOT NULL,
      product_name TEXT NOT NULL,
      uom TEXT NOT NULL,
      expected_qty REAL NOT NULL,
      received_qty REAL NOT NULL,
      sample_qty REAL NOT NULL DEFAULT 0,
      lot_code TEXT NOT NULL,
      mfg_date TEXT NOT NULL,
      exp_date TEXT NOT NULL,
      temp_reading TEXT NOT NULL DEFAULT '4.0°C',
      variance_qty REAL NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS lots (
      id TEXT PRIMARY KEY,
      lot_code TEXT UNIQUE NOT NULL,
      product_id TEXT NOT NULL,
      plu TEXT NOT NULL,
      product_name TEXT NOT NULL,
      warehouse_id TEXT NOT NULL,
      warehouse_name TEXT NOT NULL,
      supplier_id TEXT NOT NULL,
      supplier_name TEXT NOT NULL,
      po_number TEXT NOT NULL,
      receipt_number TEXT NOT NULL,
      mfg_date TEXT NOT NULL,
      exp_date TEXT NOT NULL,
      initial_qty REAL NOT NULL,
      qc_status TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS samples (
      id TEXT PRIMARY KEY,
      sample_code TEXT UNIQUE NOT NULL,
      warehouse_id TEXT NOT NULL,
      warehouse_name TEXT NOT NULL,
      receipt_number TEXT NOT NULL,
      qc_number TEXT,
      plu TEXT NOT NULL,
      product_name TEXT NOT NULL,
      lot_code TEXT NOT NULL,
      sample_qty REAL NOT NULL,
      uom TEXT NOT NULL,
      sampled_by TEXT NOT NULL,
      sampled_at TEXT NOT NULL,
      result TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS qc_inspections (
      id TEXT PRIMARY KEY,
      qc_number TEXT UNIQUE NOT NULL,
      warehouse_id TEXT NOT NULL,
      warehouse_name TEXT NOT NULL,
      receipt_id TEXT NOT NULL,
      receipt_number TEXT NOT NULL,
      po_number TEXT NOT NULL,
      supplier_id TEXT NOT NULL,
      supplier_name TEXT NOT NULL,
      lot_id TEXT NOT NULL,
      lot_code TEXT NOT NULL,
      product_id TEXT NOT NULL,
      plu TEXT NOT NULL,
      product_name TEXT NOT NULL,
      standard_id TEXT NOT NULL,
      standard_version TEXT NOT NULL,
      inspector_name TEXT NOT NULL,
      priority TEXT NOT NULL,
      status TEXT NOT NULL,
      decision TEXT NOT NULL,
      inspected_qty REAL NOT NULL,
      accepted_qty REAL NOT NULL DEFAULT 0,
      rejected_qty REAL NOT NULL DEFAULT 0,
      defect_code TEXT,
      defect_note TEXT,
      approved_by TEXT,
      due_at TEXT NOT NULL,
      completed_at TEXT,
      is_locked INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS qc_results (
      id TEXT PRIMARY KEY,
      qc_id TEXT NOT NULL,
      criterion_code TEXT NOT NULL,
      criterion_name TEXT NOT NULL,
      group_name TEXT NOT NULL,
      pass_threshold TEXT NOT NULL,
      measured_value TEXT NOT NULL,
      result TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS qc_plan_templates (
      id TEXT PRIMARY KEY,
      plan_code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      warehouse_id TEXT NOT NULL,
      warehouse_name TEXT NOT NULL,
      frequency TEXT NOT NULL,
      category_name TEXT NOT NULL,
      plu TEXT,
      standard_code TEXT NOT NULL,
      sample_size INTEGER NOT NULL,
      assigned_role TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE'
    );

    CREATE TABLE IF NOT EXISTS qc_tasks (
      id TEXT PRIMARY KEY,
      task_code TEXT UNIQUE NOT NULL,
      plan_code TEXT,
      warehouse_id TEXT NOT NULL,
      warehouse_name TEXT NOT NULL,
      qc_number TEXT,
      plu TEXT NOT NULL,
      product_name TEXT NOT NULL,
      lot_code TEXT NOT NULL,
      inspector_name TEXT NOT NULL,
      scheduled_date TEXT NOT NULL,
      due_time TEXT NOT NULL,
      status TEXT NOT NULL,
      is_overdue INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS inventory_balances (
      id TEXT PRIMARY KEY,
      warehouse_id TEXT NOT NULL,
      warehouse_name TEXT NOT NULL,
      location_id TEXT NOT NULL,
      location_code TEXT NOT NULL,
      product_id TEXT NOT NULL,
      plu TEXT NOT NULL,
      product_name TEXT NOT NULL,
      uom TEXT NOT NULL,
      lot_id TEXT NOT NULL,
      lot_code TEXT NOT NULL,
      exp_date TEXT NOT NULL,
      qc_status TEXT NOT NULL,
      qty_on_hand REAL NOT NULL,
      qty_reserved REAL NOT NULL DEFAULT 0,
      qty_available REAL NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS stock_movements (
      id TEXT PRIMARY KEY,
      movement_code TEXT UNIQUE NOT NULL,
      warehouse_id TEXT NOT NULL,
      warehouse_name TEXT NOT NULL,
      movement_type TEXT NOT NULL,
      ref_doc TEXT NOT NULL,
      plu TEXT NOT NULL,
      product_name TEXT NOT NULL,
      lot_code TEXT NOT NULL,
      from_location TEXT,
      to_location TEXT,
      qty REAL NOT NULL,
      uom TEXT NOT NULL,
      actor_name TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS putaway_tasks (
      id TEXT PRIMARY KEY,
      task_code TEXT UNIQUE NOT NULL,
      warehouse_id TEXT NOT NULL,
      warehouse_name TEXT NOT NULL,
      lot_code TEXT NOT NULL,
      plu TEXT NOT NULL,
      product_name TEXT NOT NULL,
      qty REAL NOT NULL,
      uom TEXT NOT NULL,
      temp_zone TEXT NOT NULL,
      suggested_location TEXT NOT NULL,
      confirmed_location TEXT,
      status TEXT NOT NULL,
      assigned_to TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transfer_orders (
      id TEXT PRIMARY KEY,
      transfer_number TEXT UNIQUE NOT NULL,
      from_warehouse_id TEXT NOT NULL,
      from_warehouse_name TEXT NOT NULL,
      to_warehouse_id TEXT NOT NULL,
      to_warehouse_name TEXT NOT NULL,
      plu TEXT NOT NULL,
      product_name TEXT NOT NULL,
      lot_code TEXT NOT NULL,
      qty REAL NOT NULL,
      uom TEXT NOT NULL,
      status TEXT NOT NULL,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pick_orders (
      id TEXT PRIMARY KEY,
      pick_number TEXT UNIQUE NOT NULL,
      warehouse_id TEXT NOT NULL,
      warehouse_name TEXT NOT NULL,
      store_id TEXT NOT NULL,
      store_name TEXT NOT NULL,
      requested_date TEXT NOT NULL,
      status TEXT NOT NULL,
      picker_name TEXT NOT NULL,
      total_lines INTEGER NOT NULL DEFAULT 0,
      total_qty REAL NOT NULL DEFAULT 0,
      picked_qty REAL NOT NULL DEFAULT 0,
      vehicle_plate TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pick_lines (
      id TEXT PRIMARY KEY,
      pick_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      plu TEXT NOT NULL,
      product_name TEXT NOT NULL,
      uom TEXT NOT NULL,
      lot_code TEXT NOT NULL,
      exp_date TEXT NOT NULL,
      location_code TEXT NOT NULL,
      requested_qty REAL NOT NULL,
      picked_qty REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS stock_counts (
      id TEXT PRIMARY KEY,
      count_number TEXT UNIQUE NOT NULL,
      warehouse_id TEXT NOT NULL,
      warehouse_name TEXT NOT NULL,
      scope TEXT NOT NULL,
      status TEXT NOT NULL,
      total_items INTEGER NOT NULL DEFAULT 0,
      variance_items INTEGER NOT NULL DEFAULT 0,
      created_by TEXT NOT NULL,
      approved_by TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS stock_count_lines (
      id TEXT PRIMARY KEY,
      count_id TEXT NOT NULL,
      location_code TEXT NOT NULL,
      plu TEXT NOT NULL,
      product_name TEXT NOT NULL,
      lot_code TEXT NOT NULL,
      uom TEXT NOT NULL,
      system_qty REAL NOT NULL,
      counted_qty REAL NOT NULL,
      variance_qty REAL NOT NULL,
      note TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS materials (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      warehouse_id TEXT NOT NULL,
      warehouse_name TEXT NOT NULL,
      total_qty INTEGER NOT NULL,
      at_supplier_qty INTEGER NOT NULL,
      at_store_qty INTEGER NOT NULL,
      in_warehouse_qty INTEGER NOT NULL,
      min_threshold INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS material_movements (
      id TEXT PRIMARY KEY,
      movement_code TEXT UNIQUE NOT NULL,
      material_id TEXT NOT NULL,
      material_name TEXT NOT NULL,
      warehouse_id TEXT NOT NULL,
      direction TEXT NOT NULL,
      partner_type TEXT NOT NULL,
      partner_name TEXT NOT NULL,
      ref_doc TEXT NOT NULL,
      qty INTEGER NOT NULL,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS return_orders (
      id TEXT PRIMARY KEY,
      return_number TEXT UNIQUE NOT NULL,
      warehouse_id TEXT NOT NULL,
      warehouse_name TEXT NOT NULL,
      po_number TEXT NOT NULL,
      receipt_number TEXT NOT NULL,
      supplier_id TEXT NOT NULL,
      supplier_name TEXT NOT NULL,
      plu TEXT NOT NULL,
      product_name TEXT NOT NULL,
      lot_code TEXT NOT NULL,
      return_qty REAL NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS complaints (
      id TEXT PRIMARY KEY,
      complaint_code TEXT UNIQUE NOT NULL,
      source TEXT NOT NULL,
      warehouse_id TEXT NOT NULL,
      warehouse_name TEXT NOT NULL,
      store_name TEXT NOT NULL,
      supplier_name TEXT NOT NULL,
      plu TEXT NOT NULL,
      product_name TEXT NOT NULL,
      lot_code TEXT NOT NULL,
      severity TEXT NOT NULL,
      status TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      capa_action TEXT NOT NULL DEFAULT '',
      assignee TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS qr_forms (
      id TEXT PRIMARY KEY,
      token TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      target_scope TEXT NOT NULL,
      warehouse_id TEXT NOT NULL,
      plu TEXT NOT NULL,
      lot_code TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      submission_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'ACTIVE'
    );

    CREATE TABLE IF NOT EXISTS qr_submissions (
      id TEXT PRIMARY KEY,
      token TEXT NOT NULL,
      respondent_name TEXT NOT NULL,
      respondent_phone TEXT NOT NULL,
      store_name TEXT NOT NULL,
      plu TEXT NOT NULL,
      lot_code TEXT NOT NULL,
      issue_type TEXT NOT NULL,
      rating INTEGER NOT NULL,
      comment TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS export_logs (
      id TEXT PRIMARY KEY,
      report_name TEXT NOT NULL,
      template_code TEXT NOT NULL,
      format TEXT NOT NULL,
      warehouse_scope TEXT NOT NULL,
      exported_by TEXT NOT NULL,
      row_count INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      module TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_code TEXT NOT NULL,
      warehouse_id TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      severity TEXT NOT NULL,
      module_link TEXT NOT NULL,
      warehouse_id TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS attachments (
      id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      file_name TEXT NOT NULL,
      caption TEXT NOT NULL,
      color_hex TEXT NOT NULL,
      uploaded_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
}

const ALL_TABLES = [
  "attachments",
  "notifications",
  "audit_logs",
  "export_logs",
  "qr_submissions",
  "qr_forms",
  "complaints",
  "return_orders",
  "material_movements",
  "materials",
  "stock_count_lines",
  "stock_counts",
  "pick_lines",
  "pick_orders",
  "transfer_orders",
  "putaway_tasks",
  "stock_movements",
  "inventory_balances",
  "qc_tasks",
  "qc_plan_templates",
  "qc_results",
  "qc_inspections",
  "samples",
  "lots",
  "goods_receipt_lines",
  "goods_receipts",
  "delivery_appointments",
  "supplier_asns",
  "order_schedules",
  "purchase_order_lines",
  "purchase_orders",
  "defect_codes",
  "sampling_rules",
  "qc_criteria",
  "qc_standards",
  "products",
  "stores",
  "suppliers",
  "categories",
  "print_templates",
  "system_configs",
  "users",
  "roles",
  "warehouse_locations",
  "warehouse_zones",
  "warehouses",
];

function dropAllTables(db: DatabaseSync) {
  for (const t of ALL_TABLES) {
    db.exec(`DROP TABLE IF EXISTS ${t};`);
  }
}

export function getDb(): DatabaseSync {
  const { dbPath, useWal } = resolveDbTarget();

  if (!globalThis.__maxidiDb) {
    try {
      globalThis.__maxidiDb = new DatabaseSync(dbPath);
    } catch {
      globalThis.__maxidiDb = new DatabaseSync(":memory:");
      globalThis.__maxidiInitialized = false;
    }
  }

  // Verify initialized DB still has seeded tables (handles serverless /tmp cleanup)
  if (globalThis.__maxidiInitialized) {
    try {
      const check = globalThis.__maxidiDb.prepare("SELECT COUNT(*) as cnt FROM warehouses").get() as { cnt: number };
      if (check.cnt === 0) globalThis.__maxidiInitialized = false;
    } catch {
      globalThis.__maxidiInitialized = false;
    }
  }

  if (!globalThis.__maxidiInitialized) {
    createSchema(globalThis.__maxidiDb, useWal);
    const oldWh = globalThis.__maxidiDb
      .prepare("SELECT COUNT(*) as cnt FROM warehouses WHERE id = 'WH-01'")
      .get() as { cnt: number };
    const zoneCnt = globalThis.__maxidiDb
      .prepare("SELECT COUNT(*) as cnt FROM warehouse_zones")
      .get() as { cnt: number };
    const countRow = globalThis.__maxidiDb
      .prepare("SELECT COUNT(*) as cnt FROM warehouses")
      .get() as { cnt: number };
    const excelSupCnt = globalThis.__maxidiDb
      .prepare("SELECT COUNT(*) as cnt FROM suppliers WHERE id = 'SUP-07'")
      .get() as { cnt: number };

    // Auto-upgrade legacy DB or missing client Excel sample data
    if (oldWh.cnt > 0 || (countRow.cnt > 0 && (zoneCnt.cnt === 0 || excelSupCnt.cnt === 0))) {
      dropAllTables(globalThis.__maxidiDb);
      createSchema(globalThis.__maxidiDb, useWal);
      seedDatabase(globalThis.__maxidiDb);
    } else if (countRow.cnt === 0) {
      seedDatabase(globalThis.__maxidiDb);
    }
    globalThis.__maxidiInitialized = true;
  }

  return globalThis.__maxidiDb;
}

export function resetAndReseedDb(): void {
  const db = getDb();
  for (const t of ALL_TABLES) {
    db.exec(`DELETE FROM ${t};`);
  }
  seedDatabase(db);
}

/**
 * Recompute warehouse temp_zone_summary dynamically from structured warehouse_zones.
 */
export function syncWarehouseZoneSummary(db: DatabaseSync, warehouseId: string): void {
  const zones = db
    .prepare("SELECT DISTINCT temp_zone FROM warehouse_zones WHERE warehouse_id = ? AND status = 'ACTIVE'")
    .all(warehouseId) as Array<{ temp_zone: string }>;
  const summary = zones.length > 0 ? zones.map((z) => z.temp_zone).join(" · ") : "Chưa khai báo Zone";
  db.prepare("UPDATE warehouses SET temp_zone_summary = ? WHERE id = ?").run(summary, warehouseId);
}

/**
 * Server-side enforcement of Warehouse RBAC Scope & Warehouse LOCKED status.
 */
export function assertWarehouseAccess(
  db: DatabaseSync,
  params: { actorUserId?: string | null; warehouseId: string; requireActive?: boolean }
): { ok: true } | { ok: false; status: number; error: string } {
  const wh = db.prepare("SELECT id, code, name, status FROM warehouses WHERE id = ?").get(params.warehouseId) as
    | { id: string; code: string; name: string; status: string }
    | undefined;
  if (!wh) {
    return { ok: false, status: 404, error: `Kho "${params.warehouseId}" không tồn tại trong hệ thống.` };
  }
  if (params.requireActive !== false && wh.status === "LOCKED") {
    return { ok: false, status: 400, error: `Kho ${wh.code} (${wh.name}) đang bị KHÓA, không thể phát sinh chứng từ mới.` };
  }

  if (params.actorUserId) {
    const u = db
      .prepare("SELECT u.role_code, u.warehouse_ids_json, r.scope_type FROM users u LEFT JOIN roles r ON r.role_code = u.role_code WHERE u.id = ?")
      .get(params.actorUserId) as { role_code: string; warehouse_ids_json: string; scope_type: string } | undefined;
    if (u && u.role_code !== "SUPER_ADMIN" && u.scope_type !== "ALL_WAREHOUSES") {
      const allowed: string[] = JSON.parse(u.warehouse_ids_json || "[]");
      if (!allowed.includes(wh.id)) {
        return {
          ok: false,
          status: 403,
          error: `Từ chối quyền truy cập: Tài khoản không thuộc phạm vi kho ${wh.code} (chỉ được phép: ${allowed.join(", ") || "Không có"}).`,
        };
      }
    }
  }
  return { ok: true };
}

/**
 * Resolve effective SQLite warehouse filter for GET queries respecting user's RBAC scope.
 */
export function resolveWarehouseScope(
  db: DatabaseSync,
  actorUserId: string | null,
  requestedWarehouseId: string
): { mode: "ALL" | "ONE" | "MANY"; ids: string[] } {
  let allowedIds: string[] | null = null;
  if (actorUserId) {
    const u = db
      .prepare("SELECT u.role_code, u.warehouse_ids_json, r.scope_type FROM users u LEFT JOIN roles r ON r.role_code = u.role_code WHERE u.id = ?")
      .get(actorUserId) as { role_code: string; warehouse_ids_json: string; scope_type: string } | undefined;
    if (u && u.role_code !== "SUPER_ADMIN" && u.scope_type === "ASSIGNED_WAREHOUSES") {
      allowedIds = JSON.parse(u.warehouse_ids_json || "[]");
    }
  }

  if (requestedWarehouseId && requestedWarehouseId !== "ALL") {
    if (allowedIds && !allowedIds.includes(requestedWarehouseId)) {
      return { mode: "MANY", ids: allowedIds.length > 0 ? allowedIds : ["__NONE__"] };
    }
    return { mode: "ONE", ids: [requestedWarehouseId] };
  }

  if (allowedIds) {
    return { mode: "MANY", ids: allowedIds.length > 0 ? allowedIds : ["__NONE__"] };
  }
  return { mode: "ALL", ids: [] };
}

export function buildScopeWhere(
  scope: { mode: "ALL" | "ONE" | "MANY"; ids: string[] },
  column = "warehouse_id",
  prefix: "WHERE" | "AND" = "WHERE"
): { sql: string; params: string[] } {
  if (scope.mode === "ALL") return { sql: "", params: [] };
  if (scope.mode === "ONE") return { sql: ` ${prefix} ${column} = ?`, params: [scope.ids[0]] };
  const placeholders = scope.ids.map(() => "?").join(",");
  return { sql: ` ${prefix} ${column} IN (${placeholders})`, params: scope.ids };
}

export function writeAuditLog(
  db: DatabaseSync,
  params: {
    actor_name: string;
    actor_role: string;
    module: string;
    action: string;
    entity_code: string;
    warehouse_id?: string;
    details: string;
  }
) {
  const id = `AUD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  db.prepare(
    `INSERT INTO audit_logs (id, actor_name, actor_role, module, action, entity_code, warehouse_id, details, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    params.actor_name,
    params.actor_role,
    params.module,
    params.action,
    params.entity_code,
    params.warehouse_id || "ALL",
    params.details,
    new Date().toISOString()
  );
}

import { NextRequest, NextResponse } from "next/server";
import { buildScopeWhere, getDb, resolveWarehouseScope, writeAuditLog } from "@/lib/db";

export async function GET(req: NextRequest) {
  const db = getDb();
  const whId = req.nextUrl.searchParams.get("warehouseId") || "ALL";
  const userId = req.nextUrl.searchParams.get("userId");
  const scope = resolveWarehouseScope(db, userId, whId);

  const warehouses = db.prepare("SELECT id, code, name, status FROM warehouses ORDER BY code").all() as Array<{
    id: string;
    code: string;
    name: string;
    status: string;
  }>;

  const wAnd = buildScopeWhere(scope, "warehouse_id", "AND");
  const wPoAnd = buildScopeWhere(scope, "po.warehouse_id", "AND");
  const wRoAnd = buildScopeWhere(scope, "ro.warehouse_id", "AND");
  const wGrAnd = buildScopeWhere(scope, "gr.warehouse_id", "AND");

  const scopeLabel =
    scope.mode === "ALL"
      ? `Tất cả kho (${warehouses.map((w) => w.code).join(", ")})`
      : scope.ids.map((id) => warehouses.find((w) => w.id === id)?.name || id).join(", ");

  // #56 Supplier Report (with explicit warehouse breakdown / scope)
  const supplierReport = db
    .prepare(
      `SELECT s.id, s.code, s.name, s.quality_score, s.on_time_rate,
              ? as warehouse_scope,
              COUNT(DISTINCT po.id) as total_pos,
              COALESCE(SUM(po.total_ordered_qty), 0) as ordered_qty,
              COALESCE(SUM(po.total_received_qty), 0) as received_qty,
              (SELECT COUNT(*) FROM return_orders ro WHERE ro.supplier_id = s.id ${wRoAnd.sql}) as return_count,
              (SELECT COALESCE(SUM(ro.return_qty), 0) FROM return_orders ro WHERE ro.supplier_id = s.id ${wRoAnd.sql}) as return_qty
       FROM suppliers s
       LEFT JOIN purchase_orders po ON po.supplier_id = s.id ${wPoAnd.sql}
       GROUP BY s.id
       ORDER BY s.quality_score DESC`
    )
    .all(scopeLabel, ...wRoAnd.params, ...wRoAnd.params, ...wPoAnd.params);

  // #57 Receiving & Sampling Report (includes warehouse_id & warehouse_name!)
  const receivingSampling = db
    .prepare(
      `SELECT gr.receipt_number, gr.po_number, gr.warehouse_id, gr.warehouse_name, gr.supplier_name, gr.received_at, gr.status, gr.discrepancy_flag,
              grl.plu, grl.product_name, grl.lot_code, grl.expected_qty, grl.received_qty, grl.variance_qty, grl.sample_qty, grl.uom
       FROM goods_receipt_lines grl
       JOIN goods_receipts gr ON gr.id = grl.receipt_id
       WHERE 1=1 ${wGrAnd.sql}
       ORDER BY gr.received_at DESC`
    )
    .all(...wGrAnd.params);

  // #58 Staff Productivity Report
  const staffReport = db
    .prepare(
      `SELECT u.id, u.full_name, u.role_name, u.default_warehouse_id, u.warehouse_ids_json,
              (SELECT COUNT(*) FROM qc_inspections q WHERE q.inspector_name = u.full_name ${wAnd.sql}) as qc_assigned,
              (SELECT COUNT(*) FROM qc_inspections q WHERE q.inspector_name = u.full_name AND q.status IN ('PASSED','PARTIAL','FAILED') ${wAnd.sql}) as qc_completed,
              (SELECT COUNT(*) FROM qc_tasks t WHERE t.inspector_name = u.full_name AND t.is_overdue = 1 ${wAnd.sql}) as qc_overdue,
              (SELECT COUNT(*) FROM goods_receipts g WHERE g.received_by = u.full_name ${wAnd.sql}) as receipts_done,
              (SELECT COUNT(*) FROM pick_orders p WHERE p.picker_name = u.full_name ${wAnd.sql}) as picks_done
       FROM users u
       WHERE u.role_code IN ('RECEIVING','QA_INSPECTOR','QA_LEAD','PICKER','WAREHOUSE_MANAGER')
       ORDER BY u.role_code`
    )
    .all(...wAnd.params, ...wAnd.params, ...wAnd.params, ...wAnd.params, ...wAnd.params)
    .map((r: Record<string, unknown>) => ({
      ...r,
      warehouse_scope: JSON.parse(String(r.warehouse_ids_json || "[]")).join(", "),
    }));

  const exportLogs = db.prepare("SELECT * FROM export_logs ORDER BY created_at DESC LIMIT 30").all();
  const templates = db.prepare("SELECT * FROM print_templates ORDER BY code").all();

  return NextResponse.json({
    scopeLabel,
    warehouses,
    supplierReport,
    receivingSampling,
    staffReport,
    exportLogs,
    templates,
  });
}

export async function POST(req: NextRequest) {
  const db = getDb();
  const body = await req.json();
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO export_logs (id, report_name, template_code, format, warehouse_scope, exported_by, row_count, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    `EXP-${Date.now().toString().slice(-5)}`,
    String(body.report_name || "Báo cáo tổng hợp"),
    String(body.template_code || "EXCEL"),
    String(body.format || "EXCEL (.xlsx)"),
    String(body.warehouse_scope || "ALL"),
    String(body.exported_by || "Admin"),
    Number(body.row_count || 0),
    now
  );

  writeAuditLog(db, {
    actor_name: String(body.exported_by || "Admin"),
    actor_role: String(body.actorRole || "Admin"),
    module: "Báo cáo",
    action: "EXPORT_REPORT",
    entity_code: String(body.template_code || "EXCEL"),
    warehouse_id: String(body.warehouse_scope || "ALL"),
    details: `Xuất ${body.format || "EXCEL"}: ${body.report_name}`,
  });

  return NextResponse.json({ ok: true });
}

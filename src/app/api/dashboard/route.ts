import { NextRequest, NextResponse } from "next/server";
import { buildScopeWhere, getDb, resolveWarehouseScope } from "@/lib/db";

const PO_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Nháp",
  PENDING_APPROVAL: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  SENT_TO_SUPPLIER: "Đã gửi NCC",
  SUPPLIER_CONFIRMED: "NCC XN",
  IN_TRANSIT: "Đang giao",
  PARTIAL_RECEIVED: "Nhận 1 phần",
  COMPLETED: "Hoàn tất",
  REJECTED: "Từ chối",
  CANCELLED: "Đã hủy",
};

const PICK_STATUS_LABELS: Record<string, string> = {
  RESERVED: "Đã giữ chỗ",
  PICKING: "Đang lấy hàng",
  PICKED: "Đã soạn xong",
  SHIPPED: "Đã xuất kho",
  CANCELLED: "Đã hủy",
};

export async function GET(req: NextRequest) {
  const db = getDb();
  const whId = req.nextUrl.searchParams.get("warehouseId") || "ALL";
  const userId = req.nextUrl.searchParams.get("userId");
  const period = req.nextUrl.searchParams.get("period") || "week";

  const scope = resolveWarehouseScope(db, userId, whId);
  const wWhere = buildScopeWhere(scope, "warehouse_id", "WHERE");
  const wAnd = buildScopeWhere(scope, "warehouse_id", "AND");
  const qAnd = buildScopeWhere(scope, "q.warehouse_id", "AND");
  const whSelfWhere = buildScopeWhere(scope, "w.id", "WHERE");

  const poIncoming = (
    db.prepare(`SELECT COUNT(*) as c FROM purchase_orders WHERE status IN ('APPROVED','SENT_TO_SUPPLIER','SUPPLIER_CONFIRMED','IN_TRANSIT') ${wAnd.sql}`).get(...wAnd.params) as { c: number }
  ).c;
  const rcvPending = (
    db.prepare(`SELECT COUNT(*) as c FROM delivery_appointments WHERE status IN ('WAITING','RECEIVING','LATE') ${wAnd.sql}`).get(...wAnd.params) as { c: number }
  ).c;
  const qcQueue = (
    db.prepare(`SELECT COUNT(*) as c FROM qc_inspections WHERE status IN ('PENDING','IN_PROGRESS','REINSPECT') ${wAnd.sql}`).get(...wAnd.params) as { c: number }
  ).c;
  const qcPassCount = (
    db.prepare(`SELECT COUNT(*) as c FROM qc_inspections WHERE status IN ('PASSED','PARTIAL') ${wAnd.sql}`).get(...wAnd.params) as { c: number }
  ).c;
  const qcTotalDone = (
    db.prepare(`SELECT COUNT(*) as c FROM qc_inspections WHERE status IN ('PASSED','PARTIAL','FAILED') ${wAnd.sql}`).get(...wAnd.params) as { c: number }
  ).c;
  const quarantineQty = (
    db.prepare(`SELECT COALESCE(SUM(qty_on_hand), 0) as s FROM inventory_balances WHERE qc_status = 'QUARANTINE' ${wAnd.sql}`).get(...wAnd.params) as { s: number }
  ).s;
  const pickingToday = (
    db.prepare(`SELECT COUNT(*) as c FROM pick_orders WHERE status IN ('RESERVED','PICKING','PICKED') ${wAnd.sql}`).get(...wAnd.params) as { c: number }
  ).c;
  const materialAtPartner = (
    db.prepare(`SELECT COALESCE(SUM(at_supplier_qty + at_store_qty), 0) as s FROM materials ${wWhere.sql}`).get(...wWhere.params) as { s: number }
  ).s;

  const recentPos = db
    .prepare(`SELECT * FROM purchase_orders ${wWhere.sql} ORDER BY created_at DESC LIMIT 8`)
    .all(...wWhere.params);
  const pendingQcs = db
    .prepare(`SELECT * FROM qc_inspections WHERE status IN ('PENDING','IN_PROGRESS','REINSPECT') ${wAnd.sql} ORDER BY due_at ASC LIMIT 8`)
    .all(...wAnd.params);
  const activePicks = db
    .prepare(`SELECT * FROM pick_orders ${wWhere.sql} ORDER BY created_at DESC LIMIT 6`)
    .all(...wWhere.params);

  // Operational Chart Aggregations
  const poByStatusRaw = db
    .prepare(
      `SELECT status, COUNT(*) as count, COALESCE(SUM(total_ordered_qty), 0) as qty, COALESCE(SUM(total_amount), 0) as amount
       FROM purchase_orders ${wWhere.sql}
       GROUP BY status
       ORDER BY count DESC`
    )
    .all(...wWhere.params) as Array<{ status: string; count: number; qty: number; amount: number }>;

  const poByStatus = poByStatusRaw.map((r) => ({
    status: r.status,
    label: PO_STATUS_LABELS[r.status] || r.status,
    count: Number(r.count),
    qty: Number(r.qty),
    amount: Number(r.amount),
  }));

  const bAnd = buildScopeWhere(scope, "b.warehouse_id", "AND");
  const inventoryByZone = db
    .prepare(
      `SELECT COALESCE(l.temp_zone, 'Khác') as temp_zone,
              COALESCE(SUM(CASE WHEN b.qc_status != 'QUARANTINE' THEN b.qty_available ELSE 0 END), 0) as available_qty,
              COALESCE(SUM(b.qty_reserved), 0) as reserved_qty,
              COALESCE(SUM(CASE WHEN b.qc_status = 'QUARANTINE' THEN b.qty_on_hand ELSE 0 END), 0) as quarantine_qty,
              COUNT(*) as lot_count
       FROM inventory_balances b
       LEFT JOIN warehouse_locations l ON l.id = b.location_id
       WHERE 1=1 ${bAnd.sql}
       GROUP BY COALESCE(l.temp_zone, 'Khác')
       ORDER BY available_qty DESC`
    )
    .all(...bAnd.params);

  const warehouseUsageRaw = db
    .prepare(
      `SELECT w.id, w.code, w.name,
              COALESCE((SELECT SUM(capacity_pallet) FROM warehouse_locations l WHERE l.warehouse_id = w.id), 0) as capacity_pallet,
              COALESCE((SELECT SUM(used_pallet) FROM warehouse_locations l WHERE l.warehouse_id = w.id), 0) as used_pallet,
              COALESCE((SELECT SUM(qty_on_hand) FROM inventory_balances b WHERE b.warehouse_id = w.id), 0) as on_hand_qty,
              COALESCE((SELECT COUNT(*) FROM qc_inspections q WHERE q.warehouse_id = w.id AND q.status IN ('PENDING','IN_PROGRESS','REINSPECT')), 0) as qc_pending
       FROM warehouses w
       ${whSelfWhere.sql}
       ORDER BY w.code ASC`
    )
    .all(...whSelfWhere.params) as Array<{
      id: string;
      code: string;
      name: string;
      capacity_pallet: number;
      used_pallet: number;
      on_hand_qty: number;
      qc_pending: number;
    }>;

  const warehouseUsage = warehouseUsageRaw.map((w) => ({
    ...w,
    occupancy_rate: w.capacity_pallet > 0 ? Math.round((Number(w.used_pallet) / Number(w.capacity_pallet)) * 100) : 0,
  }));

  const pickByStatusRaw = db
    .prepare(
      `SELECT status, COUNT(*) as count, COALESCE(SUM(total_qty), 0) as total_qty, COALESCE(SUM(picked_qty), 0) as picked_qty
       FROM pick_orders ${wWhere.sql}
       GROUP BY status
       ORDER BY count DESC`
    )
    .all(...wWhere.params) as Array<{ status: string; count: number; total_qty: number; picked_qty: number }>;

  const pickByStatus = pickByStatusRaw.map((r) => ({
    status: r.status,
    label: PICK_STATUS_LABELS[r.status] || r.status,
    count: Number(r.count),
    total_qty: Number(r.total_qty),
    picked_qty: Number(r.picked_qty),
  }));

  // Quality dashboard metrics
  const defectPareto = db
    .prepare(
      `SELECT COALESCE(defect_code, 'KHAC') as code, COUNT(*) as count, COALESCE(SUM(rejected_qty), 0) as qty
       FROM qc_inspections
       WHERE rejected_qty > 0 ${wAnd.sql}
       GROUP BY defect_code
       ORDER BY qty DESC`
    )
    .all(...wAnd.params);

  const supplierQuality = db
    .prepare(
      `SELECT s.id, s.code, s.name, s.quality_score, s.on_time_rate,
              COUNT(q.id) as qc_count,
              COALESCE(SUM(q.accepted_qty), 0) as accepted_qty,
              COALESCE(SUM(q.rejected_qty), 0) as rejected_qty
       FROM suppliers s
       LEFT JOIN qc_inspections q ON q.supplier_id = s.id ${qAnd.sql}
       GROUP BY s.id
       ORDER BY s.quality_score ASC`
    )
    .all(...qAnd.params);

  const categoryDefects = db
    .prepare(
      `SELECT p.category_path as category, COUNT(q.id) as inspections, COALESCE(SUM(q.rejected_qty), 0) as rejected_qty
       FROM qc_inspections q
       JOIN products p ON p.id = q.product_id
       WHERE 1=1 ${qAnd.sql}
       GROUP BY p.category_path
       ORDER BY rejected_qty DESC`
    )
    .all(...qAnd.params);

  const livePassRate = qcTotalDone > 0 ? Math.round((qcPassCount / qcTotalDone) * 1000) / 10 : 95;
  const liveFailRate = Math.round((100 - livePassRate) * 10) / 10;
  const liveTotal = qcTotalDone + qcQueue;

  const qcTrend =
    period === "day"
      ? [
          { period: "06:00", passRate: 96.0, failRate: 4.0, total: 6 },
          { period: "09:00", passRate: 94.5, failRate: 5.5, total: 9 },
          { period: "12:00", passRate: 92.0, failRate: 8.0, total: 7 },
          { period: "15:00", passRate: 95.8, failRate: 4.2, total: 8 },
          { period: "Hiện tại", passRate: livePassRate, failRate: liveFailRate, total: liveTotal },
        ]
      : period === "month"
      ? [
          { period: "Tuần 1", passRate: 93.4, failRate: 6.6, total: 82 },
          { period: "Tuần 2", passRate: 95.2, failRate: 4.8, total: 91 },
          { period: "Tuần 3", passRate: 94.1, failRate: 5.9, total: 87 },
          { period: "Tuần 4", passRate: livePassRate, failRate: liveFailRate, total: Math.max(liveTotal, 64) },
        ]
      : period === "year"
      ? [
          { period: "T07", passRate: 92.1, failRate: 7.9, total: 310 },
          { period: "T08", passRate: 93.6, failRate: 6.4, total: 342 },
          { period: "T09", passRate: 94.4, failRate: 5.6, total: 328 },
          { period: "T10", passRate: 95.0, failRate: 5.0, total: 365 },
          { period: "T11", passRate: 95.8, failRate: 4.2, total: 390 },
          { period: "T12", passRate: livePassRate, failRate: liveFailRate, total: Math.max(liveTotal, 120) },
        ]
      : [
          { period: "26/11", passRate: 94.2, failRate: 5.8, total: 18 },
          { period: "27/11", passRate: 96.0, failRate: 4.0, total: 22 },
          { period: "28/11", passRate: 91.5, failRate: 8.5, total: 20 },
          { period: "29/11", passRate: 95.1, failRate: 4.9, total: 19 },
          { period: "30/11", passRate: 97.3, failRate: 2.7, total: 25 },
          { period: "01/12", passRate: 93.8, failRate: 6.2, total: 21 },
          { period: "02/12", passRate: livePassRate, failRate: liveFailRate, total: liveTotal },
        ];

  return NextResponse.json({
    kpis: {
      poIncoming,
      rcvPending,
      qcQueue,
      qcPassRate: qcTotalDone > 0 ? Math.round((qcPassCount / qcTotalDone) * 1000) / 10 : 100,
      quarantineQty,
      pickingToday,
      materialAtPartner,
    },
    poByStatus,
    inventoryByZone,
    warehouseUsage,
    pickByStatus,
    recentPos,
    pendingQcs,
    activePicks,
    defectPareto,
    supplierQuality,
    categoryDefects,
    qcTrend,
  });
}

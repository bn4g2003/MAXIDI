export type RoleCode =
  | "SUPER_ADMIN"
  | "WAREHOUSE_MANAGER"
  | "PURCHASING"
  | "SUPPLIER"
  | "RECEIVING"
  | "QA_INSPECTOR"
  | "QA_LEAD"
  | "PICKER"
  | "VIEWER";

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  address: string;
  temp_zone_summary: string;
  zone_count?: number;
  location_count?: number;
  status: "ACTIVE" | "LOCKED";
  manager_name: string;
  created_at: string;
}

export interface WarehouseZone {
  id: string;
  warehouse_id: string;
  warehouse_code?: string;
  code: string;
  name: string;
  temp_zone: "20°C" | "4°C" | "Frozen -18°C" | "Ambient";
  description: string;
  status: "ACTIVE" | "LOCKED";
}

export interface WarehouseLocation {
  id: string;
  warehouse_id: string;
  zone_id: string;
  code: string;
  zone: string;
  aisle: string;
  rack: string;
  bin: string;
  temp_zone: "20°C" | "4°C" | "Frozen -18°C" | "Ambient";
  capacity_pallet: number;
  used_pallet: number;
  status: "ACTIVE" | "FULL" | "MAINTENANCE";
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role_code: RoleCode;
  role_name: string;
  warehouse_ids: string[];
  default_warehouse_id: string;
  supplier_id?: string | null;
  status: "ACTIVE" | "LOCKED";
  failed_attempts: number;
  last_login_at: string;
  created_at: string;
}

export interface RolePermission {
  role_code: RoleCode;
  role_name: string;
  description: string;
  scope_type: "ALL_WAREHOUSES" | "ASSIGNED_WAREHOUSES" | "SUPPLIER_ONLY";
  permissions: Record<
    string,
    {
      view: boolean;
      create_edit: boolean;
      approve: boolean;
      cancel_adjust: boolean;
      export_print: boolean;
      admin: boolean;
    }
  >;
}

export interface Category {
  id: string;
  code: string;
  name: string;
  parent_id: string | null;
  level: number;
  path: string;
  default_temp_zone: string;
  product_count?: number;
}

export interface Supplier {
  id: string;
  code: string;
  name: string;
  tax_code: string;
  contact_name: string;
  phone: string;
  email: string;
  address: string;
  delivery_terms: string;
  lead_time_days: number;
  quality_score: number;
  on_time_rate: number;
  portal_enabled: number;
  status: "ACTIVE" | "SUSPENDED";
  created_at: string;
}

export interface Store {
  id: string;
  code: string;
  name: string;
  region: string;
  address: string;
  contact_name: string;
  phone: string;
  status: "ACTIVE" | "INACTIVE";
}

export interface Product {
  id: string;
  plu: string;
  sku: string;
  barcode: string;
  name: string;
  category_id: string;
  category_path: string;
  uom: string;
  uom_conversion: string;
  default_supplier_id: string;
  default_supplier_name: string;
  qc_standard_id: string;
  qc_standard_code: string;
  shelf_life_days: number;
  temp_zone: "20°C" | "4°C" | "Frozen -18°C" | "Ambient";
  unit_price: number;
  status: "ACTIVE" | "LOCKED";
  created_at: string;
}

export interface QcStandard {
  id: string;
  code: string;
  name: string;
  category_id: string;
  category_name: string;
  product_id: string | null;
  version: string;
  status: "ACTIVE" | "ARCHIVED";
  inspection_guide: string;
  created_at: string;
  criteria: QcCriterion[];
}

export interface QcCriterion {
  id: string;
  standard_id: string;
  code: string;
  name: string;
  group_name: string;
  method: string;
  pass_threshold: string;
  is_critical: number;
  sort_order: number;
}

export interface SamplingRule {
  id: string;
  code: string;
  name: string;
  target_type: "CATEGORY" | "PRODUCT";
  target_id: string;
  target_name: string;
  min_qty: number;
  max_qty: number;
  sample_qty: number;
  frequency: "EVERY_RECEIPT" | "DAILY" | "WEEKLY" | "MONTHLY";
  status: "ACTIVE" | "INACTIVE";
}

export interface DefectCode {
  id: string;
  code: string;
  name: string;
  group_name: "Bao bì" | "Date/HSD" | "Quy cách" | "Cảm quan" | "Trọng lượng";
  severity: "CRITICAL" | "MAJOR" | "MINOR";
  default_action: "RETURN" | "QUARANTINE" | "REINSPECT" | "ACCEPT_NOTE";
  status: "ACTIVE" | "INACTIVE";
}

export interface PurchaseOrder {
  id: string;
  po_number: string;
  warehouse_id: string;
  warehouse_name: string;
  supplier_id: string;
  supplier_name: string;
  order_date: string;
  expected_date: string;
  status:
    | "DRAFT"
    | "PENDING_APPROVAL"
    | "APPROVED"
    | "SENT_TO_SUPPLIER"
    | "SUPPLIER_CONFIRMED"
    | "IN_TRANSIT"
    | "PARTIALLY_RECEIVED"
    | "COMPLETED"
    | "CANCELLED";
  total_lines: number;
  total_ordered_qty: number;
  total_confirmed_qty: number;
  total_received_qty: number;
  total_qc_passed_qty: number;
  total_amount: number;
  created_by: string;
  approved_by: string | null;
  notes: string;
  created_at: string;
}

export interface PurchaseOrderLine {
  id: string;
  po_id: string;
  line_no: number;
  product_id: string;
  plu: string;
  product_name: string;
  uom: string;
  unit_price: number;
  ordered_qty: number;
  confirmed_qty: number;
  received_qty: number;
  qc_accepted_qty: number;
  qc_rejected_qty: number;
  notes: string;
}

export interface SupplierAsn {
  id: string;
  asn_number: string;
  po_id: string;
  po_number: string;
  supplier_id: string;
  supplier_name: string;
  warehouse_id: string;
  eta: string;
  vehicle_plate: string;
  driver_name: string;
  driver_phone: string;
  status: "CONFIRMED" | "PARTIAL" | "REJECTED" | "ARRIVED";
  preliminary_qc_note: string;
  preliminary_qc_date_ok: number;
  preliminary_qc_pack_ok: number;
  reject_reason: string | null;
  created_at: string;
}

export interface DeliveryAppointment {
  id: string;
  appointment_code: string;
  po_id: string;
  po_number: string;
  warehouse_id: string;
  warehouse_name: string;
  supplier_name: string;
  dock_gate: string;
  scheduled_at: string;
  status: "WAITING" | "RECEIVING" | "COMPLETED" | "LATE";
  vehicle_plate: string;
  notes: string;
}

export interface GoodsReceipt {
  id: string;
  receipt_number: string;
  po_id: string;
  po_number: string;
  warehouse_id: string;
  warehouse_name: string;
  supplier_id: string;
  supplier_name: string;
  received_by: string;
  received_at: string;
  preliminary_result: "TEMP_PASS" | "HOLD" | "SEND_QC";
  status: "PENDING" | "RECEIVING" | "PENDING_QC" | "PARTIAL_QC" | "COMPLETED";
  discrepancy_flag: number;
  discrepancy_note: string;
  notes: string;
}

export interface GoodsReceiptLine {
  id: string;
  receipt_id: string;
  po_line_id: string;
  product_id: string;
  plu: string;
  product_name: string;
  uom: string;
  expected_qty: number;
  received_qty: number;
  sample_qty: number;
  lot_code: string;
  mfg_date: string;
  exp_date: string;
  temp_reading: string;
  variance_qty: number;
}

export interface Lot {
  id: string;
  lot_code: string;
  product_id: string;
  plu: string;
  product_name: string;
  warehouse_id: string;
  warehouse_name: string;
  supplier_id: string;
  supplier_name: string;
  po_number: string;
  receipt_number: string;
  mfg_date: string;
  exp_date: string;
  initial_qty: number;
  qc_status: "PENDING_QC" | "PASSED" | "PARTIAL_PASS" | "FAILED" | "QUARANTINE";
  created_at: string;
}

export interface QcInspection {
  id: string;
  qc_number: string;
  warehouse_id: string;
  warehouse_name: string;
  receipt_id: string;
  receipt_number: string;
  po_number: string;
  supplier_id: string;
  supplier_name: string;
  lot_id: string;
  lot_code: string;
  product_id: string;
  plu: string;
  product_name: string;
  standard_id: string;
  standard_version: string;
  inspector_name: string;
  priority: "HIGH" | "NORMAL" | "LOW";
  status: "PENDING" | "IN_PROGRESS" | "PASSED" | "FAILED" | "PARTIAL" | "REINSPECT";
  decision: "NONE" | "ACCEPT_ALL" | "ACCEPT_PARTIAL" | "RETURN" | "QUARANTINE" | "REINSPECT";
  inspected_qty: number;
  accepted_qty: number;
  rejected_qty: number;
  defect_code: string | null;
  defect_note: string | null;
  approved_by: string | null;
  due_at: string;
  completed_at: string | null;
  is_locked: number;
}

export interface QcResultRow {
  id: string;
  qc_id: string;
  criterion_code: string;
  criterion_name: string;
  group_name: string;
  pass_threshold: string;
  measured_value: string;
  result: "PASS" | "FAIL" | "NA";
  note: string;
}

export interface InventoryBalance {
  id: string;
  warehouse_id: string;
  warehouse_name: string;
  location_id: string;
  location_code: string;
  product_id: string;
  plu: string;
  product_name: string;
  uom: string;
  lot_id: string;
  lot_code: string;
  exp_date: string;
  qc_status: "PENDING_QC" | "AVAILABLE" | "QUARANTINE" | "RESERVED" | "SHIPPED" | "RETURNED";
  qty_on_hand: number;
  qty_reserved: number;
  qty_available: number;
  updated_at: string;
}

export interface PickOrder {
  id: string;
  pick_number: string;
  warehouse_id: string;
  warehouse_name: string;
  store_id: string;
  store_name: string;
  requested_date: string;
  status: "DRAFT" | "RESERVED" | "PICKING" | "PICKED" | "SHIPPED" | "CANCELLED";
  picker_name: string;
  total_lines: number;
  total_qty: number;
  picked_qty: number;
  vehicle_plate: string | null;
  created_at: string;
}

export interface PickLine {
  id: string;
  pick_id: string;
  product_id: string;
  plu: string;
  product_name: string;
  uom: string;
  lot_code: string;
  exp_date: string;
  location_code: string;
  requested_qty: number;
  picked_qty: number;
  status: "PENDING" | "PICKED" | "SHORT";
}

export interface MaterialItem {
  id: string;
  code: string;
  name: string;
  type: "Rổ nhựa" | "Pallet" | "Thùng giữ nhiệt" | "Bao bì";
  warehouse_id: string;
  warehouse_name: string;
  total_qty: number;
  at_supplier_qty: number;
  at_store_qty: number;
  in_warehouse_qty: number;
  min_threshold: number;
}

export interface MaterialMovement {
  id: string;
  movement_code: string;
  material_id: string;
  material_name: string;
  warehouse_id: string;
  direction: "IN" | "OUT";
  partner_type: "SUPPLIER" | "STORE" | "WAREHOUSE";
  partner_name: string;
  ref_doc: string;
  qty: number;
  created_by: string;
  created_at: string;
}

export interface ReturnOrder {
  id: string;
  return_number: string;
  warehouse_id: string;
  warehouse_name: string;
  po_number: string;
  receipt_number: string;
  supplier_id: string;
  supplier_name: string;
  plu: string;
  product_name: string;
  lot_code: string;
  return_qty: number;
  reason: string;
  status: "PENDING_PICKUP" | "SUPPLIER_ACK" | "RETURNED";
  created_at: string;
}

export interface Complaint {
  id: string;
  complaint_code: string;
  source: "STORE" | "QR_EXTERNAL" | "INTERNAL";
  warehouse_id: string;
  warehouse_name: string;
  store_name: string;
  supplier_name: string;
  plu: string;
  product_name: string;
  lot_code: string;
  severity: "CRITICAL" | "MAJOR" | "MINOR";
  status: "NEW" | "TRIAGING" | "CAPA_IN_PROGRESS" | "CLOSED";
  title: string;
  description: string;
  capa_action: string;
  assignee: string;
  created_at: string;
}

export interface QrFormCampaign {
  id: string;
  token: string;
  title: string;
  target_scope: string;
  warehouse_id: string;
  plu: string;
  lot_code: string;
  expires_at: string;
  submission_count: number;
  status: "ACTIVE" | "EXPIRED";
}

export interface StockCount {
  id: string;
  count_number: string;
  warehouse_id: string;
  warehouse_name: string;
  scope: string;
  status: "IN_PROGRESS" | "PENDING_APPROVAL" | "APPROVED";
  total_items: number;
  variance_items: number;
  created_by: string;
  approved_by: string | null;
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_name: string;
  actor_role: string;
  module: string;
  action: string;
  entity_code: string;
  warehouse_id: string;
  details: string;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  severity: "INFO" | "WARNING" | "URGENT";
  module_link: string;
  warehouse_id: string;
  is_read: number;
  created_at: string;
}

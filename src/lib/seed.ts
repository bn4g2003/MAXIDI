import type { DatabaseSync } from "node:sqlite";

export function seedDatabase(db: DatabaseSync) {
  const now = "2026-12-02T08:30:00.000Z";

  // 1. Warehouses (Unified canonical code = id = WH1, WH2)
  const insertWh = db.prepare(
    `INSERT INTO warehouses (id, code, name, address, temp_zone_summary, status, manager_name, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertWh.run(
    "WH1",
    "WH1",
    "MAXIDI Ware House 1 (Hà Nội)",
    "KCN Sài Đồng B, Long Biên, Hà Nội",
    "20°C · 4°C · Frozen -18°C · Ambient",
    "ACTIVE",
    "Nguyễn Minh Tuấn",
    now
  );
  insertWh.run(
    "WH2",
    "WH2",
    "MAXIDI Ware House 2 (TP.HCM)",
    "KCN Tân Tạo, Bình Tân, TP. Hồ Chí Minh",
    "20°C · 4°C · Frozen -18°C · Ambient",
    "ACTIVE",
    "Trần Thị Thu Hà",
    now
  );

  // 2. Structured Warehouse Zones (Warehouse -> Zone -> Location/Bin)
  const insertZone = db.prepare(
    `INSERT INTO warehouse_zones (id, warehouse_id, code, name, temp_zone, description, status)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const zones: Array<[string, string, string, string, string, string, string]> = [
    ["Z-WH1-RCV", "WH1", "WH1-Z-RCV", "Khu Tiếp nhận & Sơ kiểm (Receiving)", "20°C", "Cổng tiếp nhận, kiểm đếm & chờ QC", "ACTIVE"],
    ["Z-WH1-4C", "WH1", "WH1-Z-4C", "Khu Lạnh Mát 4°C", "4°C", "Thịt mát, sữa thanh trùng, rau thủy canh", "ACTIVE"],
    ["Z-WH1-FRZ", "WH1", "WH1-Z-FRZ", "Khu Đông Lạnh -18°C", "Frozen -18°C", "Thủy hải sản IQF & thực phẩm cấp đông", "ACTIVE"],
    ["Z-WH1-20C", "WH1", "WH1-Z-20C", "Khu Mát Rau Củ 20°C", "20°C", "Rau củ quả Đà Lạt bảo quản thoáng mát", "ACTIVE"],
    ["Z-WH1-AMB", "WH1", "WH1-Z-AMB", "Khu Hàng Khô Ambient", "Ambient", "Gạo, dầu ăn, gia vị & bao bì", "ACTIVE"],
    ["Z-WH1-QRT", "WH1", "WH1-Z-QRT", "Khu Cách ly (Quarantine)", "4°C", "Lưu giữ hàng không đạt QC / chờ trả NCC", "ACTIVE"],
    ["Z-WH2-RCV", "WH2", "WH2-Z-RCV", "Khu Tiếp nhận HCM (Receiving)", "20°C", "Cổng tiếp nhận & chờ QC kho HCM", "ACTIVE"],
    ["Z-WH2-4C", "WH2", "WH2-Z-4C", "Khu Lạnh Mát 4°C HCM", "4°C", "Thịt mát & sữa lạnh kho HCM", "ACTIVE"],
    ["Z-WH2-FRZ", "WH2", "WH2-Z-FRZ", "Khu Đông Lạnh -18°C HCM", "Frozen -18°C", "Hải sản đông lạnh kho HCM", "ACTIVE"],
    ["Z-WH2-AMB", "WH2", "WH2-Z-AMB", "Khu Hàng Khô Ambient HCM", "Ambient", "Hàng khô kho HCM", "ACTIVE"],
    ["Z-WH2-QRT", "WH2", "WH2-Z-QRT", "Khu Cách ly HCM (Quarantine)", "4°C", "Cách ly hàng lỗi kho HCM", "ACTIVE"],
  ];
  for (const z of zones) insertZone.run(...z);

  // 3. Warehouse Locations (Linked to Warehouse & Zone)
  const insertLoc = db.prepare(
    `INSERT INTO warehouse_locations (id, warehouse_id, zone_id, code, zone, aisle, rack, bin, temp_zone, capacity_pallet, used_pallet, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const locs: Array<[string, string, string, string, string, string, string, string, string, number, number, string]> = [
    ["LOC-101", "WH1", "Z-WH1-RCV", "WH1-RCV-STAGE", "Khu Tiếp nhận & Sơ kiểm (Receiving)", "A0", "R0", "B01", "20°C", 40, 12, "ACTIVE"],
    ["LOC-102", "WH1", "Z-WH1-4C", "WH1-4C-A1-01", "Khu Lạnh Mát 4°C", "A1", "R1", "B01", "4°C", 30, 18, "ACTIVE"],
    ["LOC-103", "WH1", "Z-WH1-4C", "WH1-4C-A1-02", "Khu Lạnh Mát 4°C", "A1", "R1", "B02", "4°C", 30, 24, "ACTIVE"],
    ["LOC-104", "WH1", "Z-WH1-FRZ", "WH1-FRZ-B1-01", "Khu Đông Lạnh -18°C", "B1", "R2", "B01", "Frozen -18°C", 25, 14, "ACTIVE"],
    ["LOC-105", "WH1", "Z-WH1-20C", "WH1-20C-C1-01", "Khu Mát Rau Củ 20°C", "C1", "R1", "B01", "20°C", 35, 20, "ACTIVE"],
    ["LOC-106", "WH1", "Z-WH1-AMB", "WH1-AMB-D1-01", "Khu Hàng Khô Ambient", "D1", "R3", "B01", "Ambient", 50, 22, "ACTIVE"],
    ["LOC-107", "WH1", "Z-WH1-QRT", "WH1-QRT-01", "Khu Cách ly (Quarantine)", "Q1", "R1", "B01", "4°C", 15, 4, "ACTIVE"],
    ["LOC-201", "WH2", "Z-WH2-RCV", "WH2-RCV-STAGE", "Khu Tiếp nhận HCM (Receiving)", "A0", "R0", "B01", "20°C", 40, 8, "ACTIVE"],
    ["LOC-202", "WH2", "Z-WH2-4C", "WH2-4C-A1-01", "Khu Lạnh Mát 4°C HCM", "A1", "R1", "B01", "4°C", 30, 15, "ACTIVE"],
    ["LOC-203", "WH2", "Z-WH2-FRZ", "WH2-FRZ-B1-01", "Khu Đông Lạnh -18°C HCM", "B1", "R1", "B01", "Frozen -18°C", 25, 11, "ACTIVE"],
    ["LOC-204", "WH2", "Z-WH2-AMB", "WH2-AMB-D1-01", "Khu Hàng Khô Ambient HCM", "D1", "R2", "B01", "Ambient", 45, 19, "ACTIVE"],
    ["LOC-205", "WH2", "Z-WH2-QRT", "WH2-QRT-01", "Khu Cách ly HCM (Quarantine)", "Q1", "R1", "B01", "4°C", 12, 2, "ACTIVE"],
  ];
  for (const l of locs) insertLoc.run(...l);

  // 4. Roles & RBAC
  const modules = ["dashboard", "ordering", "supplier", "receiving", "qc", "warehouses", "inventory", "picking", "reports", "master", "admin"];
  const buildPerms = (preset: "ALL" | "MANAGER" | "PURCHASE" | "SUPPLIER" | "RECEIVING" | "QC_INSP" | "QC_LEAD" | "PICKER" | "VIEWER") => {
    const res: Record<string, { view: boolean; create_edit: boolean; approve: boolean; cancel_adjust: boolean; export_print: boolean; admin: boolean }> = {};
    for (const m of modules) {
      if (preset === "ALL") {
        res[m] = { view: true, create_edit: true, approve: true, cancel_adjust: true, export_print: true, admin: true };
      } else if (preset === "MANAGER") {
        res[m] = { view: m !== "admin", create_edit: m !== "admin", approve: true, cancel_adjust: m !== "admin", export_print: true, admin: false };
      } else if (preset === "PURCHASE") {
        res[m] = { view: ["dashboard", "ordering", "master", "reports", "warehouses"].includes(m), create_edit: ["ordering", "master"].includes(m), approve: false, cancel_adjust: m === "ordering", export_print: true, admin: false };
      } else if (preset === "SUPPLIER") {
        res[m] = { view: m === "supplier", create_edit: m === "supplier", approve: false, cancel_adjust: false, export_print: m === "supplier", admin: false };
      } else if (preset === "RECEIVING") {
        res[m] = { view: ["dashboard", "receiving", "ordering", "inventory", "master", "warehouses"].includes(m), create_edit: m === "receiving", approve: false, cancel_adjust: false, export_print: m === "receiving", admin: false };
      } else if (preset === "QC_INSP") {
        res[m] = { view: ["dashboard", "qc", "receiving", "master", "warehouses"].includes(m), create_edit: m === "qc", approve: false, cancel_adjust: false, export_print: m === "qc", admin: false };
      } else if (preset === "QC_LEAD") {
        res[m] = { view: ["dashboard", "qc", "receiving", "master", "reports", "inventory", "warehouses"].includes(m), create_edit: ["qc", "master"].includes(m), approve: m === "qc", cancel_adjust: m === "qc", export_print: true, admin: false };
      } else if (preset === "PICKER") {
        res[m] = { view: ["dashboard", "inventory", "picking", "warehouses"].includes(m), create_edit: ["inventory", "picking"].includes(m), approve: false, cancel_adjust: false, export_print: m === "picking", admin: false };
      } else {
        res[m] = { view: ["dashboard", "reports"].includes(m), create_edit: false, approve: false, cancel_adjust: false, export_print: true, admin: false };
      }
    }
    return JSON.stringify(res);
  };

  const insertRole = db.prepare(
    `INSERT INTO roles (role_code, role_name, description, scope_type, permissions_json) VALUES (?, ?, ?, ?, ?)`
  );
  insertRole.run("SUPER_ADMIN", "Super Admin", "Quản trị toàn hệ thống, đa kho, RBAC và cấu hình", "ALL_WAREHOUSES", buildPerms("ALL"));
  insertRole.run("WAREHOUSE_MANAGER", "Warehouse Manager", "Quản lý vận hành kho, duyệt chênh lệch, kiểm kê", "ASSIGNED_WAREHOUSES", buildPerms("MANAGER"));
  insertRole.run("PURCHASING", "Purchasing / Đặt hàng", "Lên lịch đặt hàng, tạo/import PO, gửi PO cho NCC", "ALL_WAREHOUSES", buildPerms("PURCHASE"));
  insertRole.run("SUPPLIER", "Supplier Portal", "Cổng nhà cung cấp: xác nhận PO, ASN, chất lượng sơ bộ", "SUPPLIER_ONLY", buildPerms("SUPPLIER"));
  insertRole.run("RECEIVING", "Receiving / Nhận hàng", "Hẹn giao, quét barcode nhận hàng, kiểm sơ bộ, vật tư", "ASSIGNED_WAREHOUSES", buildPerms("RECEIVING"));
  insertRole.run("QA_INSPECTOR", "QA/QC Inspector", "Thực hiện phiếu kiểm QC, lấy mẫu, chụp ảnh lỗi", "ASSIGNED_WAREHOUSES", buildPerms("QC_INSP"));
  insertRole.run("QA_LEAD", "QA/QC Lead", "Tạo tiêu chuẩn QC, phân công, duyệt quyết định QA/CAPA", "ALL_WAREHOUSES", buildPerms("QC_LEAD"));
  insertRole.run("PICKER", "Picker / Dispatcher", "Putaway, chia hàng FEFO, quét picking, xuất kho, kiểm kê", "ASSIGNED_WAREHOUSES", buildPerms("PICKER"));
  insertRole.run("VIEWER", "Viewer / Report", "Chỉ xem dashboard và xuất báo cáo phân tích", "ALL_WAREHOUSES", buildPerms("VIEWER"));

  // 5. Users (Unified WH1 / WH2)
  const insertUser = db.prepare(
    `INSERT INTO users (id, email, password_hash, full_name, phone, role_code, role_name, warehouse_ids_json, default_warehouse_id, supplier_id, status, failed_attempts, last_login_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const usersSeed: Array<[string, string, string, string, string, string, string, string, string, string | null, string]> = [
    ["USR-01", "admin@maxidi.vn", "123456", "Phạm Gia Bảo", "0901 234 567", "SUPER_ADMIN", "Super Admin", JSON.stringify(["WH1", "WH2"]), "WH1", null, "ACTIVE"],
    ["USR-02", "tuan.nm@maxidi.vn", "123456", "Nguyễn Minh Tuấn", "0912 345 678", "WAREHOUSE_MANAGER", "Warehouse Manager", JSON.stringify(["WH1"]), "WH1", null, "ACTIVE"],
    ["USR-03", "ha.tt@maxidi.vn", "123456", "Trần Thị Thu Hà", "0913 456 789", "WAREHOUSE_MANAGER", "Warehouse Manager", JSON.stringify(["WH2"]), "WH2", null, "ACTIVE"],
    ["USR-04", "lan.pt@maxidi.vn", "123456", "Phạm Thị Lan", "0988 111 222", "PURCHASING", "Purchasing / Đặt hàng", JSON.stringify(["WH1", "WH2"]), "WH1", null, "ACTIVE"],
    ["USR-05", "dalatgap@supplier.vn", "123456", "Lê Văn Hùng (Đà Lạt GAP)", "0977 333 444", "SUPPLIER", "Supplier Portal", JSON.stringify(["WH1", "WH2"]), "WH1", "SUP-01", "ACTIVE"],
    ["USR-06", "meatdeli@supplier.vn", "123456", "Vũ Quốc Anh (MEATDeli)", "0966 555 666", "SUPPLIER", "Supplier Portal", JSON.stringify(["WH1", "WH2"]), "WH1", "SUP-02", "ACTIVE"],
    ["USR-07", "nam.dv@maxidi.vn", "123456", "Đặng Văn Nam", "0934 777 888", "RECEIVING", "Receiving / Nhận hàng", JSON.stringify(["WH1"]), "WH1", null, "ACTIVE"],
    ["USR-08", "linh.nt@maxidi.vn", "123456", "Nguyễn Thùy Linh", "0945 999 000", "QA_INSPECTOR", "QA/QC Inspector", JSON.stringify(["WH1"]), "WH1", null, "ACTIVE"],
    ["USR-09", "quang.lh@maxidi.vn", "123456", "Lê Hồng Quang", "0909 888 777", "QA_LEAD", "QA/QC Lead", JSON.stringify(["WH1", "WH2"]), "WH1", null, "ACTIVE"],
    ["USR-10", "dung.nv@maxidi.vn", "123456", "Nguyễn Văn Dũng", "0918 222 333", "PICKER", "Picker / Dispatcher", JSON.stringify(["WH1"]), "WH1", null, "ACTIVE"],
  ];
  for (const u of usersSeed) {
    insertUser.run(u[0], u[1], u[2], u[3], u[4], u[5], u[6], u[7], u[8], u[9], u[10], 0, "2026-12-02T07:45:00.000Z", now);
  }

  // 6. System Configs & Print Templates
  const insertCfg = db.prepare(
    `INSERT INTO system_configs (key, group_name, label, value, description, updated_at) VALUES (?, ?, ?, ?, ?, ?)`
  );
  const cfgs = [
    ["PO_PREFIX", "Đánh số chứng từ", "Tiền tố mã PO", "PO-2026-", "Quy tắc sinh mã đơn đặt hàng tự động", now],
    ["RCV_PREFIX", "Đánh số chứng từ", "Tiền tố phiếu nhận hàng", "RCV-2026-", "Quy tắc sinh mã phiếu nhập kho", now],
    ["QC_PREFIX", "Đánh số chứng từ", "Tiền tố phiếu kiểm QC", "QC-2026-", "Quy tắc sinh mã phiếu kiểm chất lượng", now],
    ["LOT_PREFIX", "Đánh số chứng từ", "Tiền tố mã Lot", "LOT-2612-", "Định dạng mã truy xuất lô hàng", now],
    ["MIN_SHELF_LIFE_PCT", "Ngưỡng cảnh báo QC", "Ngưỡng % HSD tối thiểu khi nhận", "70%", "Từ chối nhận nếu HSD còn lại dưới ngưỡng", now],
    ["TEMP_TOLERANCE_4C", "Ngưỡng cảnh báo QC", "Biên độ nhiệt kho mát 4°C", "1°C - 6°C", "Cảnh báo lỗi nhiệt độ nếu vượt ngưỡng", now],
    ["LOCKOUT_ATTEMPTS", "Bảo mật & Phiên", "Số lần sai mật khẩu tối đa", "5", "Tự động khóa tài khoản sau N lần sai liên tiếp", now],
    ["QR_DEFAULT_TTL_HOURS", "QR & Thu thập", "Thời hạn hiệu lực QR mặc định (giờ)", "72", "Chống spam cho form chất lượng QR bên ngoài", now],
  ];
  for (const c of cfgs) insertCfg.run(...c);

  const insertTpl = db.prepare(
    `INSERT INTO print_templates (id, code, name, doc_type, format, version, include_qr, include_signature, header_note, footer_note, status, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const tpls: Array<[string, string, string, string, string, string, number, number, string, string, string, string]> = [
    ["TPL-01", "TPL-PO-PDF", "Mẫu Đơn Đặt Hàng (PO)", "PO", "PDF A4", "v2.1", 1, 1, "CÔNG TY CỔ PHẦN MAXIDI VIỆT NAM - PHÒNG THU MUA", "NCC vui lòng xác nhận ETA trên Supplier Portal trước 16h00.", "ACTIVE", now],
    ["TPL-02", "TPL-RCV-PDF", "Mẫu Phiếu Nhập Kho (Goods Receipt)", "RECEIPT", "PDF A4", "v1.4", 1, 1, "MAXIDI WMS - PHIẾU NHẬN HÀNG TẠI CỔNG KHO", "Chứng từ xác nhận số lượng thực nhận, chưa bao gồm quyết định QC.", "ACTIVE", now],
    ["TPL-03", "TPL-RET-PDF", "Mẫu Phiếu Trả Hàng NCC (Return Note)", "RETURN", "PDF A4", "v1.2", 1, 1, "MAXIDI QMS - BIÊN BẢN TRẢ HÀNG KHÔNG ĐẠT CHẤT LƯỢNG", "Đề nghị NCC ký xác nhận và thu hồi hàng khỏi khu Quarantine trong 24h.", "ACTIVE", now],
    ["TPL-04", "TPL-QC-PDF", "Mẫu Báo Cáo Kiểm Tra Chất Lượng (QC)", "QC_REPORT", "PDF A4", "v3.0", 1, 1, "MAXIDI QA/QC - PHIẾU KIỂM TRA CHẤT LƯỢNG ĐẦU VÀO", "Kết quả lưu trữ truy xuất theo Lot/PLU.", "ACTIVE", now],
    ["TPL-05", "TPL-SHP-PDF", "Mẫu Phiếu Xuất Kho / Giao Cửa Hàng", "SHIPMENT", "PDF A4", "v1.5", 1, 1, "MAXIDI WMS - PHIẾU XUẤT KHO & CHIA HÀNG FEFO", "Kiểm tra niêm phong xe lạnh và số lượng rổ nhựa bàn giao.", "ACTIVE", now],
    ["TPL-06", "TPL-MAT-XLS", "Mẫu Sổ Đối Chiếu Vật Tư Rổ/Pallet", "MATERIAL", "EXCEL / PDF", "v1.1", 0, 1, "MAXIDI WMS - BẢNG ĐỐI CHIẾU CÔNG NỢ VẬT TƯ", "Chốt số dư rổ/pallet cuối ngày giữa Kho - NCC - Store.", "ACTIVE", now],
  ];
  for (const t of tpls) insertTpl.run(...t);

  // 7. Categories
  const insertCat = db.prepare(
    `INSERT INTO categories (id, code, name, parent_id, level, path, default_temp_zone) VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const cats: Array<[string, string, string, string | null, number, string, string]> = [
    ["CAT-01", "FRESH", "Thực phẩm tươi sống", null, 1, "Thực phẩm tươi sống", "4°C"],
    ["CAT-01-01", "PRODUCE", "Rau củ quả", "CAT-01", 2, "Thực phẩm tươi sống / Rau củ quả", "20°C"],
    ["CAT-01-01-01", "LEAFY", "Rau ăn lá & Thủy canh", "CAT-01-01", 3, "Thực phẩm tươi sống / Rau củ quả / Rau ăn lá", "4°C"],
    ["CAT-01-01-02", "FRUIT-VEG", "Củ quả Đà Lạt", "CAT-01-01", 3, "Thực phẩm tươi sống / Rau củ quả / Củ quả Đà Lạt", "20°C"],
    ["CAT-01-02", "MEAT-FISH", "Thịt & Thủy sản tươi", "CAT-01", 2, "Thực phẩm tươi sống / Thịt & Thủy sản tươi", "4°C"],
    ["CAT-01-02-01", "CHILLED-MEAT", "Thịt heo / bò mát", "CAT-01-02", 3, "Thực phẩm tươi sống / Thịt & Thủy sản / Thịt mát", "4°C"],
    ["CAT-01-02-02", "FRESH-FISH", "Cá & Hải sản tươi", "CAT-01-02", 3, "Thực phẩm tươi sống / Thịt & Thủy sản / Cá tươi", "4°C"],
    ["CAT-02", "FROZEN", "Thực phẩm đông lạnh", null, 1, "Thực phẩm đông lạnh", "Frozen -18°C"],
    ["CAT-02-01", "FRZ-SEAFOOD", "Hải sản đông lạnh IQF", "CAT-02", 2, "Thực phẩm đông lạnh / Hải sản đông lạnh IQF", "Frozen -18°C"],
    ["CAT-03", "CHILLED-DAIRY", "Sữa & Chế phẩm lạnh", null, 1, "Sữa & Chế phẩm lạnh", "4°C"],
    ["CAT-04", "DRY", "Hàng khô & Gia vị", null, 1, "Hàng khô & Gia vị", "Ambient"],
    ["CAT-05", "STAPLES", "Staples (Đồ khô thiết yếu)", "CAT-04", 2, "Hàng khô & Gia vị / Staples", "Ambient"],
    ["CAT-06", "NOODLES", "Noodles and Pasta (Mì & Nui)", "CAT-04", 2, "Hàng khô & Gia vị / Noodles and Pasta", "Ambient"],
    ["CAT-07", "INGREDIENTS", "Ingredients (Gia vị)", "CAT-04", 2, "Hàng khô & Gia vị / Ingredients", "Ambient"],
    ["CAT-08", "BEVERAGES", "Non-Alcoholic Beverages (Đồ uống)", "CAT-04", 2, "Hàng khô & Gia vị / Non-Alcoholic Beverages", "Ambient"],
    ["CAT-09", "SNACKS", "Salted snacks (Bánh snack)", "CAT-04", 2, "Hàng khô & Gia vị / Salted snacks", "Ambient"],
    ["CAT-10", "CHILLED-PROC", "Chilled (Thực phẩm mát)", "CAT-01", 2, "Thực phẩm tươi sống / Chilled", "4°C"],
  ];
  for (const c of cats) insertCat.run(...c);

  // 8. Suppliers
  const insertSup = db.prepare(
    `INSERT INTO suppliers (id, code, name, tax_code, contact_name, phone, email, address, delivery_terms, lead_time_days, quality_score, on_time_rate, portal_enabled, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const sups: Array<[string, string, string, string, string, string, string, string, string, number, number, number, number, string, string]> = [
    ["SUP-01", "NCC-DLG", "HTX Nông Sản Đà Lạt GAP", "5800123456", "Lê Văn Hùng", "0977 333 444", "dalatgap@supplier.vn", "Phường 12, TP. Đà Lạt, Lâm Đồng", "Giao kho 04h-07h sáng, xe lạnh 10-15°C", 1, 96.4, 97.2, 1, "ACTIVE", now],
    ["SUP-02", "NCC-MTD", "Công ty CP MEATDeli Việt Nam", "0102345678", "Vũ Quốc Anh", "0966 555 666", "meatdeli@supplier.vn", "KCN Đồng Văn IV, Hà Nam", "Xe lạnh 0-4°C, kèm giấy kiểm dịch thú y", 1, 98.1, 98.5, 1, "ACTIVE", now],
    ["SUP-03", "NCC-BHS", "Thủy Hải Sản Biển Đông", "0309876543", "Trần Hải Nam", "0908 444 555", "biendong@supplier.vn", "Cảng cá Cát Lái, TP. Thủ Đức, TP.HCM", "Đông lạnh -18°C hoặc ướp đá < 2°C", 2, 88.5, 91.0, 1, "ACTIVE", now],
    ["SUP-04", "NCC-VNM", "Công ty Sữa Tươi Thảo Nguyên", "0105556677", "Nguyễn Mai Hương", "0914 222 888", "thaonguyen@supplier.vn", "Mộc Châu, Sơn La", "Giao trước 06h00, nhiệt độ 2-4°C", 1, 95.8, 96.0, 1, "ACTIVE", now],
    ["SUP-05", "NCC-GVA", "Thực Phẩm Khô An Phú", "0311223344", "Hoàng Tuấn Kiệt", "0933 666 999", "anphu@supplier.vn", "Bình Chánh, TP. Hồ Chí Minh", "Pallet chuẩn, HSD > 80%", 3, 92.0, 89.5, 1, "ACTIVE", now],
    ["SUP-06", "NCC-VFR", "Nông Trại Xanh VinEco", "0108889991", "Đỗ Thu Trang", "0982 111 555", "vineco@supplier.vn", "Tam Đảo, Vĩnh Phúc", "Rau thủy canh đóng gói mã vạch", 1, 84.2, 86.0, 1, "ACTIVE", now],
    ["SUP-07", "T070023", "CÔNG TY TNHH NEOFOOD", "0314070023", "Nguyễn Thanh Hải", "0903 700 023", "neofood@supplier.vn", "KCN Tân Bình, TP.HCM", "Giao kho theo đơn HO-PO, bao bì nguyên thùng", 2, 95.2, 96.0, 1, "ACTIVE", now],
    ["SUP-08", "T090007", "CÔNG TY TNHH CHẾ BIẾN THỰC PHẨM MEKONG", "0314090007", "Trần Quốc Tuấn", "0909 900 007", "mekong@supplier.vn", "Cần Thơ", "Giao hàng khô pallet tiêu chuẩn", 2, 94.0, 95.5, 1, "ACTIVE", now],
    ["SUP-09", "T010029", "CÔNG TY CỔ PHẦN FAMILY MEALS", "0314010029", "Lê Mỹ Linh", "0901 010 029", "familymeals@supplier.vn", "KCN Long Hậu, Long An", "Xe đông lạnh <= -18°C, kèm COA lô hàng", 1, 97.1, 96.8, 1, "ACTIVE", now],
    ["SUP-10", "T020003", "CÔNG TY TNHH SẢN XUẤT VÀ THƯƠNG MẠI THỰC PHẨM BEVIN", "0314020003", "Phạm Gia Bảo", "0902 020 003", "bevin@supplier.vn", "Biên Hòa, Đồng Nai", "Xe lạnh 0-4°C, giao sáng trước 06h00", 1, 96.5, 97.0, 1, "ACTIVE", now],
    ["SUP-11", "T050099", "CÔNG TY TNHH THỰC PHẨM ORION VINA", "3700500099", "Park Min Jun", "0905 050 099", "orion@supplier.vn", "KCN Mỹ Phước II, Bình Dương", "Thùng/Lốc nguyên đai, HSD > 75%", 2, 98.4, 98.0, 1, "ACTIVE", now],
    ["SUP-12", "T080003", "CÔNG TY TNHH KIN WIN", "0314080003", "Võ Thành Công", "0908 080 003", "kinwin@supplier.vn", "Quận 12, TP.HCM", "Giao theo PO tổng miền Bắc/Nam", 2, 95.6, 94.8, 1, "ACTIVE", now],
    ["SUP-13", "T210021", "CTY TNHH HOÀNG KIM GIA BẢO", "0314210021", "Hoàng Kim Long", "0907 210 021", "hoangkimgiabao@supplier.vn", "Bình Tân, TP.HCM", "Thùng 24 lon nguyên kiện", 2, 93.8, 92.5, 1, "ACTIVE", now],
  ];
  for (const s of sups) insertSup.run(...s);

  // 9. Stores
  const insertStore = db.prepare(
    `INSERT INTO stores (id, code, name, region, address, contact_name, phone, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const stores: Array<[string, string, string, string, string, string, string, string]> = [
    ["STR-01", "STR-HN-01", "MAXIDI Store Hoàn Kiếm", "Miền Bắc", "45 Tràng Tiền, Hoàn Kiếm, Hà Nội", "Nguyễn Thị Bích", "0904 111 001", "ACTIVE"],
    ["STR-02", "STR-HN-02", "MAXIDI Store Cầu Giấy", "Miền Bắc", "118 Trần Duy Hưng, Cầu Giấy, Hà Nội", "Phạm Văn Hải", "0904 111 002", "ACTIVE"],
    ["STR-03", "STR-HN-03", "MAXIDI Store Mỹ Đình", "Miền Bắc", "22 Lê Đức Thọ, Nam Từ Liêm, Hà Nội", "Hoàng Lan Anh", "0904 111 003", "ACTIVE"],
    ["STR-04", "STR-HCM-01", "MAXIDI Store Thảo Điền", "Miền Nam", "88 Xuân Thủy, TP. Thủ Đức, TP.HCM", "Võ Minh Khôi", "0908 222 001", "ACTIVE"],
    ["STR-05", "STR-HCM-02", "MAXIDI Store Phú Mỹ Hưng", "Miền Nam", "15 Nguyễn Văn Linh, Q.7, TP.HCM", "Lê Ngọc Trâm", "0908 222 002", "ACTIVE"],
    ["STR-06", "STR-HCM-03", "MAXIDI Store Tân Bình", "Miền Nam", "210 Cộng Hòa, Tân Bình, TP.HCM", "Trần Quốc Bảo", "0908 222 003", "ACTIVE"],
  ];
  for (const st of stores) insertStore.run(...st);

  // 10. QC Standards & Criteria
  const insertStd = db.prepare(
    `INSERT INTO qc_standards (id, code, name, category_id, category_name, product_id, version, status, inspection_guide, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertStd.run("STD-01", "QC-STD-VEG", "Tiêu chuẩn QC Rau Củ Quả Tươi", "CAT-01-01", "Rau củ quả", null, "v2.0", "ACTIVE", "Kiểm tra cảm quan 100% rổ mẫu, đo Brix với củ quả, kiểm dư lượng test nhanh nếu cần.", now);
  insertStd.run("STD-01-OLD", "QC-STD-VEG", "Tiêu chuẩn QC Rau Củ Quả Tươi", "CAT-01-01", "Rau củ quả", null, "v1.0", "ARCHIVED", "Phiên bản cũ trước tháng 11/2026.", "2026-10-01T00:00:00.000Z");
  insertStd.run("STD-02", "QC-STD-MEAT", "Tiêu chuẩn QC Thịt Mát & Gia Súc", "CAT-01-02-01", "Thịt heo / bò mát", null, "v3.1", "ACTIVE", "Đo nhiệt độ tâm thịt bằng nhiệt kế đầu dò chuẩn. Bắt buộc kiểm giấy kiểm dịch & niêm phong xe.", now);
  insertStd.run("STD-03", "QC-STD-FRZ", "Tiêu chuẩn QC Thủy Hải Sản Đông Lạnh", "CAT-02-01", "Hải sản đông lạnh IQF", null, "v1.5", "ACTIVE", "Đo nhiệt độ bề mặt & tâm <-15°C, kiểm tỷ lệ mạ băng không quá 10%.", now);
  insertStd.run("STD-04", "QC-STD-DAIRY", "Tiêu chuẩn QC Sữa & Chế Phẩm Lạnh", "CAT-03", "Sữa & Chế phẩm lạnh", null, "v2.0", "ACTIVE", "Kiểm HSD còn lại tối thiểu 75%, bao bì không phồng/xì, nhiệt độ bảo quản 2-4°C.", now);

  const insertCrit = db.prepare(
    `INSERT INTO qc_criteria (id, standard_id, code, name, group_name, method, pass_threshold, is_critical, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const crits: Array<[string, string, string, string, string, string, string, number, number]> = [
    ["CRT-01", "STD-01", "1.1", "Nhiệt độ thùng xe & sản phẩm", "Nhiệt độ", "Nhiệt kế hồng ngoại", "10°C - 22°C", 1, 1],
    ["CRT-02", "STD-01", "2.1", "Độ tươi, màu sắc tự nhiên, không úa vàng", "Cảm quan", "Quan sát trực quan", "Tỷ lệ dập úa < 3%", 1, 2],
    ["CRT-03", "STD-01", "3.1", "Độ đồng đều kích thước & quy cách cắt gọt", "Quy cách", "Đo mẫu ngẫu nhiên", ">= 95% đạt chuẩn", 0, 3],
    ["CRT-04", "STD-01", "4.1", "Bao bì nguyên vẹn, tem nhãn VietGAP/PLU rõ", "Bao bì", "Kiểm tra nhãn & barcode", "100% quét được mã", 0, 4],
    ["CRT-05", "STD-01", "5.1", "Không sâu bệnh, không tạp chất đất cát", "An toàn", "Kiểm tra mẫu tách lớp", "0% sâu bệnh/dị vật", 1, 5],
    ["CRT-06", "STD-02", "1.1", "Nhiệt độ tâm khối thịt", "Nhiệt độ", "Nhiệt kế đầu dò", "0°C - 4°C", 1, 1],
    ["CRT-07", "STD-02", "2.1", "Màu sắc hồng tươi, bề mặt khô ráo không nhớt", "Cảm quan", "Quan sát & ấn thử độ đàn hồi", "Đàn hồi tốt, không mùi lạ", 1, 2],
    ["CRT-08", "STD-02", "3.1", "Giấy kiểm dịch thú y & Seal xe lạnh", "Hồ sơ", "Đối chiếu bản gốc & biển số", "Đủ giấy hợp lệ", 1, 3],
    ["CRT-09", "STD-02", "4.1", "Trọng lượng tịnh khay & bao bì hút chân không", "Trọng lượng", "Cân điện tử hiệu chuẩn", "Sai số <= ±1.5%", 0, 4],
    ["CRT-10", "STD-03", "1.1", "Nhiệt độ tâm sản phẩm đông lạnh", "Nhiệt độ", "Khoan đo tâm", "<= -15°C", 1, 1],
    ["CRT-11", "STD-03", "2.1", "Tỷ lệ mạ băng & không cháy lạnh", "Quy cách", "Rã đông mẫu cân lại", "Mạ băng <= 10%", 0, 2],
    ["CRT-12", "STD-03", "3.1", "Bao bì hút chân không & HSD rõ nét", "Bao bì", "Kiểm tra trực quan", "Không rách, HSD >= 70%", 1, 3],
    ["CRT-13", "STD-04", "1.1", "Nhiệt độ bảo quản sữa lạnh", "Nhiệt độ", "Nhiệt kế hồng ngoại", "2°C - 5°C", 1, 1],
    ["CRT-14", "STD-04", "2.1", "Hạn sử dụng còn lại", "Date/HSD", "Kiểm tra in date trên cổ chai", ">= 75% tổng HSD", 1, 2],
    ["CRT-15", "STD-04", "3.1", "Bao bì không móp méo, không rò rỉ", "Bao bì", "Bóp nhẹ kiểm tra nắp seal", "0% rò rỉ", 1, 3],
  ];
  for (const cr of crits) insertCrit.run(...cr);

  // 11. Sampling Rules & Defect Codes
  const insertSmpRule = db.prepare(
    `INSERT INTO sampling_rules (id, code, name, target_type, target_id, target_name, min_qty, max_qty, sample_qty, frequency, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertSmpRule.run("SR-01", "SMP-VEG-01", "Lấy mẫu rau củ lô nhỏ (1-100 kg)", "CATEGORY", "CAT-01-01", "Rau củ quả", 1, 100, 3, "EVERY_RECEIPT", "ACTIVE");
  insertSmpRule.run("SR-02", "SMP-VEG-02", "Lấy mẫu rau củ lô lớn (>100 kg)", "CATEGORY", "CAT-01-01", "Rau củ quả", 101, 5000, 8, "EVERY_RECEIPT", "ACTIVE");
  insertSmpRule.run("SR-03", "SMP-MEAT-01", "Lấy mẫu thịt mát mỗi lần nhập", "CATEGORY", "CAT-01-02-01", "Thịt heo / bò mát", 1, 1000, 5, "EVERY_RECEIPT", "ACTIVE");
  insertSmpRule.run("SR-04", "SMP-FRZ-01", "Lấy mẫu thủy sản đông lạnh", "CATEGORY", "CAT-02-01", "Hải sản đông lạnh IQF", 1, 2000, 4, "WEEKLY", "ACTIVE");
  insertSmpRule.run("SR-05", "SMP-DRY-01", "Lấy mẫu định kỳ hàng khô", "CATEGORY", "CAT-04", "Hàng khô & Gia vị", 1, 10000, 2, "MONTHLY", "ACTIVE");

  const insertDef = db.prepare(
    `INSERT INTO defect_codes (id, code, name, group_name, severity, default_action, status) VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const defs: Array<[string, string, string, string, string, string, string]> = [
    ["DEF-01", "ERR-TM01", "Nhiệt độ sản phẩm vượt ngưỡng cho phép", "Cảm quan", "CRITICAL", "RETURN", "ACTIVE"],
    ["DEF-02", "ERR-DT01", "Hàng cận date (< 70% HSD quy định)", "Date/HSD", "CRITICAL", "RETURN", "ACTIVE"],
    ["DEF-03", "ERR-CQ01", "Dập nát, héo úa hoặc thối hỏng > 5%", "Cảm quan", "MAJOR", "QUARANTINE", "ACTIVE"],
    ["DEF-04", "ERR-PK01", "Bao bì rách, hở chân không, phồng hộp", "Bao bì", "MAJOR", "RETURN", "ACTIVE"],
    ["DEF-05", "ERR-PK02", "Sai tem nhãn / Mờ barcode không quét được", "Bao bì", "MINOR", "REINSPECT", "ACTIVE"],
    ["DEF-06", "ERR-WT01", "Thiếu trọng lượng tịnh vượt sai số 2%", "Trọng lượng", "MAJOR", "QUARANTINE", "ACTIVE"],
    ["DEF-07", "ERR-QC01", "Sai kích cỡ / quy cách phân loại A-B", "Quy cách", "MINOR", "ACCEPT_NOTE", "ACTIVE"],
    ["DEF-08", "ERR-DOC1", "Thiếu giấy kiểm dịch hoặc chứng từ nguồn gốc", "Quy cách", "CRITICAL", "QUARANTINE", "ACTIVE"],
  ];
  for (const d of defs) insertDef.run(...d);

  // 12. Products
  const insertProd = db.prepare(
    `INSERT INTO products (id, plu, sku, barcode, name, category_id, category_path, uom, uom_conversion, default_supplier_id, default_supplier_name, qc_standard_id, qc_standard_code, shelf_life_days, temp_zone, unit_price, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const prods: Array<[string, string, string, string, string, string, string, string, string, string, string, string, string, number, string, number, string]> = [
    ["PRD-01", "PLU-1001", "SKU-VG-001", "8936010010011", "Cà chua Beef Đà Lạt Loại 1", "CAT-01-01-02", "Thực phẩm tươi sống / Rau củ quả / Củ quả Đà Lạt", "Kg", "1 Thùng = 15 Kg", "SUP-01", "HTX Nông Sản Đà Lạt GAP", "STD-01", "QC-STD-VEG", 7, "20°C", 32000, "ACTIVE"],
    ["PRD-02", "PLU-1002", "SKU-VG-002", "8936010010028", "Xà lách Romaine Thủy Canh (Gói 300g)", "CAT-01-01-01", "Thực phẩm tươi sống / Rau củ quả / Rau ăn lá", "Gói", "1 Rổ = 20 Gói", "SUP-06", "Nông Trại Xanh VinEco", "STD-01", "QC-STD-VEG", 5, "4°C", 24000, "ACTIVE"],
    ["PRD-03", "PLU-1003", "SKU-VG-003", "8936010010035", "Khoai tây Vàng Đà Lạt Size L", "CAT-01-01-02", "Thực phẩm tươi sống / Rau củ quả / Củ quả Đà Lạt", "Kg", "1 Bao = 25 Kg", "SUP-01", "HTX Nông Sản Đà Lạt GAP", "STD-01", "QC-STD-VEG", 21, "20°C", 26000, "ACTIVE"],
    ["PRD-04", "PLU-1004", "SKU-VG-004", "8936010010042", "Cải bó xôi Baby Đà Lạt (250g)", "CAT-01-01-01", "Thực phẩm tươi sống / Rau củ quả / Rau ăn lá", "Gói", "1 Rổ = 24 Gói", "SUP-01", "HTX Nông Sản Đà Lạt GAP", "STD-01", "QC-STD-VEG", 4, "4°C", 22000, "ACTIVE"],
    ["PRD-05", "PLU-1005", "SKU-VG-005", "8936010010059", "Ớt chuông Đỏ Đà Lạt", "CAT-01-01-02", "Thực phẩm tươi sống / Rau củ quả / Củ quả Đà Lạt", "Kg", "1 Thùng = 10 Kg", "SUP-01", "HTX Nông Sản Đà Lạt GAP", "STD-01", "QC-STD-VEG", 10, "20°C", 58000, "ACTIVE"],
    ["PRD-06", "PLU-2001", "SKU-MT-001", "8936020020014", "Thịt Ba Rọi Heo Mát MEATDeli (Khay 400g)", "CAT-01-02-01", "Thực phẩm tươi sống / Thịt & Thủy sản / Thịt mát", "Khay", "1 Rổ = 15 Khay", "SUP-02", "Công ty CP MEATDeli Việt Nam", "STD-02", "QC-STD-MEAT", 5, "4°C", 74000, "ACTIVE"],
    ["PRD-07", "PLU-2002", "SKU-MT-002", "8936020020021", "Thịt Nạc Dăm Heo Mát (Khay 500g)", "CAT-01-02-01", "Thực phẩm tươi sống / Thịt & Thủy sản / Thịt mát", "Khay", "1 Rổ = 12 Khay", "SUP-02", "Công ty CP MEATDeli Việt Nam", "STD-02", "QC-STD-MEAT", 5, "4°C", 82000, "ACTIVE"],
    ["PRD-08", "PLU-2003", "SKU-MT-003", "8936020020038", "Thăn Nội Bò Úc Mát (Khay 300g)", "CAT-01-02-01", "Thực phẩm tươi sống / Thịt & Thủy sản / Thịt mát", "Khay", "1 Thùng = 10 Khay", "SUP-02", "Công ty CP MEATDeli Việt Nam", "STD-02", "QC-STD-MEAT", 7, "4°C", 165000, "ACTIVE"],
    ["PRD-09", "PLU-2004", "SKU-FS-001", "8936020020045", "Cá Hồi Na Uy Fillet Tươi (Khay 300g)", "CAT-01-02-02", "Thực phẩm tươi sống / Thịt & Thủy sản / Cá tươi", "Khay", "1 Thùng = 12 Khay", "SUP-03", "Thủy Hải Sản Biển Đông", "STD-02", "QC-STD-MEAT", 4, "4°C", 198000, "ACTIVE"],
    ["PRD-10", "PLU-3001", "SKU-FZ-001", "8936030030017", "Tôm Sú Đông Lạnh IQF Size 20 (Hộp 500g)", "CAT-02-01", "Thực phẩm đông lạnh / Hải sản đông lạnh IQF", "Hộp", "1 Thùng = 20 Hộp", "SUP-03", "Thủy Hải Sản Biển Đông", "STD-03", "QC-STD-FRZ", 365, "Frozen -18°C", 145000, "ACTIVE"],
    ["PRD-11", "PLU-3002", "SKU-FZ-002", "8936030030024", "Mực Ống Làm Sạch Đông Lạnh (Gói 500g)", "CAT-02-01", "Thực phẩm đông lạnh / Hải sản đông lạnh IQF", "Gói", "1 Thùng = 20 Gói", "SUP-03", "Thủy Hải Sản Biển Đông", "STD-03", "QC-STD-FRZ", 365, "Frozen -18°C", 118000, "ACTIVE"],
    ["PRD-12", "PLU-4001", "SKU-DR-001", "8936040040010", "Sữa Tươi Thanh Trùng Nguyên Chất (Chai 900ml)", "CAT-03", "Sữa & Chế phẩm lạnh", "Chai", "1 Két = 12 Chai", "SUP-04", "Công ty Sữa Tươi Thảo Nguyên", "STD-04", "QC-STD-DAIRY", 10, "4°C", 42000, "ACTIVE"],
    ["PRD-13", "PLU-4002", "SKU-DR-002", "8936040040027", "Sữa Chua Uống Men Sống Lốc 4x100ml", "CAT-03", "Sữa & Chế phẩm lạnh", "Lốc", "1 Thùng = 12 Lốc", "SUP-04", "Công ty Sữa Tươi Thảo Nguyên", "STD-04", "QC-STD-DAIRY", 21, "4°C", 28000, "ACTIVE"],
    ["PRD-14", "PLU-5001", "SKU-AM-001", "8936050050013", "Gạo ST25 Thượng Hạng Túi 5Kg", "CAT-04", "Hàng khô & Gia vị", "Túi", "1 Bao = 4 Túi", "SUP-05", "Thực Phẩm Khô An Phú", "STD-01", "QC-STD-VEG", 180, "Ambient", 185000, "ACTIVE"],
    ["PRD-15", "PLU-5002", "SKU-AM-002", "8936050050020", "Dầu Ăn Thực Vật Cao Cấp Chai 1L", "CAT-04", "Hàng khô & Gia vị", "Chai", "1 Thùng = 12 Chai", "SUP-05", "Thực Phẩm Khô An Phú", "STD-01", "QC-STD-VEG", 540, "Ambient", 54000, "ACTIVE"],
    ["PRD-16", "PLU-1006", "SKU-VG-006", "8936010010066", "Bơ Sáp 034 Lâm Đồng", "CAT-01-01-02", "Thực phẩm tươi sống / Rau củ quả / Củ quả Đà Lạt", "Kg", "1 Thùng = 12 Kg", "SUP-01", "HTX Nông Sản Đà Lạt GAP", "STD-01", "QC-STD-VEG", 6, "20°C", 65000, "LOCKED"],
    ["PRD-17", "180046", "SKU-ST-180046", "8938501800461", "Đậu phộng 90g", "CAT-05", "Hàng khô & Gia vị / Staples", "THÙNG50", "1 Thùng = 50 Gói", "SUP-07", "CÔNG TY TNHH NEOFOOD", "STD-01", "QC-STD-VEG", 180, "Ambient", 450000, "ACTIVE"],
    ["PRD-18", "180047", "SKU-ST-180047", "8938501800478", "Nấm mèo khô 30g", "CAT-05", "Hàng khô & Gia vị / Staples", "THÙNG50", "1 Thùng = 50 Gói", "SUP-07", "CÔNG TY TNHH NEOFOOD", "STD-01", "QC-STD-VEG", 365, "Ambient", 520000, "ACTIVE"],
    ["PRD-19", "200044", "SKU-ND-200044", "8938502000440", "Nui ống dài Chefun 180g", "CAT-06", "Hàng khô & Gia vị / Noodles and Pasta", "THÙNG32", "1 Thùng = 32 Gói", "SUP-08", "CÔNG TY TNHH CHẾ BIẾN THỰC PHẨM MEKONG", "STD-01", "QC-STD-VEG", 365, "Ambient", 384000, "ACTIVE"],
    ["PRD-20", "120058", "SKU-FZ-120058", "8938501200584", "Há cảo thịt 350g", "CAT-02", "Thực phẩm đông lạnh", "THUNG20", "1 Thùng = 20 Gói", "SUP-09", "CÔNG TY CỔ PHẦN FAMILY MEALS", "STD-03", "QC-STD-FRZ", 365, "Frozen -18°C", 680000, "ACTIVE"],
    ["PRD-21", "120071", "SKU-FZ-120071", "8938501200713", "Há cảo tôm thịt 350g", "CAT-02", "Thực phẩm đông lạnh", "THUNG20", "1 Thùng = 20 Gói", "SUP-09", "CÔNG TY CỔ PHẦN FAMILY MEALS", "STD-03", "QC-STD-FRZ", 365, "Frozen -18°C", 760000, "ACTIVE"],
    ["PRD-22", "130003", "SKU-CH-130003", "8938501300039", "Xúc xích Đức Bevin 500g", "CAT-10", "Thực phẩm tươi sống / Chilled", "THUNG30", "1 Thùng = 30 Gói", "SUP-10", "CÔNG TY TNHH SẢN XUẤT VÀ THƯƠNG MẠI THỰC PHẨM BEVIN", "STD-02", "QC-STD-MEAT", 45, "4°C", 1350000, "ACTIVE"],
    ["PRD-23", "130055", "SKU-CH-130055", "8938501300558", "Cá viên Qmeal 200g", "CAT-10", "Thực phẩm tươi sống / Chilled", "RO50", "1 Rổ = 50 Gói", "SUP-10", "CÔNG TY TNHH SẢN XUẤT VÀ THƯƠNG MẠI THỰC PHẨM BEVIN", "STD-02", "QC-STD-MEAT", 30, "4°C", 950000, "ACTIVE"],
    ["PRD-24", "140001", "SKU-SN-140001", "8936036720015", "OSTAR snack khoai tây vị tảo biển 31g", "CAT-09", "Hàng khô & Gia vị / Salted snacks", "LỐC100", "1 Lốc = 100 Gói", "SUP-11", "CÔNG TY TNHH THỰC PHẨM ORION VINA", "STD-01", "QC-STD-VEG", 180, "Ambient", 620000, "ACTIVE"],
    ["PRD-25", "140004", "SKU-SN-140004", "8936036720046", "SWING Snack vị Bít tết NewYork 31gr", "CAT-09", "Hàng khô & Gia vị / Salted snacks", "LỐC100", "1 Lốc = 100 Gói", "SUP-11", "CÔNG TY TNHH THỰC PHẨM ORION VINA", "STD-01", "QC-STD-VEG", 180, "Ambient", 620000, "ACTIVE"],
    ["PRD-26", "200010", "SKU-ND-200010", "8934563138165", "Mì Hảo Hảo tôm chua cay gói 75g", "CAT-06", "Hàng khô & Gia vị / Noodles and Pasta", "THUNG30", "1 Thùng = 30 Gói", "SUP-12", "CÔNG TY TNHH KIN WIN", "STD-01", "QC-STD-VEG", 180, "Ambient", 115000, "ACTIVE"],
    ["PRD-27", "200015", "SKU-ND-200015", "8934563200152", "Mì Siukay hải sản 128g", "CAT-06", "Hàng khô & Gia vị / Noodles and Pasta", "THUNG24", "1 Thùng = 24 Gói", "SUP-12", "CÔNG TY TNHH KIN WIN", "STD-01", "QC-STD-VEG", 180, "Ambient", 264000, "ACTIVE"],
    ["PRD-28", "320004", "SKU-BV-320004", "8850228000049", "Nước tăng lực Redbull lon 250ml", "CAT-08", "Hàng khô & Gia vị / Non-Alcoholic Beverages", "THUNG24", "1 Thùng = 24 Lon", "SUP-13", "CTY TNHH HOÀNG KIM GIA BẢO", "STD-04", "QC-STD-DAIRY", 365, "Ambient", 252000, "ACTIVE"],
  ];
  for (const p of prods) insertProd.run(...p, now);

  // 13. Purchase Orders & Lines (Unified WH1 / WH2)
  const insertPo = db.prepare(
    `INSERT INTO purchase_orders (id, po_number, warehouse_id, warehouse_name, supplier_id, supplier_name, order_date, expected_date, status, total_lines, total_ordered_qty, total_confirmed_qty, total_received_qty, total_qc_passed_qty, total_amount, created_by, approved_by, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertPoLine = db.prepare(
    `INSERT INTO purchase_order_lines (id, po_id, line_no, product_id, plu, product_name, uom, unit_price, ordered_qty, confirmed_qty, received_qty, qc_accepted_qty, qc_rejected_qty, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const pos: Array<[string, string, string, string, string, string, string, string, string, number, number, number, number, number, number, string, string | null, string]> = [
    ["PO-01", "PO-2026-0001", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "SUP-01", "HTX Nông Sản Đà Lạt GAP", "2026-12-01", "2026-12-02", "COMPLETED", 2, 500, 500, 500, 480, 14900000, "Phạm Thị Lan", "Nguyễn Minh Tuấn", "Đơn rau củ sáng T3"],
    ["PO-02", "PO-2026-0002", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "SUP-02", "Công ty CP MEATDeli Việt Nam", "2026-12-01", "2026-12-02", "PARTIALLY_RECEIVED", 2, 400, 400, 380, 350, 30800000, "Phạm Thị Lan", "Nguyễn Minh Tuấn", "Hàng thịt mát giao cổng 1"],
    ["PO-03", "PO-2026-0003", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "SUP-03", "Thủy Hải Sản Biển Đông", "2026-12-01", "2026-12-02", "IN_TRANSIT", 2, 300, 280, 0, 0, 44400000, "Phạm Thị Lan", "Nguyễn Minh Tuấn", "Xe lạnh -18°C đang di chuyển"],
    ["PO-04", "PO-2026-0004", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "SUP-04", "Công ty Sữa Tươi Thảo Nguyên", "2026-12-02", "2026-12-03", "SUPPLIER_CONFIRMED", 2, 450, 450, 0, 0, 16800000, "Phạm Thị Lan", "Nguyễn Minh Tuấn", "Sữa thanh trùng HSD mới"],
    ["PO-05", "PO-2026-0005", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "SUP-06", "Nông Trại Xanh VinEco", "2026-12-02", "2026-12-03", "SENT_TO_SUPPLIER", 1, 240, 0, 0, 0, 5760000, "Phạm Thị Lan", "Nguyễn Minh Tuấn", "Chờ NCC xác nhận số lượng"],
    ["PO-06", "PO-2026-0006", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "SUP-05", "Thực Phẩm Khô An Phú", "2026-12-02", "2026-12-04", "PENDING_APPROVAL", 2, 350, 0, 0, 0, 46300000, "Phạm Thị Lan", null, "Đơn hàng khô tuần 49"],
    ["PO-07", "PO-2026-0007", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "SUP-01", "HTX Nông Sản Đà Lạt GAP", "2026-12-02", "2026-12-04", "DRAFT", 1, 200, 0, 0, 0, 11600000, "Phạm Thị Lan", null, "Nháp đặt bổ sung ớt chuông"],
    ["PO-08", "PO-2026-0008", "WH2", "WH2 — MAXIDI Ware House 2 (TP.HCM)", "SUP-01", "HTX Nông Sản Đà Lạt GAP", "2026-12-01", "2026-12-02", "PARTIALLY_RECEIVED", 2, 600, 580, 580, 0, 17700000, "Phạm Thị Lan", "Trần Thị Thu Hà", "Đơn kho HCM đang chờ QC"],
    ["PO-09", "PO-2026-0009", "WH2", "WH2 — MAXIDI Ware House 2 (TP.HCM)", "SUP-03", "Thủy Hải Sản Biển Đông", "2026-12-02", "2026-12-03", "APPROVED", 1, 150, 0, 0, 0, 29700000, "Phạm Thị Lan", "Trần Thị Thu Hà", "Sẵn sàng gửi NCC"],
    ["PO-10", "PO-2026-0010", "WH2", "WH2 — MAXIDI Ware House 2 (TP.HCM)", "SUP-02", "Công ty CP MEATDeli Việt Nam", "2026-11-30", "2026-12-01", "COMPLETED", 1, 250, 250, 250, 250, 18500000, "Phạm Thị Lan", "Trần Thị Thu Hà", "Hoàn tất 100%"],
    ["PO-11", "HO-PO00099670", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "SUP-07", "CÔNG TY TNHH NEOFOOD", "2026-12-02", "2026-12-03", "SENT_TO_SUPPLIER", 2, 85, 0, 0, 0, 42450000, "Phạm Thị Lan", "Nguyễn Minh Tuấn", "Đơn nhập đồ khô ĐN 03.12.26"],
    ["PO-12", "HO-PO00099679", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "SUP-08", "CÔNG TY TNHH CHẾ BIẾN THỰC PHẨM MEKONG", "2026-12-02", "2026-12-03", "SUPPLIER_CONFIRMED", 1, 40, 40, 0, 0, 15360000, "Phạm Thị Lan", "Nguyễn Minh Tuấn", "Nui ống dài Chefun ĐN 03.12.26"],
    ["PO-13", "HO-PO00100789", "WH2", "WH2 — MAXIDI Ware House 2 (TP.HCM)", "SUP-09", "CÔNG TY CỔ PHẦN FAMILY MEALS", "2026-12-02", "2026-12-03", "IN_TRANSIT", 2, 110, 110, 0, 0, 80400000, "Phạm Thị Lan", "Trần Thị Thu Hà", "Há cảo đông lạnh ĐN 03.12.26"],
    ["PO-14", "HO-PO00101202", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "SUP-10", "CÔNG TY TNHH SẢN XUẤT VÀ THƯƠNG MẠI THỰC PHẨM BEVIN", "2026-12-02", "2026-12-03", "COMPLETED", 2, 240, 240, 240, 240, 252000000, "Phạm Thị Lan", "Nguyễn Minh Tuấn", "Xúc xích & Cá viên ĐN 03.12.26"],
    ["PO-15", "HO-PO00101408", "WH2", "WH2 — MAXIDI Ware House 2 (TP.HCM)", "SUP-12", "CÔNG TY TNHH KIN WIN", "2026-12-02", "2026-12-03", "APPROVED", 2, 749, 0, 0, 0, 109528000, "Phạm Thị Lan", "Trần Thị Thu Hà", "Mì ăn liền ĐN 03.12.26"],
    ["PO-16", "HO-PO00101426", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "SUP-13", "CTY TNHH HOÀNG KIM GIA BẢO", "2026-12-03", "2026-12-03", "PENDING_APPROVAL", 1, 494, 0, 0, 0, 124488000, "Phạm Thị Lan", null, "Redbull 250ml ĐN 03.12.26"],
  ];
  for (const p of pos) insertPo.run(...p, now);

  const poLines: Array<[string, string, number, string, string, string, string, number, number, number, number, number, number, string]> = [
    ["POL-01", "PO-01", 1, "PRD-01", "PLU-1001", "Cà chua Beef Đà Lạt Loại 1", "Kg", 32000, 300, 300, 300, 280, 20, "20kg dập nhẹ trả NCC"],
    ["POL-02", "PO-01", 2, "PRD-03", "PLU-1003", "Khoai tây Vàng Đà Lạt Size L", "Kg", 26000, 200, 200, 200, 200, 0, ""],
    ["POL-03", "PO-02", 1, "PRD-06", "PLU-2001", "Thịt Ba Rọi Heo Mát MEATDeli (Khay 400g)", "Khay", 74000, 250, 250, 230, 230, 0, "NCC giao thiếu 20 khay"],
    ["POL-04", "PO-02", 2, "PRD-07", "PLU-2002", "Thịt Nạc Dăm Heo Mát (Khay 500g)", "Khay", 82000, 150, 150, 150, 120, 30, "30 khay quarantine chờ đánh giá lại"],
    ["POL-05", "PO-03", 1, "PRD-09", "PLU-2004", "Cá Hồi Na Uy Fillet Tươi (Khay 300g)", "Khay", 198000, 100, 90, 0, 0, 0, "NCC xác nhận 90 khay"],
    ["POL-06", "PO-03", 2, "PRD-10", "PLU-3001", "Tôm Sú Đông Lạnh IQF Size 20 (Hộp 500g)", "Hộp", 145000, 200, 190, 0, 0, 0, ""],
    ["POL-07", "PO-04", 1, "PRD-12", "PLU-4001", "Sữa Tươi Thanh Trùng Nguyên Chất (Chai 900ml)", "Chai", 42000, 300, 300, 0, 0, 0, ""],
    ["POL-08", "PO-04", 2, "PRD-13", "PLU-4002", "Sữa Chua Uống Men Sống Lốc 4x100ml", "Lốc", 28000, 150, 150, 0, 0, 0, ""],
    ["POL-09", "PO-05", 1, "PRD-02", "PLU-1002", "Xà lách Romaine Thủy Canh (Gói 300g)", "Gói", 24000, 240, 0, 0, 0, 0, ""],
    ["POL-10", "PO-06", 1, "PRD-14", "PLU-5001", "Gạo ST25 Thượng Hạng Túi 5Kg", "Túi", 185000, 200, 0, 0, 0, 0, ""],
    ["POL-11", "PO-06", 2, "PRD-15", "PLU-5002", "Dầu Ăn Thực Vật Cao Cấp Chai 1L", "Chai", 54000, 150, 0, 0, 0, 0, ""],
    ["POL-12", "PO-07", 1, "PRD-05", "PLU-1005", "Ớt chuông Đỏ Đà Lạt", "Kg", 58000, 200, 0, 0, 0, 0, ""],
    ["POL-13", "PO-08", 1, "PRD-01", "PLU-1001", "Cà chua Beef Đà Lạt Loại 1", "Kg", 32000, 350, 330, 330, 0, 0, "Đang chờ QC tại WH2"],
    ["POL-14", "PO-08", 2, "PRD-03", "PLU-1003", "Khoai tây Vàng Đà Lạt Size L", "Kg", 26000, 250, 250, 250, 0, 0, "Đang chờ QC tại WH2"],
    ["POL-15", "PO-09", 1, "PRD-09", "PLU-2004", "Cá Hồi Na Uy Fillet Tươi (Khay 300g)", "Khay", 198000, 150, 0, 0, 0, 0, ""],
    ["POL-16", "PO-10", 1, "PRD-06", "PLU-2001", "Thịt Ba Rọi Heo Mát MEATDeli (Khay 400g)", "Khay", 74000, 250, 250, 250, 250, 0, ""],
    ["POL-17", "PO-11", 1, "PRD-17", "180046", "Đậu phộng 90g", "THÙNG50", 450000, 25, 0, 0, 0, 0, "lineid 310735"],
    ["POL-18", "PO-11", 2, "PRD-18", "180047", "Nấm mèo khô 30g", "THÙNG50", 520000, 60, 0, 0, 0, 0, "lineid 310736"],
    ["POL-19", "PO-12", 1, "PRD-19", "200044", "Nui ống dài Chefun 180g", "THÙNG32", 384000, 40, 40, 0, 0, 0, "lineid 310764"],
    ["POL-20", "PO-13", 1, "PRD-20", "120058", "Há cảo thịt 350g", "THUNG20", 680000, 40, 40, 0, 0, 0, "lineid 314340"],
    ["POL-21", "PO-13", 2, "PRD-21", "120071", "Há cảo tôm thịt 350g", "THUNG20", 760000, 70, 70, 0, 0, 0, "lineid 314341"],
    ["POL-22", "PO-14", 1, "PRD-22", "130003", "Xúc xích Đức Bevin 500g", "THUNG30", 1350000, 60, 60, 60, 60, 0, "lineid 315562"],
    ["POL-23", "PO-14", 2, "PRD-23", "130055", "Cá viên Qmeal 200g", "RO50", 950000, 180, 180, 180, 180, 0, "lineid 315564"],
    ["POL-24", "PO-15", 1, "PRD-26", "200010", "Mì Hảo Hảo tôm chua cay gói 75g", "THUNG30", 115000, 592, 0, 0, 0, 0, "lineid 316300"],
    ["POL-25", "PO-15", 2, "PRD-27", "200015", "Mì Siukay hải sản 128g", "THUNG24", 264000, 157, 0, 0, 0, 0, "lineid 316303"],
    ["POL-26", "PO-16", 1, "PRD-28", "320004", "Nước tăng lực Redbull lon 250ml", "THUNG24", 252000, 494, 0, 0, 0, 0, "lineid 316396+316397"],
  ];
  for (const pl of poLines) insertPoLine.run(...pl);

  // 14. Order Schedules
  const insertSched = db.prepare(
    `INSERT INTO order_schedules (id, schedule_code, warehouse_id, warehouse_name, supplier_id, supplier_name, order_day, cutoff_time, expected_delivery_day, category_scope, prep_status, linked_po_number, owner_name)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertSched.run("SCH-01", "LICH-T2-DLG", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "SUP-01", "HTX Nông Sản Đà Lạt GAP", "Thứ 2, 4, 6", "15:00", "Sáng hôm sau (05:30)", "Rau củ quả Đà Lạt", "DA_TAO_PO", "PO-2026-0001", "Phạm Thị Lan");
  insertSched.run("SCH-02", "LICH-HANGNGAY-MTD", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "SUP-02", "Công ty CP MEATDeli Việt Nam", "Hằng ngày", "16:30", "04:30 sáng hôm sau", "Thịt heo / bò mát", "DA_TAO_PO", "PO-2026-0002", "Phạm Thị Lan");
  insertSched.run("SCH-03", "LICH-T3-VNM", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "SUP-04", "Công ty Sữa Tươi Thảo Nguyên", "Thứ 3, Thứ 6", "14:00", "06:00 sáng hôm sau", "Sữa & Chế phẩm lạnh", "DA_GUI_NCC", "PO-2026-0004", "Phạm Thị Lan");
  insertSched.run("SCH-04", "LICH-T4-ANPHU", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "SUP-05", "Thực Phẩm Khô An Phú", "Thứ 4", "17:00", "Sau 2 ngày", "Hàng khô & Gia vị", "CHO_DUYET", "PO-2026-0006", "Phạm Thị Lan");
  insertSched.run("SCH-05", "LICH-HCM-DLG", "WH2", "WH2 — MAXIDI Ware House 2 (TP.HCM)", "SUP-01", "HTX Nông Sản Đà Lạt GAP", "Hằng ngày", "15:30", "05:00 sáng hôm sau", "Rau củ quả", "CHUA_TAO", null, "Phạm Thị Lan");

  // 15. Supplier ASNs
  const insertAsn = db.prepare(
    `INSERT INTO supplier_asns (id, asn_number, po_id, po_number, supplier_id, supplier_name, warehouse_id, eta, vehicle_plate, driver_name, driver_phone, status, preliminary_qc_note, preliminary_qc_date_ok, preliminary_qc_pack_ok, reject_reason, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertAsn.run("ASN-01", "ASN-2026-001", "PO-01", "PO-2026-0001", "SUP-01", "HTX Nông Sản Đà Lạt GAP", "WH1", "2026-12-02 05:30", "49C-182.90", "Nguyễn Văn Sơn", "0977 123 888", "ARRIVED", "Xe lạnh 14°C, đã kiểm độ tươi tại vườn, 100% thùng dán mã PLU", 1, 1, null, now);
  insertAsn.run("ASN-02", "ASN-2026-002", "PO-02", "PO-2026-0002", "SUP-02", "Công ty CP MEATDeli Việt Nam", "WH1", "2026-12-02 04:45", "29H-554.12", "Trần Đức Thắng", "0966 888 123", "ARRIVED", "Nhiệt độ xe 2.4°C, thiếu 20 khay ba rọi do ca cắt tối", 1, 1, null, now);
  insertAsn.run("ASN-03", "ASN-2026-003", "PO-03", "PO-2026-0003", "SUP-03", "Thủy Hải Sản Biển Đông", "WH1", "2026-12-02 10:30", "51D-772.18", "Lê Văn Phong", "0908 777 999", "PARTIAL", "Xe -18.5°C, cá hồi đủ 90/100 khay, tôm sú đủ 190/200 hộp", 1, 1, null, now);
  insertAsn.run("ASN-04", "ASN-2026-004", "PO-04", "PO-2026-0004", "SUP-04", "Công ty Sữa Tươi Thảo Nguyên", "WH1", "2026-12-03 06:00", "29C-991.04", "Hoàng Văn Minh", "0914 333 777", "CONFIRMED", "Lô sản xuất 02/12/2026, HSD 12/12/2026, đủ 100%", 1, 1, null, now);

  // 16. Delivery Appointments
  const insertAppt = db.prepare(
    `INSERT INTO delivery_appointments (id, appointment_code, po_id, po_number, warehouse_id, warehouse_name, supplier_name, dock_gate, scheduled_at, status, vehicle_plate, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertAppt.run("APT-01", "DOCK-2612-01", "PO-01", "PO-2026-0001", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "HTX Nông Sản Đà Lạt GAP", "Cổng 01 (Lạnh/Mát)", "2026-12-02 05:30", "COMPLETED", "49C-182.90", "Đã hoàn tất xuống hàng");
  insertAppt.run("APT-02", "DOCK-2612-02", "PO-02", "PO-2026-0002", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "Công ty CP MEATDeli Việt Nam", "Cổng 02 (Thịt Mát)", "2026-12-02 04:45", "RECEIVING", "29H-554.12", "Đang kiểm đếm và lấy mẫu");
  insertAppt.run("APT-03", "DOCK-2612-03", "PO-03", "PO-2026-0003", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "Thủy Hải Sản Biển Đông", "Cổng 03 (Đông lạnh)", "2026-12-02 10:30", "LATE", "51D-772.18", "Trễ 25 phút do kẹt cầu Thanh Trì");
  insertAppt.run("APT-04", "DOCK-2612-04", "PO-04", "PO-2026-0004", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "Công ty Sữa Tươi Thảo Nguyên", "Cổng 01 (Lạnh/Mát)", "2026-12-03 06:00", "WAITING", "29C-991.04", "Dự kiến giao sáng mai");
  insertAppt.run("APT-05", "DOCK-2612-05", "PO-08", "PO-2026-0008", "WH2", "WH2 — MAXIDI Ware House 2 (TP.HCM)", "HTX Nông Sản Đà Lạt GAP", "Cổng 01 HCM", "2026-12-02 05:15", "COMPLETED", "51C-442.19", "Đã nhận đủ theo ASN");

  // 17. Goods Receipts, Lines, Lots, Samples
  const insertRcv = db.prepare(
    `INSERT INTO goods_receipts (id, receipt_number, po_id, po_number, warehouse_id, warehouse_name, supplier_id, supplier_name, received_by, received_at, preliminary_result, status, discrepancy_flag, discrepancy_note, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertRcv.run("RCV-01", "RCV-2026-0001", "PO-01", "PO-2026-0001", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "SUP-01", "HTX Nông Sản Đà Lạt GAP", "Đặng Văn Nam", "2026-12-02 06:05", "TEMP_PASS", "COMPLETED", 0, "", "Nhận đủ số lượng theo PO, 20kg cà chua dập nhẹ chuyển QA kiểm");
  insertRcv.run("RCV-02", "RCV-2026-0002", "PO-02", "PO-2026-0002", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "SUP-02", "Công ty CP MEATDeli Việt Nam", "Đặng Văn Nam", "2026-12-02 05:10", "SEND_QC", "PARTIAL_QC", 1, "Thiếu 20 khay Ba rọi so với PO (230/250)", "Đã báo Purchasing & NCC");
  insertRcv.run("RCV-03", "RCV-2026-0003", "PO-08", "PO-2026-0008", "WH2", "WH2 — MAXIDI Ware House 2 (TP.HCM)", "SUP-01", "HTX Nông Sản Đà Lạt GAP", "Trần Thị Thu Hà", "2026-12-02 05:45", "SEND_QC", "PENDING_QC", 1, "Cà chua xác nhận thiếu 20kg từ NCC", "Chờ QA HCM kiểm định");
  insertRcv.run("RCV-04", "RCV-2026-0004", "PO-10", "PO-2026-0010", "WH2", "WH2 — MAXIDI Ware House 2 (TP.HCM)", "SUP-02", "Công ty CP MEATDeli Việt Nam", "Trần Thị Thu Hà", "2026-12-01 05:30", "TEMP_PASS", "COMPLETED", 0, "", "Hoàn tất putaway");
  insertRcv.run("RCV-05", "RCV-2026-0005", "PO-14", "HO-PO00101202", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "SUP-10", "CÔNG TY TNHH SẢN XUẤT VÀ THƯƠNG MẠI THỰC PHẨM BEVIN", "Đặng Văn Nam", "2026-12-02 06:20", "TEMP_PASS", "COMPLETED", 0, "", "Nhận đủ theo đơn HO-PO00101202 (Xúc xích & Cá viên)");

  const insertRcvLine = db.prepare(
    `INSERT INTO goods_receipt_lines (id, receipt_id, po_line_id, product_id, plu, product_name, uom, expected_qty, received_qty, sample_qty, lot_code, mfg_date, exp_date, temp_reading, variance_qty)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertRcvLine.run("RCVL-01", "RCV-01", "POL-01", "PRD-01", "PLU-1001", "Cà chua Beef Đà Lạt Loại 1", "Kg", 300, 300, 8, "LOT-2612-001", "2026-12-01", "2026-12-08", "16.5°C", 0);
  insertRcvLine.run("RCVL-02", "RCV-01", "POL-02", "PRD-03", "PLU-1003", "Khoai tây Vàng Đà Lạt Size L", "Kg", 200, 200, 5, "LOT-2612-002", "2026-11-28", "2026-12-20", "18.0°C", 0);
  insertRcvLine.run("RCVL-03", "RCV-02", "POL-03", "PRD-06", "PLU-2001", "Thịt Ba Rọi Heo Mát MEATDeli (Khay 400g)", "Khay", 250, 230, 5, "LOT-2612-003", "2026-12-02", "2026-12-07", "2.6°C", -20);
  insertRcvLine.run("RCVL-04", "RCV-02", "POL-04", "PRD-07", "PLU-2002", "Thịt Nạc Dăm Heo Mát (Khay 500g)", "Khay", 150, 150, 5, "LOT-2612-004", "2026-12-02", "2026-12-07", "3.8°C", 0);
  insertRcvLine.run("RCVL-05", "RCV-03", "POL-13", "PRD-01", "PLU-1001", "Cà chua Beef Đà Lạt Loại 1", "Kg", 350, 330, 8, "LOT-2612-005", "2026-12-01", "2026-12-08", "17.2°C", -20);
  insertRcvLine.run("RCVL-06", "RCV-03", "POL-14", "PRD-03", "PLU-1003", "Khoai tây Vàng Đà Lạt Size L", "Kg", 250, 250, 5, "LOT-2612-006", "2026-11-29", "2026-12-21", "19.0°C", 0);
  insertRcvLine.run("RCVL-07", "RCV-04", "POL-16", "PRD-06", "PLU-2001", "Thịt Ba Rọi Heo Mát MEATDeli (Khay 400g)", "Khay", 250, 250, 5, "LOT-2612-007", "2026-12-01", "2026-12-06", "2.3°C", 0);
  insertRcvLine.run("RCVL-08", "RCV-05", "POL-22", "PRD-22", "130003", "Xúc xích Đức Bevin 500g", "THUNG30", 60, 60, 3, "LOT-2612-008", "2026-11-30", "2027-01-14", "3.1°C", 0);
  insertRcvLine.run("RCVL-09", "RCV-05", "POL-23", "PRD-23", "130055", "Cá viên Qmeal 200g", "RO50", 180, 180, 5, "LOT-2612-009", "2026-11-30", "2026-12-30", "3.4°C", 0);

  const insertLot = db.prepare(
    `INSERT INTO lots (id, lot_code, product_id, plu, product_name, warehouse_id, warehouse_name, supplier_id, supplier_name, po_number, receipt_number, mfg_date, exp_date, initial_qty, qc_status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertLot.run("LOT-01", "LOT-2612-001", "PRD-01", "PLU-1001", "Cà chua Beef Đà Lạt Loại 1", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "SUP-01", "HTX Nông Sản Đà Lạt GAP", "PO-2026-0001", "RCV-2026-0001", "2026-12-01", "2026-12-08", 300, "PARTIAL_PASS", now);
  insertLot.run("LOT-02", "LOT-2612-002", "PRD-03", "PLU-1003", "Khoai tây Vàng Đà Lạt Size L", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "SUP-01", "HTX Nông Sản Đà Lạt GAP", "PO-2026-0001", "RCV-2026-0001", "2026-11-28", "2026-12-20", 200, "PASSED", now);
  insertLot.run("LOT-03", "LOT-2612-003", "PRD-06", "PLU-2001", "Thịt Ba Rọi Heo Mát MEATDeli (Khay 400g)", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "SUP-02", "Công ty CP MEATDeli Việt Nam", "PO-2026-0002", "RCV-2026-0002", "2026-12-02", "2026-12-07", 230, "PASSED", now);
  insertLot.run("LOT-04", "LOT-2612-004", "PRD-07", "PLU-2002", "Thịt Nạc Dăm Heo Mát (Khay 500g)", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "SUP-02", "Công ty CP MEATDeli Việt Nam", "PO-2026-0002", "RCV-2026-0002", "2026-12-02", "2026-12-07", 150, "PENDING_QC", now);
  insertLot.run("LOT-05", "LOT-2612-005", "PRD-01", "PLU-1001", "Cà chua Beef Đà Lạt Loại 1", "WH2", "WH2 — MAXIDI Ware House 2 (TP.HCM)", "SUP-01", "HTX Nông Sản Đà Lạt GAP", "PO-2026-0008", "RCV-2026-0003", "2026-12-01", "2026-12-08", 330, "PENDING_QC", now);
  insertLot.run("LOT-06", "LOT-2612-006", "PRD-03", "PLU-1003", "Khoai tây Vàng Đà Lạt Size L", "WH2", "WH2 — MAXIDI Ware House 2 (TP.HCM)", "SUP-01", "HTX Nông Sản Đà Lạt GAP", "PO-2026-0008", "RCV-2026-0003", "2026-11-29", "2026-12-21", 250, "PENDING_QC", now);
  insertLot.run("LOT-07", "LOT-2612-007", "PRD-06", "PLU-2001", "Thịt Ba Rọi Heo Mát MEATDeli (Khay 400g)", "WH2", "WH2 — MAXIDI Ware House 2 (TP.HCM)", "SUP-02", "Công ty CP MEATDeli Việt Nam", "PO-2026-0010", "RCV-2026-0004", "2026-12-01", "2026-12-06", 250, "PASSED", now);
  insertLot.run("LOT-08", "LOT-2612-008", "PRD-22", "130003", "Xúc xích Đức Bevin 500g", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "SUP-10", "CÔNG TY TNHH SẢN XUẤT VÀ THƯƠNG MẠI THỰC PHẨM BEVIN", "HO-PO00101202", "RCV-2026-0005", "2026-11-30", "2027-01-14", 60, "PASSED", now);
  insertLot.run("LOT-09", "LOT-2612-009", "PRD-23", "130055", "Cá viên Qmeal 200g", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "SUP-10", "CÔNG TY TNHH SẢN XUẤT VÀ THƯƠNG MẠI THỰC PHẨM BEVIN", "HO-PO00101202", "RCV-2026-0005", "2026-11-30", "2026-12-30", 180, "PASSED", now);

  const insertSample = db.prepare(
    `INSERT INTO samples (id, sample_code, warehouse_id, warehouse_name, receipt_number, qc_number, plu, product_name, lot_code, sample_qty, uom, sampled_by, sampled_at, result, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertSample.run("SMP-01", "SMP-2612-001", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "RCV-2026-0001", "QC-2026-0001", "PLU-1001", "Cà chua Beef Đà Lạt Loại 1", "LOT-2612-001", 8, "Kg", "Đặng Văn Nam", "2026-12-02 06:10", "PARTIAL_FAIL", "1/8 kg mẫu bị dập vỏ nhẹ");
  insertSample.run("SMP-02", "SMP-2612-002", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "RCV-2026-0001", "QC-2026-0002", "PLU-1003", "Khoai tây Vàng Đà Lạt Size L", "LOT-2612-002", 5, "Kg", "Đặng Văn Nam", "2026-12-02 06:15", "PASS", "Đạt đồng đều, không mọc mầm");
  insertSample.run("SMP-03", "SMP-2612-003", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "RCV-2026-0002", "QC-2026-0003", "PLU-2001", "Thịt Ba Rọi Heo Mát MEATDeli (Khay 400g)", "LOT-2612-003", 5, "Khay", "Nguyễn Thùy Linh", "2026-12-02 05:25", "PASS", "Nhiệt độ tâm 2.5°C đạt chuẩn");
  insertSample.run("SMP-04", "SMP-2612-004", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "RCV-2026-0002", "QC-2026-0004", "PLU-2002", "Thịt Nạc Dăm Heo Mát (Khay 500g)", "LOT-2612-004", 5, "Khay", "Nguyễn Thùy Linh", "2026-12-02 05:35", "PENDING", "Đang kiểm tra thêm tại bàn QC");
  insertSample.run("SMP-05", "SMP-2612-005", "WH2", "WH2 — MAXIDI Ware House 2 (TP.HCM)", "RCV-2026-0003", "QC-2026-0005", "PLU-1001", "Cà chua Beef Đà Lạt Loại 1", "LOT-2612-005", 8, "Kg", "Trần Thị Thu Hà", "2026-12-02 05:55", "PENDING", "Chờ kiểm cảm quan");

  // 18. QC Inspections, Results, Plans, Tasks
  const insertQc = db.prepare(
    `INSERT INTO qc_inspections (id, qc_number, warehouse_id, warehouse_name, receipt_id, receipt_number, po_number, supplier_id, supplier_name, lot_id, lot_code, product_id, plu, product_name, standard_id, standard_version, inspector_name, priority, status, decision, inspected_qty, accepted_qty, rejected_qty, defect_code, defect_note, approved_by, due_at, completed_at, is_locked)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertQc.run("QC-01", "QC-2026-0001", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "RCV-01", "RCV-2026-0001", "PO-2026-0001", "SUP-01", "HTX Nông Sản Đà Lạt GAP", "LOT-01", "LOT-2612-001", "PRD-01", "PLU-1001", "Cà chua Beef Đà Lạt Loại 1", "STD-01", "v2.0", "Nguyễn Thùy Linh", "HIGH", "PARTIAL", "ACCEPT_PARTIAL", 300, 280, 20, "ERR-CQ01", "20kg tầng đáy thùng bị dập do xếp chồng", "Lê Hồng Quang", "2026-12-02 08:00", "2026-12-02 06:45", 1);
  insertQc.run("QC-02", "QC-2026-0002", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "RCV-01", "RCV-2026-0001", "PO-2026-0001", "SUP-01", "HTX Nông Sản Đà Lạt GAP", "LOT-02", "LOT-2612-002", "PRD-03", "PLU-1003", "Khoai tây Vàng Đà Lạt Size L", "STD-01", "v2.0", "Nguyễn Thùy Linh", "NORMAL", "PASSED", "ACCEPT_ALL", 200, 200, 0, null, "Đạt toàn bộ tiêu chí", "Lê Hồng Quang", "2026-12-02 09:00", "2026-12-02 07:10", 1);
  insertQc.run("QC-03", "QC-2026-0003", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "RCV-02", "RCV-2026-0002", "PO-2026-0002", "SUP-02", "Công ty CP MEATDeli Việt Nam", "LOT-03", "LOT-2612-003", "PRD-06", "PLU-2001", "Thịt Ba Rọi Heo Mát MEATDeli (Khay 400g)", "STD-02", "v3.1", "Nguyễn Thùy Linh", "HIGH", "PASSED", "ACCEPT_ALL", 230, 230, 0, null, "Thịt tươi, nhiệt độ tâm 2.6°C", "Lê Hồng Quang", "2026-12-02 07:30", "2026-12-02 06:15", 1);
  insertQc.run("QC-04", "QC-2026-0004", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "RCV-02", "RCV-2026-0002", "PO-2026-0002", "SUP-02", "Công ty CP MEATDeli Việt Nam", "LOT-04", "LOT-2612-004", "PRD-07", "PLU-2002", "Thịt Nạc Dăm Heo Mát (Khay 500g)", "STD-02", "v3.1", "Nguyễn Thùy Linh", "HIGH", "IN_PROGRESS", "NONE", 150, 0, 0, "ERR-PK01", "Phát hiện một số khay hở màng seal, đang phân loại", null, "2026-12-02 09:30", null, 0);
  insertQc.run("QC-05", "QC-2026-0005", "WH2", "WH2 — MAXIDI Ware House 2 (TP.HCM)", "RCV-03", "RCV-2026-0003", "PO-2026-0008", "SUP-01", "HTX Nông Sản Đà Lạt GAP", "LOT-05", "LOT-2612-005", "PRD-01", "PLU-1001", "Cà chua Beef Đà Lạt Loại 1", "STD-01", "v2.0", "Lê Hồng Quang", "HIGH", "PENDING", "NONE", 330, 0, 0, null, null, null, "2026-12-02 10:00", null, 0);
  insertQc.run("QC-06", "QC-2026-0006", "WH2", "WH2 — MAXIDI Ware House 2 (TP.HCM)", "RCV-03", "RCV-2026-0003", "PO-2026-0008", "SUP-01", "HTX Nông Sản Đà Lạt GAP", "LOT-06", "LOT-2612-006", "PRD-03", "PLU-1003", "Khoai tây Vàng Đà Lạt Size L", "STD-01", "v2.0", "Lê Hồng Quang", "NORMAL", "PENDING", "NONE", 250, 0, 0, null, null, null, "2026-12-02 11:00", null, 0);
  insertQc.run("QC-07", "QC-2026-0007", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "RCV-05", "RCV-2026-0005", "HO-PO00101202", "SUP-10", "CÔNG TY TNHH SẢN XUẤT VÀ THƯƠNG MẠI THỰC PHẨM BEVIN", "LOT-08", "LOT-2612-008", "PRD-22", "130003", "Xúc xích Đức Bevin 500g", "STD-02", "v3.1", "Nguyễn Thùy Linh", "NORMAL", "PASSED", "ACCEPT_ALL", 60, 60, 0, null, "Nhiệt độ 3.1°C, bao bì hút chân không đạt", "Lê Hồng Quang", "2026-12-02 09:00", "2026-12-02 07:30", 1);

  const insertQcRes = db.prepare(
    `INSERT INTO qc_results (id, qc_id, criterion_code, criterion_name, group_name, pass_threshold, measured_value, result, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertQcRes.run("QCR-01", "QC-01", "1.1", "Nhiệt độ thùng xe & sản phẩm", "Nhiệt độ", "10°C - 22°C", "16.5°C", "PASS", "");
  insertQcRes.run("QCR-02", "QC-01", "2.1", "Độ tươi, màu sắc tự nhiên, không úa vàng", "Cảm quan", "Tỷ lệ dập úa < 3%", "6.6% dập tầng đáy", "FAIL", "Tách 20kg trả NCC");
  insertQcRes.run("QCR-03", "QC-01", "3.1", "Độ đồng đều kích thước & quy cách cắt gọt", "Quy cách", ">= 95% đạt chuẩn", "97%", "PASS", "");
  insertQcRes.run("QCR-04", "QC-01", "4.1", "Bao bì nguyên vẹn, tem nhãn VietGAP/PLU rõ", "Bao bì", "100% quét được mã", "100%", "PASS", "");
  insertQcRes.run("QCR-05", "QC-01", "5.1", "Không sâu bệnh, không tạp chất đất cát", "An toàn", "0% sâu bệnh/dị vật", "0%", "PASS", "");

  insertQcRes.run("QCR-06", "QC-04", "1.1", "Nhiệt độ tâm khối thịt", "Nhiệt độ", "0°C - 4°C", "3.8°C", "PASS", "");
  insertQcRes.run("QCR-07", "QC-04", "2.1", "Màu sắc hồng tươi, bề mặt khô ráo không nhớt", "Cảm quan", "Đàn hồi tốt, không mùi lạ", "Đạt", "PASS", "");
  insertQcRes.run("QCR-08", "QC-04", "3.1", "Giấy kiểm dịch thú y & Seal xe lạnh", "Hồ sơ", "Đủ giấy hợp lệ", "Đủ 100%", "PASS", "");
  insertQcRes.run("QCR-09", "QC-04", "4.1", "Trọng lượng tịnh khay & bao bì hút chân không", "Trọng lượng", "Sai số <= ±1.5%", "30 khay hở màng seal", "FAIL", "Đề xuất Quarantine/Trả 30 khay");

  const insertPlan = db.prepare(
    `INSERT INTO qc_plan_templates (id, plan_code, name, warehouse_id, warehouse_name, frequency, category_name, plu, standard_code, sample_size, assigned_role, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertPlan.run("PLN-01", "PLAN-DAILY-MEAT", "Kiểm tra nhiệt độ & cảm quan Thịt Mát sáng", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "DAILY", "Thịt heo / bò mát", "PLU-2001", "QC-STD-MEAT", 5, "QA_INSPECTOR", "ACTIVE");
  insertPlan.run("PLN-02", "PLAN-DAILY-VEG", "Kiểm tra dư lượng & độ tươi Rau ăn lá", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "DAILY", "Rau ăn lá & Thủy canh", "PLU-1002", "QC-STD-VEG", 8, "QA_INSPECTOR", "ACTIVE");
  insertPlan.run("PLN-03", "PLAN-WEEKLY-FRZ", "Kiểm tra tỷ lệ mạ băng kho đông -18°C", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "WEEKLY", "Hải sản đông lạnh IQF", "PLU-3001", "QC-STD-FRZ", 4, "QA_LEAD", "ACTIVE");
  insertPlan.run("PLN-04", "PLAN-DAILY-HCM", "Kiểm tra đầu vào Rau củ Đà Lạt tại HCM", "WH2", "WH2 — MAXIDI Ware House 2 (TP.HCM)", "DAILY", "Rau củ quả", "PLU-1001", "QC-STD-VEG", 8, "QA_INSPECTOR", "ACTIVE");

  const insertTask = db.prepare(
    `INSERT INTO qc_tasks (id, task_code, plan_code, warehouse_id, warehouse_name, qc_number, plu, product_name, lot_code, inspector_name, scheduled_date, due_time, status, is_overdue)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertTask.run("TSK-01", "TASK-2612-01", "PLAN-DAILY-VEG", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "QC-2026-0001", "PLU-1001", "Cà chua Beef Đà Lạt Loại 1", "LOT-2612-001", "Nguyễn Thùy Linh", "2026-12-02", "08:00", "COMPLETED", 0);
  insertTask.run("TSK-02", "TASK-2612-02", "PLAN-DAILY-MEAT", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "QC-2026-0003", "PLU-2001", "Thịt Ba Rọi Heo Mát MEATDeli (Khay 400g)", "LOT-2612-003", "Nguyễn Thùy Linh", "2026-12-02", "07:30", "COMPLETED", 0);
  insertTask.run("TSK-03", "TASK-2612-03", "PLAN-DAILY-MEAT", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "QC-2026-0004", "PLU-2002", "Thịt Nạc Dăm Heo Mát (Khay 500g)", "LOT-2612-004", "Nguyễn Thùy Linh", "2026-12-02", "09:30", "IN_PROGRESS", 1);
  insertTask.run("TSK-04", "TASK-2612-04", "PLAN-DAILY-HCM", "WH2", "WH2 — MAXIDI Ware House 2 (TP.HCM)", "QC-2026-0005", "PLU-1001", "Cà chua Beef Đà Lạt Loại 1", "LOT-2612-005", "Lê Hồng Quang", "2026-12-02", "10:00", "PENDING", 0);

  // 19. Inventory Balances, Movements, Putaway, Transfers
  const insertInv = db.prepare(
    `INSERT INTO inventory_balances (id, warehouse_id, warehouse_name, location_id, location_code, product_id, plu, product_name, uom, lot_id, lot_code, exp_date, qc_status, qty_on_hand, qty_reserved, qty_available, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertInv.run("INV-01", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "LOC-105", "WH1-20C-C1-01", "PRD-01", "PLU-1001", "Cà chua Beef Đà Lạt Loại 1", "Kg", "LOT-01", "LOT-2612-001", "2026-12-08", "AVAILABLE", 280, 120, 160, now);
  insertInv.run("INV-02", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "LOC-107", "WH1-QRT-01", "PRD-01", "PLU-1001", "Cà chua Beef Đà Lạt Loại 1", "Kg", "LOT-01", "LOT-2612-001", "2026-12-08", "QUARANTINE", 20, 0, 0, now);
  insertInv.run("INV-03", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "LOC-105", "WH1-20C-C1-01", "PRD-03", "PLU-1003", "Khoai tây Vàng Đà Lạt Size L", "Kg", "LOT-02", "LOT-2612-002", "2026-12-20", "AVAILABLE", 200, 0, 200, now);
  insertInv.run("INV-04", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "LOC-102", "WH1-4C-A1-01", "PRD-06", "PLU-2001", "Thịt Ba Rọi Heo Mát MEATDeli (Khay 400g)", "Khay", "LOT-03", "LOT-2612-003", "2026-12-07", "AVAILABLE", 230, 80, 150, now);
  insertInv.run("INV-05", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "LOC-101", "WH1-RCV-STAGE", "PRD-07", "PLU-2002", "Thịt Nạc Dăm Heo Mát (Khay 500g)", "Khay", "LOT-04", "LOT-2612-004", "2026-12-07", "PENDING_QC", 150, 0, 0, now);
  insertInv.run("INV-06", "WH2", "WH2 — MAXIDI Ware House 2 (TP.HCM)", "LOC-201", "WH2-RCV-STAGE", "PRD-01", "PLU-1001", "Cà chua Beef Đà Lạt Loại 1", "Kg", "LOT-05", "LOT-2612-005", "2026-12-08", "PENDING_QC", 330, 0, 0, now);
  insertInv.run("INV-07", "WH2", "WH2 — MAXIDI Ware House 2 (TP.HCM)", "LOC-202", "WH2-4C-A1-01", "PRD-06", "PLU-2001", "Thịt Ba Rọi Heo Mát MEATDeli (Khay 400g)", "Khay", "LOT-07", "LOT-2612-007", "2026-12-06", "AVAILABLE", 250, 50, 200, now);
  insertInv.run("INV-08", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "LOC-103", "WH1-4C-A1-02", "PRD-22", "130003", "Xúc xích Đức Bevin 500g", "THUNG30", "LOT-08", "LOT-2612-008", "2027-01-14", "AVAILABLE", 60, 0, 60, now);
  insertInv.run("INV-09", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "LOC-103", "WH1-4C-A1-02", "PRD-23", "130055", "Cá viên Qmeal 200g", "RO50", "LOT-09", "LOT-2612-009", "2026-12-30", "AVAILABLE", 180, 0, 180, now);

  const insertMov = db.prepare(
    `INSERT INTO stock_movements (id, movement_code, warehouse_id, warehouse_name, movement_type, ref_doc, plu, product_name, lot_code, from_location, to_location, qty, uom, actor_name, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertMov.run("MOV-01", "MOV-2612-001", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "RECEIPT_QC_PASS", "QC-2026-0001", "PLU-1001", "Cà chua Beef Đà Lạt Loại 1", "LOT-2612-001", "WH1-RCV-STAGE", "WH1-20C-C1-01", 280, "Kg", "Lê Hồng Quang", now);
  insertMov.run("MOV-02", "MOV-2612-002", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "QUARANTINE_IN", "QC-2026-0001", "PLU-1001", "Cà chua Beef Đà Lạt Loại 1", "LOT-2612-001", "WH1-RCV-STAGE", "WH1-QRT-01", 20, "Kg", "Lê Hồng Quang", now);
  insertMov.run("MOV-03", "MOV-2612-003", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "PUTAWAY", "PUT-2612-001", "PLU-2001", "Thịt Ba Rọi Heo Mát MEATDeli (Khay 400g)", "LOT-2612-003", "WH1-RCV-STAGE", "WH1-4C-A1-01", 230, "Khay", "Nguyễn Văn Dũng", now);

  const insertPut = db.prepare(
    `INSERT INTO putaway_tasks (id, task_code, warehouse_id, warehouse_name, lot_code, plu, product_name, qty, uom, temp_zone, suggested_location, confirmed_location, status, assigned_to, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertPut.run("PUT-01", "PUT-2612-001", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "LOT-2612-003", "PLU-2001", "Thịt Ba Rọi Heo Mát MEATDeli (Khay 400g)", 230, "Khay", "4°C", "WH1-4C-A1-01", "WH1-4C-A1-01", "COMPLETED", "Nguyễn Văn Dũng", now);
  insertPut.run("PUT-02", "PUT-2612-002", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "LOT-2612-002", "PLU-1003", "Khoai tây Vàng Đà Lạt Size L", 200, "Kg", "20°C", "WH1-20C-C1-01", null, "PENDING", "Nguyễn Văn Dũng", now);

  const insertTrf = db.prepare(
    `INSERT INTO transfer_orders (id, transfer_number, from_warehouse_id, from_warehouse_name, to_warehouse_id, to_warehouse_name, plu, product_name, lot_code, qty, uom, status, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertTrf.run("TRF-01", "TRF-2026-0001", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "WH2", "WH2 — MAXIDI Ware House 2 (TP.HCM)", "PLU-1003", "Khoai tây Vàng Đà Lạt Size L", "LOT-2612-002", 50, "Kg", "IN_TRANSIT", "Nguyễn Minh Tuấn", now);

  // 20. Pick Orders & Lines
  const insertPick = db.prepare(
    `INSERT INTO pick_orders (id, pick_number, warehouse_id, warehouse_name, store_id, store_name, requested_date, status, picker_name, total_lines, total_qty, picked_qty, vehicle_plate, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertPick.run("PCK-01", "PCK-2026-0001", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "STR-01", "MAXIDI Store Hoàn Kiếm", "2026-12-02", "PICKING", "Nguyễn Văn Dũng", 2, 200, 120, "29C-881.20", now);
  insertPick.run("PCK-02", "PCK-2026-0002", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "STR-02", "MAXIDI Store Cầu Giấy", "2026-12-02", "RESERVED", "Nguyễn Văn Dũng", 1, 80, 0, null, now);
  insertPick.run("PCK-03", "PCK-2026-0003", "WH2", "WH2 — MAXIDI Ware House 2 (TP.HCM)", "STR-04", "MAXIDI Store Thảo Điền", "2026-12-02", "SHIPPED", "Trần Thị Thu Hà", 1, 50, 50, "51C-301.99", now);

  const insertPickLine = db.prepare(
    `INSERT INTO pick_lines (id, pick_id, product_id, plu, product_name, uom, lot_code, exp_date, location_code, requested_qty, picked_qty, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertPickLine.run("PCKL-01", "PCK-01", "PRD-01", "PLU-1001", "Cà chua Beef Đà Lạt Loại 1", "Kg", "LOT-2612-001", "2026-12-08", "WH1-20C-C1-01", 120, 120, "PICKED");
  insertPickLine.run("PCKL-02", "PCK-01", "PRD-06", "PLU-2001", "Thịt Ba Rọi Heo Mát MEATDeli (Khay 400g)", "Khay", "LOT-2612-003", "2026-12-07", "WH1-4C-A1-01", 80, 0, "PENDING");
  insertPickLine.run("PCKL-03", "PCK-02", "PRD-03", "PLU-1003", "Khoai tây Vàng Đà Lạt Size L", "Kg", "LOT-2612-002", "2026-12-20", "WH1-20C-C1-01", 80, 0, "PENDING");
  insertPickLine.run("PCKL-04", "PCK-03", "PRD-06", "PLU-2001", "Thịt Ba Rọi Heo Mát MEATDeli (Khay 400g)", "Khay", "LOT-2612-007", "2026-12-06", "WH2-4C-A1-01", 50, 50, "PICKED");

  // 21. Stock Counts & Lines
  const insertSc = db.prepare(
    `INSERT INTO stock_counts (id, count_number, warehouse_id, warehouse_name, scope, status, total_items, variance_items, created_by, approved_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertSc.run("CNT-01", "KK-2026-0001", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "Khu Mát 4°C & Rau củ 20°C", "PENDING_APPROVAL", 3, 1, "Nguyễn Văn Dũng", null, now);
  const insertScLine = db.prepare(
    `INSERT INTO stock_count_lines (id, count_id, location_code, plu, product_name, lot_code, uom, system_qty, counted_qty, variance_qty, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertScLine.run("CNTL-01", "CNT-01", "WH1-20C-C1-01", "PLU-1001", "Cà chua Beef Đà Lạt Loại 1", "LOT-2612-001", "Kg", 280, 278, -2, "Hao hụt tự nhiên 2kg");
  insertScLine.run("CNTL-02", "CNT-01", "WH1-20C-C1-01", "PLU-1003", "Khoai tây Vàng Đà Lạt Size L", "LOT-2612-002", "Kg", 200, 200, 0, "Khớp");
  insertScLine.run("CNTL-03", "CNT-01", "WH1-4C-A1-01", "PLU-2001", "Thịt Ba Rọi Heo Mát MEATDeli (Khay 400g)", "LOT-2612-003", "Khay", 230, 230, 0, "Khớp");

  // 22. Materials & Material Movements
  const insertMat = db.prepare(
    `INSERT INTO materials (id, code, name, type, warehouse_id, warehouse_name, total_qty, at_supplier_qty, at_store_qty, in_warehouse_qty, min_threshold)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertMat.run("MAT-01", "VT-RO-01", "Rổ nhựa xanh MAXIDI 60x40x30", "Rổ nhựa", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", 1200, 320, 410, 470, 200);
  insertMat.run("MAT-02", "VT-PAL-01", "Pallet nhựa xanh dương 1200x1000", "Pallet", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", 450, 45, 0, 405, 100);
  insertMat.run("MAT-03", "VT-THG-01", "Thùng giữ nhiệt EPS 40L", "Thùng giữ nhiệt", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", 180, 20, 85, 75, 50);
  insertMat.run("MAT-04", "VT-RO-02", "Rổ nhựa xanh MAXIDI 60x40x30", "Rổ nhựa", "WH2", "WH2 — MAXIDI Ware House 2 (TP.HCM)", 950, 210, 310, 430, 200);

  const insertMatMov = db.prepare(
    `INSERT INTO material_movements (id, movement_code, material_id, material_name, warehouse_id, direction, partner_type, partner_name, ref_doc, qty, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertMatMov.run("MM-01", "VTM-2612-01", "MAT-01", "Rổ nhựa xanh MAXIDI 60x40x30", "WH1", "IN", "SUPPLIER", "HTX Nông Sản Đà Lạt GAP", "RCV-2026-0001", 40, "Đặng Văn Nam", now);
  insertMatMov.run("MM-02", "VTM-2612-02", "MAT-01", "Rổ nhựa xanh MAXIDI 60x40x30", "WH1", "OUT", "STORE", "MAXIDI Store Hoàn Kiếm", "PCK-2026-0001", 25, "Nguyễn Văn Dũng", now);
  insertMatMov.run("MM-03", "VTM-2612-03", "MAT-02", "Pallet nhựa xanh dương 1200x1000", "WH1", "IN", "SUPPLIER", "Công ty CP MEATDeli Việt Nam", "RCV-2026-0002", 12, "Đặng Văn Nam", now);

  // 23. Return Orders, Complaints, QR Forms
  const insertRet = db.prepare(
    `INSERT INTO return_orders (id, return_number, warehouse_id, warehouse_name, po_number, receipt_number, supplier_id, supplier_name, plu, product_name, lot_code, return_qty, reason, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertRet.run("RET-01", "TRA-2026-0001", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "PO-2026-0001", "RCV-2026-0001", "SUP-01", "HTX Nông Sản Đà Lạt GAP", "PLU-1001", "Cà chua Beef Đà Lạt Loại 1", "LOT-2612-001", 20, "ERR-CQ01: Dập nát tầng đáy 20kg", "PENDING_PICKUP", now);

  const insertCmp = db.prepare(
    `INSERT INTO complaints (id, complaint_code, source, warehouse_id, warehouse_name, store_name, supplier_name, plu, product_name, lot_code, severity, status, title, description, capa_action, assignee, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertCmp.run("CMP-01", "KN-2026-0001", "STORE", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "MAXIDI Store Hoàn Kiếm", "HTX Nông Sản Đà Lạt GAP", "PLU-1001", "Cà chua Beef Đà Lạt Loại 1", "LOT-2612-001", "MAJOR", "CAPA_IN_PROGRESS", "Phát hiện 3kg cà chua bị mềm vỏ khi trưng bày", "Nhân viên quầy rau báo một số quả bị thâm bên trong dù bề ngoài bình thường.", "Yêu cầu NCC bổ sung lót xốp 2 lớp giữa các tầng thùng", "Lê Hồng Quang", now);
  insertCmp.run("CMP-02", "KN-2026-0002", "QR_EXTERNAL", "WH1", "WH1 — MAXIDI Ware House 1 (Hà Nội)", "MAXIDI Store Cầu Giấy", "Công ty CP MEATDeli Việt Nam", "PLU-2002", "Thịt Nạc Dăm Heo Mát (Khay 500g)", "LOT-2612-004", "CRITICAL", "TRIAGING", "Khách hàng quét QR báo màng seal khay hơi lỏng", "Tiếp nhận từ form QR tại quầy thịt mát.", "", "Nguyễn Thùy Linh", now);

  const insertQr = db.prepare(
    `INSERT INTO qr_forms (id, token, title, target_scope, warehouse_id, plu, lot_code, expires_at, submission_count, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertQr.run("QRF-01", "MAXIDI-LOT2612001", "Thu thập phản hồi chất lượng Cà chua Beef", "Store & Khách hàng", "WH1", "PLU-1001", "LOT-2612-001", "2026-12-09", 2, "ACTIVE");
  insertQr.run("QRF-02", "MAXIDI-MEAT-QC24", "Kiểm tra nhanh quầy thịt mát 4°C", "Nội bộ Cửa hàng", "WH1", "PLU-2001", "LOT-2612-003", "2026-12-15", 1, "ACTIVE");

  const insertQrSub = db.prepare(
    `INSERT INTO qr_submissions (id, token, respondent_name, respondent_phone, store_name, plu, lot_code, issue_type, rating, comment, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertQrSub.run("QRS-01", "MAXIDI-LOT2612001", "Nguyễn Thị Bích (Store HK)", "0904 111 001", "MAXIDI Store Hoàn Kiếm", "PLU-1001", "LOT-2612-001", "Cảm quan / Dập nhẹ", 4, "Màu sắc đẹp, có 2 thùng hơi mềm vỏ ở đáy.", "APPROVED", now);
  insertQrSub.run("QRS-02", "MAXIDI-LOT2612001", "Khách vãng lai #882", "0912 000 111", "MAXIDI Store Cầu Giấy", "PLU-1001", "LOT-2612-001", "Bao bì / Tem nhãn", 5, "Quả tươi ngon, tem rõ ràng.", "PENDING_REVIEW", now);

  // 24. Export Logs, Audit Logs, Notifications, Attachments
  const insertExp = db.prepare(
    `INSERT INTO export_logs (id, report_name, template_code, format, warehouse_scope, exported_by, row_count, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertExp.run("EXP-01", "Báo cáo Chất lượng NCC Tuần 48", "TPL-QC-PDF", "EXCEL (.xlsx)", "ALL (WH1, WH2)", "Lê Hồng Quang", 142, now);
  insertExp.run("EXP-02", "Bảng đối chiếu công nợ rổ nhựa", "TPL-MAT-XLS", "PDF A4", "WH1", "Đặng Văn Nam", 38, now);

  const insertAud = db.prepare(
    `INSERT INTO audit_logs (id, actor_name, actor_role, module, action, entity_code, warehouse_id, details, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertAud.run("AUD-01", "Phạm Thị Lan", "Purchasing", "Đặt hàng", "CREATE_PO", "PO-2026-0001", "WH1", "Tạo đơn đặt hàng 2 dòng hàng từ HTX Đà Lạt GAP", "2026-12-01T14:20:00.000Z");
  insertAud.run("AUD-02", "Đặng Văn Nam", "Receiving", "Nhận hàng", "RECEIVE_GOODS", "RCV-2026-0001", "WH1", "Nhập kho 500 Kg, sinh 2 Lot và chuyển QC", "2026-12-02T06:05:00.000Z");
  insertAud.run("AUD-03", "Lê Hồng Quang", "QA/QC Lead", "QA/QC", "APPROVE_QC_DECISION", "QC-2026-0001", "WH1", "Duyệt nhận một phần: 280 Kg đạt, trả 20 Kg dập", "2026-12-02T06:45:00.000Z");
  insertAud.run("AUD-04", "Nguyễn Văn Dũng", "Picker", "Picking", "START_PICKING", "PCK-2026-0001", "WH1", "Bắt đầu chia hàng FEFO cho Store Hoàn Kiếm", "2026-12-02T07:30:00.000Z");

  const insertNotif = db.prepare(
    `INSERT INTO notifications (id, title, message, severity, module_link, warehouse_id, is_read, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertNotif.run("NTF-01", "Phiếu QC quá hạn kiểm tra", "QC-2026-0004 (Thịt Nạc Dăm LOT-2612-004) đã quá hạn 09:30", "URGENT", "/qc", "WH1", 0, now);
  insertNotif.run("NTF-02", "Xe giao hàng trễ hẹn", "PO-2026-0003 (Thủy Hải Sản Biển Đông) báo trễ 25 phút tại Cổng 03", "WARNING", "/receiving", "WH1", 0, now);
  insertNotif.run("NTF-03", "Chênh lệch nhận hàng", "RCV-2026-0002 nhận thiếu 20 khay Ba Rọi so với PO-2026-0002", "WARNING", "/receiving", "WH1", 0, now);
  insertNotif.run("NTF-04", "PO chờ duyệt", "PO-2026-0006 (Thực Phẩm Khô An Phú - 46.3M) đang chờ quản lý duyệt", "INFO", "/orders", "WH1", 1, now);

  const insertAtt = db.prepare(
    `INSERT INTO attachments (id, entity_type, entity_id, file_name, caption, color_hex, uploaded_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertAtt.run("ATT-01", "QC", "QC-01", "ca-chua-dap-tang-day.jpg", "Ảnh thùng cà chua tầng đáy bị cấn dập nhẹ (~20kg)", "#ef4444", "Nguyễn Thùy Linh", now);
  insertAtt.run("ATT-02", "QC", "QC-01", "tem-vietgap-lot2612001.jpg", "Tem truy xuất nguồn gốc và mã PLU-1001 rõ nét", "#10b981", "Nguyễn Thùy Linh", now);
  insertAtt.run("ATT-03", "QC", "QC-04", "khay-thit-ho-seal.jpg", "Màng seal khay thịt nạc dăm bị hở góc phải", "#f59e0b", "Nguyễn Thùy Linh", now);
  insertAtt.run("ATT-04", "PRODUCT", "PRD-01", "mau-chuan-ca-chua-beef.jpg", "Ảnh mẫu chuẩn độ chín đỏ 85-90% không nứt cuống", "#2563eb", "Lê Hồng Quang", now);
}

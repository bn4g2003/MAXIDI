import { NextRequest, NextResponse } from "next/server";
import { getDb, writeAuditLog } from "@/lib/db";

export async function GET(req: NextRequest) {
  const db = getDb();
  const whId = req.nextUrl.searchParams.get("warehouseId") || "ALL";

  const products = db.prepare("SELECT * FROM products ORDER BY plu").all();
  const categories = db.prepare("SELECT * FROM categories ORDER BY level, code").all();
  const suppliers = db.prepare("SELECT * FROM suppliers ORDER BY code").all();
  const stores = db.prepare("SELECT * FROM stores ORDER BY code").all();
  const materials =
    whId === "ALL"
      ? db.prepare("SELECT * FROM materials ORDER BY warehouse_id, code").all()
      : db.prepare("SELECT * FROM materials WHERE warehouse_id = ? ORDER BY code").all(whId);

  const standardsRaw = db.prepare("SELECT * FROM qc_standards ORDER BY code, version DESC").all() as Array<Record<string, unknown>>;
  const criteriaAll = db.prepare("SELECT * FROM qc_criteria ORDER BY sort_order").all() as Array<Record<string, unknown>>;
  const standards = standardsRaw.map((s) => ({
    ...s,
    criteria: criteriaAll.filter((c) => c.standard_id === s.id),
  }));

  const samplingRules = db.prepare("SELECT * FROM sampling_rules ORDER BY code").all();
  const defectCodes = db.prepare("SELECT * FROM defect_codes ORDER BY code").all();

  return NextResponse.json({
    products,
    categories,
    suppliers,
    stores,
    materials,
    standards,
    samplingRules,
    defectCodes,
  });
}

export async function POST(req: NextRequest) {
  const db = getDb();
  const body = await req.json();
  const entity = body.entity as string;
  const actorName = String(body.actorName || "Admin");
  const actorRole = String(body.actorRole || "Admin");
  const now = new Date().toISOString();

  if (entity === "product_save") {
    const d = body.data;
    const cat = db.prepare("SELECT path FROM categories WHERE id = ?").get(d.category_id) as { path: string } | undefined;
    const sup = db.prepare("SELECT name FROM suppliers WHERE id = ?").get(d.default_supplier_id) as { name: string } | undefined;
    const std = db.prepare("SELECT code FROM qc_standards WHERE id = ?").get(d.qc_standard_id) as { code: string } | undefined;

    if (d.id) {
      db.prepare(
        `UPDATE products SET sku=?, barcode=?, name=?, category_id=?, category_path=?, uom=?, uom_conversion=?, default_supplier_id=?, default_supplier_name=?, qc_standard_id=?, qc_standard_code=?, shelf_life_days=?, temp_zone=?, unit_price=?, status=? WHERE id=?`
      ).run(
        d.sku, d.barcode, d.name, d.category_id, cat?.path || d.category_path || "",
        d.uom, d.uom_conversion || "", d.default_supplier_id, sup?.name || d.default_supplier_name || "",
        d.qc_standard_id, std?.code || d.qc_standard_code || "",
        Number(d.shelf_life_days || 7), d.temp_zone || "4°C", Number(d.unit_price || 0), d.status || "ACTIVE", d.id
      );
      writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Dữ liệu nền", action: "UPDATE_PRODUCT", entity_code: d.plu, details: `Cập nhật sản phẩm ${d.name}` });
    } else {
      const id = `PRD-${Date.now().toString().slice(-4)}`;
      db.prepare(
        `INSERT INTO products (id, plu, sku, barcode, name, category_id, category_path, uom, uom_conversion, default_supplier_id, default_supplier_name, qc_standard_id, qc_standard_code, shelf_life_days, temp_zone, unit_price, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?)`
      ).run(
        id, d.plu, d.sku || d.plu, d.barcode, d.name, d.category_id, cat?.path || d.category_path || "",
        d.uom || "Kg", d.uom_conversion || "1 Thùng = 10 Kg", d.default_supplier_id, sup?.name || "",
        d.qc_standard_id, std?.code || "", Number(d.shelf_life_days || 7), d.temp_zone || "4°C", Number(d.unit_price || 0), now
      );
      writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Dữ liệu nền", action: "CREATE_PRODUCT", entity_code: d.plu, details: `Thêm sản phẩm mới ${d.name}` });
    }
    return NextResponse.json({ ok: true });
  }

  if (entity === "product_toggle_status") {
    const next = body.status === "LOCKED" ? "ACTIVE" : "LOCKED";
    db.prepare("UPDATE products SET status = ? WHERE id = ?").run(next, body.id);
    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Dữ liệu nền", action: "TOGGLE_PRODUCT_STATUS", entity_code: body.plu || body.id, details: `Chuyển trạng thái sản phẩm sang ${next}` });
    return NextResponse.json({ ok: true });
  }

  if (entity === "category_save") {
    const d = body.data;
    const parent = d.parent_id ? (db.prepare("SELECT path, level FROM categories WHERE id = ?").get(d.parent_id) as { path: string; level: number } | undefined) : undefined;
    const level = parent ? parent.level + 1 : 1;
    const path = parent ? `${parent.path} / ${d.name}` : d.name;
    if (d.id) {
      db.prepare("UPDATE categories SET code=?, name=?, parent_id=?, level=?, path=?, default_temp_zone=? WHERE id=?").run(
        d.code, d.name, d.parent_id || null, level, path, d.default_temp_zone || "4°C", d.id
      );
    } else {
      const id = `CAT-${Date.now().toString().slice(-4)}`;
      db.prepare("INSERT INTO categories (id, code, name, parent_id, level, path, default_temp_zone) VALUES (?, ?, ?, ?, ?, ?, ?)").run(
        id, d.code, d.name, d.parent_id || null, level, path, d.default_temp_zone || "4°C"
      );
    }
    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Danh mục", action: "SAVE_CATEGORY", entity_code: d.code, details: `Lưu danh mục ${path}` });
    return NextResponse.json({ ok: true });
  }

  if (entity === "supplier_save") {
    const d = body.data;
    if (d.id) {
      db.prepare("UPDATE suppliers SET name=?, tax_code=?, contact_name=?, phone=?, email=?, address=?, delivery_terms=?, lead_time_days=?, portal_enabled=?, status=? WHERE id=?").run(
        d.name, d.tax_code || "", d.contact_name, d.phone, d.email, d.address || "", d.delivery_terms || "", Number(d.lead_time_days || 1), d.portal_enabled ? 1 : 0, d.status || "ACTIVE", d.id
      );
    } else {
      const id = `SUP-${Date.now().toString().slice(-4)}`;
      db.prepare("INSERT INTO suppliers (id, code, name, tax_code, contact_name, phone, email, address, delivery_terms, lead_time_days, quality_score, on_time_rate, portal_enabled, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 95.0, 95.0, ?, 'ACTIVE', ?)").run(
        id, d.code, d.name, d.tax_code || "", d.contact_name, d.phone, d.email, d.address || "", d.delivery_terms || "Giao kho 05h sáng", Number(d.lead_time_days || 1), d.portal_enabled ? 1 : 0, now
      );
    }
    writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Nhà cung cấp", action: "SAVE_SUPPLIER", entity_code: d.code, details: `Lưu NCC ${d.name}` });
    return NextResponse.json({ ok: true });
  }

  if (entity === "store_save") {
    const d = body.data;
    if (d.id) {
      db.prepare("UPDATE stores SET code=?, name=?, region=?, address=?, contact_name=?, phone=?, status=? WHERE id=?").run(
        d.code, d.name, d.region, d.address, d.contact_name, d.phone, d.status || "ACTIVE", d.id
      );
    } else {
      db.prepare("INSERT INTO stores (id, code, name, region, address, contact_name, phone, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE')").run(
        `STR-${Date.now().toString().slice(-4)}`, d.code, d.name, d.region || "Miền Bắc", d.address, d.contact_name, d.phone
      );
    }
    return NextResponse.json({ ok: true });
  }

  if (entity === "material_save") {
    const d = body.data;
    const wh = db.prepare("SELECT name FROM warehouses WHERE id = ?").get(d.warehouse_id) as { name: string } | undefined;
    if (d.id) {
      db.prepare("UPDATE materials SET name=?, type=?, min_threshold=?, total_qty=?, in_warehouse_qty=? WHERE id=?").run(
        d.name, d.type, Number(d.min_threshold || 50), Number(d.total_qty || 0), Number(d.in_warehouse_qty || 0), d.id
      );
    } else {
      db.prepare("INSERT INTO materials (id, code, name, type, warehouse_id, warehouse_name, total_qty, at_supplier_qty, at_store_qty, in_warehouse_qty, min_threshold) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)").run(
        `MAT-${Date.now().toString().slice(-4)}`, d.code, d.name, d.type, d.warehouse_id, wh?.name || d.warehouse_id, Number(d.total_qty || 100), Number(d.total_qty || 100), Number(d.min_threshold || 50)
      );
    }
    return NextResponse.json({ ok: true });
  }

  if (entity === "standard_save") {
    const d = body.data;
    const cat = db.prepare("SELECT name FROM categories WHERE id = ?").get(d.category_id) as { name: string } | undefined;
    if (d.createNewVersion && d.id) {
      // Archive old standard, create new version so old QC inspections keep historical snapshot
      db.prepare("UPDATE qc_standards SET status = 'ARCHIVED' WHERE id = ?").run(d.id);
      const newId = `STD-${Date.now().toString().slice(-5)}`;
      db.prepare("INSERT INTO qc_standards (id, code, name, category_id, category_name, product_id, version, status, inspection_guide, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?)").run(
        newId, d.code, d.name, d.category_id, cat?.name || d.category_name || "", d.product_id || null, d.version || "v2.1", d.inspection_guide || "", now
      );
      if (Array.isArray(d.criteria)) {
        const insCrit = db.prepare("INSERT INTO qc_criteria (id, standard_id, code, name, group_name, method, pass_threshold, is_critical, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
        d.criteria.forEach((c: Record<string, unknown>, idx: number) => {
          insCrit.run(`CRT-${Date.now()}-${idx}`, newId, String(c.code || `${idx + 1}.1`), String(c.name), String(c.group_name || "Cảm quan"), String(c.method || "Kiểm tra trực quan"), String(c.pass_threshold || "Đạt"), c.is_critical ? 1 : 0, idx + 1);
        });
      }
      writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Tiêu chuẩn QC", action: "NEW_STANDARD_VERSION", entity_code: `${d.code} ${d.version}`, details: `Phát hành phiên bản mới ${d.version} cho tiêu chuẩn ${d.code}` });
    } else {
      const id = `STD-${Date.now().toString().slice(-5)}`;
      db.prepare("INSERT INTO qc_standards (id, code, name, category_id, category_name, product_id, version, status, inspection_guide, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?)").run(
        id, d.code, d.name, d.category_id, cat?.name || "", null, d.version || "v1.0", d.inspection_guide || "", now
      );
      if (Array.isArray(d.criteria)) {
        const insCrit = db.prepare("INSERT INTO qc_criteria (id, standard_id, code, name, group_name, method, pass_threshold, is_critical, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
        d.criteria.forEach((c: Record<string, unknown>, idx: number) => {
          insCrit.run(`CRT-${Date.now()}-${idx}`, id, String(c.code || `${idx + 1}.1`), String(c.name), String(c.group_name || "Cảm quan"), String(c.method || "Kiểm tra trực quan"), String(c.pass_threshold || "Đạt"), c.is_critical ? 1 : 0, idx + 1);
        });
      }
      writeAuditLog(db, { actor_name: actorName, actor_role: actorRole, module: "Tiêu chuẩn QC", action: "CREATE_STANDARD", entity_code: d.code, details: `Tạo tiêu chuẩn QC ${d.name}` });
    }
    return NextResponse.json({ ok: true });
  }

  if (entity === "sampling_rule_save") {
    const d = body.data;
    if (d.id) {
      db.prepare("UPDATE sampling_rules SET name=?, min_qty=?, max_qty=?, sample_qty=?, frequency=?, status=? WHERE id=?").run(
        d.name, Number(d.min_qty), Number(d.max_qty), Number(d.sample_qty), d.frequency, d.status || "ACTIVE", d.id
      );
    } else {
      db.prepare("INSERT INTO sampling_rules (id, code, name, target_type, target_id, target_name, min_qty, max_qty, sample_qty, frequency, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE')").run(
        `SR-${Date.now().toString().slice(-4)}`, d.code, d.name, d.target_type || "CATEGORY", d.target_id || "CAT-01-01", d.target_name || "Rau củ quả", Number(d.min_qty || 1), Number(d.max_qty || 500), Number(d.sample_qty || 5), d.frequency || "EVERY_RECEIPT"
      );
    }
    return NextResponse.json({ ok: true });
  }

  if (entity === "defect_save") {
    const d = body.data;
    if (d.id) {
      db.prepare("UPDATE defect_codes SET name=?, group_name=?, severity=?, default_action=?, status=? WHERE id=?").run(
        d.name, d.group_name, d.severity, d.default_action, d.status || "ACTIVE", d.id
      );
    } else {
      db.prepare("INSERT INTO defect_codes (id, code, name, group_name, severity, default_action, status) VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE')").run(
        `DEF-${Date.now().toString().slice(-4)}`, d.code, d.name, d.group_name, d.severity, d.default_action
      );
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown master entity" }, { status: 400 });
}

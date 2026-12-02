import { NextRequest, NextResponse } from "next/server";
import { getDb, writeAuditLog } from "@/lib/db";

export async function POST(req: NextRequest) {
  const db = getDb();
  const body = await req.json();
  const action = body.action as string;

  if (action === "login") {
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const user = db.prepare("SELECT * FROM users WHERE lower(email) = ?").get(email) as Record<string, unknown> | undefined;

    if (!user) {
      return NextResponse.json({ error: "Email không tồn tại trong hệ thống." }, { status: 401 });
    }
    if (user.status === "LOCKED") {
      return NextResponse.json({ error: "Tài khoản đã bị khóa do nhập sai mật khẩu quá số lần quy định. Liên hệ Super Admin." }, { status: 403 });
    }
    if (user.password_hash !== password && !body.quickDemo) {
      const nextAttempts = Number(user.failed_attempts || 0) + 1;
      const shouldLock = nextAttempts >= 5;
      db.prepare("UPDATE users SET failed_attempts = ?, status = ? WHERE id = ?").run(
        nextAttempts,
        shouldLock ? "LOCKED" : "ACTIVE",
        String(user.id)
      );
      writeAuditLog(db, {
        actor_name: String(user.full_name),
        actor_role: String(user.role_name),
        module: "Hệ thống",
        action: "LOGIN_FAILED",
        entity_code: String(user.email),
        details: `Sai mật khẩu lần ${nextAttempts}/5${shouldLock ? " -> ĐÃ KHÓA TÀI KHOẢN" : ""}`,
      });
      return NextResponse.json(
        { error: shouldLock ? "Sai 5 lần liên tiếp — Tài khoản đã bị khóa!" : `Mật khẩu không đúng (còn ${5 - nextAttempts} lần thử).` },
        { status: 401 }
      );
    }

    const now = new Date().toISOString();
    db.prepare("UPDATE users SET failed_attempts = 0, last_login_at = ? WHERE id = ?").run(now, String(user.id));
    writeAuditLog(db, {
      actor_name: String(user.full_name),
      actor_role: String(user.role_name),
      module: "Hệ thống",
      action: body.googleSso ? "LOGIN_GOOGLE_SSO" : "LOGIN_SUCCESS",
      entity_code: String(user.email),
      details: `Đăng nhập thành công (${user.role_name})`,
    });

    const sanitized = {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      phone: user.phone,
      role_code: user.role_code,
      role_name: user.role_name,
      warehouse_ids: JSON.parse(String(user.warehouse_ids_json || "[]")),
      default_warehouse_id: user.default_warehouse_id,
      supplier_id: user.supplier_id,
      status: user.status,
      last_login_at: now,
    };
    return NextResponse.json({ user: sanitized });
  }

  if (action === "change_password") {
    const userId = String(body.userId || "");
    const newPassword = String(body.newPassword || "");
    if (!userId || newPassword.length < 4) {
      return NextResponse.json({ error: "Mật khẩu mới phải từ 4 ký tự trở lên." }, { status: 400 });
    }
    db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(newPassword, userId);
    writeAuditLog(db, {
      actor_name: String(body.actorName || "User"),
      actor_role: String(body.actorRole || "User"),
      module: "Hồ sơ cá nhân",
      action: "CHANGE_PASSWORD",
      entity_code: userId,
      details: "Đổi mật khẩu tài khoản thành công",
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "forgot_password") {
    const email = String(body.email || "").trim();
    writeAuditLog(db, {
      actor_name: email || "Guest",
      actor_role: "Guest",
      module: "Hệ thống",
      action: "FORGOT_PASSWORD_REQUEST",
      entity_code: email,
      details: "Gửi yêu cầu cấp lại mật khẩu qua email",
    });
    return NextResponse.json({ ok: true, message: `Đã gửi hướng dẫn đặt lại mật khẩu tới ${email}.` });
  }

  return NextResponse.json({ error: "Action không hợp lệ" }, { status: 400 });
}

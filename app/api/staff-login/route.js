import { createClient } from "@supabase/supabase-js";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;

const json = (body, status = 200) => Response.json(body, { status });

// POST { action: "create" | "reset" | "remove", employee_id, email?, password? }
export async function POST(req) {
  if (!SERVICE) return json({ error: "Server key missing: add SUPABASE_SERVICE_ROLE_KEY in Vercel and redeploy." }, 500);
  const token = (req.headers.get("authorization") || "").replace("Bearer ", "");
  if (!token) return json({ error: "Not logged in." }, 401);

  // 1. Check the caller is HR admin / founder
  const asUser = createClient(URL, ANON, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const { data: u } = await asUser.auth.getUser(token);
  if (!u?.user) return json({ error: "Session expired. Log in again." }, 401);
  const admin = createClient(URL, SERVICE, { auth: { persistSession: false } });
  const { data: me } = await admin.from("employees").select("app_role").eq("auth_user_id", u.user.id).maybeSingle();
  if (!me || !["hr_admin", "founder"].includes(me.app_role)) return json({ error: "Only HR admin can manage logins." }, 403);

  const { action, employee_id, email, password } = await req.json();
  const { data: emp } = await admin.from("employees").select("id, full_name, auth_user_id").eq("id", employee_id).maybeSingle();
  if (!emp) return json({ error: "Employee not found." }, 404);

  if (action === "create") {
    if (!email || !password || password.length < 6) return json({ error: "Enter an email and a password of at least 6 characters." }, 400);
    if (emp.auth_user_id) return json({ error: "This employee already has a login. Use Reset password." }, 400);
    const { data, error } = await admin.auth.admin.createUser({ email: email.trim().toLowerCase(), password, email_confirm: true, user_metadata: { full_name: emp.full_name } });
    if (error) return json({ error: error.message.includes("already") ? "This email is already used by another login." : error.message }, 400);
    await admin.from("employees").update({ auth_user_id: data.user.id, email: email.trim().toLowerCase() }).eq("id", emp.id);
    return json({ ok: true, message: `Login created for ${emp.full_name}.` });
  }
  if (action === "reset") {
    if (!emp.auth_user_id) return json({ error: "No login yet. Create one first." }, 400);
    if (!password || password.length < 6) return json({ error: "Password must be at least 6 characters." }, 400);
    const { error } = await admin.auth.admin.updateUserById(emp.auth_user_id, { password });
    if (error) return json({ error: error.message }, 400);
    return json({ ok: true, message: `Password reset for ${emp.full_name}.` });
  }
  if (action === "remove") {
    if (!emp.auth_user_id) return json({ error: "No login to remove." }, 400);
    const uid = emp.auth_user_id;
    await admin.from("employees").update({ auth_user_id: null }).eq("id", emp.id);
    await admin.auth.admin.deleteUser(uid);
    return json({ ok: true, message: `Login removed for ${emp.full_name}.` });
  }
  return json({ error: "Unknown action." }, 400);
}

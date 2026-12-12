import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

class Fail extends Error {
  status: number;
  constructor(m: string, status = 400) { super(m); this.status = status; }
}

const ROLES = ["hod", "faculty", "principal"];
const randomPassword = () => {
  const a = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const r = crypto.getRandomValues(new Uint32Array(12));
  return Array.from(r, (n) => a[n % a.length]).join("") + "#7";
};
const allowedDept = (caller: any, dept: string) =>
  caller.role === "admin" || caller.coordinator === true ||
  (caller.programmes ?? [caller.dept]).includes(dept);

function clean(p: any, role: string) {
  const name = String(p?.name ?? "").trim();
  const username = String(p?.username ?? "").trim();
  const email = String(p?.email ?? "").trim();
  if (!name || !username) throw new Fail("Name and username are required");
  if (/\s|@/.test(username)) throw new Fail("Username cannot contain spaces or @");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Fail("Invalid email");
  const programmes = Array.isArray(p?.programmes) ? p.programmes.map(String) : null;
  return {
    name, username, email, role,
    dept: role === "principal" ? "" : String(p?.dept ?? programmes?.[0] ?? ""),
    programmes: role === "hod" ? programmes : null,
    can_add_faculty: role === "hod" && p?.canAddFaculty === true,
    coordinator: role === "hod" && p?.coordinator === true,
  };
}

const dupMsg = (e: any) =>
  e?.code === "23505" ? "Username or email already exists" : (e?.message ?? "Database error");

async function createAccount(caller: any, item: any, generated: any[], bulk = false) {
  const role = String(item?.profile?.role ?? "");
  if (!ROLES.includes(role)) throw new Fail("Invalid role");
  if (caller.role === "hod") {
    if (!(caller.can_add_faculty && role === "faculty")) throw new Fail("You are not allowed to add this account", 403);
  } else if (caller.role !== "admin") throw new Fail("Not allowed", 403);
  const p = clean(item.profile, role);
  if (role !== "principal" && role !== "hod" && !p.dept) throw new Fail("Department required");
  if (role === "faculty" && !allowedDept(caller, p.dept)) throw new Fail("Department outside your assigned programmes", 403);
  if (role === "hod" && !(p.programmes?.length)) throw new Fail("Select at least one programme");
  let password = item.password ? String(item.password) : "";
  if (!password) {
    if (!bulk) throw new Fail("Password required");
    password = randomPassword();
    generated.push({ username: p.username, password });
  }
  if (password.length < 8) throw new Fail("Password must contain at least 8 characters");
  const id = String(item.id || crypto.randomUUID());
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw new Fail("Invalid ID");
  const { data: exists } = await admin.from("profiles").select("id").eq("id", id).maybeSingle();
  if (exists) throw new Fail("An account with this ID already exists");
  const authEmail = `u-${crypto.randomUUID()}@sia-erp.example.com`;
  const { data: created, error } = await admin.auth.admin.createUser({
    email: authEmail, password, email_confirm: true,
  });
  if (error || !created?.user) throw new Fail(error?.message ?? "Could not create login");
  const { error: e2 } = await admin.from("profiles").insert({ id, auth_id: created.user.id, auth_email: authEmail, ...p });
  if (e2) {
    await admin.auth.admin.deleteUser(created.user.id);
    throw new Fail(dupMsg(e2));
  }
  return id;
}

async function updateAccount(caller: any, item: any, _generated: any[]) {
  if (caller.role !== "admin") throw new Fail("Only the administrator can edit accounts", 403);
  const { data: target } = await admin.from("profiles").select("*").eq("id", String(item.id)).maybeSingle();
  if (!target) throw new Fail("Account not found", 404);
  if (target.role === "admin") throw new Fail("The administrator account cannot be edited here", 403);
  const merged = {
    name: target.name, username: target.username, email: target.email, dept: target.dept,
    programmes: target.programmes, canAddFaculty: target.can_add_faculty, coordinator: target.coordinator,
    ...(item.profile ?? {}),
  };
  const p = clean(merged, target.role);
  const { error } = await admin.from("profiles").update(p).eq("id", target.id);
  if (error) throw new Fail(dupMsg(error));
  if (item.password) {
    if (String(item.password).length < 8) throw new Fail("Password must contain at least 8 characters");
    const { error: pe } = await admin.auth.admin.updateUserById(target.auth_id, { password: String(item.password) });
    if (pe) throw new Fail(pe.message);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: u, error: ue } = await admin.auth.getUser(token);
    if (ue || !u?.user) throw new Fail("Please sign in again", 401);
    const { data: caller } = await admin.from("profiles").select("*").eq("auth_id", u.user.id).maybeSingle();
    if (!caller) throw new Fail("No account profile found", 403);
    const body = await req.json();
    const action = String(body?.action ?? "");

    if (action === "create") {
      const id = await createAccount(caller, body, []);
      return json({ ok: true, id });
    }
    if (action === "update") {
      await updateAccount(caller, body, []);
      return json({ ok: true });
    }
    if (action === "delete") {
      if (caller.role !== "admin") throw new Fail("Only the administrator can delete accounts", 403);
      const { data: t } = await admin.from("profiles").select("*").eq("id", String(body.id)).maybeSingle();
      if (!t) throw new Fail("Account not found", 404);
      if (t.role === "admin") throw new Fail("The administrator account cannot be deleted", 403);
      const { error } = await admin.auth.admin.deleteUser(t.auth_id);
      if (error) throw new Fail(error.message);
      await admin.from("profiles").delete().eq("id", t.id);
      return json({ ok: true });
    }
    if (action === "purge_faculty") {
      if (caller.role !== "admin") throw new Fail("Only the administrator can do this", 403);
      const { data: fs } = await admin.from("profiles").select("id,auth_id").eq("role", "faculty");
      for (const f of fs ?? []) {
        if (f.auth_id) await admin.auth.admin.deleteUser(f.auth_id);
        await admin.from("profiles").delete().eq("id", f.id);
      }
      return json({ ok: true, removed: fs?.length ?? 0 });
    }
    if (action === "bulk") {
      const items = Array.isArray(body.items) ? body.items : [];
      if (!items.length || items.length > 300) throw new Fail("Provide between 1 and 300 accounts");
      const generated: any[] = [], errors: string[] = [];
      let created = 0, updated = 0;
      for (const [i, item] of items.entries()) {
        try {
          const { data: ex } = await admin.from("profiles").select("id").eq("id", String(item.id ?? "")).maybeSingle();
          if (ex) { await updateAccount(caller, item, generated); updated++; }
          else { await createAccount(caller, item, generated, true); created++; }
        } catch (e) {
          errors.push(`Item ${i + 1} (${item?.profile?.username ?? "?"}): ${(e as Error).message}`);
        }
      }
      return json({ ok: errors.length === 0, created, updated, generated, errors });
    }
    throw new Fail("Unknown action");
  } catch (e) {
    const f = e instanceof Fail ? e : new Fail((e as Error)?.message ?? "Server error", 500);
    return json({ error: f.message }, f.status);
  }
});

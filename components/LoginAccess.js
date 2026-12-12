"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { Msg, Field } from "@/components/ui";

const suggest = (e) => `${(e.full_name || "staff").toLowerCase().replace(/[^a-z]+/g, ".").replace(/^\.|\.$/g, "")}.${(e.emp_code || "").toLowerCase().replace(/[^a-z0-9]/g, "")}@knkawadh.in`;

export default function LoginAccess({ emp, onChange }) {
  const [email, setEmail] = useState(emp.email || suggest(emp));
  const [password, setPassword] = useState("Knk@" + Math.floor(1000 + Math.random() * 9000));
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [shared, setShared] = useState(null);

  async function call(action) {
    if (action === "remove" && !confirm(`Remove app login for ${emp.full_name}?`)) return;
    setBusy(true); setMsg(null);
    const { data: s } = await supabase.auth.getSession();
    const r = await fetch("/api/staff-login", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${s.session?.access_token}` },
      body: JSON.stringify({ action, employee_id: emp.id, email, password }),
    });
    const d = await r.json().catch(() => ({ error: "Server error" }));
    setBusy(false);
    if (d.error) return setMsg({ t: "err", m: d.error });
    setMsg({ t: "okm", m: d.message });
    if (action !== "remove") setShared({ email: action === "create" ? email : emp.email, password });
    onChange?.();
  }

  const text = shared && `Hi ${emp.full_name}, your KNK Awadh HRMS login:\nLink: ${window.location.origin}\nEmail: ${shared.email}\nPassword: ${shared.password}\nOpen the link in Chrome → ⋮ → Add to Home screen to install the app.`;

  return (
    <div className="card" style={{ maxWidth: 640 }}>
      <h2>App login {emp.auth_user_id ? <span className="pill present">Active</span> : <span className="pill none">No login</span>}</h2>
      <Msg m={msg} />
      {!emp.auth_user_id && <Field label="Login email (can be any made-up email — nothing is sent to it)"><input value={email} onChange={(e) => setEmail(e.target.value)} /></Field>}
      {emp.auth_user_id && <div className="muted" style={{ marginBottom: 10 }}>Login email: <b>{emp.email || "—"}</b></div>}
      <Field label={emp.auth_user_id ? "New password" : "Password"}><input value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
      <div className="row">
        {!emp.auth_user_id && <button className="btn" disabled={busy} onClick={() => call("create")}>Create login</button>}
        {emp.auth_user_id && <button className="btn" disabled={busy} onClick={() => call("reset")}>Reset password</button>}
        {emp.auth_user_id && <button className="btn bad" disabled={busy} onClick={() => call("remove")}>Remove login</button>}
      </div>
      {shared && (
        <div style={{ marginTop: 14 }}>
          <label>Send this to the employee</label>
          <textarea rows={5} readOnly value={text} />
          <div className="row" style={{ marginTop: 8 }}>
            <button className="btn ghost sm" onClick={() => navigator.clipboard.writeText(text)}>Copy</button>
            <a className="btn ok sm" style={{ textDecoration: "none" }} target="_blank" rel="noreferrer"
              href={`https://wa.me/${(emp.phone || "").replace(/\D/g, "").length === 10 ? "91" + emp.phone.replace(/\D/g, "") : ""}?text=${encodeURIComponent(text)}`}>Send on WhatsApp</a>
          </div>
        </div>
      )}
    </div>
  );
}

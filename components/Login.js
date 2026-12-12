"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr("");
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) setErr(error.message === "Invalid login credentials" ? "Wrong email or password." : error.message);
    setBusy(false);
  }

  return (
    <div className="login">
      <img className="logo" src="/logo-gold.png" alt="KNK Awadh Salon & Academy" />
      <form className="card" onSubmit={submit}>
        <div className="brandc"><b>Welcome</b><div>HRMS · STAFF LOGIN</div></div>
        {err && <div className="msg err">{err}</div>}
        <label>Email</label>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" style={{ marginBottom: 12 }} />
        <label>Password</label>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" style={{ marginBottom: 16 }} />
        <button className="btn big" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
      <div className="foot">GOMTI NAGAR · DALIBAGH · MAHANAGAR</div>
    </div>
  );
}

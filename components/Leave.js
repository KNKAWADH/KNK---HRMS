"use client";
import { useEffect, useState } from "react";
import { supabase, dateNice, isManager } from "@/lib/supabase";

function countDays(f, t) {
  if (!f || !t) return 0;
  const d = (new Date(t) - new Date(f)) / 86400000 + 1;
  return d > 0 ? d : 0;
}

export default function Leave({ me }) {
  const [types, setTypes] = useState([]);
  const [mine, setMine] = useState([]);
  const [balances, setBalances] = useState([]);
  const [pending, setPending] = useState([]);
  const [form, setForm] = useState({ leave_type_id: "", from_date: "", to_date: "", reason: "" });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const [t, m, b] = await Promise.all([
      supabase.from("leave_types").select("*").order("code"),
      supabase.from("leave_requests").select("*, leave_types(code, name)").eq("employee_id", me.id).order("from_date", { ascending: false }).limit(20),
      supabase.from("leave_balances").select("*, leave_types(code, name)").eq("employee_id", me.id).eq("year", new Date().getFullYear()),
    ]);
    setTypes((t.data || []).filter((x) => x.code !== "WO"));
    setMine(m.data || []);
    setBalances(b.data || []);
    if (isManager(me)) {
      const p = await supabase.from("leave_requests")
        .select("*, leave_types(code, name), emp:employees!leave_requests_employee_id_fkey(full_name, emp_code, designations(name))")
        .eq("status", "pending").neq("employee_id", me.id).order("from_date");
      setPending(p.data || []);
    }
  }
  useEffect(() => { load(); }, []);

  async function apply(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const days = countDays(form.from_date, form.to_date);
    if (!days) { setMsg({ t: "err", m: "'To' date must be on or after 'From' date." }); setBusy(false); return; }
    const { error } = await supabase.from("leave_requests").insert({ ...form, employee_id: me.id, days });
    if (error) setMsg({ t: "err", m: error.message });
    else { setMsg({ t: "okm", m: "Leave request sent to your manager." }); setForm({ leave_type_id: "", from_date: "", to_date: "", reason: "" }); }
    await load(); setBusy(false);
  }

  async function decide(id, status) {
    const { error } = await supabase.from("leave_requests")
      .update({ status, approver_id: me.id, decided_at: new Date().toISOString() }).eq("id", id);
    if (error) setMsg({ t: "err", m: error.message });
    await load();
  }

  return (
    <>
      {msg && <div className={`msg ${msg.t}`}>{msg.m}</div>}

      {isManager(me) && (
        <div className="card">
          <h2>Pending approvals ({pending.length})</h2>
          {!pending.length && <div className="muted">Nothing to approve.</div>}
          {pending.map((r) => (
            <div key={r.id} style={{ borderBottom: "1px solid #eee", padding: "10px 0" }}>
              <b>{r.emp?.full_name}</b> <span className="muted">· {r.emp?.designations?.name}</span>
              <div>{r.leave_types?.name} · {dateNice(r.from_date)} → {dateNice(r.to_date)} ({r.days} day{r.days > 1 ? "s" : ""})</div>
              {r.reason && <div className="muted">“{r.reason}”</div>}
              <div className="row" style={{ marginTop: 8 }}>
                <button className="btn ok" onClick={() => decide(r.id, "approved")}>Approve</button>
                <button className="btn bad" onClick={() => decide(r.id, "rejected")}>Reject</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <h2>My leave balance</h2>
        <div className="stat">
          {balances.map((b) => (
            <div key={b.leave_type_id}><b>{Number(b.allotted) - Number(b.used)}</b><span>{b.leave_types?.code} left of {Number(b.allotted)}</span></div>
          ))}
          {!balances.length && <div className="muted">No balances set yet.</div>}
        </div>
      </div>

      <form className="card" onSubmit={apply}>
        <h2>Apply for leave</h2>
        <div className="muted" style={{ marginBottom: 8 }}>Leave is not allowed on Saturdays and Sundays.</div>
        <label>Leave type</label>
        <select required value={form.leave_type_id} onChange={(e) => setForm({ ...form, leave_type_id: e.target.value })}>
          <option value="">Select…</option>
          {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <div className="row">
          <div><label>From</label><input type="date" required value={form.from_date} onChange={(e) => setForm({ ...form, from_date: e.target.value, to_date: form.to_date || e.target.value })} /></div>
          <div><label>To</label><input type="date" required value={form.to_date} onChange={(e) => setForm({ ...form, to_date: e.target.value })} /></div>
        </div>
        <label>Reason</label>
        <textarea rows={2} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
        <button className="btn big" disabled={busy}>{busy ? "Sending…" : `Apply${countDays(form.from_date, form.to_date) ? ` (${countDays(form.from_date, form.to_date)} day/s)` : ""}`}</button>
      </form>

      <div className="card">
        <h2>My requests</h2>
        <table>
          <thead><tr><th>Type</th><th>Dates</th><th>Status</th></tr></thead>
          <tbody>
            {mine.map((r) => (
              <tr key={r.id}><td>{r.leave_types?.code}</td><td>{dateNice(r.from_date)} → {dateNice(r.to_date)}</td><td><span className={`pill ${r.status}`}>{r.status}</span></td></tr>
            ))}
            {!mine.length && <tr><td colSpan={3} className="muted">No requests yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

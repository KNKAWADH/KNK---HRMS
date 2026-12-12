"use client";
import { useEffect, useState } from "react";
import { supabase, getLookups, isAdmin, isManager, dateNice, countDays, downloadCSV } from "@/lib/supabase";
import { Pill, Tabs, Msg, Field } from "@/components/ui";

const EMP = "emp:employees!leave_requests_employee_id_fkey(full_name, emp_code, designations(name))";

export default function Leave({ me }) {
  const [tab, setTab] = useState(isManager(me) ? "approvals" : "apply");
  const tabs = [isManager(me) && ["approvals", "Approvals"], ["apply", "Apply leave"], ["mine", "My leave"], isManager(me) && ["all", "All requests"], isAdmin(me) && ["balances", "Leave balances"]].filter(Boolean);
  return (
    <>
      <div className="ph"><div><h1>Leave</h1><div className="sub">Saturday & Sunday leave is blocked as per KNK policy (HR can override).</div></div></div>
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      {tab === "approvals" && <Approvals me={me} />}
      {tab === "apply" && <Apply me={me} />}
      {tab === "mine" && <Mine me={me} />}
      {tab === "all" && <All />}
      {tab === "balances" && <Balances />}
    </>
  );
}

function Approvals({ me }) {
  const [rows, setRows] = useState([]);
  const [msg, setMsg] = useState(null);
  async function load() {
    const { data } = await supabase.from("leave_requests").select(`*, leave_types(code, name), ${EMP}`).eq("status", "pending").neq("employee_id", me.id).order("from_date");
    setRows(data || []);
  }
  useEffect(() => { load(); }, []);
  async function decide(id, status) {
    const { error } = await supabase.from("leave_requests").update({ status, approver_id: me.id, decided_at: new Date().toISOString() }).eq("id", id);
    setMsg(error ? { t: "err", m: error.message } : { t: "okm", m: `Leave ${status}.` }); load();
  }
  return (
    <div className="card">
      <Msg m={msg} />
      {!rows.length && <div className="muted">No pending requests. 🎉</div>}
      <table><tbody>{rows.map((r) => (
        <tr key={r.id}>
          <td><b>{r.emp?.full_name}</b><div className="muted">{r.emp?.emp_code} · {r.emp?.designations?.name}</div></td>
          <td>{r.leave_types?.name}<div className="muted">{dateNice(r.from_date)} → {dateNice(r.to_date)} · {Number(r.days)} day(s)</div></td>
          <td className="muted">{r.reason}</td>
          <td style={{ whiteSpace: "nowrap" }}><button className="btn ok sm" onClick={() => decide(r.id, "approved")}>Approve</button> <button className="btn bad sm" onClick={() => decide(r.id, "rejected")}>Reject</button></td>
        </tr>))}</tbody></table>
    </div>
  );
}

function Apply({ me }) {
  const [lk, setLk] = useState(null);
  const [emps, setEmps] = useState([]);
  const [f, setF] = useState({ employee_id: me.id, leave_type_id: "", from_date: "", to_date: "", reason: "", weekend_override: false, auto_approve: false });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const admin = isAdmin(me);
  useEffect(() => {
    getLookups().then(setLk);
    if (admin) supabase.from("employees").select("id, full_name, emp_code").not("status", "in", "(exited,inactive)").eq("archived", false).order("full_name").then(({ data }) => setEmps(data || []));
  }, []);
  const days = countDays(f.from_date, f.to_date);
  async function submit(e) {
    e.preventDefault();
    if (!days) return setMsg({ t: "err", m: "'To' date must be on or after 'From' date." });
    setBusy(true); setMsg(null);
    const row = { employee_id: f.employee_id, leave_type_id: f.leave_type_id, from_date: f.from_date, to_date: f.to_date, days, reason: f.reason, weekend_override: admin && f.weekend_override };
    const { data, error } = await supabase.from("leave_requests").insert(row).select().single();
    if (!error && admin && f.auto_approve) await supabase.from("leave_requests").update({ status: "approved", approver_id: me.id, decided_at: new Date().toISOString() }).eq("id", data.id);
    setBusy(false);
    if (error) setMsg({ t: "err", m: error.message });
    else { setMsg({ t: "okm", m: f.auto_approve ? "Leave added and approved." : "Leave request sent for approval." }); setF({ ...f, from_date: "", to_date: "", reason: "" }); }
  }
  return (
    <form className="card" onSubmit={submit} style={{ maxWidth: 640 }}>
      <Msg m={msg} />
      {admin && <Field label="Employee"><select value={f.employee_id} onChange={(e) => setF({ ...f, employee_id: e.target.value })}>{emps.map((x) => <option key={x.id} value={x.id}>{x.full_name} ({x.emp_code})</option>)}</select></Field>}
      <Field label="Leave type"><select required value={f.leave_type_id} onChange={(e) => setF({ ...f, leave_type_id: e.target.value })}><option value="">Select…</option>{lk?.leaveTypes.filter((t) => t.code !== "WO").map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></Field>
      <div className="row">
        <div className="grow"><Field label="From"><input type="date" required value={f.from_date} onChange={(e) => setF({ ...f, from_date: e.target.value, to_date: f.to_date || e.target.value })} /></Field></div>
        <div className="grow"><Field label="To"><input type="date" required value={f.to_date} onChange={(e) => setF({ ...f, to_date: e.target.value })} /></Field></div>
      </div>
      <Field label="Reason"><textarea rows={2} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></Field>
      {admin && <div className="row" style={{ marginBottom: 12 }}>
        <label style={{ display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" style={{ width: "auto" }} checked={f.weekend_override} onChange={(e) => setF({ ...f, weekend_override: e.target.checked })} /> Allow Sat/Sun (override)</label>
        <label style={{ display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" style={{ width: "auto" }} checked={f.auto_approve} onChange={(e) => setF({ ...f, auto_approve: e.target.checked })} /> Approve immediately</label>
      </div>}
      <button className="btn" disabled={busy}>{busy ? "Saving…" : `Submit${days ? ` (${days} day${days > 1 ? "s" : ""})` : ""}`}</button>
    </form>
  );
}

function Mine({ me }) {
  const [bal, setBal] = useState([]); const [req, setReq] = useState([]);
  useEffect(() => {
    supabase.from("leave_balances").select("*, leave_types(code, name)").eq("employee_id", me.id).eq("year", new Date().getFullYear()).then(({ data }) => setBal(data || []));
    supabase.from("leave_requests").select("*, leave_types(code)").eq("employee_id", me.id).order("from_date", { ascending: false }).then(({ data }) => setReq(data || []));
  }, []);
  return (
    <>
      <div className="grid g4" style={{ marginBottom: 14 }}>{bal.map((b) => <div key={b.leave_type_id} className="kpi"><span>{b.leave_types?.name}</span><b>{Number(b.allotted) - Number(b.used)}</b><div className="muted">used {Number(b.used)} of {Number(b.allotted)}</div></div>)}</div>
      <div className="card"><table><thead><tr><th>Type</th><th>From</th><th>To</th><th>Days</th><th>Status</th></tr></thead>
        <tbody>{req.map((r) => <tr key={r.id}><td>{r.leave_types?.code}</td><td>{dateNice(r.from_date)}</td><td>{dateNice(r.to_date)}</td><td>{Number(r.days)}</td><td><Pill v={r.status} /></td></tr>)}
          {!req.length && <tr><td colSpan={5} className="muted">No requests yet.</td></tr>}</tbody></table></div>
    </>
  );
}

function All() {
  const [rows, setRows] = useState([]); const [st, setSt] = useState(""); const [q, setQ] = useState("");
  useEffect(() => {
    supabase.from("leave_requests").select(`*, leave_types(code, name), ${EMP}`).order("from_date", { ascending: false }).limit(500).then(({ data }) => setRows(data || []));
  }, []);
  const shown = rows.filter((r) => (!st || r.status === st) && (!q || (r.emp?.full_name || "").toLowerCase().includes(q.toLowerCase())));
  return (
    <div className="card">
      <div className="row filters" style={{ marginBottom: 12 }}>
        <input className="grow" placeholder="Search employee…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={st} onChange={(e) => setSt(e.target.value)}><option value="">All statuses</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select>
        <button className="btn ghost" onClick={() => downloadCSV("leave_requests.csv", shown.map((r) => ({ Code: r.emp?.emp_code, Name: r.emp?.full_name, Type: r.leave_types?.name, From: r.from_date, To: r.to_date, Days: r.days, Reason: r.reason, Status: r.status })))}>⬇ Export</button>
      </div>
      <div className="tbl-wrap"><table><thead><tr><th>Employee</th><th>Type</th><th>From</th><th>To</th><th>Days</th><th>Reason</th><th>Status</th></tr></thead>
        <tbody>{shown.map((r) => <tr key={r.id}><td><b>{r.emp?.full_name}</b><div className="muted">{r.emp?.emp_code}</div></td><td>{r.leave_types?.code}</td><td>{dateNice(r.from_date)}</td><td>{dateNice(r.to_date)}</td><td>{Number(r.days)}</td><td className="muted">{r.reason}</td><td><Pill v={r.status} /></td></tr>)}</tbody></table></div>
    </div>
  );
}

function Balances() {
  const year = new Date().getFullYear();
  const [lk, setLk] = useState(null); const [rows, setRows] = useState([]); const [q, setQ] = useState(""); const [msg, setMsg] = useState(null);
  async function load() {
    const { data } = await supabase.from("leave_balances").select("*, employees(full_name, emp_code, status)").eq("year", year);
    setRows((data || []).filter((r) => r.employees?.status !== "exited"));
  }
  useEffect(() => { getLookups().then(setLk); load(); }, []);
  async function allot() {
    const { data, error } = await supabase.rpc("allot_leave_balances", { p_year: year });
    setMsg(error ? { t: "err", m: error.message } : { t: "okm", m: `${data} new balance rows created for ${year}.` }); load();
  }
  async function setAllotted(r, v) {
    const { error } = await supabase.from("leave_balances").update({ allotted: Number(v) || 0 }).eq("employee_id", r.employee_id).eq("leave_type_id", r.leave_type_id).eq("year", year);
    if (error) setMsg({ t: "err", m: error.message }); else load();
  }
  if (!lk) return null;
  const types = lk.leaveTypes.filter((t) => t.annual_quota > 0);
  const byEmp = {};
  rows.forEach((r) => { (byEmp[r.employee_id] ||= { e: r.employees, t: {} }).t[r.leave_type_id] = r; });
  const list = Object.entries(byEmp).filter(([, v]) => !q || v.e.full_name.toLowerCase().includes(q.toLowerCase())).sort((a, b) => a[1].e.full_name.localeCompare(b[1].e.full_name));
  return (
    <div className="card">
      <Msg m={msg} />
      <div className="row filters" style={{ marginBottom: 12 }}>
        <input className="grow" placeholder="Search employee…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn ghost" onClick={allot}>Allot {year} leave to everyone missing</button>
      </div>
      <div className="muted" style={{ marginBottom: 8 }}>Edit the <b>Allotted</b> number to adjust an employee's quota. "Left" updates automatically when leave is approved.</div>
      <div className="tbl-wrap"><table>
        <thead><tr><th>Employee</th>{types.map((t) => <th key={t.id}>{t.code} allotted / used / left</th>)}</tr></thead>
        <tbody>{list.map(([id, v]) => (
          <tr key={id}><td><b>{v.e.full_name}</b><div className="muted">{v.e.emp_code}</div></td>
            {types.map((t) => { const r = v.t[t.id]; return <td key={t.id}>{r ? <div className="row" style={{ flexWrap: "nowrap" }}>
              <input type="number" defaultValue={Number(r.allotted)} style={{ width: 60 }} onBlur={(e) => Number(e.target.value) !== Number(r.allotted) && setAllotted(r, e.target.value)} />
              <span className="muted">/ {Number(r.used)} /</span> <b>{Number(r.allotted) - Number(r.used)}</b></div> : "—"}</td>; })}
          </tr>))}</tbody>
      </table></div>
    </div>
  );
}

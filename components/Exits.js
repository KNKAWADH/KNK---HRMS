"use client";
import { useEffect, useState } from "react";
import { supabase, dateNice } from "@/lib/supabase";
import { Msg, Modal, Field, Pill } from "@/components/ui";

const TYPES = ["Resignation", "Termination", "Absconding", "Retirement", "Contract end"];
const STAGES = ["Initiated", "Clearance", "F&F", "Completed"];
const addDays = (d, n) => { const x = new Date(d + "T00:00:00"); x.setDate(x.getDate() + Number(n || 0)); return x.toISOString().slice(0, 10); };

export function ExitPanel({ emp, onChange }) {
  const [x, setX] = useState(undefined);
  const [tasks, setTasks] = useState([]);
  const [f, setF] = useState({ exit_type: "Resignation", resignation_date: new Date().toISOString().slice(0, 10), last_working_day: "", reason: "", notice_waived: false });
  const [msg, setMsg] = useState(null);

  async function load() {
    const { data } = await supabase.from("exits").select("*").eq("employee_id", emp.id).maybeSingle();
    setX(data);
    if (data) { const t = await supabase.from("exit_tasks").select("*").eq("exit_id", data.id).order("sort"); setTasks(t.data || []); }
  }
  useEffect(() => { load(); }, [emp.id]);
  useEffect(() => { if (!f.last_working_day) setF((p) => ({ ...p, last_working_day: addDays(p.resignation_date, emp.notice_period_days || 30) })); }, []);

  async function initiate(e) {
    e.preventDefault();
    const { error } = await supabase.from("exits").insert({ ...f, employee_id: emp.id });
    if (error) setMsg({ t: "err", m: error.message }); else { load(); onChange?.(); }
  }
  async function upd(patch) {
    const { error } = await supabase.from("exits").update(patch).eq("id", x.id);
    if (error) setMsg({ t: "err", m: error.message }); else { load(); onChange?.(); }
  }
  async function toggle(t) { await supabase.from("exit_tasks").update({ done: !t.done, done_at: !t.done ? new Date().toISOString() : null }).eq("id", t.id); load(); }

  if (x === undefined) return <div className="card">Loading…</div>;
  if (!x) return (
    <form className="card" onSubmit={initiate} style={{ maxWidth: 640 }}>
      <Msg m={msg} />
      <h2>Initiate exit</h2>
      <Field label="Exit type"><select value={f.exit_type} onChange={(e) => setF({ ...f, exit_type: e.target.value })}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
      <div className="row">
        <div className="grow"><Field label="Resignation / notice date"><input type="date" required value={f.resignation_date} onChange={(e) => setF({ ...f, resignation_date: e.target.value, last_working_day: addDays(e.target.value, f.notice_waived ? 0 : emp.notice_period_days || 30) })} /></Field></div>
        <div className="grow"><Field label={`Last working day (notice ${emp.notice_period_days || 30} days)`}><input type="date" required value={f.last_working_day} onChange={(e) => setF({ ...f, last_working_day: e.target.value })} /></Field></div>
      </div>
      <label style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 12 }}><input type="checkbox" style={{ width: "auto" }} checked={f.notice_waived} onChange={(e) => setF({ ...f, notice_waived: e.target.checked })} /> Notice period waived</label>
      <Field label="Reason"><textarea rows={2} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></Field>
      <button className="btn bad">Initiate exit</button>
    </form>
  );
  const done = tasks.filter((t) => t.done).length;
  return (
    <div className="grid g2">
      <div className="card">
        <Msg m={msg} />
        <h2>Exit details <Pill v={x.status} /></h2>
        <dl className="kv" style={{ marginBottom: 12 }}>
          <dt>Type</dt><dd>{x.exit_type}</dd>
          <dt>Resignation date</dt><dd>{dateNice(x.resignation_date)}</dd>
          <dt>Last working day</dt><dd>{dateNice(x.last_working_day)}</dd>
          <dt>Notice waived</dt><dd>{x.notice_waived ? "Yes" : "No"}</dd>
          <dt>Reason</dt><dd>{x.reason || "—"}</dd>
          <dt>15-day hold</dt><dd>₹{Number(emp.salary_hold_amount || 0).toLocaleString("en-IN")} {x.hold_released ? "· released" : "· not released"}</dd>
        </dl>
        <Field label="Stage"><select value={x.status} onChange={(e) => upd({ status: e.target.value })}>{STAGES.map((s) => <option key={s}>{s}</option>)}</select></Field>
        <div className="row">
          <div className="grow"><Field label="F&F amount (₹)"><input type="number" defaultValue={x.fnf_amount || ""} onBlur={(e) => upd({ fnf_amount: e.target.value || null })} /></Field></div>
          <label style={{ display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" style={{ width: "auto" }} checked={x.hold_released} onChange={(e) => upd({ hold_released: e.target.checked })} /> Salary hold released</label>
        </div>
        <Field label="Remarks"><textarea rows={2} defaultValue={x.remarks || ""} onBlur={(e) => upd({ remarks: e.target.value })} /></Field>
        <div className="muted">Setting stage to <b>Completed</b> marks the employee as Exited.</div>
      </div>
      <div className="card">
        <h2>Clearance checklist</h2>
        <div className="row" style={{ marginBottom: 10 }}><b>{done}/{tasks.length}</b><div className="grow progress"><div style={{ width: `${tasks.length ? (done / tasks.length) * 100 : 0}%` }} /></div></div>
        {tasks.map((t) => <div key={t.id} className={`check ${t.done ? "done" : ""}`}><input type="checkbox" checked={t.done} onChange={() => toggle(t)} /><span>{t.task}</span></div>)}
      </div>
    </div>
  );
}

export default function Exits() {
  const [rows, setRows] = useState([]);
  const [emps, setEmps] = useState([]);
  const [open, setOpen] = useState(null);
  const [pick, setPick] = useState("");
  const [st, setSt] = useState("open");
  async function load() {
    const [x, e] = await Promise.all([
      supabase.from("exits").select("*, employees(id, full_name, emp_code, notice_period_days, salary_hold_amount, designations(name))").order("resignation_date", { ascending: false }),
      supabase.from("employees").select("id, full_name, emp_code, notice_period_days, salary_hold_amount").not("status", "in", "(exited,inactive)").eq("archived", false).order("full_name"),
    ]);
    setRows(x.data || []); setEmps(e.data || []);
  }
  useEffect(() => { load(); }, []);
  const shown = rows.filter((r) => st === "all" || (st === "open" ? r.status !== "Completed" : r.status === "Completed"));
  return (
    <>
      <div className="ph"><div><h1>Exit management</h1><div className="sub">Resignations, notice period, clearance, full & final and salary-hold release.</div></div></div>
      <div className="card">
        <div className="row filters" style={{ marginBottom: 12 }}>
          <select className="grow" value={pick} onChange={(e) => setPick(e.target.value)}><option value="">Initiate exit for…</option>{emps.filter((e) => !rows.find((r) => r.employee_id === e.id)).map((e) => <option key={e.id} value={e.id}>{e.full_name} ({e.emp_code})</option>)}</select>
          <button className="btn bad" disabled={!pick} onClick={() => setOpen(emps.find((e) => e.id === pick))}>Initiate</button>
          <select value={st} onChange={(e) => setSt(e.target.value)}><option value="open">In progress</option><option value="done">Completed</option><option value="all">All</option></select>
        </div>
        <table>
          <thead><tr><th>Employee</th><th>Type</th><th>Resigned</th><th>Last day</th><th>F&F</th><th>Stage</th></tr></thead>
          <tbody>{shown.map((r) => <tr key={r.id} className="click" onClick={() => setOpen(r.employees)}>
            <td><b>{r.employees?.full_name}</b><div className="muted">{r.employees?.emp_code} · {r.employees?.designations?.name}</div></td>
            <td>{r.exit_type}</td><td>{dateNice(r.resignation_date)}</td><td>{dateNice(r.last_working_day)}</td>
            <td>{r.fnf_amount ? `₹${Number(r.fnf_amount).toLocaleString("en-IN")}` : "—"}</td><td><Pill v={r.status} /></td>
          </tr>)}
            {!shown.length && <tr><td colSpan={6} className="muted">No exits here.</td></tr>}</tbody>
        </table>
      </div>
      {open && <Modal title={`Exit — ${open.full_name}`} onClose={() => { setOpen(null); setPick(""); load(); }}><ExitPanel emp={open} onChange={load} /></Modal>}
    </>
  );
}

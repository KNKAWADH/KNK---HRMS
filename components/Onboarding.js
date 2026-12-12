"use client";
import { useEffect, useState } from "react";
import { supabase, dateNice } from "@/lib/supabase";
import { Msg, Modal, Pill } from "@/components/ui";

export function OnboardingChecklist({ empId, canEdit, onChange }) {
  const [tasks, setTasks] = useState(null);
  const [add, setAdd] = useState("");
  const [msg, setMsg] = useState(null);
  async function load() {
    const { data } = await supabase.from("onboarding_tasks").select("*").eq("employee_id", empId).order("sort");
    setTasks(data || []);
  }
  useEffect(() => { load(); }, [empId]);
  async function start() { const { error } = await supabase.rpc("start_onboarding", { p_emp: empId }); if (error) setMsg({ t: "err", m: error.message }); load(); onChange?.(); }
  async function toggle(t) {
    await supabase.from("onboarding_tasks").update({ done: !t.done, done_at: !t.done ? new Date().toISOString() : null }).eq("id", t.id);
    load(); onChange?.();
  }
  async function addTask(e) {
    e.preventDefault(); if (!add.trim()) return;
    await supabase.from("onboarding_tasks").insert({ employee_id: empId, task: add.trim(), category: "Other", sort: 99 });
    setAdd(""); load();
  }
  if (!tasks) return <div className="card">Loading…</div>;
  if (!tasks.length) return <div className="card"><Msg m={msg} /><div className="muted" style={{ marginBottom: 10 }}>No onboarding checklist yet.</div>{canEdit && <button className="btn" onClick={start}>Start onboarding checklist</button>}</div>;
  const done = tasks.filter((t) => t.done).length;
  const cats = [...new Set(tasks.map((t) => t.category || "Other"))];
  return (
    <div className="card">
      <div className="row" style={{ marginBottom: 10 }}><b>{done} of {tasks.length} done</b><div className="grow progress"><div style={{ width: `${(done / tasks.length) * 100}%` }} /></div></div>
      {cats.map((c) => <div key={c} style={{ marginBottom: 8 }}>
        <div className="muted" style={{ fontWeight: "bold", marginTop: 8 }}>{c}</div>
        {tasks.filter((t) => (t.category || "Other") === c).map((t) => (
          <div key={t.id} className={`check ${t.done ? "done" : ""}`}>
            <input type="checkbox" checked={t.done} disabled={!canEdit} onChange={() => toggle(t)} />
            <span style={{ flex: 1 }}>{t.task}</span>
            {t.done_at && <span className="muted">{dateNice(t.done_at.slice(0, 10))}</span>}
          </div>))}
      </div>)}
      {canEdit && <form className="row" onSubmit={addTask} style={{ marginTop: 10 }}><input className="grow" placeholder="Add a custom task…" value={add} onChange={(e) => setAdd(e.target.value)} /><button className="btn ghost">Add</button></form>}
    </div>
  );
}

export default function Onboarding({ me }) {
  const [rows, setRows] = useState([]);
  const [emps, setEmps] = useState([]);
  const [open, setOpen] = useState(null);
  const [pick, setPick] = useState("");
  const [showDone, setShowDone] = useState(false);
  async function load() {
    const [t, e] = await Promise.all([
      supabase.from("onboarding_tasks").select("employee_id, done"),
      supabase.from("employees").select("id, full_name, emp_code, status, date_of_joining, designations(name), branches(name)").not("status", "in", "(exited,inactive)").eq("archived", false).order("date_of_joining", { ascending: false }),
    ]);
    const prog = {};
    (t.data || []).forEach((x) => { const p = (prog[x.employee_id] ||= { n: 0, d: 0 }); p.n++; if (x.done) p.d++; });
    setEmps(e.data || []);
    setRows((e.data || []).filter((x) => prog[x.id]).map((x) => ({ ...x, ...prog[x.id] })));
  }
  useEffect(() => { load(); }, []);
  async function start() {
    if (!pick) return;
    await supabase.rpc("start_onboarding", { p_emp: pick }); setPick(""); load(); setOpen(emps.find((e) => e.id === pick));
  }
  const shown = rows.filter((r) => showDone || r.d < r.n);
  return (
    <>
      <div className="ph"><div><h1>Onboarding</h1><div className="sub">New joiner checklists — documents, letters, uniform, ID card, training, probation review.</div></div></div>
      <div className="card">
        <div className="row filters" style={{ marginBottom: 12 }}>
          <select className="grow" value={pick} onChange={(e) => setPick(e.target.value)}><option value="">Start checklist for an employee…</option>{emps.filter((e) => !rows.find((r) => r.id === e.id)).map((e) => <option key={e.id} value={e.id}>{e.full_name} ({e.emp_code})</option>)}</select>
          <button className="btn" disabled={!pick} onClick={start}>Start</button>
          <label style={{ display: "flex", gap: 6, alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: "auto" }} checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> Show completed</label>
        </div>
        <table>
          <thead><tr><th>Employee</th><th>Joined</th><th>Status</th><th style={{ width: "35%" }}>Progress</th></tr></thead>
          <tbody>{shown.map((r) => <tr key={r.id} className="click" onClick={() => setOpen(r)}>
            <td><b>{r.full_name}</b><div className="muted">{r.emp_code} · {r.designations?.name}</div></td>
            <td>{dateNice(r.date_of_joining)}</td><td><Pill v={r.status} /></td>
            <td><div className="row" style={{ flexWrap: "nowrap" }}><div className="grow progress"><div style={{ width: `${(r.d / r.n) * 100}%` }} /></div><span className="muted">{r.d}/{r.n}</span></div></td>
          </tr>)}
            {!shown.length && <tr><td colSpan={4} className="muted">No open onboarding checklists. New employees added from the Employees page get one automatically.</td></tr>}</tbody>
        </table>
      </div>
      {open && <Modal title={`Onboarding — ${open.full_name}`} onClose={() => { setOpen(null); load(); }}><OnboardingChecklist empId={open.id} canEdit onChange={load} /></Modal>}
    </>
  );
}

"use client";
import { useEffect, useState } from "react";
import { supabase, getLookups } from "@/lib/supabase";
import { Msg, Modal, Field, Tabs } from "@/components/ui";

const fmt = (t) => { if (!t) return ""; const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };

export default function Shifts() {
  const [tab, setTab] = useState("assign");
  const [shifts, setShifts] = useState([]);
  const [emps, setEmps] = useState([]);
  const [lk, setLk] = useState(null);
  const [msg, setMsg] = useState(null);
  const [edit, setEdit] = useState(null);
  const [sel, setSel] = useState({}); const [bulk, setBulk] = useState(""); const [br, setBr] = useState(""); const [q, setQ] = useState("");

  async function load() {
    const [s, e] = await Promise.all([
      supabase.from("shifts").select("*").order("start_time"),
      supabase.from("employees").select("id, full_name, emp_code, shift_id, branch_id, designations(name)").not("status", "in", "(exited,inactive)").eq("archived", false).order("full_name"),
    ]);
    setShifts(s.data || []); setEmps(e.data || []);
    getLookups(true).then(setLk);
  }
  useEffect(() => { load(); }, []);

  async function assign(ids, shift_id) {
    const { error } = await supabase.from("employees").update({ shift_id: shift_id || null }).in("id", ids);
    setMsg(error ? { t: "err", m: error.message } : { t: "okm", m: `Shift updated for ${ids.length} employee(s).` });
    setSel({}); load();
  }
  async function saveShift(e) {
    e.preventDefault();
    const row = { name: edit.name || `${fmt(edit.start_time)} – ${fmt(edit.end_time)}`, start_time: edit.start_time, end_time: edit.end_time, grace_min: Number(edit.grace_min) || 0, half_day_after_min: Number(edit.half_day_after_min) || 120 };
    const { error } = edit.id ? await supabase.from("shifts").update(row).eq("id", edit.id) : await supabase.from("shifts").insert(row);
    if (error) return setMsg({ t: "err", m: error.message });
    setEdit(null); setMsg({ t: "okm", m: "Shift saved." }); load();
  }
  async function del(s) {
    if (!confirm(`Delete shift "${s.name}"?`)) return;
    const { error } = await supabase.from("shifts").delete().eq("id", s.id);
    setMsg(error ? { t: "err", m: "Can't delete — move employees off this shift first." } : { t: "okm", m: "Shift deleted." }); load();
  }

  const count = (id) => emps.filter((e) => e.shift_id === id).length;
  const shown = emps.filter((e) => (!br || e.branch_id === br) && (!q || e.full_name.toLowerCase().includes(q.toLowerCase())));
  const ids = Object.keys(sel).filter((k) => sel[k]);

  return (
    <>
      <div className="ph"><div><h1>Shifts</h1><div className="sub">{shifts.length} shifts · {emps.filter((e) => !e.shift_id).length} staff without a shift</div></div>
        <button className="btn" onClick={() => setEdit({ name: "", start_time: "10:30", end_time: "20:00", grace_min: 10, half_day_after_min: 120 })}>+ New shift</button></div>
      <Msg m={msg} />
      <Tabs tabs={[["assign", "Assign staff"], ["list", "Shift list"]]} value={tab} onChange={setTab} />
      {tab === "list" && (
        <div className="card"><table>
          <thead><tr><th>Shift</th><th>Start</th><th>End</th><th>Grace</th><th>Staff</th><th></th></tr></thead>
          <tbody>{shifts.map((s) => <tr key={s.id}><td><b>{s.name}</b></td><td>{fmt(s.start_time)}</td><td>{fmt(s.end_time)}</td><td>{s.grace_min} min</td><td>{count(s.id)}</td>
            <td style={{ whiteSpace: "nowrap" }}><button className="btn sm ghost" onClick={() => setEdit({ ...s, start_time: s.start_time.slice(0, 5), end_time: s.end_time.slice(0, 5) })}>Edit</button> <button className="btn sm bad" onClick={() => del(s)}>Delete</button></td></tr>)}</tbody>
        </table></div>
      )}
      {tab === "assign" && (
        <div className="card">
          <div className="row filters" style={{ marginBottom: 12 }}>
            <input className="grow" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
            <select value={br} onChange={(e) => setBr(e.target.value)}><option value="">All branches</option>{lk?.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
            <select value={bulk} onChange={(e) => setBulk(e.target.value)}><option value="">Choose shift…</option>{shifts.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
            <button className="btn" disabled={!ids.length || !bulk} onClick={() => assign(ids, bulk)}>Assign to {ids.length} selected</button>
          </div>
          <div className="tbl-wrap"><table>
            <thead><tr><th style={{ width: 30 }}><input type="checkbox" style={{ width: "auto" }} onChange={(e) => setSel(Object.fromEntries(shown.map((x) => [x.id, e.target.checked])))} /></th><th>Employee</th><th>Designation</th><th>Current shift</th></tr></thead>
            <tbody>{shown.map((e) => <tr key={e.id}>
              <td><input type="checkbox" style={{ width: "auto" }} checked={!!sel[e.id]} onChange={(x) => setSel({ ...sel, [e.id]: x.target.checked })} /></td>
              <td><b>{e.full_name}</b><div className="muted">{e.emp_code}</div></td><td>{e.designations?.name}</td>
              <td><select value={e.shift_id || ""} onChange={(x) => assign([e.id], x.target.value)} style={{ width: 220 }}><option value="">— No shift —</option>{shifts.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></td>
            </tr>)}</tbody>
          </table></div>
        </div>
      )}
      {edit && <Modal narrow title={edit.id ? "Edit shift" : "New shift"} onClose={() => setEdit(null)}>
        <form onSubmit={saveShift}>
          <div className="row"><div className="grow"><Field label="Start"><input type="time" required value={edit.start_time} onChange={(e) => setEdit({ ...edit, start_time: e.target.value })} /></Field></div>
            <div className="grow"><Field label="End"><input type="time" required value={edit.end_time} onChange={(e) => setEdit({ ...edit, end_time: e.target.value })} /></Field></div></div>
          <Field label="Name (leave blank to auto-name)"><input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
          <div className="row"><div className="grow"><Field label="Grace time (min) before late mark"><input type="number" value={edit.grace_min} onChange={(e) => setEdit({ ...edit, grace_min: e.target.value })} /></Field></div>
            <div className="grow"><Field label="Half day if late more than (min)"><input type="number" value={edit.half_day_after_min} onChange={(e) => setEdit({ ...edit, half_day_after_min: e.target.value })} /></Field></div></div>
          <button className="btn">Save shift</button>
        </form>
      </Modal>}
    </>
  );
}

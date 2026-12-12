"use client";
import { useEffect, useState } from "react";
import { supabase, getLookups, dateNice } from "@/lib/supabase";
import { Msg, Tabs } from "@/components/ui";

export default function Settings() {
  const [tab, setTab] = useState("branches");
  const [msg, setMsg] = useState(null);
  const done = (error, ok = "Saved.") => { setMsg(error ? { t: "err", m: error.message } : { t: "okm", m: ok }); getLookups(true); };
  return (
    <>
      <div className="ph"><div><h1>Settings</h1><div className="sub">Company masters used across the HRMS.</div></div></div>
      <Msg m={msg} />
      <Tabs tabs={[["branches", "Branches"], ["designations", "Designations"], ["holidays", "Holidays"], ["leavetypes", "Leave types"]]} value={tab} onChange={(t) => { setTab(t); setMsg(null); }} />
      {tab === "branches" && <Branches done={done} />}
      {tab === "designations" && <Designations done={done} />}
      {tab === "holidays" && <Holidays done={done} />}
      {tab === "leavetypes" && <LeaveTypes done={done} />}
    </>
  );
}

function Branches({ done }) {
  const [rows, setRows] = useState([]);
  const load = () => supabase.from("branches").select("*").order("name").then(({ data }) => setRows(data || []));
  useEffect(() => { load(); }, []);
  async function save(b, k, v) { const { error } = await supabase.from("branches").update({ [k]: v === "" ? null : v }).eq("id", b.id); done(error); load(); }
  return (
    <div className="card">
      <div className="muted" style={{ marginBottom: 10 }}>Add latitude & longitude (from Google Maps → right-click the branch → copy the numbers) to switch on the location check for punching.</div>
      <div className="tbl-wrap"><table>
        <thead><tr><th>Code</th><th>Name</th><th>Address</th><th>Latitude</th><th>Longitude</th><th>Radius (m)</th></tr></thead>
        <tbody>{rows.map((b) => <tr key={b.id}><td><b>{b.code}</b></td>
          {["name", "address", "latitude", "longitude", "geofence_m"].map((k) => <td key={k}><input defaultValue={b[k] ?? ""} onBlur={(e) => String(e.target.value) !== String(b[k] ?? "") && save(b, k, e.target.value)} /></td>)}
        </tr>)}</tbody>
      </table></div>
    </div>
  );
}

function Designations({ done }) {
  const [rows, setRows] = useState([]); const [deps, setDeps] = useState([]);
  const [n, setN] = useState({ name: "", department_id: "", level: 4, default_app_role: "employee" });
  const load = () => {
    supabase.from("designations").select("*, departments(name)").order("level").order("name").then(({ data }) => setRows(data || []));
    supabase.from("departments").select("*").order("name").then(({ data }) => setDeps(data || []));
  };
  useEffect(() => { load(); }, []);
  async function add(e) {
    e.preventDefault();
    const code = n.name.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 6) + Math.floor(Math.random() * 90 + 10);
    const { error } = await supabase.from("designations").insert({ ...n, code, level: Number(n.level) });
    done(error, "Designation added."); setN({ ...n, name: "" }); load();
  }
  async function upd(d, k, v) { const { error } = await supabase.from("designations").update({ [k]: v }).eq("id", d.id); done(error); load(); }
  return (
    <div className="card">
      <form className="row filters" onSubmit={add} style={{ marginBottom: 12 }}>
        <input className="grow" required placeholder="New designation name" value={n.name} onChange={(e) => setN({ ...n, name: e.target.value })} />
        <select required value={n.department_id} onChange={(e) => setN({ ...n, department_id: e.target.value })}><option value="">Department…</option>{deps.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
        <select value={n.level} onChange={(e) => setN({ ...n, level: e.target.value })}>{[1, 2, 3, 4, 5, 6].map((l) => <option key={l} value={l}>Level {l}</option>)}</select>
        <button className="btn">Add</button>
      </form>
      <table><thead><tr><th>Designation</th><th>Department</th><th>Level</th><th>Default app access</th></tr></thead>
        <tbody>{rows.map((d) => <tr key={d.id}><td><input defaultValue={d.name} onBlur={(e) => e.target.value !== d.name && upd(d, "name", e.target.value)} /></td>
          <td><select value={d.department_id} onChange={(e) => upd(d, "department_id", e.target.value)}>{deps.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></td>
          <td><select value={d.level} onChange={(e) => upd(d, "level", Number(e.target.value))}>{[1, 2, 3, 4, 5, 6].map((l) => <option key={l} value={l}>{l}</option>)}</select></td>
          <td><select value={d.default_app_role} onChange={(e) => upd(d, "default_app_role", e.target.value)}><option value="employee">Staff</option><option value="supervisor">Supervisor</option><option value="branch_manager">Branch manager</option><option value="hr_admin">HR admin</option></select></td>
        </tr>)}</tbody></table>
    </div>
  );
}

function Holidays({ done }) {
  const [rows, setRows] = useState([]); const [n, setN] = useState({ holiday_on: "", name: "" });
  const load = () => supabase.from("holidays").select("*").order("holiday_on").then(({ data }) => setRows(data || []));
  useEffect(() => { load(); }, []);
  async function add(e) { e.preventDefault(); const { error } = await supabase.from("holidays").insert(n); done(error, "Holiday added."); setN({ holiday_on: "", name: "" }); load(); }
  async function del(h) { const { error } = await supabase.from("holidays").delete().eq("id", h.id); done(error, "Deleted."); load(); }
  return (
    <div className="card" style={{ maxWidth: 700 }}>
      <form className="row filters" onSubmit={add} style={{ marginBottom: 12 }}>
        <input type="date" required value={n.holiday_on} onChange={(e) => setN({ ...n, holiday_on: e.target.value })} />
        <input className="grow" required placeholder="Holiday name" value={n.name} onChange={(e) => setN({ ...n, name: e.target.value })} />
        <button className="btn">Add</button>
      </form>
      <table><tbody>{rows.map((h) => <tr key={h.id}><td>{dateNice(h.holiday_on)}</td><td>{h.name}</td><td style={{ textAlign: "right" }}><button className="btn sm ghost" onClick={() => del(h)}>Delete</button></td></tr>)}</tbody></table>
    </div>
  );
}

function LeaveTypes({ done }) {
  const [rows, setRows] = useState([]); const [n, setN] = useState({ code: "", name: "", annual_quota: 0 });
  const load = () => supabase.from("leave_types").select("*").order("code").then(({ data }) => setRows(data || []));
  useEffect(() => { load(); }, []);
  async function upd(t, k, v) { const { error } = await supabase.from("leave_types").update({ [k]: v }).eq("id", t.id); done(error); load(); }
  async function add(e) { e.preventDefault(); const { error } = await supabase.from("leave_types").insert({ ...n, code: n.code.toUpperCase(), annual_quota: Number(n.annual_quota) }); done(error, "Leave type added."); setN({ code: "", name: "", annual_quota: 0 }); load(); }
  return (
    <div className="card" style={{ maxWidth: 800 }}>
      <div className="muted" style={{ marginBottom: 10 }}>After changing a yearly quota, use <b>Leave → Leave balances → Allot</b> for new employees, or edit individual balances there.</div>
      <table><thead><tr><th>Code</th><th>Name</th><th>Yearly quota</th><th>Paid</th><th>Carry forward</th></tr></thead>
        <tbody>{rows.map((t) => <tr key={t.id}><td><b>{t.code}</b></td>
          <td><input defaultValue={t.name} onBlur={(e) => e.target.value !== t.name && upd(t, "name", e.target.value)} /></td>
          <td><input type="number" defaultValue={Number(t.annual_quota)} style={{ width: 80 }} onBlur={(e) => Number(e.target.value) !== Number(t.annual_quota) && upd(t, "annual_quota", Number(e.target.value))} /></td>
          <td><input type="checkbox" style={{ width: "auto" }} checked={t.is_paid} onChange={(e) => upd(t, "is_paid", e.target.checked)} /></td>
          <td><input type="checkbox" style={{ width: "auto" }} checked={t.carry_forward} onChange={(e) => upd(t, "carry_forward", e.target.checked)} /></td>
        </tr>)}</tbody></table>
      <form className="row filters" onSubmit={add} style={{ marginTop: 12 }}>
        <input required placeholder="Code e.g. ML" value={n.code} onChange={(e) => setN({ ...n, code: e.target.value })} style={{ width: 120, minWidth: 0 }} />
        <input className="grow" required placeholder="Name" value={n.name} onChange={(e) => setN({ ...n, name: e.target.value })} />
        <input type="number" placeholder="Quota" value={n.annual_quota} onChange={(e) => setN({ ...n, annual_quota: e.target.value })} style={{ width: 100, minWidth: 0 }} />
        <button className="btn">Add type</button>
      </form>
    </div>
  );
}

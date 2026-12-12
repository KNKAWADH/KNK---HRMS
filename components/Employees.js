"use client";
import { useEffect, useState } from "react";
import { supabase, getLookups, isAdmin, dateNice, downloadCSV } from "@/lib/supabase";
import { Pill, useSort, Msg } from "@/components/ui";
import EmployeeForm from "@/components/EmployeeForm";
import EmployeeProfile from "@/components/EmployeeProfile";
import ImportEmployees from "@/components/ImportEmployees";

const ACTIVE = (e) => !e.archived && !["exited", "inactive"].includes(e.status);
const money = (n) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;

export default function Employees({ me }) {
  const admin = isAdmin(me);
  const [list, setList] = useState([]);
  const [lk, setLk] = useState(null);
  const [q, setQ] = useState(""); const [br, setBr] = useState(""); const [dg, setDg] = useState(""); const [stt, setStt] = useState("active");
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const [openId, setOpenId] = useState(null);
  const [sel, setSel] = useState({});
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const { sort, Th } = useSort("full_name");

  async function load() {
    const { data } = await supabase.from("employees")
      .select("id, emp_code, full_name, phone, email, status, archived, gender, dob, date_of_joining, probation_end, monthly_salary, employment_type, branch_id, designation_id, auth_user_id, branches(name), designations(name, departments(name)), shifts(name), boss:reports_to(full_name)")
      .order("full_name");
    setList(data || []); setSel({});
  }
  useEffect(() => { load(); getLookups().then(setLk); }, []);

  const match = (e) => {
    if (stt === "active") return ACTIVE(e);
    if (stt === "archived") return e.archived;
    if (stt === "all") return true;
    return !e.archived && e.status === stt;
  };
  const shown = sort(list.filter((e) => match(e) && (!br || e.branch_id === br) && (!dg || e.designation_id === dg) &&
    (!q || `${e.full_name} ${e.emp_code} ${e.phone}`.toLowerCase().includes(q.toLowerCase()))),
    (r, k) => k === "branch" ? r.branches?.name : k === "desig" ? r.designations?.name : k === "monthly_salary" ? Number(r.monthly_salary || 0) : r[k]);

  const ids = Object.keys(sel).filter((k) => sel[k]);
  const demo = list.filter((e) => e.phone === "0000000000");
  const active = list.filter(ACTIVE);
  const payroll = active.reduce((s, e) => s + Number(e.monthly_salary || 0), 0);

  async function bulk(kind, targetIds = ids) {
    if (!targetIds.length) return;
    const names = list.filter((e) => targetIds.includes(e.id)).map((e) => e.full_name);
    const label = { active: "mark ACTIVE", inactive: "mark INACTIVE", archive: "ARCHIVE (hide)", restore: "RESTORE", delete: "PERMANENTLY DELETE" }[kind];
    if (!confirm(`${label} ${targetIds.length} employee(s)?\n\n${names.slice(0, 15).join(", ")}${names.length > 15 ? "…" : ""}${kind === "delete" ? "\n\nThis also deletes their attendance, leave and other records. It cannot be undone." : ""}`)) return;
    setBusy(true); setMsg(null);
    let error;
    if (kind === "delete") ({ error } = await supabase.rpc("delete_employees", { p_ids: targetIds }));
    else {
      const patch = kind === "active" ? { status: "confirmed", archived: false } : kind === "inactive" ? { status: "inactive" } : kind === "archive" ? { archived: true } : { archived: false };
      ({ error } = await supabase.from("employees").update(patch).in("id", targetIds));
    }
    setBusy(false);
    setMsg(error ? { t: "err", m: error.message } : { t: "okm", m: `Done — ${targetIds.length} employee(s) updated.` });
    load();
  }

  function exportCSV() {
    downloadCSV("knk_employees.csv", shown.map((e) => ({
      "Emp Code": e.emp_code, Name: e.full_name, Phone: e.phone, Email: e.email, Branch: e.branches?.name, Department: e.designations?.departments?.name,
      Designation: e.designations?.name, "Reports To": e.boss?.full_name, Shift: e.shifts?.name, "Date of Joining": e.date_of_joining,
      Status: e.archived ? "archived" : e.status, Type: e.employment_type, ...(admin ? { "Monthly Salary": e.monthly_salary } : {}),
    })));
  }

  return (
    <>
      <div className="ph">
        <div><h1>Employees</h1><div className="sub">{shown.length} shown · {active.length} active · {list.filter((e) => e.status === "inactive" && !e.archived).length} inactive · {list.filter((e) => e.archived).length} archived</div></div>
        <div className="row">
          <button className="btn ghost" onClick={exportCSV}>⬇ Export</button>
          {admin && <button className="btn ghost" onClick={() => setImporting(true)}>⬆ Import Excel</button>}
          {admin && <button className="btn" onClick={() => setAdding(true)}>+ Add employee</button>}
        </div>
      </div>
      <Msg m={msg} />
      {admin && (
        <div className="grid g4" style={{ marginBottom: 14 }}>
          <div className="kpi"><span>Active employees</span><b>{active.length}</b></div>
          <div className="kpi"><span>Monthly salary (active)</span><b>{money(payroll)}</b></div>
          <div className="kpi"><span>Average salary</span><b>{money(active.filter((e) => e.monthly_salary).length ? payroll / active.filter((e) => e.monthly_salary).length : 0)}</b></div>
          <div className="kpi"><span>Shifts in use</span><b>{new Set(active.map((e) => e.shifts?.name).filter(Boolean)).size}</b></div>
        </div>
      )}
      {admin && demo.length > 0 && (
        <div className="msg" style={{ background: "#F8EBD3", color: "#6A4325", display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span><b>{demo.length} demo/test employees</b> (phone 0000000000) are still in the system.</span>
          <button className="btn sm ghost" disabled={busy} onClick={() => bulk("archive", demo.map((e) => e.id))}>Archive all demo</button>
          <button className="btn sm bad" disabled={busy} onClick={() => bulk("delete", demo.map((e) => e.id))}>Delete all demo</button>
        </div>
      )}
      <div className="card">
        <div className="row filters" style={{ marginBottom: 12 }}>
          <input className="grow" placeholder="Search name, code, phone…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select value={br} onChange={(e) => setBr(e.target.value)}><option value="">All branches</option>{lk?.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
          <select value={dg} onChange={(e) => setDg(e.target.value)}><option value="">All designations</option>{lk?.designations.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
          <select value={stt} onChange={(e) => { setStt(e.target.value); setSel({}); }}>
            <option value="active">Active</option><option value="inactive">Inactive</option><option value="onboarding">Onboarding</option><option value="probation">Probation</option>
            <option value="confirmed">Confirmed</option><option value="notice">On notice</option><option value="exited">Exited</option><option value="archived">Archived</option><option value="all">All</option>
          </select>
        </div>
        {admin && ids.length > 0 && (
          <div className="row" style={{ background: "#FBF4E8", padding: "8px 10px", borderRadius: 8, marginBottom: 10 }}>
            <b>{ids.length} selected</b>
            <button className="btn sm ok" disabled={busy} onClick={() => bulk("active")}>Mark Active</button>
            <button className="btn sm ghost" disabled={busy} onClick={() => bulk("inactive")}>Mark Inactive</button>
            {stt === "archived" ? <button className="btn sm ghost" disabled={busy} onClick={() => bulk("restore")}>Restore</button>
              : <button className="btn sm ghost" disabled={busy} onClick={() => bulk("archive")}>Archive</button>}
            <button className="btn sm bad" disabled={busy} onClick={() => bulk("delete")}>Delete</button>
            <button className="btn sm ghost" onClick={() => setSel({})}>Clear</button>
          </div>
        )}
        <div className="tbl-wrap">
          <table>
            <thead><tr>
              {admin && <th style={{ width: 30 }}><input type="checkbox" style={{ width: "auto" }} checked={shown.length > 0 && shown.every((e) => sel[e.id])} onChange={(e) => setSel(Object.fromEntries(shown.map((x) => [x.id, e.target.checked])))} /></th>}
              <Th k="emp_code">Code</Th><Th k="full_name">Name</Th><Th k="desig">Designation</Th><Th k="branch">Branch</Th><th>Shift</th><Th k="date_of_joining">Joined</Th>
              {admin && <Th k="monthly_salary">Salary</Th>}<Th k="status">Status</Th>
            </tr></thead>
            <tbody>
              {shown.map((e) => (
                <tr key={e.id} className="click" onClick={() => setOpenId(e.id)}>
                  {admin && <td onClick={(x) => x.stopPropagation()}><input type="checkbox" style={{ width: "auto" }} checked={!!sel[e.id]} onChange={(x) => setSel({ ...sel, [e.id]: x.target.checked })} /></td>}
                  <td className="muted">{e.emp_code}</td>
                  <td><b>{e.full_name}</b><div className="muted">{e.phone}{e.auth_user_id ? " · 🔑" : ""}</div></td>
                  <td>{e.designations?.name}<div className="muted">{e.designations?.departments?.name}</div></td>
                  <td>{e.branches?.name?.replace("KNK Awadh – ", "")}</td>
                  <td className="muted">{e.shifts?.name || "—"}</td>
                  <td>{dateNice(e.date_of_joining)}</td>
                  {admin && <td>{e.monthly_salary ? money(e.monthly_salary) : <span className="muted">—</span>}</td>}
                  <td>{e.archived ? <Pill v="none" label="archived" /> : <Pill v={e.status === "inactive" ? "week_off" : e.status} label={e.status} />}</td>
                </tr>
              ))}
              {!shown.length && <tr><td colSpan={9} className="muted">No employees match these filters.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      {adding && <EmployeeForm onClose={() => setAdding(false)} onSaved={(r) => { setAdding(false); load(); setOpenId(r.id); }} />}
      {importing && <ImportEmployees onClose={() => { setImporting(false); load(); }} onDone={load} />}
      {openId && <EmployeeProfile me={me} empId={openId} modal onClose={() => { setOpenId(null); load(); }} />}
    </>
  );
}

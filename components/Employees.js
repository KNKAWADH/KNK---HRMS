"use client";
import { useEffect, useState } from "react";
import { supabase, getLookups, isAdmin, dateNice, downloadCSV } from "@/lib/supabase";
import { Pill, useSort } from "@/components/ui";
import EmployeeForm from "@/components/EmployeeForm";
import EmployeeProfile from "@/components/EmployeeProfile";

export default function Employees({ me }) {
  const [list, setList] = useState([]);
  const [lk, setLk] = useState(null);
  const [q, setQ] = useState(""); const [br, setBr] = useState(""); const [dg, setDg] = useState(""); const [stt, setStt] = useState("active");
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState(null);
  const { sort, Th } = useSort("full_name");

  async function load() {
    const { data } = await supabase.from("employees")
      .select("id, emp_code, full_name, phone, email, status, gender, dob, date_of_joining, probation_end, monthly_salary, employment_type, branch_id, designation_id, branches(name), designations(name, departments(name)), shifts(name), boss:reports_to(full_name)")
      .order("full_name");
    setList(data || []);
  }
  useEffect(() => { load(); getLookups().then(setLk); }, []);

  const shown = sort(list.filter((e) =>
    (stt === "all" || (stt === "active" ? e.status !== "exited" : e.status === stt)) &&
    (!br || e.branch_id === br) && (!dg || e.designation_id === dg) &&
    (!q || `${e.full_name} ${e.emp_code} ${e.phone}`.toLowerCase().includes(q.toLowerCase()))
  ), (r, k) => k === "branch" ? r.branches?.name : k === "desig" ? r.designations?.name : r[k]);

  function exportCSV() {
    downloadCSV("knk_employees.csv", shown.map((e) => ({
      "Emp Code": e.emp_code, Name: e.full_name, Phone: e.phone, Email: e.email, Branch: e.branches?.name, Department: e.designations?.departments?.name,
      Designation: e.designations?.name, "Reports To": e.boss?.full_name, Shift: e.shifts?.name, "Date of Joining": e.date_of_joining,
      "Probation End": e.probation_end, Status: e.status, Type: e.employment_type, ...(isAdmin(me) ? { "Monthly Salary": e.monthly_salary } : {}),
    })));
  }

  return (
    <>
      <div className="ph">
        <div><h1>Employees</h1><div className="sub">{shown.length} of {list.length} records</div></div>
        <div className="row">
          <button className="btn ghost" onClick={exportCSV}>⬇ Export</button>
          {isAdmin(me) && <button className="btn" onClick={() => setAdding(true)}>+ Add employee</button>}
        </div>
      </div>
      <div className="card">
        <div className="row filters" style={{ marginBottom: 12 }}>
          <input className="grow" placeholder="Search name, code, phone…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select value={br} onChange={(e) => setBr(e.target.value)}><option value="">All branches</option>{lk?.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
          <select value={dg} onChange={(e) => setDg(e.target.value)}><option value="">All designations</option>{lk?.designations.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
          <select value={stt} onChange={(e) => setStt(e.target.value)}>
            <option value="active">Active</option><option value="onboarding">Onboarding</option><option value="probation">Probation</option>
            <option value="confirmed">Confirmed</option><option value="notice">On notice</option><option value="exited">Exited</option><option value="all">All</option>
          </select>
        </div>
        <div className="tbl-wrap">
          <table>
            <thead><tr><Th k="emp_code">Code</Th><Th k="full_name">Name</Th><Th k="desig">Designation</Th><Th k="branch">Branch</Th><th>Reports to</th><th>Shift</th><Th k="date_of_joining">Joined</Th><Th k="status">Status</Th></tr></thead>
            <tbody>
              {shown.map((e) => (
                <tr key={e.id} className="click" onClick={() => setOpenId(e.id)}>
                  <td className="muted">{e.emp_code}</td>
                  <td><b>{e.full_name}</b><div className="muted">{e.phone}</div></td>
                  <td>{e.designations?.name}<div className="muted">{e.designations?.departments?.name}</div></td>
                  <td>{e.branches?.name?.replace("KNK Awadh – ", "")}</td>
                  <td className="muted">{e.boss?.full_name || "—"}</td>
                  <td className="muted">{e.shifts?.name || "—"}</td>
                  <td>{dateNice(e.date_of_joining)}</td>
                  <td><Pill v={e.status} /></td>
                </tr>
              ))}
              {!shown.length && <tr><td colSpan={8} className="muted">No employees match these filters.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      {adding && <EmployeeForm onClose={() => setAdding(false)} onSaved={(r) => { setAdding(false); load(); setOpenId(r.id); }} />}
      {openId && <EmployeeProfile me={me} empId={openId} modal onClose={() => { setOpenId(null); load(); }} />}
    </>
  );
}

"use client";
import { Fragment, useEffect, useState } from "react";
import { supabase, isAdmin } from "@/lib/supabase";

export default function Team({ me }) {
  const [list, setList] = useState([]);
  const [q, setQ] = useState("");
  const [desig, setDesig] = useState("");
  const [open, setOpen] = useState(null);

  useEffect(() => {
    supabase.from("employees")
      .select("id, emp_code, full_name, phone, email, status, app_role, date_of_joining, branches(name), designations(name, level), shifts(name), boss:reports_to(full_name)")
      .neq("status", "exited").order("full_name")
      .then(({ data }) => setList(data || []));
  }, []);

  const desigs = [...new Set(list.map((e) => e.designations?.name).filter(Boolean))].sort();
  const shown = list.filter((e) =>
    (!desig || e.designations?.name === desig) &&
    (!q || (e.full_name + " " + e.emp_code).toLowerCase().includes(q.toLowerCase())));

  return (
    <div className="card">
      <h2>Staff ({shown.length})</h2>
      <div className="row">
        <input placeholder="Search name or code…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={desig} onChange={(e) => setDesig(e.target.value)}>
          <option value="">All designations</option>
          {desigs.map((d) => <option key={d}>{d}</option>)}
        </select>
      </div>
      <table>
        <thead><tr><th>Name</th><th>Designation</th><th>Shift</th></tr></thead>
        <tbody>
          {shown.map((e) => (
            <Fragment key={e.id}>
              <tr onClick={() => setOpen(open === e.id ? null : e.id)} style={{ cursor: "pointer" }}>
                <td><b>{e.full_name}</b><div className="muted">{e.emp_code}</div></td>
                <td>{e.designations?.name}</td>
                <td className="muted">{e.shifts?.name || "—"}</td>
              </tr>
              {open === e.id && (
                <tr><td colSpan={3} style={{ background: "#faf6fb" }}>
                  <div>Branch: {e.branches?.name}</div>
                  <div>Reports to: {e.boss?.full_name || "—"}</div>
                  <div>Joined: {e.date_of_joining} · Status: {e.status}</div>
                  {isAdmin(me) && <div>Phone: {e.phone} {e.email && `· ${e.email}`} · App role: {e.app_role}</div>}
                </td></tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

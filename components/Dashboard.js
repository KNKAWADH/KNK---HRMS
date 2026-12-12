"use client";
import { useEffect, useState } from "react";
import { supabase, todayIST, dateNice } from "@/lib/supabase";

const addDays = (d, n) => { const x = new Date(d + "T00:00:00"); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
function nextBirthday(dob, today) {
  if (!dob) return null;
  const y = Number(today.slice(0, 4));
  let b = `${y}${dob.slice(4)}`;
  if (b < today) b = `${y + 1}${dob.slice(4)}`;
  return b;
}

export default function Dashboard({ me, go }) {
  const [d, setD] = useState(null);

  useEffect(() => {
    const t = todayIST();
    Promise.all([
      supabase.from("employees").select("id, full_name, emp_code, status, dob, date_of_joining, probation_end, branches(name), designations(name)").not("status", "in", "(exited,inactive)").eq("archived", false),
      supabase.from("attendance_days").select("employee_id, status, late_minutes").eq("work_date", t),
      supabase.from("leave_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("onboarding_tasks").select("employee_id, done"),
    ]).then(([e, a, l, o]) => setD({ t, emps: e.data || [], att: a.data || [], pending: l.count || 0, ob: o.data || [] }));
  }, []);

  if (!d) return <div className="card">Loading dashboard…</div>;
  const { t, emps, att, pending, ob } = d;
  const st = (s) => att.filter((a) => a.status === s).length;
  const present = st("present") + st("half_day");
  const onLeave = st("leave");
  const late = att.filter((a) => a.late_minutes > 0).length;
  const notIn = emps.length - present - onLeave - st("week_off") - st("holiday");
  const byKey = (fn) => Object.entries(emps.reduce((m, e) => { const k = fn(e) || "—"; m[k] = (m[k] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
  const byBranch = byKey((e) => e.branches?.name);
  const byDesig = byKey((e) => e.designations?.name);
  const max = Math.max(...byDesig.map((x) => x[1]), 1);
  const in30 = addDays(t, 30);
  const bdays = emps.map((e) => ({ ...e, nb: nextBirthday(e.dob, t) })).filter((e) => e.nb && e.nb <= in30).sort((a, b) => a.nb.localeCompare(b.nb));
  const probation = emps.filter((e) => e.probation_end && e.probation_end >= t && e.probation_end <= in30);
  const joiners = [...emps].sort((a, b) => (b.date_of_joining || "").localeCompare(a.date_of_joining || "")).slice(0, 5);
  const obEmp = new Set(ob.filter((x) => !x.done).map((x) => x.employee_id)).size;

  return (
    <>
      <div className="ph"><div><h1>Dashboard</h1><div className="sub">{dateNice(t)} · Welcome, {me.full_name}</div></div></div>
      <div className="grid g4" style={{ marginBottom: 16 }}>
        <div className="kpi"><span>Active staff</span><b>{emps.length}</b></div>
        <div className="kpi"><span>Present today</span><b>{present}</b></div>
        <div className="kpi"><span>Not in / absent</span><b>{Math.max(notIn, 0)}</b></div>
        <div className="kpi"><span>On leave today</span><b>{onLeave}</b></div>
        <div className="kpi"><span>Late today</span><b>{late}</b></div>
        <div className="kpi" style={{ cursor: "pointer" }} onClick={() => go("leave")}><span>Pending leave ›</span><b>{pending}</b></div>
        <div className="kpi" style={{ cursor: "pointer" }} onClick={() => go("onboarding")}><span>Onboarding open ›</span><b>{obEmp}</b></div>
        <div className="kpi"><span>On notice</span><b>{emps.filter((e) => e.status === "notice").length}</b></div>
      </div>
      <div className="grid g2">
        <div className="card">
          <h2>Headcount by designation</h2>
          <div className="bars">{byDesig.map(([k, v]) => <div key={k}><span className="lbl">{k}</span><span className="bar" style={{ width: `${(v / max) * 55}%` }} /><span className="v">{v}</span></div>)}</div>
        </div>
        <div>
          <div className="card">
            <h2>Headcount by branch</h2>
            <table><tbody>{byBranch.map(([k, v]) => <tr key={k}><td>{k}</td><td style={{ textAlign: "right" }}><b>{v}</b></td></tr>)}</tbody></table>
          </div>
          <div className="card">
            <h2>Upcoming birthdays (30 days)</h2>
            {!bdays.length && <div className="muted">None — add dates of birth in employee profiles.</div>}
            <table><tbody>{bdays.map((e) => <tr key={e.id}><td>{e.full_name}</td><td className="muted">{e.designations?.name}</td><td>{dateNice(e.nb)}</td></tr>)}</tbody></table>
          </div>
          <div className="card">
            <h2>Probation ending (30 days)</h2>
            {!probation.length && <div className="muted">None.</div>}
            <table><tbody>{probation.map((e) => <tr key={e.id}><td>{e.full_name}</td><td>{dateNice(e.probation_end)}</td></tr>)}</tbody></table>
          </div>
          <div className="card">
            <h2>Recent joiners</h2>
            <table><tbody>{joiners.map((e) => <tr key={e.id}><td>{e.full_name}</td><td className="muted">{e.designations?.name}</td><td>{dateNice(e.date_of_joining)}</td></tr>)}</tbody></table>
          </div>
        </div>
      </div>
    </>
  );
}

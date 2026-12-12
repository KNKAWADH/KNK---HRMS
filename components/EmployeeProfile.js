"use client";
import { useEffect, useState } from "react";
import { supabase, isAdmin, canEditBranch, dateNice, dateShort, timeIST, monthStart, monthEnd, todayIST, STATUS_LABEL } from "@/lib/supabase";
import { Modal, Pill, Tabs, initials } from "@/components/ui";
import EmployeeForm from "@/components/EmployeeForm";
import { OnboardingChecklist } from "@/components/Onboarding";
import { ExitPanel } from "@/components/Exits";
import LoginAccess from "@/components/LoginAccess";

const money = (v) => (v || v === 0) && v !== "" ? `₹${Number(v).toLocaleString("en-IN")}` : "—";

export default function EmployeeProfile({ me, empId, modal, onClose }) {
  const [e, setE] = useState(null);
  const [tab, setTab] = useState("overview");
  const [editing, setEditing] = useState(false);
  const [att, setAtt] = useState([]);
  const [lv, setLv] = useState({ bal: [], req: [] });
  const [ym, setYm] = useState(todayIST().slice(0, 7));

  async function load() {
    const { data } = await supabase.from("employees")
      .select("*, branches(name), designations(name, departments(name)), shifts(name), boss:reports_to(full_name, emp_code)").eq("id", empId).single();
    setE(data);
  }
  useEffect(() => { load(); }, [empId]);
  useEffect(() => {
    if (tab === "attendance") supabase.from("attendance_days").select("*").eq("employee_id", empId).gte("work_date", monthStart(ym)).lte("work_date", monthEnd(ym)).order("work_date").then(({ data }) => setAtt(data || []));
    if (tab === "leave") Promise.all([
      supabase.from("leave_balances").select("*, leave_types(code, name)").eq("employee_id", empId).eq("year", new Date().getFullYear()),
      supabase.from("leave_requests").select("*, leave_types(code)").eq("employee_id", empId).order("from_date", { ascending: false }),
    ]).then(([b, r]) => setLv({ bal: b.data || [], req: r.data || [] }));
  }, [tab, ym, empId]);

  if (!e) { const c = <div className="card">Loading…</div>; return modal ? <Modal title="Employee" onClose={onClose}>{c}</Modal> : c; }
  const admin = isAdmin(me);
  const tabs = [["overview", "Overview"], ["personal", "Personal"], admin || e.id === me.id ? ["bank", "Salary & bank"] : null, ["attendance", "Attendance"], ["leave", "Leave"], ["onboarding", "Onboarding"], admin ? ["login", "App login"] : null, admin ? ["exit", "Exit"] : null].filter(Boolean);
  const count = (s) => att.filter((a) => a.status === s).length;

  const body = (
    <>
      <div className="card">
        <div className="prof-head">
          <div className="avatar">{initials(e.full_name)}</div>
          <div style={{ flex: 1 }}>
            <h2 style={{ margin: 0 }}>{e.full_name} <Pill v={e.status} /></h2>
            <div className="muted">{e.emp_code} · {e.designations?.name} · {e.branches?.name}</div>
            <div className="muted">📞 {e.phone} {e.email && `· ✉ ${e.email}`}</div>
          </div>
          {admin && <button className="btn" onClick={() => setEditing(true)}>✎ Edit</button>}
        </div>
      </div>
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      {tab === "overview" && (
        <div className="card"><dl className="kv">
          <dt>Department</dt><dd>{e.designations?.departments?.name || "—"}</dd>
          <dt>Designation</dt><dd>{e.designations?.name}</dd>
          <dt>Branch</dt><dd>{e.branches?.name}</dd>
          <dt>Reports to</dt><dd>{e.boss ? `${e.boss.full_name} (${e.boss.emp_code})` : "—"}</dd>
          <dt>Shift</dt><dd>{e.shifts?.name || "—"}</dd>
          <dt>Employment type</dt><dd>{(e.employment_type || "").replace("_", " ")}</dd>
          <dt>Date of joining</dt><dd>{dateNice(e.date_of_joining)}</dd>
          <dt>Probation ends</dt><dd>{dateNice(e.probation_end)}</dd>
          <dt>Confirmed on</dt><dd>{dateNice(e.confirmation_date)}</dd>
          <dt>Notice period</dt><dd>{e.notice_period_days || 30} days</dd>
          {e.date_of_exit && <><dt>Date of exit</dt><dd>{dateNice(e.date_of_exit)}</dd></>}
          <dt>App access</dt><dd>{e.app_role?.replace("_", " ")}{e.auth_user_id ? " · login active" : " · no login yet"}</dd>
          {e.remarks && <><dt>Remarks</dt><dd>{e.remarks}</dd></>}
        </dl></div>
      )}
      {tab === "personal" && (
        <div className="card"><dl className="kv">
          <dt>Gender</dt><dd>{e.gender || "—"}</dd>
          <dt>Date of birth</dt><dd>{dateNice(e.dob)}</dd>
          <dt>Father / husband</dt><dd>{e.father_name || "—"}</dd>
          <dt>Blood group</dt><dd>{e.blood_group || "—"}</dd>
          <dt>Marital status</dt><dd>{e.marital_status || "—"}</dd>
          <dt>Current address</dt><dd>{e.address || "—"}</dd>
          <dt>Permanent address</dt><dd>{e.permanent_address || "—"}</dd>
          <dt>Emergency contact</dt><dd>{e.emergency_name || "—"} {e.emergency_phone && `· ${e.emergency_phone}`}</dd>
        </dl></div>
      )}
      {tab === "bank" && (
        <div className="card"><dl className="kv">
          <dt>Monthly salary</dt><dd>{money(e.monthly_salary)}</dd>
          <dt>15-day salary hold</dt><dd>{money(e.salary_hold_amount)} {e.salary_hold_released ? <Pill v="done" label="Released" /> : e.salary_hold_amount ? <Pill v="pending" label="Held" /> : null}</dd>
          <dt>Bank</dt><dd>{e.bank_name || "—"}</dd>
          <dt>Account no.</dt><dd>{e.bank_account_no || "—"}</dd>
          <dt>IFSC</dt><dd>{e.bank_ifsc || "—"}</dd>
          <dt>PAN</dt><dd>{e.pan_no || "—"}</dd>
          <dt>Aadhaar</dt><dd>{e.aadhaar_no || "—"}</dd>
          <dt>UAN (PF)</dt><dd>{e.uan_no || "—"}</dd>
          <dt>ESIC</dt><dd>{e.esic_no || "—"}</dd>
        </dl></div>
      )}
      {tab === "attendance" && (
        <div className="card">
          <div className="row" style={{ marginBottom: 10 }}><input type="month" value={ym} onChange={(x) => setYm(x.target.value)} style={{ width: 180 }} /></div>
          <div className="grid g4" style={{ marginBottom: 12 }}>
            <div className="kpi"><span>Present</span><b>{count("present")}</b></div>
            <div className="kpi"><span>Half day</span><b>{count("half_day")}</b></div>
            <div className="kpi"><span>Absent</span><b>{count("absent")}</b></div>
            <div className="kpi"><span>Leave</span><b>{count("leave")}</b></div>
          </div>
          <table><thead><tr><th>Date</th><th>In</th><th>Out</th><th>Status</th><th>Late</th></tr></thead>
            <tbody>{att.map((a) => <tr key={a.work_date}><td>{dateShort(a.work_date)}</td><td>{timeIST(a.first_in)}</td><td>{timeIST(a.last_out)}</td><td><Pill v={a.status} label={STATUS_LABEL[a.status]} /></td><td>{a.late_minutes ? `${a.late_minutes}m` : ""}</td></tr>)}
              {!att.length && <tr><td colSpan={5} className="muted">No attendance for this month.</td></tr>}</tbody></table>
        </div>
      )}
      {tab === "leave" && (
        <>
          <div className="grid g4">{lv.bal.map((b) => <div key={b.leave_type_id} className="kpi"><span>{b.leave_types?.name}</span><b>{Number(b.allotted) - Number(b.used)}</b><div className="muted">used {Number(b.used)} of {Number(b.allotted)}</div></div>)}</div>
          <div className="card" style={{ marginTop: 14 }}>
            <table><thead><tr><th>Type</th><th>From</th><th>To</th><th>Days</th><th>Reason</th><th>Status</th></tr></thead>
              <tbody>{lv.req.map((r) => <tr key={r.id}><td>{r.leave_types?.code}</td><td>{dateNice(r.from_date)}</td><td>{dateNice(r.to_date)}</td><td>{Number(r.days)}</td><td className="muted">{r.reason}</td><td><Pill v={r.status} /></td></tr>)}
                {!lv.req.length && <tr><td colSpan={6} className="muted">No leave requests.</td></tr>}</tbody></table>
          </div>
        </>
      )}
      {tab === "onboarding" && <OnboardingChecklist empId={e.id} canEdit={canEditBranch(me)} />}
      {tab === "login" && <LoginAccess emp={e} onChange={load} />}
      {tab === "exit" && <ExitPanel emp={e} onChange={load} />}
      {editing && <EmployeeForm emp={e} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); load(); }} />}
    </>
  );
  return modal ? <Modal title="Employee profile" onClose={onClose}>{body}</Modal> : <><div className="ph"><h1>My Profile</h1></div>{body}</>;
}

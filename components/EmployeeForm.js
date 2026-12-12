"use client";
import { useEffect, useState } from "react";
import { supabase, getLookups } from "@/lib/supabase";
import { Modal, Field, Msg } from "@/components/ui";

const EMPTY = {
  emp_code: "", full_name: "", gender: "", dob: "", phone: "", email: "", father_name: "", blood_group: "", marital_status: "",
  address: "", permanent_address: "", emergency_name: "", emergency_phone: "",
  branch_id: "", designation_id: "", reports_to: "", shift_id: "", employment_type: "full_time", status: "probation", app_role: "employee",
  date_of_joining: new Date().toISOString().slice(0, 10), probation_end: "", confirmation_date: "", notice_period_days: 30,
  monthly_salary: "", salary_hold_amount: "", bank_name: "", bank_account_no: "", bank_ifsc: "", pan_no: "", aadhaar_no: "", uan_no: "", esic_no: "", remarks: "",
};

export default function EmployeeForm({ emp, onClose, onSaved }) {
  const [f, setF] = useState(emp ? { ...EMPTY, ...Object.fromEntries(Object.entries(emp).map(([k, v]) => [k, v ?? ""])) } : EMPTY);
  const [lk, setLk] = useState(null);
  const [people, setPeople] = useState([]);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getLookups().then(setLk);
    supabase.from("employees").select("id, full_name, emp_code").not("status", "in", "(exited,inactive)").eq("archived", false).order("full_name").then(({ data }) => setPeople(data || []));
  }, []);

  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  async function genCode() {
    if (!f.branch_id) return setMsg({ t: "err", m: "Select a branch first." });
    const { data } = await supabase.rpc("next_emp_code", { p_branch: f.branch_id });
    setF((p) => ({ ...p, emp_code: data }));
  }
  function onDesig(e) {
    const d = lk.designations.find((x) => x.id === e.target.value);
    setF((p) => ({ ...p, designation_id: e.target.value, app_role: emp ? p.app_role : (d?.default_app_role || "employee") }));
  }
  function onJoin(e) {
    const v = e.target.value;
    setF((p) => {
      let pe = p.probation_end;
      if (!emp && v) { const x = new Date(v); x.setMonth(x.getMonth() + 3); pe = x.toISOString().slice(0, 10); }
      return { ...p, date_of_joining: v, probation_end: pe };
    });
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const row = { ...f };
    ["id", "branches", "designations", "shifts", "boss", "created_at", "updated_at", "auth_user_id"].forEach((k) => delete row[k]);
    Object.keys(row).forEach((k) => { if (row[k] === "") row[k] = null; });
    row.notice_period_days = Number(row.notice_period_days) || 30;
    let res;
    if (emp) res = await supabase.from("employees").update({ ...row, updated_at: new Date().toISOString() }).eq("id", emp.id).select().single();
    else {
      res = await supabase.from("employees").insert(row).select().single();
      if (!res.error) await supabase.rpc("start_onboarding", { p_emp: res.data.id });
    }
    setBusy(false);
    if (res.error) return setMsg({ t: "err", m: res.error.message.includes("duplicate") ? "This Emp Code already exists." : res.error.message });
    onSaved(res.data);
  }

  if (!lk) return <Modal title="Loading…" onClose={onClose}>Loading…</Modal>;
  return (
    <Modal title={emp ? `Edit — ${emp.full_name}` : "Add new employee"} onClose={onClose}>
      <Msg m={msg} />
      <form onSubmit={save}>
        <div className="form-grid">
          <div className="form-sec">Job details</div>
          <Field label="Branch *"><select required value={f.branch_id} onChange={set("branch_id")}><option value="">Select…</option>{lk.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
          <Field label="Emp Code *"><div className="row"><input className="grow" required value={f.emp_code} onChange={set("emp_code")} /><button type="button" className="btn sm ghost" onClick={genCode}>Auto</button></div></Field>
          <Field label="Designation *"><select required value={f.designation_id} onChange={onDesig}><option value="">Select…</option>{lk.designations.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
          <Field label="Reports to"><select value={f.reports_to} onChange={set("reports_to")}><option value="">—</option>{people.filter((p) => p.id !== emp?.id).map((p) => <option key={p.id} value={p.id}>{p.full_name} ({p.emp_code})</option>)}</select></Field>
          <Field label="Shift"><select value={f.shift_id} onChange={set("shift_id")}><option value="">—</option>{lk.shifts.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <Field label="Employment type"><select value={f.employment_type} onChange={set("employment_type")}><option value="full_time">Full time</option><option value="part_time">Part time</option><option value="intern">Intern</option><option value="consultant">Consultant</option></select></Field>
          <Field label="Date of joining *"><input type="date" required value={f.date_of_joining} onChange={onJoin} /></Field>
          <Field label="Probation ends"><input type="date" value={f.probation_end} onChange={set("probation_end")} /></Field>
          <Field label="Confirmation date"><input type="date" value={f.confirmation_date} onChange={set("confirmation_date")} /></Field>
          <Field label="Status"><select value={f.status} onChange={set("status")}><option value="onboarding">Onboarding</option><option value="probation">Probation</option><option value="confirmed">Confirmed</option><option value="notice">Notice</option><option value="inactive">Inactive</option><option value="exited">Exited</option></select></Field>
          <Field label="App access"><select value={f.app_role} onChange={set("app_role")}><option value="employee">Staff</option><option value="supervisor">Supervisor</option><option value="branch_manager">Branch manager</option><option value="hr_admin">HR admin</option><option value="founder">Founder</option></select></Field>
          <Field label="Notice period (days)"><input type="number" value={f.notice_period_days} onChange={set("notice_period_days")} /></Field>

          <div className="form-sec">Personal</div>
          <Field label="Full name *"><input required value={f.full_name} onChange={set("full_name")} /></Field>
          <Field label="Phone *"><input required value={f.phone} onChange={set("phone")} /></Field>
          <Field label="Email"><input type="email" value={f.email} onChange={set("email")} /></Field>
          <Field label="Gender"><select value={f.gender} onChange={set("gender")}><option value="">—</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option></select></Field>
          <Field label="Date of birth"><input type="date" value={f.dob} onChange={set("dob")} /></Field>
          <Field label="Father / husband name"><input value={f.father_name} onChange={set("father_name")} /></Field>
          <Field label="Blood group"><input value={f.blood_group} onChange={set("blood_group")} /></Field>
          <Field label="Marital status"><select value={f.marital_status} onChange={set("marital_status")}><option value="">—</option><option>Single</option><option>Married</option></select></Field>
          <Field label="Emergency contact"><div className="row"><input className="grow" placeholder="Name" value={f.emergency_name} onChange={set("emergency_name")} /><input className="grow" placeholder="Phone" value={f.emergency_phone} onChange={set("emergency_phone")} /></div></Field>
          <Field label="Current address" span={3}><input value={f.address} onChange={set("address")} /></Field>
          <Field label="Permanent address" span={3}><input value={f.permanent_address} onChange={set("permanent_address")} /></Field>

          <div className="form-sec">Salary, bank & statutory</div>
          <Field label="Monthly salary (₹)"><input type="number" value={f.monthly_salary} onChange={set("monthly_salary")} /></Field>
          <Field label="15-day salary hold (₹)"><input type="number" value={f.salary_hold_amount} onChange={set("salary_hold_amount")} /></Field>
          <Field label="Bank name"><input value={f.bank_name} onChange={set("bank_name")} /></Field>
          <Field label="Account no."><input value={f.bank_account_no} onChange={set("bank_account_no")} /></Field>
          <Field label="IFSC"><input value={f.bank_ifsc} onChange={set("bank_ifsc")} /></Field>
          <Field label="PAN"><input value={f.pan_no} onChange={set("pan_no")} /></Field>
          <Field label="Aadhaar"><input value={f.aadhaar_no} onChange={set("aadhaar_no")} /></Field>
          <Field label="UAN (PF)"><input value={f.uan_no} onChange={set("uan_no")} /></Field>
          <Field label="ESIC no."><input value={f.esic_no} onChange={set("esic_no")} /></Field>
          <Field label="Remarks" span={3}><textarea rows={2} value={f.remarks} onChange={set("remarks")} /></Field>
        </div>
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn" disabled={busy}>{busy ? "Saving…" : emp ? "Save changes" : "Add employee"}</button>
        </div>
      </form>
    </Modal>
  );
}

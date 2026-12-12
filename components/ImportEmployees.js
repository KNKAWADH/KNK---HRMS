"use client";
import { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import { supabase, getLookups } from "@/lib/supabase";
import { Modal, Msg } from "@/components/ui";

const HEADERS = ["Emp Code", "Full Name*", "Phone*", "Branch*", "Designation*", "Shift", "Date of Joining*", "Monthly Salary", "Status", "Employment Type",
  "Gender", "Date of Birth", "Email", "Reports To (Emp Code)", "Father/Husband Name", "Address", "Emergency Contact Name", "Emergency Phone",
  "Bank Name", "Bank Account No", "IFSC", "PAN", "Aadhaar", "UAN", "ESIC No", "15-day Hold Amount", "Remarks"];
const EXAMPLE = ["", "Priya Sharma", "9876543210", "Gomti Nagar", "Hairdresser", "10:30 AM - 8:00 PM", "15-03-2025", 18000, "Confirmed", "Full Time",
  "Female", "12-06-1998", "", "KNK-GN-092", "", "Vibhuti Khand, Lucknow", "Rakesh Sharma", "9876500000", "HDFC Bank", "50100123456789", "HDFC0001234", "", "", "", "", 9000, "EXAMPLE – delete this row"];

const norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
// header aliases -> field
const FIELD = {
  empcode: "emp_code", employeecode: "emp_code", code: "emp_code", id: "emp_code",
  fullname: "full_name", name: "full_name", employeename: "full_name",
  phone: "phone", mobile: "phone", phoneno: "phone", contact: "phone",
  branch: "branch", location: "branch",
  designation: "designation", role: "designation",
  shift: "shift", shifttiming: "shift", shifttimings: "shift", timing: "shift",
  dateofjoining: "date_of_joining", doj: "date_of_joining", joiningdate: "date_of_joining",
  monthlysalary: "monthly_salary", salary: "monthly_salary", monthlyctc: "monthly_salary", ctc: "monthly_salary",
  status: "status", employmenttype: "employment_type", type: "employment_type",
  gender: "gender", dateofbirth: "dob", dob: "dob", email: "email",
  reportstoempcode: "reports_to_code", reportsto: "reports_to_code", manager: "reports_to_code",
  fatherhusbandname: "father_name", fathername: "father_name",
  address: "address", currentaddress: "address", permanentaddress: "permanent_address",
  emergencycontactname: "emergency_name", emergencyphone: "emergency_phone",
  bankname: "bank_name", bankaccountno: "bank_account_no", accountno: "bank_account_no", ifsc: "bank_ifsc",
  pan: "pan_no", aadhaar: "aadhaar_no", uan: "uan_no", uanpf: "uan_no", esicno: "esic_no", esic: "esic_no",
  "15dayholdamount": "salary_hold_amount", holdamount: "salary_hold_amount", remarks: "remarks",
};
const DESIG_ALIAS = {
  hairdresser: "Hairdresser", hairstylist: "Hairdresser", stylist: "Hairdresser",
  makeupartist: "Makeup Artist", mua: "Makeup Artist", frontdesk: "Front Desk Executive", receptionist: "Front Desk Executive",
  nails: "Nail Artist", nailtechnician: "Nail Artist", pantry: "Pantry Staff", helper: "Pantry Staff",
  manager: "Salon Manager", faculty: "Academy Faculty", makeupfaculty: "Academy Faculty", trainer: "Academy Faculty",
  hr: "HR Manager", leadsmanager: "Leads Manager", leadmanager: "Leads Manager", dr: "Doctor", skinmanager: "Skin Manager",
  pedicurist: "Pedicurist", beautician: "Beautician", aesthetician: "Aesthetician", accountant: "Accountant",
};
const STATUS = { active: "confirmed", confirmed: "confirmed", permanent: "confirmed", probation: "probation", onboarding: "onboarding",
  notice: "notice", onnotice: "notice", inactive: "inactive", exited: "exited", left: "exited", resigned: "exited" };
const ETYPE = { fulltime: "full_time", parttime: "part_time", intern: "intern", consultant: "consultant", freelance: "consultant" };

const pad = (n) => String(n).padStart(2, "0");
function toDate(v) {
  const r = toDate0(v);
  if (!r || r === "bad") return r;
  const [y, m, d] = r.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return y > 1900 && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? r : "bad";
}
function toDate0(v) {
  if (v === "" || v == null) return null;
  if (v instanceof Date && !isNaN(v)) return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`;
  if (typeof v === "number") { const d = XLSX.SSF.parse_date_code(v); return d ? `${d.y}-${pad(d.m)}-${pad(d.d)}` : "bad"; }
  const s = String(v).trim();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/); if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/); if (m) { const y = m[3].length === 2 ? "20" + m[3] : m[3]; return `${y}-${pad(m[2])}-${pad(m[1])}`; }
  const d = new Date(s); return isNaN(d) ? "bad" : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function parseTime(t) {
  const m = String(t).trim().toLowerCase().match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?$/);
  if (!m) return null;
  let h = Number(m[1]); const mi = Number(m[2] || 0);
  if (m[3] === "pm" && h < 12) h += 12; if (m[3] === "am" && h === 12) h = 0;
  return h < 24 && mi < 60 ? `${pad(h)}:${pad(mi)}` : null;
}
function parseShift(v) {
  if (!v) return null;
  const parts = String(v).replace(/[–—]/g, "-").split(/\s*(?:-|to)\s*/i).filter(Boolean);
  if (parts.length !== 2) return "bad";
  let a = parseTime(parts[0]), b = parseTime(parts[1]);
  if (!a || !b) return "bad";
  // "10:30 - 8:00" without am/pm: treat end before start as PM
  if (b <= a && !/am|pm/i.test(parts[1])) { const h = Number(b.slice(0, 2)) + 12; if (h < 24) b = `${pad(h)}${b.slice(2)}`; }
  return { start: a, end: b };
}
const fmt12 = (t) => { const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}:${pad(m)} ${h < 12 ? "AM" : "PM"}`; };

export function downloadTemplate() {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([HEADERS, EXAMPLE]);
  ws["!cols"] = HEADERS.map((h) => ({ wch: Math.max(14, h.length + 2) }));
  XLSX.utils.book_append_sheet(wb, ws, "Employees");
  const help = [["How to fill"], ["• One row per employee. Columns with * are required. Delete the EXAMPLE row."],
    ["• Emp Code: leave blank to auto-generate (KNK-GN-001…). If a code already exists, that employee is UPDATED."],
    ["• Branch: Gomti Nagar / Dalibagh / Mahanagar (or GN / DB / MN)."],
    ["• Designation: same names as in HRMS Settings (Hairdresser, Beautician, Salon Manager, Pantry Staff…)."],
    ["• Shift: e.g. 10:30 AM - 8:00 PM. New timings are created automatically."],
    ["• Dates: DD-MM-YYYY. Status: Confirmed / Probation / Onboarding / Notice / Inactive."]];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(help), "Instructions");
  XLSX.writeFile(wb, "KNK_HRMS_Import_Template.xlsx");
}

export default function ImportEmployees({ onClose, onDone }) {
  const [lk, setLk] = useState(null);
  const [existing, setExisting] = useState([]);
  const [rows, setRows] = useState(null);
  const [fileName, setFileName] = useState("");
  const [update, setUpdate] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [progress, setProgress] = useState("");

  useEffect(() => {
    getLookups(true).then(setLk);
    supabase.from("employees").select("id, emp_code").then(({ data }) => setExisting(data || []));
  }, []);

  async function onFile(e) {
    const f = e.target.files?.[0]; if (!f) return;
    setFileName(f.name); setMsg(null);
    const wb = XLSX.read(await f.arrayBuffer(), { cellDates: true });
    const ws = wb.Sheets["Employees"] || wb.Sheets[wb.SheetNames[0]];
    const raw = XLSX.utils.sheet_to_json(ws, { defval: "", raw: true });
    setRows(validate(raw));
  }

  function validate(raw) {
    const branchBy = (v) => { const n = norm(v); return lk.branches.find((b) => norm(b.code) === n || norm(b.name).includes(n) && n.length > 2); };
    const desigBy = (v) => {
      const n = norm(v); const alias = DESIG_ALIAS[n];
      return lk.designations.find((d) => norm(d.name) === n) || (alias && lk.designations.find((d) => d.name === alias));
    };
    const codes = new Set(existing.map((x) => x.emp_code));
    return raw.map((r, i) => {
      const o = {}; Object.entries(r).forEach(([k, v]) => { const f = FIELD[norm(k.replace("*", ""))]; if (f && v !== "" && o[f] == null) o[f] = typeof v === "string" ? v.trim() : v; });
      if (!o.full_name || String(o.remarks || "").toUpperCase().includes("EXAMPLE")) return null;
      const err = [];
      const b = o.branch && branchBy(o.branch); if (!o.branch) err.push("Branch missing"); else if (!b) err.push(`Unknown branch "${o.branch}"`);
      const d = o.designation && desigBy(o.designation); if (!o.designation) err.push("Designation missing"); else if (!d) err.push(`Unknown designation "${o.designation}"`);
      if (!o.phone) err.push("Phone missing");
      const doj = toDate(o.date_of_joining); if (!doj) err.push("Joining date missing"); else if (doj === "bad") err.push("Bad joining date");
      const dob = toDate(o.dob); if (dob === "bad") err.push("Bad date of birth");
      const sh = parseShift(o.shift); if (sh === "bad") err.push(`Can't read shift "${o.shift}"`);
      const st = o.status ? STATUS[norm(o.status)] : "confirmed"; if (!st) err.push(`Unknown status "${o.status}"`);
      const code = o.emp_code ? String(o.emp_code).toUpperCase() : "";
      return { line: i + 2, o, err, branch: b, desig: d, doj, dob, shift: sh && sh !== "bad" ? sh : null, status: st || "confirmed",
        etype: ETYPE[norm(o.employment_type)] || "full_time", code, exists: code && codes.has(code) };
    }).filter(Boolean);
  }

  async function runImport() {
    const ok = rows.filter((r) => !r.err.length && (update || !r.exists));
    if (!ok.length) return;
    setBusy(true); setMsg(null);
    // 1. shifts: reuse or create
    const shiftKey = (s) => `${s.start}-${s.end}`;
    const shiftMap = {};
    lk.shifts.forEach((s) => { shiftMap[`${s.start_time.slice(0, 5)}-${s.end_time.slice(0, 5)}`] = s.id; });
    for (const s of [...new Map(ok.filter((r) => r.shift).map((r) => [shiftKey(r.shift), r.shift])).values()]) {
      if (shiftMap[shiftKey(s)]) continue;
      const { data, error } = await supabase.from("shifts").insert({ name: `${fmt12(s.start)} – ${fmt12(s.end)}`, start_time: s.start, end_time: s.end, grace_min: 10 }).select().single();
      if (error) { setBusy(false); return setMsg({ t: "err", m: "Could not create shift: " + error.message }); }
      shiftMap[shiftKey(s)] = data.id;
    }
    // 2. auto codes
    let maxN = Math.max(0, ...existing.map((x) => Number((x.emp_code.match(/(\d+)$/) || [])[1] || 0)), ...ok.map((r) => Number((r.code.match(/(\d+)$/) || [])[1] || 0)));
    ok.forEach((r) => { if (!r.code) { maxN += 1; r.code = `KNK-${r.branch.code}-${String(maxN).padStart(3, "0")}`; } });
    // 3. upsert one by one (only filled columns, so updates never wipe data)
    let done = 0, failed = [];
    const OPT = ["gender", "email", "father_name", "address", "permanent_address", "emergency_name", "emergency_phone", "bank_name", "bank_account_no", "bank_ifsc", "pan_no", "aadhaar_no", "uan_no", "esic_no", "remarks"];
    for (const r of ok) {
      const row = { emp_code: r.code, full_name: r.o.full_name, phone: String(r.o.phone), branch_id: r.branch.id, designation_id: r.desig.id,
        date_of_joining: r.doj, status: r.status, employment_type: r.etype };
      if (!r.exists) row.app_role = r.desig.default_app_role || "employee";
      if (r.shift) row.shift_id = shiftMap[shiftKey(r.shift)];
      if (r.dob && r.dob !== "bad") row.dob = r.dob;
      if (r.o.monthly_salary !== undefined && r.o.monthly_salary !== "") row.monthly_salary = Number(String(r.o.monthly_salary).replace(/[^\d.]/g, "")) || null;
      if (r.o.salary_hold_amount !== undefined) row.salary_hold_amount = Number(String(r.o.salary_hold_amount).replace(/[^\d.]/g, "")) || null;
      OPT.forEach((k) => { if (r.o[k] !== undefined) row[k] = k === "gender" ? (norm(r.o[k]).startsWith("f") ? "female" : norm(r.o[k]).startsWith("m") ? "male" : "other") : String(r.o[k]); });
      const { error } = await supabase.from("employees").upsert(row, { onConflict: "emp_code" });
      if (error) failed.push(`Row ${r.line} (${r.o.full_name}): ${error.message}`); else done++;
      setProgress(`Importing… ${done + failed.length} / ${ok.length}`);
    }
    // 4. reporting managers by emp code
    const { data: all } = await supabase.from("employees").select("id, emp_code");
    const idBy = Object.fromEntries((all || []).map((x) => [x.emp_code, x.id]));
    for (const r of ok.filter((x) => x.o.reports_to_code)) {
      const boss = idBy[String(r.o.reports_to_code).toUpperCase()];
      if (boss) await supabase.from("employees").update({ reports_to: boss }).eq("emp_code", r.code);
    }
    setBusy(false); setProgress("");
    setMsg(failed.length ? { t: "err", m: `${done} imported, ${failed.length} failed: ${failed.slice(0, 5).join(" · ")}` } : { t: "okm", m: `${done} employees imported successfully.` });
    onDone?.();
  }

  const good = rows ? rows.filter((r) => !r.err.length) : [];
  const bad = rows ? rows.filter((r) => r.err.length) : [];
  const newShifts = lk && rows ? [...new Set(good.filter((r) => r.shift).map((r) => `${r.shift.start}-${r.shift.end}`))].filter((k) => !lk.shifts.some((s) => `${s.start_time.slice(0, 5)}-${s.end_time.slice(0, 5)}` === k)).length : 0;

  return (
    <Modal title="Import employees from Excel" onClose={onClose}>
      <Msg m={msg} />
      <div className="card" style={{ background: "#FBF4E8" }}>
        <b>Step 1.</b> Download the template, fill one row per employee (name, phone, branch, designation, shift timing, joining date, salary…).
        <div style={{ marginTop: 8 }}><button className="btn ghost" onClick={downloadTemplate}>⬇ Download Excel template</button></div>
        <div style={{ marginTop: 12 }}><b>Step 2.</b> Upload the filled file (.xlsx, .xls or .csv).</div>
        <input type="file" accept=".xlsx,.xls,.csv" onChange={onFile} style={{ marginTop: 8, background: "#fff" }} disabled={!lk} />
      </div>
      {rows && (
        <>
          <div className="row" style={{ marginBottom: 10 }}>
            <b>{fileName}</b>
            <span className="pill present">{good.length} ready</span>
            {bad.length > 0 && <span className="pill absent">{bad.length} with errors</span>}
            {good.filter((r) => r.exists).length > 0 && <span className="pill pending">{good.filter((r) => r.exists).length} existing codes</span>}
            {newShifts > 0 && <span className="pill leave">{newShifts} new shift timing(s) will be created</span>}
          </div>
          <label style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 10 }}>
            <input type="checkbox" style={{ width: "auto" }} checked={update} onChange={(e) => setUpdate(e.target.checked)} /> Update employees whose Emp Code already exists
          </label>
          <div className="tbl-wrap" style={{ maxHeight: 340 }}>
            <table>
              <thead><tr><th>Row</th><th>Code</th><th>Name</th><th>Designation</th><th>Branch</th><th>Shift</th><th>Joined</th><th>Salary</th><th>Check</th></tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.line}>
                  <td className="muted">{r.line}</td><td className="muted">{r.code || "auto"}{r.exists ? " ↻" : ""}</td>
                  <td><b>{r.o.full_name}</b><div className="muted">{r.o.phone}</div></td>
                  <td>{r.desig?.name || r.o.designation}</td><td>{r.branch?.name?.replace("KNK Awadh – ", "") || r.o.branch}</td>
                  <td className="muted">{r.shift ? `${fmt12(r.shift.start)} – ${fmt12(r.shift.end)}` : "—"}</td>
                  <td>{r.doj && r.doj !== "bad" ? r.doj.split("-").reverse().join("-") : "—"}</td>
                  <td>{r.o.monthly_salary ? `₹${Number(String(r.o.monthly_salary).replace(/[^\d.]/g, "")).toLocaleString("en-IN")}` : "—"}</td>
                  <td>{r.err.length ? <span style={{ color: "var(--bad)", fontSize: 12 }}>{r.err.join("; ")}</span> : <span className="pill present">OK</span>}</td>
                </tr>))}</tbody>
            </table>
          </div>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: 12 }}>
            {progress && <span className="muted">{progress}</span>}
            <button className="btn ghost" onClick={onClose}>Close</button>
            <button className="btn" disabled={busy || !good.length} onClick={runImport}>{busy ? "Importing…" : `Import ${good.filter((r) => update || !r.exists).length} employees`}</button>
          </div>
          {bad.length > 0 && <div className="muted" style={{ marginTop: 6 }}>Rows with errors are skipped. Fix them in Excel and upload again — already imported rows will just be updated.</div>}
        </>
      )}
    </Modal>
  );
}

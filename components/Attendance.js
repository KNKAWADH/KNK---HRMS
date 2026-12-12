"use client";
import { useEffect, useState } from "react";
import { supabase, getLookups, isManager, canEditBranch, todayIST, timeIST, dateShort, monthStart, monthEnd, daysInMonth, STATUS_LABEL, STATUS_SHORT, downloadCSV } from "@/lib/supabase";
import { Pill, Tabs, Msg } from "@/components/ui";

export default function Attendance({ me }) {
  const [tab, setTab] = useState(isManager(me) ? "daily" : "mine");
  const tabs = [isManager(me) && ["daily", "Daily register"], isManager(me) && ["monthly", "Monthly register"], ["mine", "My attendance"]].filter(Boolean);
  return (
    <>
      <div className="ph"><div><h1>Attendance</h1><div className="sub">P = Present · H = Half day · A = Absent · L = Leave · WO = Week off · HO = Holiday</div></div></div>
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      {tab === "daily" && <Daily me={me} />}
      {tab === "monthly" && <Monthly />}
      {tab === "mine" && <Mine me={me} />}
    </>
  );
}

function useEmployees() {
  const [emps, setEmps] = useState([]);
  useEffect(() => {
    supabase.from("employees").select("id, emp_code, full_name, branch_id, designations(name), shifts(name)").not("status", "in", "(exited,inactive)").eq("archived", false).order("full_name")
      .then(({ data }) => setEmps(data || []));
  }, []);
  return emps;
}

function Daily({ me }) {
  const emps = useEmployees();
  const [lk, setLk] = useState(null);
  const [date, setDate] = useState(todayIST());
  const [br, setBr] = useState("");
  const [rows, setRows] = useState({});
  const [msg, setMsg] = useState(null);
  const edit = canEditBranch(me);

  useEffect(() => { getLookups().then(setLk); }, []);
  async function load() {
    const { data } = await supabase.from("attendance_days").select("*").eq("work_date", date);
    setRows(Object.fromEntries((data || []).map((r) => [r.employee_id, r])));
  }
  useEffect(() => { load(); }, [date]);

  async function mark(empId, status) {
    setMsg(null);
    const cur = rows[empId];
    const row = { employee_id: empId, work_date: date, status: status || "absent", late_minutes: cur?.late_minutes || 0, remarks: cur?.first_in ? cur.remarks : "Marked by " + me.full_name };
    const { error } = await supabase.from("attendance_days").upsert(row, { onConflict: "employee_id,work_date" });
    if (error) setMsg({ t: "err", m: error.message }); else load();
  }
  async function markAllPresent() {
    const todo = shown.filter((e) => !rows[e.id]).map((e) => ({ employee_id: e.id, work_date: date, status: "present", remarks: "Bulk marked by " + me.full_name }));
    if (!todo.length) return;
    const { error } = await supabase.from("attendance_days").upsert(todo, { onConflict: "employee_id,work_date" });
    if (error) setMsg({ t: "err", m: error.message }); else { setMsg({ t: "okm", m: `${todo.length} marked present.` }); load(); }
  }

  const shown = emps.filter((e) => !br || e.branch_id === br);
  const c = (s) => shown.filter((e) => (rows[e.id]?.status || "none") === s).length;

  return (
    <div className="card">
      <Msg m={msg} />
      <div className="row filters" style={{ marginBottom: 12 }}>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <select value={br} onChange={(e) => setBr(e.target.value)}><option value="">All branches</option>{lk?.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
        <span className="muted">Present {c("present")} · Half {c("half_day")} · Absent {c("absent")} · Leave {c("leave")} · Not marked {c("none")}</span>
        <span className="grow" />
        {edit && <button className="btn ghost sm" onClick={markAllPresent}>Mark unmarked as Present</button>}
      </div>
      <div className="tbl-wrap"><table>
        <thead><tr><th>Employee</th><th>Shift</th><th>In</th><th>Out</th><th>Late</th><th>Status</th></tr></thead>
        <tbody>{shown.map((e) => {
          const a = rows[e.id];
          return (
            <tr key={e.id}>
              <td><b>{e.full_name}</b><div className="muted">{e.emp_code} · {e.designations?.name}</div></td>
              <td className="muted">{e.shifts?.name || "—"}</td>
              <td>{timeIST(a?.first_in)}</td><td>{timeIST(a?.last_out)}</td>
              <td>{a?.late_minutes ? `${a.late_minutes}m` : ""}</td>
              <td>{edit ? (
                <select value={a?.status || ""} onChange={(x) => mark(e.id, x.target.value)} style={{ width: 130 }}>
                  <option value="" disabled>Not marked</option>
                  {Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>) : <Pill v={a?.status} label={a ? STATUS_LABEL[a.status] : "Not marked"} />}
              </td>
            </tr>);
        })}</tbody>
      </table></div>
    </div>
  );
}

function Monthly() {
  const emps = useEmployees();
  const [lk, setLk] = useState(null);
  const [ym, setYm] = useState(todayIST().slice(0, 7));
  const [br, setBr] = useState("");
  const [map, setMap] = useState({});
  useEffect(() => { getLookups().then(setLk); }, []);
  useEffect(() => {
    supabase.from("attendance_days").select("employee_id, work_date, status, late_minutes").gte("work_date", monthStart(ym)).lte("work_date", monthEnd(ym))
      .then(({ data }) => {
        const m = {};
        (data || []).forEach((r) => { (m[r.employee_id] ||= {})[Number(r.work_date.slice(8, 10))] = r; });
        setMap(m);
      });
  }, [ym]);

  const n = daysInMonth(ym);
  const days = Array.from({ length: n }, (_, i) => i + 1);
  const shown = emps.filter((e) => !br || e.branch_id === br);
  const tot = (e) => {
    const r = Object.values(map[e.id] || {});
    const k = (s) => r.filter((x) => x.status === s).length;
    return { P: k("present"), H: k("half_day"), A: k("absent"), L: k("leave"), WO: k("week_off") + k("holiday"), late: r.filter((x) => x.late_minutes > 0).length,
      paid: k("present") + k("half_day") * 0.5 + k("leave") + k("week_off") + k("holiday") };
  };
  function exportCSV() {
    downloadCSV(`attendance_${ym}.csv`, shown.map((e) => {
      const t = tot(e);
      return { Code: e.emp_code, Name: e.full_name, Designation: e.designations?.name,
        ...Object.fromEntries(days.map((d) => [d, STATUS_SHORT[map[e.id]?.[d]?.status] || ""])),
        Present: t.P, Half: t.H, Absent: t.A, Leave: t.L, "WO/HO": t.WO, Late: t.late, "Paid days": t.paid };
    }));
  }

  return (
    <div className="card">
      <div className="row filters" style={{ marginBottom: 12 }}>
        <input type="month" value={ym} onChange={(e) => setYm(e.target.value)} />
        <select value={br} onChange={(e) => setBr(e.target.value)}><option value="">All branches</option>{lk?.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
        <span className="grow" />
        <button className="btn ghost" onClick={exportCSV}>⬇ Export to Excel (CSV)</button>
      </div>
      <div className="tbl-wrap" style={{ maxHeight: "70vh" }}>
        <table className="reg">
          <thead><tr><th>Employee</th>{days.map((d) => <th key={d}>{d}</th>)}<th>P</th><th>H</th><th>A</th><th>L</th><th>Late</th><th>Paid</th></tr></thead>
          <tbody>{shown.map((e) => { const t = tot(e); return (
            <tr key={e.id}>
              <td><b>{e.full_name}</b><div className="muted">{e.designations?.name}</div></td>
              {days.map((d) => { const s = STATUS_SHORT[map[e.id]?.[d]?.status] || ""; return <td key={d} className={s}>{s}</td>; })}
              <td><b>{t.P}</b></td><td>{t.H}</td><td>{t.A}</td><td>{t.L}</td><td>{t.late}</td><td><b>{t.paid}</b></td>
            </tr>); })}</tbody>
        </table>
      </div>
      <div className="muted" style={{ marginTop: 8 }}>Paid days = Present + ½ Half days + Leave + Week offs/Holidays. Unmarked days are not counted.</div>
    </div>
  );
}

function Mine({ me }) {
  const [ym, setYm] = useState(todayIST().slice(0, 7));
  const [rows, setRows] = useState([]);
  useEffect(() => {
    supabase.from("attendance_days").select("*").eq("employee_id", me.id).gte("work_date", monthStart(ym)).lte("work_date", monthEnd(ym)).order("work_date", { ascending: false })
      .then(({ data }) => setRows(data || []));
  }, [ym]);
  const c = (s) => rows.filter((r) => r.status === s).length;
  return (
    <div className="card">
      <div className="row" style={{ marginBottom: 12 }}><input type="month" value={ym} onChange={(e) => setYm(e.target.value)} style={{ width: 180 }} /></div>
      <div className="grid g4" style={{ marginBottom: 12 }}>
        <div className="kpi"><span>Present</span><b>{c("present")}</b></div><div className="kpi"><span>Half day</span><b>{c("half_day")}</b></div>
        <div className="kpi"><span>Absent</span><b>{c("absent")}</b></div><div className="kpi"><span>Late</span><b>{rows.filter((r) => r.late_minutes > 0).length}</b></div>
      </div>
      <table><thead><tr><th>Date</th><th>In</th><th>Out</th><th>Status</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.work_date}><td>{dateShort(r.work_date)}</td><td>{timeIST(r.first_in)}</td><td>{timeIST(r.last_out)}</td>
          <td><Pill v={r.status} label={STATUS_LABEL[r.status]} />{r.late_minutes > 0 && <span className="muted"> {r.late_minutes}m late</span>}</td></tr>)}
          {!rows.length && <tr><td colSpan={4} className="muted">No attendance this month.</td></tr>}</tbody></table>
    </div>
  );
}

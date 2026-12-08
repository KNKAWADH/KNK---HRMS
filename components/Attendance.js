"use client";
import { useEffect, useState } from "react";
import { supabase, timeIST, dateNice, isManager, todayIST } from "@/lib/supabase";

const label = { present: "Present", half_day: "Half day", absent: "Absent", leave: "Leave", week_off: "Week off", holiday: "Holiday" };

export default function Attendance({ me }) {
  const [view, setView] = useState("mine");
  const [rows, setRows] = useState([]);
  const [team, setTeam] = useState([]);
  const [date, setDate] = useState(todayIST());

  useEffect(() => {
    supabase.from("attendance_days").select("*").eq("employee_id", me.id)
      .order("work_date", { ascending: false }).limit(31)
      .then(({ data }) => setRows(data || []));
  }, []);

  useEffect(() => {
    if (view !== "team") return;
    supabase.from("employees")
      .select("id, emp_code, full_name, designations(name), attendance_days(status, first_in, last_out, late_minutes)")
      .eq("attendance_days.work_date", date)
      .neq("status", "exited")
      .order("full_name")
      .then(({ data }) => setTeam(data || []));
  }, [view, date]);

  const count = (s) => rows.filter((r) => r.status === s).length;
  const teamCount = (s) => team.filter((e) => (e.attendance_days[0]?.status || "none") === s).length;

  return (
    <>
      {isManager(me) && (
        <div className="row" style={{ marginBottom: 12 }}>
          <button className={`btn ${view === "mine" ? "" : "ghost"}`} onClick={() => setView("mine")}>My attendance</button>
          <button className={`btn ${view === "team" ? "" : "ghost"}`} onClick={() => setView("team")}>Team</button>
        </div>
      )}

      {view === "mine" && (
        <div className="card">
          <h2>Last 31 days</h2>
          <div className="stat" style={{ marginBottom: 12 }}>
            <div><b>{count("present")}</b><span>Present</span></div>
            <div><b>{count("half_day")}</b><span>Half day</span></div>
            <div><b>{count("absent")}</b><span>Absent</span></div>
            <div><b>{rows.filter((r) => r.late_minutes > 0).length}</b><span>Late</span></div>
          </div>
          <table>
            <thead><tr><th>Date</th><th>In</th><th>Out</th><th>Status</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.work_date}>
                  <td>{dateNice(r.work_date)}</td><td>{timeIST(r.first_in)}</td><td>{timeIST(r.last_out)}</td>
                  <td><span className={`pill ${r.status}`}>{label[r.status] || r.status}</span>{r.late_minutes > 0 && <span className="muted"> {r.late_minutes}m late</span>}</td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={4} className="muted">No attendance yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {view === "team" && (
        <div className="card">
          <h2>Team attendance</h2>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <div className="stat" style={{ marginBottom: 12 }}>
            <div><b>{team.length}</b><span>Staff</span></div>
            <div><b>{teamCount("present")}</b><span>Present</span></div>
            <div><b>{teamCount("half_day")}</b><span>Half day</span></div>
            <div><b>{teamCount("absent") + teamCount("none")}</b><span>Absent / not in</span></div>
          </div>
          <table>
            <thead><tr><th>Name</th><th>In</th><th>Out</th><th>Status</th></tr></thead>
            <tbody>
              {team.map((e) => {
                const a = e.attendance_days[0];
                return (
                  <tr key={e.id}>
                    <td>{e.full_name}<div className="muted">{e.designations?.name}</div></td>
                    <td>{timeIST(a?.first_in)}</td><td>{timeIST(a?.last_out)}</td>
                    <td><span className={`pill ${a?.status || "none"}`}>{a ? label[a.status] : "Not in"}</span>{a?.late_minutes > 0 && <div className="muted">{a.late_minutes}m late</div>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

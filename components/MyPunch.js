"use client";
import { useEffect, useState } from "react";
import { supabase, todayIST, timeIST } from "@/lib/supabase";

const uniform = ["Brown", "White", "Brown", "Black", "Black", "White", "Black"]; // Sun..Sat

function getLocation() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve({ lat: null, lng: null });
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve({ lat: null, lng: null }),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });
}

export default function MyPunch({ me }) {
  const [now, setNow] = useState(new Date());
  const [today, setToday] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  async function load() {
    const { data } = await supabase.from("attendance_days").select("*").eq("employee_id", me.id).eq("work_date", todayIST()).maybeSingle();
    setToday(data);
  }
  useEffect(() => { load(); }, []);

  async function punch() {
    setBusy(true); setMsg(null);
    const { lat, lng } = await getLocation();
    const { data, error } = await supabase.rpc("punch", { p_lat: lat, p_lng: lng });
    if (error) setMsg({ t: "err", m: error.message });
    else setMsg({ t: "okm", m: data === "in" ? "Punched IN. Have a great day!" : "Punched OUT. See you tomorrow!" });
    await load(); setBusy(false);
  }

  const dayIdx = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" })).getDay();
  const isIn = today?.first_in && !today?.last_out;

  return (
    <>
      <div className="ph"><div><h1>My Punch</h1><div className="sub">Shift: {me.shifts?.name || "Not assigned"}</div></div></div>
      <div className="grid g2">
        <div className="card" style={{ textAlign: "center" }}>
          <div className="muted">{now.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long" })}</div>
          <div className="clock">{now.toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", second: "2-digit" })}</div>
          <div className="muted" style={{ marginBottom: 14 }}>Uniform today: <b>{uniform[dayIdx]}</b></div>
          {msg && <div className={`msg ${msg.t}`}>{msg.m}</div>}
          <button className={`btn big ${isIn ? "gold" : ""}`} onClick={punch} disabled={busy}>
            {busy ? "Getting location…" : isIn ? "PUNCH OUT" : today?.last_out ? "UPDATE PUNCH OUT" : "PUNCH IN"}
          </button>
        </div>
        <div className="card">
          <h2>Today</h2>
          <div className="grid g3">
            <div className="kpi"><span>In</span><b>{timeIST(today?.first_in)}</b></div>
            <div className="kpi"><span>Out</span><b>{timeIST(today?.last_out)}</b></div>
            <div className="kpi"><span>Late</span><b>{today?.late_minutes ?? 0}m</b></div>
          </div>
        </div>
      </div>
    </>
  );
}

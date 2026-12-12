"use client";
import { useEffect, useState } from "react";
import { supabase, isAdmin, isManager } from "@/lib/supabase";
import Login from "@/components/Login";
import Dashboard from "@/components/Dashboard";
import Employees from "@/components/Employees";
import Attendance from "@/components/Attendance";
import Leave from "@/components/Leave";
import Shifts from "@/components/Shifts";
import Onboarding from "@/components/Onboarding";
import Exits from "@/components/Exits";
import Settings from "@/components/Settings";
import MyPunch from "@/components/MyPunch";
import EmployeeProfile from "@/components/EmployeeProfile";

export default function Page() {
  const [session, setSession] = useState(undefined);
  const [me, setMe] = useState(null);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setMe(null); return; }
    supabase.from("employees")
      .select("id, emp_code, full_name, app_role, branch_id, branches(name), designations(name), shifts(name, start_time, end_time)")
      .eq("auth_user_id", session.user.id).maybeSingle()
      .then(({ data, error }) => {
        if (error) setErr(error.message);
        else if (!data) setErr("Your login is not linked to an employee record. Please contact HR.");
        else { setErr(""); setMe(data); setTab(isManager(data) ? "dashboard" : "punch"); }
      });
  }, [session]);

  if (session === undefined) return <div className="login"><div className="card">Loading…</div></div>;
  if (!session) return <Login />;
  if (err) return <div className="login"><div className="card"><div className="msg err">{err}</div>
    <button className="btn" onClick={() => supabase.auth.signOut()}>Log out</button></div></div>;
  if (!me || !tab) return <div className="login"><div className="card">Loading your profile…</div></div>;

  const nav = [
    isManager(me) && ["dashboard", "📊", "Dashboard"],
    ["punch", "⏱", "My Punch"],
    isManager(me) && ["employees", "👥", "Employees"],
    ["attendance", "📅", "Attendance"],
    ["leave", "🌴", "Leave"],
    isAdmin(me) && ["shifts", "🕘", "Shifts"],
    isManager(me) && ["onboarding", "🧾", "Onboarding"],
    isAdmin(me) && ["exits", "🚪", "Exit"],
    !isManager(me) && ["profile", "🙍", "My Profile"],
    isAdmin(me) && ["settings", "⚙️", "Settings"],
  ].filter(Boolean);

  const go = (k) => { setTab(k); setOpen(false); window.scrollTo(0, 0); };

  return (
    <div className="shell">
      <aside className={`side ${open ? "open" : ""}`}>
        <div className="brand"><img src="/logo-gold.png" alt="KNK Awadh Salon & Academy" /><small style={{ color: "#CDA46A", letterSpacing: 3, display: "block", marginTop: 8 }}>HRMS</small></div>
        <nav>
          {nav.map(([k, i, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => go(k)}><span>{i}</span>{l}</button>)}
        </nav>
        <div className="who">
          <b>{me.full_name}</b>{me.designations?.name} · {me.branches?.name}
          <div style={{ marginTop: 8 }}><button className="btn sm ghost" onClick={() => supabase.auth.signOut()}>Log out</button></div>
        </div>
      </aside>
      <div className="main">
        <div className="topbar"><button onClick={() => setOpen(!open)}>☰</button><img src="/logo-mark.png" alt="KNK" /><span style={{ color: "#CDA46A", letterSpacing: 2, fontSize: 12 }}>HRMS</span></div>
        <div className="page" onClick={() => open && setOpen(false)}>
          {tab === "dashboard" && <Dashboard me={me} go={go} />}
          {tab === "punch" && <MyPunch me={me} />}
          {tab === "employees" && <Employees me={me} />}
          {tab === "attendance" && <Attendance me={me} />}
          {tab === "leave" && <Leave me={me} />}
          {tab === "shifts" && <Shifts me={me} />}
          {tab === "onboarding" && <Onboarding me={me} />}
          {tab === "exits" && <Exits me={me} />}
          {tab === "settings" && <Settings me={me} />}
          {tab === "profile" && <EmployeeProfile me={me} empId={me.id} />}
        </div>
      </div>
    </div>
  );
}

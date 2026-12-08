"use client";
import { useEffect, useState } from "react";
import { supabase, isManager } from "@/lib/supabase";
import Login from "@/components/Login";
import Home from "@/components/Home";
import Attendance from "@/components/Attendance";
import Leave from "@/components/Leave";
import Team from "@/components/Team";

export default function Page() {
  const [session, setSession] = useState(undefined);
  const [me, setMe] = useState(null);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState("home");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setMe(null); return; }
    supabase
      .from("employees")
      .select("id, emp_code, full_name, app_role, branch_id, branches(name), designations(name), shifts(name, start_time, end_time)")
      .eq("auth_user_id", session.user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) setErr(error.message);
        else if (!data) setErr("Your login is not linked to an employee record. Please contact HR.");
        else { setErr(""); setMe(data); }
      });
  }, [session]);

  if (session === undefined) return <div className="login"><div className="card">Loading…</div></div>;
  if (!session) return <Login />;
  if (err) return (
    <div className="login"><div className="card">
      <div className="msg err">{err}</div>
      <button className="btn" onClick={() => supabase.auth.signOut()}>Log out</button>
    </div></div>
  );
  if (!me) return <div className="login"><div className="card">Loading your profile…</div></div>;

  const tabs = [
    ["home", "⏱", "Punch"],
    ["attendance", "📅", "Attendance"],
    ["leave", "🌴", "Leave"],
    ...(isManager(me) ? [["team", "👥", "Team"]] : []),
  ];

  return (
    <>
      <div className="top">
        <div><b>KNK AWADH</b><small>{me.full_name} · {me.designations?.name} · {me.branches?.name}</small></div>
        <button className="btn ghost" onClick={() => supabase.auth.signOut()}>Logout</button>
      </div>
      <div className="wrap">
        {tab === "home" && <Home me={me} />}
        {tab === "attendance" && <Attendance me={me} />}
        {tab === "leave" && <Leave me={me} />}
        {tab === "team" && <Team me={me} />}
      </div>
      <div className="nav">
        {tabs.map(([k, icon, label]) => (
          <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
            <i>{icon}</i>{label}
          </button>
        ))}
      </div>
    </>
  );
}

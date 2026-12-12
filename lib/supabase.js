import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder"
);

const TZ = "Asia/Kolkata";
export const todayIST = () => new Date().toLocaleDateString("en-CA", { timeZone: TZ });
export const timeIST = (ts) =>
  ts ? new Date(ts).toLocaleTimeString("en-IN", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }) : "—";
export const dateNice = (d) =>
  d ? new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";
export const dateShort = (d) =>
  d ? new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short", weekday: "short" }) : "—";
export const monthStart = (ym) => `${ym}-01`;
export const monthEnd = (ym) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
};
export const daysInMonth = (ym) => Number(monthEnd(ym).slice(8, 10));
export const countDays = (f, t) => {
  if (!f || !t) return 0;
  const d = (new Date(t) - new Date(f)) / 86400000 + 1;
  return d > 0 ? d : 0;
};

export const isAdmin = (me) => ["founder", "hr_admin"].includes(me?.app_role);
export const isManager = (me) => ["founder", "hr_admin", "branch_manager", "supervisor"].includes(me?.app_role);
export const canEditBranch = (me) => ["founder", "hr_admin", "branch_manager"].includes(me?.app_role);

export const STATUS_LABEL = {
  present: "Present", half_day: "Half day", absent: "Absent", leave: "Leave", week_off: "Week off", holiday: "Holiday",
};
export const STATUS_SHORT = { present: "P", half_day: "H", absent: "A", leave: "L", week_off: "WO", holiday: "HO" };

export function downloadCSV(filename, rows) {
  if (!rows.length) return;
  const cols = Object.keys(rows[0]);
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [cols.map(esc).join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
}

// Shared lookups (branches, designations, shifts, leave types), cached per session
let _lookups = null;
export async function getLookups(force = false) {
  if (_lookups && !force) return _lookups;
  const [b, d, s, lt] = await Promise.all([
    supabase.from("branches").select("id, code, name").order("name"),
    supabase.from("designations").select("id, code, name, level, default_app_role, departments(name)").order("level").order("name"),
    supabase.from("shifts").select("id, name, start_time, end_time").order("start_time"),
    supabase.from("leave_types").select("*").order("code"),
  ]);
  _lookups = { branches: b.data || [], designations: d.data || [], shifts: s.data || [], leaveTypes: lt.data || [] };
  return _lookups;
}

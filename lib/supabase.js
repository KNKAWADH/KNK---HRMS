import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder"
);

// Date helpers (India time)
export const todayIST = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

export const timeIST = (ts) =>
  ts ? new Date(ts).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" }) : "—";

export const dateNice = (d) =>
  d ? new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short", weekday: "short" }) : "—";

export const isManager = (me) => ["founder", "hr_admin", "branch_manager", "supervisor"].includes(me?.app_role);
export const isAdmin = (me) => ["founder", "hr_admin"].includes(me?.app_role);

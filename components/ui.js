"use client";
import { useState } from "react";

export function Modal({ title, onClose, children, narrow }) {
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${narrow ? "narrow" : ""}`}>
        <div className="modal-h"><h2>{title}</h2><button className="x" onClick={onClose}>×</button></div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, children, span }) {
  return <div className="field" style={span ? { gridColumn: `span ${span}` } : null}><label>{label}</label>{children}</div>;
}

export function Msg({ m }) {
  if (!m) return null;
  return <div className={`msg ${m.t}`}>{m.m}</div>;
}

export function Pill({ v, label }) {
  return <span className={`pill ${v || "none"}`}>{label || v || "—"}</span>;
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="tabs">
      {tabs.map(([k, l]) => <button key={k} className={value === k ? "on" : ""} onClick={() => onChange(k)}>{l}</button>)}
    </div>
  );
}

// Sortable table helper
export function useSort(defKey, defDir = "asc") {
  const [s, setS] = useState({ k: defKey, d: defDir });
  const toggle = (k) => setS((p) => ({ k, d: p.k === k && p.d === "asc" ? "desc" : "asc" }));
  const sort = (rows, get = (r, k) => r[k]) =>
    [...rows].sort((a, b) => {
      const x = get(a, s.k) ?? "", y = get(b, s.k) ?? "";
      const r = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "en", { numeric: true });
      return s.d === "asc" ? r : -r;
    });
  const Th = ({ k, children }) => (
    <th className="sort" onClick={() => toggle(k)}>{children}{s.k === k ? (s.d === "asc" ? " ▲" : " ▼") : ""}</th>
  );
  return { sort, Th };
}

export const initials = (n = "") => n.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

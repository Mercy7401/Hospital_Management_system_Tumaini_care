import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { HOSPITAL } from "../config";
import { useAuth } from "../auth";
import { initials } from "../lib/fmt";
import { cx } from "./ui";

const NAV = [
  ["Dashboard", "/dashboard"],
  ["Admin Dashboard", "/admin/dashboard"],
  ["Departments", "/admin/departments"],
  ["Doctors", "/admin/doctors"],
  ["Patients", "/admin/patients"],
  ["Appointments", "/admin/appointments"],
  ["Medical Records", "/admin/medical-records"],
  ["Wards", "/admin/wards"],
  ["Prescriptions", "/admin/prescriptions"],
  ["Billing", "/admin/billing"],
  ["Change Password", "/change-password"],
 
];

export function Logo({ size = 32 }) {
  return (
    <div style={{ width: size, height: size }} className="grid shrink-0 place-items-center rounded-lg bg-blue-600 text-white" aria-hidden="true">
      <svg width={size * 0.5} height={size * 0.5} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
        <path d="M12 5v14M5 12h14" />
      </svg>
    </div>
  );
}

export default function Layout() {
  const { user, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      {open && <div className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden" onClick={() => setOpen(false)} />}

      <aside className={cx(
        "no-print fixed inset-y-0 left-0 z-40 flex w-[220px] flex-col bg-navy-900 text-slate-300 transition-transform lg:static lg:translate-x-0",
        open ? "translate-x-0" : "-translate-x-full")}>
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-4">
          <Logo />
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-white">{HOSPITAL.name}</div>
            <div className="truncate text-[11px] text-slate-400">{HOSPITAL.product}</div>
          </div>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3 text-sm" aria-label="Main">
          {NAV.map(([label, to]) => (
            <NavLink key={to} to={to} end={to === "/dashboard"} onClick={() => setOpen(false)}
              className={({ isActive }) => cx(
                "block rounded-md px-3 py-2 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-blue-400",
                isActive ? "bg-blue-600 text-white" : "hover:bg-white/5 hover:text-white")}>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-white/10 px-4 py-3 text-[11px] text-slate-500">{user?.role || "Admin"} Session</div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <button type="button" aria-label="Open menu" onClick={() => setOpen(true)} className="rounded p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>
            <h1 className="text-[15px] font-semibold text-slate-900">{HOSPITAL.product}</h1>
          </div>
          <div className="relative">
            <button type="button" onClick={() => setMenu(!menu)} className="flex items-center gap-3 rounded-md px-2 py-1 hover:bg-slate-50" aria-haspopup="menu" aria-expanded={menu}>
              <span className="hidden text-right sm:block">
                <span className="block text-xs font-semibold leading-tight text-slate-900">{user?.name}</span>
                <span className="block text-[11px] leading-tight text-blue-600">{user?.role}</span>
              </span>
              <span className="grid h-8 w-8 place-items-center rounded-full bg-blue-100 text-xs font-semibold text-blue-700">{initials(user?.name)}</span>
            </button>
            {menu && (
              <div role="menu" className="absolute right-0 z-20 mt-1 w-40 rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                <button type="button" role="menuitem" onClick={signOut} className="block w-full px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50">Sign out</button>
              </div>
            )}
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-4 lg:p-6"><Outlet /></main>
      </div>
    </div>
  );
}

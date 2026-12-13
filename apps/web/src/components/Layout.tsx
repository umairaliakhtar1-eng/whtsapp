import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../lib/auth";

const nav = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/send", label: "Send", end: false },
  { to: "/channels", label: "Channels", end: false },
  { to: "/contacts", label: "Contacts", end: false },
];

export default function Layout() {
  const { user, orgs, activeOrgId, switchOrg, logout } = useAuth();
  const [switching, setSwitching] = useState(false);

  async function onSwitch(orgId: string) {
    if (!orgId || orgId === activeOrgId) return;
    setSwitching(true);
    try {
      await switchOrg(orgId);
    } finally {
      setSwitching(false);
    }
  }

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-60 flex-col border-r border-slate-200 bg-white">
        <div className="flex items-center gap-2 px-5 py-5">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-sm font-bold text-white">
            WA
          </span>
          <div>
            <div className="text-sm font-semibold leading-tight">WA Suite</div>
            <div className="text-[11px] text-slate-400">M1 · foundation</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-brand-50 text-brand-700"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-3 text-[11px] leading-relaxed text-slate-400">
          Baileys = unofficial. Numbers can be banned. Use Cloud API for compliance.
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-400">
              Organization
            </span>
            <select
              className="input max-w-[240px] py-1.5"
              value={activeOrgId ?? ""}
              disabled={switching}
              onChange={(e) => onSwitch(e.target.value)}
            >
              {orgs.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name} ({org.role})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-slate-500 sm:inline">{user?.email}</span>
            <button className="btn-ghost" onClick={logout}>
              Log out
            </button>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

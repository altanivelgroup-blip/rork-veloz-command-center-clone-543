import { useState } from "react";
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Truck,
  Users,
  Brain,
  ShieldAlert,
  Wrench,
  BarChart3,
  Siren,
  Settings,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface NavItem {
  to: string;
  label: string;
  Icon: typeof LayoutDashboard;
  badge?: string;
  alert?: boolean;
}

const ITEMS: NavItem[] = [
  { to: "/", label: "Dashboard", Icon: LayoutDashboard },
  { to: "/shipments", label: "Shipments", Icon: Truck, badge: "27" },
  { to: "/drivers", label: "Drivers", Icon: Users, badge: "14" },
  { to: "/ai-dispatch", label: "AI Dispatch", Icon: Brain },
  { to: "/risk", label: "Risk Center", Icon: ShieldAlert, alert: true },
  { to: "/maintenance", label: "Maintenance", Icon: Wrench },
  { to: "/analytics", label: "Analytics", Icon: BarChart3 },
  { to: "/emergency", label: "Emergency Ops", Icon: Siren, alert: true },
  { to: "/settings", label: "Settings", Icon: Settings },
];

export function Sidebar() {
  const [collapsed, setCollapsed] = useState<boolean>(false);

  return (
    <aside
      className={cn(
        "glass relative z-20 flex h-full flex-col transition-all duration-300",
        collapsed ? "w-[72px]" : "w-[228px]"
      )}
    >
      {/* Brand */}
      <div className="flex items-center gap-2.5 px-4 pt-5 pb-4">
        <div className="relative grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-cyan-400/30 to-blue-600/30 ring-1 ring-cyan-300/30">
          <div className="absolute inset-0 rounded-lg bg-cyan-400/10 blur-md" />
          <svg viewBox="0 0 24 24" className="relative h-5 w-5 text-cyan-300">
            <path d="M4 6 L11 18 L13 18 L20 6 L17 6 L12 14 L7 6 Z" fill="currentColor" />
          </svg>
        </div>
        {!collapsed && (
          <div className="leading-tight">
            <div className="text-[11px] font-mono uppercase tracking-[0.22em] text-cyan-300/80">
              Veloz HQ
            </div>
            <div className="text-sm font-semibold text-white">Command Center</div>
          </div>
        )}
      </div>

      <div className="mx-3 mb-3 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

      {/* Nav */}
      <nav className="flex-1 px-2.5">
        <ul className="space-y-1">
          {ITEMS.map((it) => (
            <li key={it.to}>
              <NavLink
                to={it.to}
                end={it.to === "/"}
                className={({ isActive }) =>
                  cn(
                    "group relative flex w-full items-center gap-3 rounded-lg px-2.5 py-2.5 text-sm transition-all",
                    isActive
                      ? "bg-gradient-to-r from-cyan-400/15 to-blue-500/5 text-white ring-1 ring-cyan-300/20"
                      : "text-white/65 hover:bg-white/5 hover:text-white"
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span className="absolute inset-y-1.5 left-0 w-[3px] rounded-r-full bg-gradient-to-b from-cyan-300 to-blue-500 shadow-[0_0_12px_hsl(195_100%_55%/0.7)]" />
                    )}
                    <it.Icon
                      className={cn(
                        "h-[18px] w-[18px] shrink-0",
                        isActive ? "text-cyan-300" : "text-white/60 group-hover:text-white/90"
                      )}
                    />
                    {!collapsed && (
                      <>
                        <span className="flex-1 text-left font-medium">{it.label}</span>
                        {it.badge && (
                          <span className="rounded-full bg-white/5 px-1.5 py-0.5 text-[10px] font-mono text-white/70 ring-1 ring-white/10">
                            {it.badge}
                          </span>
                        )}
                        {it.alert && (
                          <span className="relative flex h-2 w-2">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-70" />
                            <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
                          </span>
                        )}
                      </>
                    )}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      {/* System status tile */}
      <div className="px-3 pb-3">
        {!collapsed ? (
          <div className="glass-strong rounded-xl p-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/50">
                AI Core
              </span>
              <span className="flex items-center gap-1 text-[10px] font-mono text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_hsl(145_70%_50%)]" />
                ONLINE
              </span>
            </div>
            <div className="mt-2 text-xs text-white/70">Veloz Intelligence v4.2</div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/5">
              <div className="relative h-full w-[78%] rounded-full bg-gradient-to-r from-cyan-400 to-blue-500">
                <div className="shimmer absolute inset-0" />
              </div>
            </div>
            <div className="mt-1.5 flex justify-between text-[10px] font-mono text-white/40">
              <span>Inference 78%</span>
              <span>12ms</span>
            </div>
          </div>
        ) : (
          <div className="grid place-items-center rounded-lg bg-white/5 p-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_hsl(145_70%_50%)]" />
          </div>
        )}
      </div>

      <button
        onClick={() => setCollapsed((v) => !v)}
        className="mx-3 mb-3 flex items-center justify-center gap-2 rounded-lg border border-white/5 bg-white/5 py-1.5 text-[11px] font-mono uppercase tracking-[0.2em] text-white/60 hover:bg-white/10 hover:text-white"
      >
        {collapsed ? <ChevronsRight className="h-3.5 w-3.5" /> : <ChevronsLeft className="h-3.5 w-3.5" />}
        {!collapsed && <span>Collapse</span>}
      </button>
    </aside>
  );
}

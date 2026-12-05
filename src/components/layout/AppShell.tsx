import React, { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Activity,
  BarChart3,
  Box,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cpu,
  History,
  LayoutDashboard,
  Menu,
  Moon,
  QrCode,
  Settings,
  Sun,
  User,
} from "lucide-react";
import { useMonitoring } from "@/lib/monitoring-context";
import { formatDateTime } from "@/lib/formatters";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
}

const MAIN_NAV: NavItem[] = [
  { label: "Dashboard", to: "/", icon: LayoutDashboard },
  { label: "OEE Availability", to: "/oee", icon: Activity },
  { label: "Conveyor Timeline", to: "/line-operation", icon: Clock },
  { label: "Carton Counting", to: "/carton-counting", icon: BarChart3 },
];

const TRACKING_NAV: NavItem[] = [
  { label: "Carton Traceability", to: "/carton-tracking", icon: QrCode },
  { label: "Scan Transactions", to: "/scan-transactions", icon: History },
];

const CONFIG_NAV: NavItem[] = [
  { label: "Settings & Mapping", to: "/settings", icon: Settings },
];

const ROUTE_TITLES: Record<string, string[]> = {
  "/": ["Home", "Dashboard"],
  "/oee": ["Home", "OEE Monitoring", "Availability"],
  "/line-operation": ["Home", "OEE Monitoring", "Conveyor Timeline"],
  "/carton-counting": ["Home", "OEE Monitoring", "Carton Counting"],
  "/carton-tracking": ["Home", "Carton Tracking", "Traceability"],
  "/scan-transactions": ["Home", "Carton Tracking", "Scan Transactions"],
  "/settings": ["Home", "Configuration", "Settings & Mapping"],
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [clock, setClock] = useState("--:--:--");
  const { theme, toggleTheme, lastUpdatedAt, includeDemo, setIncludeDemo } = useMonitoring();

  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const breadcrumbs = ROUTE_TITLES[pathname] ?? ["Home", "Dashboard"];

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, "0");
      setClock(`${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`);
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  const renderNavGroup = (items: NavItem[], title?: string) => (
    <div className="mb-3">
      {title && !collapsed && (
        <div className="px-4 py-1.5 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
          {title}
        </div>
      )}
      <nav className="space-y-0.5 px-2">
        {items.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              title={collapsed ? item.label : undefined}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-[13px] font-medium transition-colors",
                active
                  ? "bg-[#e65353] text-white shadow-sm"
                  : "text-slate-300 hover:bg-white/8 hover:text-white"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f4f6f9] text-slate-900 dark:bg-[#14171d] dark:text-slate-100">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Dark Industrial Sidebar (persistent dark in both light & dark mode, matching reference UI) */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col border-r border-slate-800 bg-[#22262e] text-slate-200 transition-all duration-200 lg:static",
          collapsed ? "w-[64px]" : "w-[225px]",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {/* Brand Header */}
        <div className="flex h-12 items-center justify-between border-b border-slate-800 px-3">
          <Link to="/" className="flex items-center gap-2 overflow-hidden">
            <Box className="h-5 w-5 shrink-0 text-[#e53935]" />
            {!collapsed && (
              <span className="truncate text-[15px] font-extrabold tracking-wide text-[#e53935]">
                CARTON<span className="text-slate-100">OEE</span>
              </span>
            )}
          </Link>
        </div>

        {/* Navigation Links */}
        <div className="flex-1 overflow-y-auto py-3">
          {renderNavGroup(MAIN_NAV)}
          {renderNavGroup(TRACKING_NAV, "CARTON TRACKING")}
          {renderNavGroup(CONFIG_NAV, "CONFIGURATION")}
        </div>

        {/* Bottom Collapse Toggle */}
        <div className="flex items-center justify-end border-t border-slate-800 p-2">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden rounded p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:inline-flex"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="flex h-12 items-center justify-between border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-[#1b1f27]">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 1024) {
                  setMobileOpen((o) => !o);
                } else {
                  setCollapsed((c) => !c);
                }
              }}
              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              aria-label="Toggle navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="text-sm font-semibold tracking-tight text-slate-800 sm:text-base dark:text-slate-100">
              OEE &amp; Carton Monitoring System
            </h1>
            <span className="hidden items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-600 sm:inline-flex dark:text-amber-400">
              <Cpu className="h-3 w-3" />
              Dummy Data Mode
            </span>
          </div>

          <div className="flex items-center gap-3">
            <label className="hidden cursor-pointer items-center gap-1.5 text-xs text-slate-500 md:flex dark:text-slate-400">
              <input
                type="checkbox"
                checked={includeDemo}
                onChange={(e) => setIncludeDemo(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-400 accent-indigo-600"
              />
              <span>Include Demo Scans</span>
            </label>

            <span className="font-mono text-sm font-semibold tracking-wider text-slate-700 tabular-nums dark:text-slate-200">
              {clock}
            </span>

            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
              aria-label="Toggle theme"
              title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-200">
              <User className="h-4 w-4" />
            </div>
          </div>
        </header>

        {/* Breadcrumb & Last Updated Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 bg-white/60 px-4 py-2 text-xs text-slate-500 dark:border-slate-800/70 dark:bg-[#171a21] dark:text-slate-400">
          <div className="flex items-center gap-1.5">
            {breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={crumb}>
                {idx > 0 && <span className="text-slate-400">/</span>}
                <span
                  className={cn(
                    idx === breadcrumbs.length - 1 && "font-medium text-slate-700 dark:text-slate-200"
                  )}
                >
                  {crumb}
                </span>
              </React.Fragment>
            ))}
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <span>Last update:</span>
            <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
              {formatDateTime(lastUpdatedAt)}
            </span>
          </div>
        </div>

        {/* Page Content */}
        <main className="flex-1 p-3 sm:p-4">{children}</main>

        {/* Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-[#1b1f27] dark:text-slate-400">
          <span>&copy; 2026 OEE &amp; Carton Monitoring System</span>
          <span className="font-mono">mvp-v0.1</span>
        </footer>
      </div>
    </div>
  );
}

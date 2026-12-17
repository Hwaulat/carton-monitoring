import React, { useEffect, useState } from "react";
import { Link, useRouterState, type LinkProps } from "@tanstack/react-router";
import {
  Activity,
  BarChart3,
  Boxes,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Database,
  Factory,
  History,
  LayoutDashboard,
  ListChecks,
  Menu,
  Moon,
  QrCode,
  Scale,
  Sun,
  User,
  Upload,
  Wrench,
} from "lucide-react";
import { useMonitoring } from "@/lib/monitoring-context";
import { formatDateTime } from "@/lib/formatters";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  to: NonNullable<LinkProps["to"]>;
  icon: React.ComponentType<{ className?: string }>;
}

const DASHBOARD_NAV: NavItem[] = [
  { label: "General", to: "/", icon: LayoutDashboard },
  { label: "Consumption", to: "/carton-consumption", icon: Boxes },
];

const MAIN_NAV: NavItem[] = [
  { label: "OEE Availability", to: "/oee", icon: Activity },
  { label: "Carton Counting", to: "/carton-counting", icon: BarChart3 },
];

const TRACKING_NAV: NavItem[] = [
  { label: "Carton Traceability", to: "/carton-tracking", icon: QrCode },
  { label: "Scan Transactions", to: "/scan-transactions", icon: History },
];

const CONSUMPTION_NAV: NavItem[] = [
  { label: "Detail Lot & Reject", to: "/lot-detail", icon: ListChecks },
  { label: "Result Produksi", to: "/production-results", icon: Factory },
  { label: "Kualitas & Berat", to: "/product-quality", icon: Scale },
  { label: "Operasional Robot", to: "/robot-operations", icon: Cpu },
  { label: "Maintenance", to: "/maintenance", icon: Wrench },
  { label: "Upload WMS", to: "/wms-upload", icon: Upload },
  { label: "Master Data", to: "/master-data", icon: Database },
];

const ROUTE_TITLES: Record<string, string[]> = {
  "/oee": ["Home", "OEE Monitoring", "Availability"],
  "/carton-counting": ["Home", "OEE Monitoring", "Carton Counting"],
  "/carton-tracking": ["Home", "Carton Tracking", "Traceability"],
  "/scan-transactions": ["Home", "Carton Tracking", "Scan Transactions"],
};

const navItemClass =
  "flex items-center gap-3 rounded-md px-3 py-2 text-[13px] font-medium transition-colors";
const navItemActive = "bg-[#e65353] text-white shadow-sm";
const navItemIdle = "text-slate-300 hover:bg-white/8 hover:text-white";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [dashboardOpen, setDashboardOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [clock, setClock] = useState("--:--:--");
  const { theme, toggleTheme, lastUpdatedAt, includeDemo, setIncludeDemo } = useMonitoring();

  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const dashboardPage = DASHBOARD_NAV.find((item) => item.to === pathname);
  const consumptionPage = CONSUMPTION_NAV.find((item) => item.to === pathname);
  const breadcrumbs = dashboardPage
    ? ["Home", "Dashboard", dashboardPage.label]
    : consumptionPage
      ? ["Home", "Carton Consumption", consumptionPage.label]
      : (ROUTE_TITLES[pathname] ?? ["Home", "Dashboard"]);
  const dashboardExpanded = !collapsed && dashboardOpen;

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

  const renderNavLink = ({ label, to, icon: Icon }: NavItem) => (
    <Link
      key={to}
      to={to}
      activeOptions={{ exact: true, includeSearch: false }}
      onClick={() => setMobileOpen(false)}
      aria-label={collapsed ? label : undefined}
      title={collapsed ? label : undefined}
      className={cn(navItemClass, pathname === to ? navItemActive : navItemIdle)}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      {!collapsed && <span className="truncate">{label}</span>}
    </Link>
  );

  const renderNavGroup = (items: NavItem[], title: string) => (
    <div className="mb-3">
      {!collapsed && (
        <div className="px-4 py-1.5 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
          {title}
        </div>
      )}
      <nav aria-label={title} className="space-y-0.5 px-2">
        {items.map(renderNavLink)}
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
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
        )}
      >
        {/* Brand Header */}
        <div className="flex h-12 items-center border-b border-slate-800 px-3">
          <Link
            to="/"
            aria-label="AJINOMOTO"
            title={collapsed ? "AJINOMOTO" : undefined}
            className={cn(
              "flex w-full items-center text-[15px] font-extrabold tracking-wider text-[#ff6262]",
              collapsed && "justify-center",
            )}
          >
            {collapsed ? "A" : "AJINOMOTO"}
          </Link>
        </div>

        {/* Navigation Links */}
        <div className="flex-1 overflow-y-auto py-3">
          <nav aria-label="Main navigation" className="mb-3 space-y-0.5 px-2">
            <button
              type="button"
              aria-label={collapsed ? "Dashboard" : undefined}
              aria-expanded={dashboardExpanded}
              aria-controls="dashboard-navigation"
              title={collapsed ? "Dashboard" : undefined}
              onClick={() => {
                if (collapsed) setCollapsed(false);
                setDashboardOpen(!dashboardExpanded);
              }}
              className={cn(
                navItemClass,
                "w-full text-left",
                dashboardPage && !dashboardExpanded ? navItemActive : navItemIdle,
              )}
            >
              <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!collapsed && (
                <>
                  <span className="flex-1 truncate">Dashboard</span>
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 shrink-0 transition-transform",
                      !dashboardExpanded && "-rotate-90",
                    )}
                    aria-hidden="true"
                  />
                </>
              )}
            </button>
            <div
              id="dashboard-navigation"
              hidden={!dashboardExpanded}
              className="ml-5 space-y-0.5 border-l border-slate-600 pl-2"
            >
              {DASHBOARD_NAV.map(renderNavLink)}
            </div>
            {MAIN_NAV.map(renderNavLink)}
          </nav>
          {renderNavGroup(TRACKING_NAV, "CARTON TRACKING")}
          {renderNavGroup(CONSUMPTION_NAV, "CARTON CONSUMPTION")}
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
                    idx === breadcrumbs.length - 1 &&
                      "font-medium text-slate-700 dark:text-slate-200",
                  )}
                >
                  {crumb}
                </span>
              </React.Fragment>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px]">
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={includeDemo}
                onChange={(e) => setIncludeDemo(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-400 accent-indigo-600"
              />
              <span>Include Demo Scans</span>
            </label>
            <span>
              Last update{" "}
              <time
                className="font-mono font-medium text-slate-700 dark:text-slate-300"
                dateTime={lastUpdatedAt}
              >
                {formatDateTime(lastUpdatedAt)}
              </time>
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

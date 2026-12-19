import { Link, useRouterState } from "@tanstack/react-router";
import { useState } from "react";
import {
  LayoutDashboard,
  Users,
  UserSquare2,
  GraduationCap,
  School,
  BookOpen,
  ClipboardCheck,
  Wallet,
  FileText,
  BookMarked,
  CalendarDays,
  CalendarRange,
  Settings,
  LogOut,
  Megaphone,
  ScrollText,
  UserPlus,
  Library,
  Bus,
  HeartPulse,
  Shield,
  Boxes,
  Receipt,
  Briefcase,
  ClipboardList,
  FolderOpen,
  DatabaseBackup,
  UtensilsCrossed,
  BarChart3,
  Mail,
  FileSignature,
  History,
  Handshake,
  ChevronRight,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  Search,
  ArrowUpCircle,
  Inbox,
  Shirt,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { getVisibleNavigation } from "@/lib/navigation";
import { useHiddenModules } from "@/lib/modules";
import { DEFAULT_SCHOOL_NAME, SchoolMark, useSchoolBrand } from "@/components/SchoolBrand";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";

// `permission` gates a nav item by the same permission the backend actually checks for that
// module (view-tier where one exists, since a role granted only view rights should still
// find the page) — this is what makes a custom role's granted permissions actually surface
// in the sidebar, instead of the old hardcoded ADMIN_ROLES/FINANCE_ROLES/TEACHING_ROLES
// name-lists that a custom role could never match regardless of what it was granted.
// `roles` is reserved for identity checks that aren't really "permissions" (e.g. PARENT).
// Neither means: visible to every authenticated user, matching the backend's open GET.
interface AppSidebarProps {
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

export function AppSidebar({ mobileOpen = false, onMobileClose }: AppSidebarProps) {
  const { data: brand } = useSchoolBrand();
  const [search, setSearch] = useState("");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [rail, setRail] = useState(false);
  const { roles, permissions, signOut, user } = useAuth();
  const pathname = useRouterState({ select: (r) => r.location.pathname });

  const hiddenModules = useHiddenModules();
  const groups = getVisibleNavigation(roles, permissions, hiddenModules)
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        item.label.toLowerCase().includes(search.trim().toLowerCase()),
      ),
    }))
    .filter((group) => group.items.length > 0);

  const initial = (user?.email ?? "?").charAt(0).toUpperCase();

  const sidebarContent = (
    <aside className="sidebar-surface relative flex h-full w-full flex-col overflow-hidden text-sidebar-foreground">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand-copper/80 to-transparent" />

      {/* ── Branding ─────────────────────────────────────────── */}
      <div className="sidebar-brand-block flex shrink-0 items-center justify-between border-b border-sidebar-border/55 px-4 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-white p-0.5 shadow-lg shadow-black/20">
            <SchoolMark src={brand?.logoUrl} className="h-full w-full text-primary" />
          </div>
          <div className="sidebar-brand-copy min-w-0">
            <p className="truncate text-sm font-bold leading-snug text-sidebar-foreground">
              {brand?.name || DEFAULT_SCHOOL_NAME}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-[10px] font-medium tracking-wide text-sidebar-foreground/70">
              <span className="h-px w-3 bg-brand-copper/65" />
              {brand?.motto || "Learn. Belong. Become."}
            </p>
          </div>
        </div>
        {/* Mobile close button */}
        <button
          aria-label="Close navigation"
          onClick={onMobileClose}
          className="md:hidden p-1.5 rounded-lg text-sidebar-foreground/50 hover:text-sidebar-foreground hover:bg-sidebar-accent transition-colors shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* ── Navigation ───────────────────────────────────────── */}
      <div className="sidebar-collapse-bar">
        <span>YOUR WORKSPACE</span>
        <button
          type="button"
          aria-label={rail ? "Expand navigation" : "Collapse navigation"}
          aria-expanded={!rail}
          onClick={() => {
            setRail((previous) => !previous);
            setCollapsed({});
          }}
        >
          {rail ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
        </button>
      </div>
      <button
        type="button"
        className="sidebar-rail-search"
        aria-label="Expand navigation search"
        onClick={() => setRail(false)}
      >
        <Search size={19} />
      </button>
      <div className="sidebar-search-block px-4 pt-4">
        <label className="flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 focus-within:ring-2 focus-within:ring-brand-sage">
          <Search className="h-4 w-4 shrink-0 text-white/60" />
          <input
            aria-label="Find a module"
            placeholder="Find a module…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="h-10 w-full min-w-0 bg-transparent text-sm text-white outline-none placeholder:text-white/55"
          />
        </label>
      </div>
      <nav aria-label="Main navigation" className="relative flex-1 overflow-y-auto px-3 py-4">
        {groups.length === 0 && (
          <p role="status" className="px-3 py-4 text-sm text-white/75">
            No modules found. Try another name.
          </p>
        )}
        {groups.map((group, gi) => (
          <div key={gi} className={gi > 0 ? "sidebar-nav-group mt-5" : "sidebar-nav-group"}>
            {group.label && (
              <button
                type="button"
                className="sidebar-group-toggle"
                aria-expanded={!!search || !collapsed[group.label]}
                onClick={() =>
                  setCollapsed((previous) => ({
                    ...previous,
                    [group.label!]: !previous[group.label!],
                  }))
                }
              >
                <span>{group.label}</span>
                <span className="sidebar-group-meta">
                  <small>{group.items.length}</small>
                  <ChevronDown
                    size={12}
                    className={!search && collapsed[group.label] ? "-rotate-90" : ""}
                  />
                </span>
              </button>
            )}
            <div className="space-y-1" hidden={!search && !!collapsed[group.label || ""]}>
              {group.items.map((item) => {
                const active = pathname === item.to || pathname.startsWith(item.to + "/");
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    title={item.label}
                    aria-label={item.label}
                    aria-current={active ? "page" : undefined}
                    onClick={onMobileClose}
                    className={`workspace-nav-link group relative flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors duration-150 ${
                      active
                        ? "bg-white/[0.10] text-white shadow-[inset_0_0_0_1px_oklch(1_0_0/0.06),0_8px_20px_-14px_oklch(0_0_0/0.65)]"
                        : "text-sidebar-foreground/80 hover:bg-white/[0.075] hover:text-sidebar-accent-foreground"
                    }`}
                  >
                    {/* Left accent bar on active */}
                    {active && (
                      <span className="absolute bottom-2 left-0 top-2 w-[3px] rounded-r-full bg-brand-copper shadow-[0_0_14px_oklch(0.72_0.15_79/0.65)]" />
                    )}
                    <item.icon
                      className={`h-4 w-4 shrink-0 transition-all ${
                        active
                          ? "text-brand-copper"
                          : "opacity-75 group-hover:text-brand-sage group-hover:opacity-100"
                      }`}
                    />
                    <span className="sidebar-link-label truncate flex-1">{item.label}</span>
                    {active && <ChevronRight className="h-3 w-3 opacity-35 shrink-0" />}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* ── User footer ──────────────────────────────────────── */}
      <div className="sidebar-account-block relative shrink-0 border-t border-sidebar-border/55 px-3 pb-3 pt-3">
        <div className="sidebar-account-card mb-2 flex items-center gap-2.5 rounded-xl border border-white/[0.055] bg-white/[0.035] px-2.5 py-2.5">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold text-sidebar shadow-lg shadow-black/15"
            style={{
              background: "var(--school-gold)",
            }}
          >
            {initial}
          </div>
          <div className="sidebar-account-copy min-w-0 flex-1">
            <p className="truncate text-[11.5px] font-semibold leading-tight text-sidebar-foreground/85">
              {user?.fullName || user?.email}
            </p>
            <div className="flex flex-wrap gap-1 mt-0.5">
              {roles.slice(0, 2).map((r) => (
                <span
                  key={r}
                  className="rounded-full border border-brand-copper/15 bg-brand-copper/10 px-2 py-0.5 text-[8px] font-bold uppercase tracking-wider text-brand-copper/85"
                >
                  {r.replace(/_/g, " ")}
                </span>
              ))}
              {roles.length > 2 && (
                <span className="text-[9px] text-sidebar-foreground/35">+{roles.length - 2}</span>
              )}
            </div>
          </div>
        </div>
        <Button
          aria-label="Sign out"
          variant="ghost"
          size="sm"
          className="h-9 w-full justify-start px-2.5 text-sm font-semibold text-sidebar-foreground/85 hover:bg-white/[0.055] hover:text-sidebar-foreground"
          onClick={signOut}
        >
          <LogOut className="h-3.5 w-3.5 mr-2 shrink-0" />
          <span className="sidebar-link-label">Sign out</span>
        </Button>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <div
        data-sidebar-collapsed={rail}
        className="workspace-sidebar no-print sticky top-0 hidden h-screen w-[276px] shrink-0 border-r border-sidebar-border md:flex"
      >
        {sidebarContent}
      </div>

      <Sheet
        open={mobileOpen}
        onOpenChange={(open) => {
          if (!open) onMobileClose?.();
        }}
      >
        <SheetContent
          side="left"
          className="w-[min(320px,90vw)] gap-0 border-0 p-0 [&>button]:hidden"
        >
          <SheetTitle className="sr-only">School navigation</SheetTitle>
          <SheetDescription className="sr-only">Find and open a school module.</SheetDescription>
          {sidebarContent}
        </SheetContent>
      </Sheet>
    </>
  );
}

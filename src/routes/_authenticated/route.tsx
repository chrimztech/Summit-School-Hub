import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CalendarDays, Menu } from "lucide-react";

import { AppSidebar } from "@/components/AppSidebar";
import { ThemeToggle } from "@/components/ThemeToggle";
import { WorkspaceSearch } from "@/components/WorkspaceSearch";
import { WorkspaceAccountMenu } from "@/components/WorkspaceAccountMenu";
import { AcademicYearNotice } from "@/components/AcademicYearNotice";
import { WorkspaceFeedback } from "@/components/WorkspaceFeedback";
import { getModuleInfo, UNHIDEABLE_MODULES } from "@/lib/navigation";
import { moduleOf, useHiddenModules } from "@/lib/modules";
import { toast } from "sonner";
import { YearSwitcher } from "@/components/YearSwitcher";
import { useAuth } from "@/lib/auth";
import { DEFAULT_SCHOOL_NAME, SchoolMark, useSchoolBrand } from "@/components/SchoolBrand";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  component: AuthedShell,
});

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function pageTitle(pathname: string): string {
  const segments = pathname.split("/").filter(Boolean);
  let last = segments.pop() ?? "";
  if (UUID_RE.test(last)) last = segments.pop() ?? last;
  if (!last || last === "dashboard") return "Dashboard";
  return last
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

const today = new Date().toLocaleDateString(undefined, {
  weekday: "short",
  day: "numeric",
  month: "short",
});

function AuthedShell() {
  const { data: brand } = useSchoolBrand();
  const { user, loading, roles, signOut } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth", replace: true });
  }, [user, loading, navigate]);

  // Previously mustChangePassword only drove a one-time redirect right after login (see
  // auth.tsx) — nothing stopped a user from later navigating straight to an authenticated
  // page directly (a bookmarked URL, browser back/forward, or just re-opening the app with
  // the flag still set from a stale session) and never actually changing the temporary
  // password an admin reset for them. This re-checks on every route change, the same way the
  // parent-only guard below does, so it can't be bypassed by navigating around it.
  useEffect(() => {
    if (!user || loading) return;
    if (user.mustChangePassword) navigate({ to: "/change-password", replace: true });
  }, [user, loading, pathname, navigate]);

  useEffect(() => {
    if (!user || loading) return;
    if (user.mustChangePassword) return;
    const parentOnly = roles.length > 0 && roles.every((role) => role === "PARENT");
    // The dashboard (hero + announcements + configurable quick-links) is meant for every
    // logged-in user, parents included — it was missing from this allow-list, so a parent
    // landing there right after login (see auth.tsx) was bounced straight to /portal before
    // ever seeing it.
    const allowed = [
      "/dashboard",
      "/portal",
      "/announcements",
      "/calendar",
      "/meetings",
      "/change-password",
      "/profile",
    ];
    if (parentOnly && !allowed.some((path) => pathname.startsWith(path))) {
      navigate({ to: "/portal", replace: true });
    }
  }, [user, loading, roles, pathname, navigate]);

  // A module an administrator has hidden can't be reached by a bookmark or typed URL either.
  const hiddenModules = useHiddenModules();
  useEffect(() => {
    if (!user || loading) return;
    const mod = moduleOf(pathname);
    if (hiddenModules.includes(mod) && !UNHIDEABLE_MODULES.includes(mod)) {
      toast.info("That module has been hidden by your administrator.");
      navigate({ to: "/dashboard", replace: true });
    }
  }, [user, loading, pathname, hiddenModules, navigate]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  if (loading || !user) {
    return (
      <div className="app-canvas flex min-h-screen items-center justify-center px-6">
        <div className="flex flex-col items-center gap-5 text-center animate-fade-in">
          <div className="relative h-16 w-16 overflow-hidden rounded-2xl border border-border/70 bg-white p-1 shadow-depth">
            <SchoolMark src={brand?.logoUrl} className="h-full w-full text-primary" />
            <span className="absolute inset-0 rounded-2xl border-2 border-primary/15 animate-pulse" />
          </div>
          <div>
            <p className="font-display text-xl font-semibold text-foreground">
              Preparing your workspace
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Loading school operations securely…
            </p>
          </div>
          <div className="h-1 w-28 overflow-hidden rounded-full bg-primary/10">
            <div className="h-full w-1/2 rounded-full bg-primary animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  const initial = (user.fullName || user.email || "?").charAt(0).toUpperCase();
  const title = getModuleInfo(pathname).label;
  const primaryRole = roles[0]?.replace(/_/g, " ") ?? "Team member";

  return (
    <div className="school-workspace flex min-h-screen bg-background">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <AppSidebar mobileOpen={sidebarOpen} onMobileClose={() => setSidebarOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
        <header className="workspace-bar no-print sticky top-0 z-30 shrink-0 border-b border-border/60">
          <div className="flex h-16 items-center gap-3 px-3 sm:px-5 lg:px-7">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border/70 bg-card/70 text-muted-foreground shadow-sm transition-colors hover:bg-accent hover:text-foreground md:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-[18px] w-[18px]" />
            </button>

            <div className="min-w-0 flex-1">
              <div className="workspace-brand-line hidden min-w-0 items-center gap-2 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground sm:flex">
                <span className="truncate">{brand?.name || DEFAULT_SCHOOL_NAME}</span>
              </div>
              <p className="truncate text-sm font-semibold tracking-[-0.01em] text-foreground sm:mt-0.5 sm:text-base">
                {title}
              </p>
            </div>

            <div className="hidden items-center gap-2 rounded-xl border border-border/60 bg-card/55 px-3 py-2 text-xs text-muted-foreground 2xl:flex">
              <CalendarDays className="h-3.5 w-3.5 text-primary/65" />
              <span>{today}</span>
            </div>

            <WorkspaceSearch />
            <YearSwitcher />

            <ThemeToggle />

            <WorkspaceAccountMenu />
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="app-canvas min-h-0 w-full min-w-0 flex-1 overflow-x-auto"
        >
          <div className="workspace-content">
            <WorkspaceFeedback />
            <AcademicYearNotice />
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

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
  X,
  Search,
  ArrowUpCircle,
  Inbox,
  Shirt,
  type LucideIcon,
  Trophy,
  Network,
} from "lucide-react";
import { hasPermission } from "@/lib/auth";
import { moduleDescriptions } from "@/lib/module-descriptions";
export type NavItem = {
  to: string;
  label: string;
  icon: LucideIcon;
  permission?: string | string[];
  roles?: string[];
};
type NavGroup = { label: string | null; items: NavItem[] };

export const GROUPS: NavGroup[] = [
  {
    label: null,
    items: [
      { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { to: "/portal", label: "My children", icon: UserSquare2, roles: ["PARENT"] },
    ],
  },
  {
    label: "Academic",
    items: [
      {
        to: "/admissions",
        label: "Admissions",
        icon: UserPlus,
        permission: ["admissions:view", "admissions:manage"],
      },
      { to: "/pupils", label: "Pupils", icon: Users, permission: "pupils:view" },
      { to: "/guardians", label: "Parents", icon: UserSquare2, permission: "guardians:manage" },
      { to: "/staff", label: "Staff", icon: GraduationCap, permission: "staff:view" },
      { to: "/classes", label: "Classes", icon: School, permission: "classes:view" },
      {
        to: "/subjects",
        label: "Subjects",
        icon: BookOpen,
        permission: ["subjects:view", "subjects:manage"],
      },
      {
        to: "/departments",
        label: "Departments",
        icon: Network,
        permission: ["departments:view", "departments:manage"],
      },
      {
        to: "/academic-years",
        label: "Academic years",
        icon: CalendarRange,
        permission: "academic_years:manage",
      },
      {
        to: "/attendance",
        label: "Attendance",
        icon: ClipboardCheck,
        permission: "attendance:view",
      },
      // Gated like the endpoints these pages load: ungated, every non-teaching role (librarian,
      // nurse, store officer…) saw them and landed on a page full of 403s.
      { to: "/timetable", label: "Timetable", icon: CalendarDays, permission: "classes:view" },
      { to: "/homework", label: "Homework", icon: BookMarked, permission: "homework:manage" },
      {
        to: "/exams",
        label: "Exams",
        icon: ScrollText,
        permission: ["exams:view", "exams:manage"],
      },
      { to: "/marks", label: "Marks", icon: FileText, permission: ["exams:view", "exams:manage"] },
      {
        to: "/report-cards",
        label: "Report cards",
        icon: FileText,
        permission: "report_cards:view",
      },
      {
        to: "/promotions",
        label: "Promotions",
        icon: ArrowUpCircle,
        permission: "promotions:manage",
      },
      {
        to: "/activities",
        label: "Activities & clubs",
        icon: Trophy,
        permission: ["activities:view", "activities:manage"],
      },
    ],
  },
  {
    label: "Finance",
    items: [
      { to: "/fees", label: "Fees & payments", icon: Wallet, permission: "fees:view" },
      { to: "/accounts", label: "Accounts", icon: Receipt, permission: "accounts:manage" },
      {
        to: "/payroll",
        label: "Payroll",
        icon: Briefcase,
        permission: ["payroll:view", "payroll:manage"],
      },
      {
        to: "/procurement",
        label: "Procurement",
        icon: ClipboardList,
        permission: "procurement:manage",
      },
    ],
  },
  {
    label: "Operations",
    items: [
      {
        to: "/library",
        label: "Library",
        icon: Library,
        permission: ["library:view", "library:manage"],
      },
      {
        to: "/transport",
        label: "Transport",
        icon: Bus,
        permission: ["transport:view", "transport:manage"],
      },
      {
        to: "/canteen",
        label: "Canteen",
        icon: UtensilsCrossed,
        permission: ["canteen:view", "canteen:manage"],
      },
      {
        to: "/uniform",
        label: "Uniform",
        icon: Shirt,
        permission: ["uniform:view", "uniform:manage"],
      },
      { to: "/health", label: "Health", icon: HeartPulse, permission: "health:manage" },
      { to: "/inventory", label: "Inventory", icon: Boxes, permission: "inventory:manage" },
      {
        to: "/discipline",
        label: "Discipline",
        icon: Shield,
        permission: ["discipline:view", "discipline:manage"],
      },
      { to: "/leave", label: "Leave", icon: FileSignature, permission: "leave:manage" },
    ],
  },
  {
    label: "Community",
    items: [
      { to: "/meetings", label: "PTC Meetings", icon: Handshake },
      { to: "/calendar", label: "Calendar", icon: CalendarDays },
      { to: "/communication", label: "Messaging", icon: Mail, permission: "communication:manage" },
      { to: "/announcements", label: "Announcements", icon: Megaphone },
      {
        to: "/documents",
        label: "Documents",
        icon: FolderOpen,
        permission: ["documents:view", "documents:manage"],
      },
      {
        to: "/inquiries",
        label: "Inquiries",
        icon: Inbox,
        permission: ["inquiries:view", "inquiries:manage"],
      },
    ],
  },
  {
    label: "Admin",
    items: [
      { to: "/reports", label: "Reports", icon: BarChart3, permission: "reports:view" },
      {
        to: "/users",
        label: "Users & roles",
        icon: Users,
        permission: ["users:manage", "roles:manage"],
      },
      { to: "/audit", label: "Audit log", icon: History, permission: "audit:view" },
      { to: "/backup", label: "Backup", icon: DatabaseBackup, permission: "backup:create" },
      { to: "/settings", label: "Settings", icon: Settings, permission: "settings:edit" },
    ],
  },
];

const PARENT_ONLY = ["/dashboard", "/portal", "/announcements", "/calendar", "/meetings"];

/** Screens that can never be hidden (also enforced by the backend). */
export const UNHIDEABLE_MODULES = ["/dashboard", "/portal", "/settings", "/users"];

/** Every module in the workspace, grouped, for the "Modules" settings screen. */
export function getAllModules() {
  return GROUPS.map((group) => ({
    label: group.label || "Workspace",
    items: group.items.map(({ to, label, icon }) => ({
      to,
      label,
      icon,
      locked: UNHIDEABLE_MODULES.includes(to),
    })),
  }));
}

export function getVisibleNavigation(
  roles: string[],
  permissions: string[],
  hiddenModules: string[] = [],
) {
  const parentOnly = roles.length > 0 && roles.every((role) => role === "PARENT");
  return GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => {
      if (hiddenModules.includes(item.to) && !UNHIDEABLE_MODULES.includes(item.to)) return false;
      if (parentOnly) return PARENT_ONLY.includes(item.to);
      if (item.roles && !item.roles.some((role) => roles.includes(role))) return false;
      return hasPermission(permissions, item.permission);
    }),
  })).filter((group) => group.items.length > 0);
}

export function getModuleInfo(pathname: string) {
  const rootPath = "/" + (pathname.split("/").filter(Boolean)[0] || "dashboard");
  for (const group of GROUPS) {
    const item = group.items.find((entry) => entry.to === rootPath);
    if (item)
      return {
        ...item,
        group: group.label || "Workspace",
        description: moduleDescriptions[rootPath.slice(1)],
      };
  }
  return {
    to: rootPath,
    label: "Workspace",
    group: "Workspace",
    icon: LayoutDashboard,
    description: "Your connected school workspace.",
  };
}

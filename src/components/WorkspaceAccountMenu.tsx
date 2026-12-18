import { Link } from "@tanstack/react-router";
import { ChevronDown, KeyRound, LogOut, Settings, UserRound } from "lucide-react";
import { hasPermission, useAuth } from "@/lib/auth";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function WorkspaceAccountMenu() {
  const { user, roles, permissions, signOut } = useAuth();
  const initial = (user?.fullName || user?.email || "?").charAt(0).toUpperCase();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="workspace-account-trigger" aria-label="Open account menu">
          <span className="workspace-avatar">{initial}</span>
          <span className="hidden min-w-0 text-left xl:block">
            <span className="block max-w-32 truncate text-xs font-bold">
              {user?.fullName || user?.email}
            </span>
            <span className="mt-0.5 block text-[10px] font-semibold capitalize text-muted-foreground">
              {(roles[0] || "School member").replace(/_/g, " ").toLowerCase()}
            </span>
          </span>
          <ChevronDown className="hidden h-3.5 w-3.5 text-muted-foreground xl:block" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72 rounded-2xl p-2">
        <DropdownMenuLabel className="px-3 py-3">
          <span className="block truncate text-sm font-bold">
            {user?.fullName || "School member"}
          </span>
          <span className="mt-1 block truncate text-xs font-normal text-muted-foreground">
            {user?.email}
          </span>
          <span className="mt-2 flex flex-wrap gap-1">
            {roles.map((role) => (
              <span
                key={role}
                className="rounded-md bg-secondary px-2 py-1 text-[10px] font-semibold capitalize text-secondary-foreground"
              >
                {role.replace(/_/g, " ").toLowerCase()}
              </span>
            ))}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/profile">
            <UserRound className="mr-2 h-4 w-4" />
            My profile
          </Link>
        </DropdownMenuItem>
        {hasPermission(permissions, "settings:edit") && (
          <DropdownMenuItem asChild>
            <Link to="/settings">
              <Settings className="mr-2 h-4 w-4" />
              School settings
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild>
          <Link to="/change-password">
            <KeyRound className="mr-2 h-4 w-4" />
            Change password
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={signOut} className="text-destructive focus:text-destructive">
          <LogOut className="mr-2 h-4 w-4" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

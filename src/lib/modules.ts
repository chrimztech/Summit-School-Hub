import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export const HIDDEN_MODULES_KEY = ["hidden-modules"];

const NONE: string[] = [];

/** Modules an administrator has hidden, school-wide (saved in school settings). */
export function useHiddenModules(): string[] {
  const { data } = useQuery({
    queryKey: HIDDEN_MODULES_KEY,
    queryFn: async () => (await api.settings.get()).hiddenModules ?? [],
    staleTime: 60_000,
  });
  // A stable reference while loading, so effects that depend on it don't re-run every render.
  return data ?? NONE;
}

/** The module a path belongs to: "/pupils/123" -> "/pupils", "/guardians_/x" style routes included. */
export function moduleOf(pathname: string) {
  const first = pathname.split("/").filter(Boolean)[0] ?? "dashboard";
  return "/" + first.replace(/_$/, "");
}

export function isModuleHidden(hidden: string[], path: string) {
  return hidden.includes(moduleOf(path));
}

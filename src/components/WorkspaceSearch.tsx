import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { ArrowUpRight, Clock3, CornerDownLeft, Search } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { getVisibleNavigation } from "@/lib/navigation";
import { useHiddenModules } from "@/lib/modules";
import { moduleDescriptions } from "@/lib/module-descriptions";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

export function WorkspaceSearch() {
  const { user, roles, permissions } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [recentPaths, setRecentPaths] = useState<string[]>([]);
  const listRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const hiddenModules = useHiddenModules();
  const groups = useMemo(
    () => getVisibleNavigation(roles, permissions, hiddenModules),
    [roles, permissions, hiddenModules],
  );
  const allItems = useMemo(
    () =>
      groups.flatMap((group) =>
        group.items.map((item) => ({ ...item, group: group.label || "Overview", recent: false })),
      ),
    [groups],
  );
  const results = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (search)
      return allItems.filter((item) =>
        (item.label + " " + (moduleDescriptions[item.to.slice(1)] || ""))
          .toLowerCase()
          .includes(search),
      );
    const recent = recentPaths
      .map((path) => allItems.find((item) => item.to === path))
      .filter((item) => !!item)
      .map((item) => ({ ...item, group: "Recently visited", recent: true }));
    return [...recent, ...allItems];
  }, [query, allItems, recentPaths]);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((previous) => !previous);
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);
  useEffect(() => {
    const rootPath = "/" + pathname.split("/").filter(Boolean)[0];
    const storageKey = "summit_recent_modules:" + user?.userId;
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(storageKey) || "[]");
      const previous = Array.isArray(saved)
        ? saved.filter((value): value is string => typeof value === "string")
        : [];
      const next = [rootPath, ...previous.filter((path) => path !== rootPath)].slice(0, 5);
      setRecentPaths(next);
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      setRecentPaths([rootPath]);
    }
  }, [pathname, user?.userId]);
  useEffect(() => {
    if (open)
      listRef.current
        ?.querySelector('[aria-selected="true"]')
        ?.scrollIntoView({ block: "nearest" });
  }, [active, open]);
  function select(path: string) {
    setOpen(false);
    setQuery("");
    setActive(0);
    navigate({ to: path });
  }
  return (
    <>
      <button
        type="button"
        className="workspace-search-trigger"
        onClick={() => setOpen(true)}
        aria-label="Search school modules"
        aria-keyshortcuts="Control+k Meta+k"
      >
        <Search className="h-4 w-4" />
        <span>Search your workspace…</span>
        <kbd>Ctrl K</kbd>
      </button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) {
            setQuery("");
            setActive(0);
          }
        }}
      >
        <DialogContent className="workspace-search-dialog">
          <DialogTitle className="sr-only">Search your school workspace</DialogTitle>
          <DialogDescription className="sr-only">
            Find modules available to your account. Use arrow keys and Enter to open a result.
          </DialogDescription>
          <div className="workspace-search-input">
            <Search size={19} />
            <input
              role="combobox"
              aria-label="Find a school module"
              aria-autocomplete="list"
              aria-expanded={open}
              aria-controls={id + "-results"}
              aria-activedescendant={results.length ? id + "-result-" + active : undefined}
              placeholder="Where would you like to go?"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  setActive((previous) => Math.min(previous + 1, results.length - 1));
                }
                if (event.key === "ArrowUp") {
                  event.preventDefault();
                  setActive((previous) => Math.max(previous - 1, 0));
                }
                if (event.key === "Enter" && results[active]) {
                  event.preventDefault();
                  select(results[active].to);
                }
              }}
            />
          </div>
          <div
            ref={listRef}
            id={id + "-results"}
            role="listbox"
            aria-label="School modules"
            className="workspace-command-list"
          >
            {results.length === 0 ? (
              <div className="workspace-command-empty" role="status">
                <Search className="mx-auto mb-3 h-6 w-6 text-muted-foreground/60" />
                <p className="font-semibold">No matching modules</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Try “attendance”, “fees” or another module name.
                </p>
              </div>
            ) : (
              results.map((item, index) => (
                <div key={(item.recent ? "recent-" : "") + item.to} role="presentation">
                  {(index === 0 || results[index - 1].group !== item.group) && (
                    <p className="workspace-command-group">{item.group}</p>
                  )}
                  <button
                    type="button"
                    role="option"
                    id={id + "-result-" + index}
                    tabIndex={-1}
                    aria-selected={index === active}
                    className="workspace-command-result"
                    onMouseMove={() => setActive(index)}
                    onClick={() => select(item.to)}
                  >
                    <span className="search-result-icon">
                      {item.recent ? <Clock3 size={16} /> : <item.icon size={16} />}
                    </span>
                    <span className="min-w-0 flex-1 text-left">
                      <span className="block text-sm font-semibold">{item.label}</span>
                      {!item.recent && (
                        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                          {moduleDescriptions[item.to.slice(1)]}
                        </span>
                      )}
                    </span>
                    <ArrowUpRight size={15} className="text-muted-foreground" />
                  </button>
                </div>
              ))
            )}
          </div>
          <div className="workspace-search-footer">
            <span>
              <kbd>↑</kbd>
              <kbd>↓</kbd> to navigate
            </span>
            <span>
              <CornerDownLeft size={12} /> to open
            </span>
            <span>
              <kbd>esc</kbd> to close
            </span>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

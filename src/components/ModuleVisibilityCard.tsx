import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { EyeOff, Lock } from "lucide-react";
import { api } from "@/lib/api";
import { getAllModules } from "@/lib/navigation";
import { HIDDEN_MODULES_KEY, useHiddenModules } from "@/lib/modules";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";

/**
 * Lets an administrator hide modules the school doesn't use. Hidden modules disappear from the
 * sidebar, search, dashboard shortcuts and related tabs for everyone, and direct links redirect
 * to the dashboard. The choice is saved in school settings and stays until it's switched back.
 */
export function ModuleVisibilityCard({ canEdit }: { canEdit: boolean }) {
  const qc = useQueryClient();
  const saved = useHiddenModules();
  const [hidden, setHidden] = useState<string[]>(saved);
  const savedKey = [...saved].sort().join();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setHidden(saved), [savedKey]);
  const groups = useMemo(() => getAllModules(), []);
  const dirty = [...hidden].sort().join() !== savedKey;

  const save = useMutation({
    mutationFn: () => api.settings.updateHiddenModules(hidden),
    onSuccess: (s) => {
      qc.setQueryData(HIDDEN_MODULES_KEY, s.hiddenModules ?? []);
      qc.invalidateQueries({ queryKey: ["school"] });
      toast.success(
        hidden.length
          ? `${hidden.length} module${hidden.length === 1 ? "" : "s"} hidden for everyone`
          : "All modules are visible",
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="workspace-page px-6 pb-8">
      <Card>
        <CardContent className="space-y-5 pt-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-base font-bold">
                <EyeOff className="h-4 w-4" /> Modules
              </p>
              <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                Switch off modules your school doesn't use. They're hidden for every user (sidebar,
                search, dashboard shortcuts and related tabs) and stay hidden until you switch them
                back on. No data is deleted.
              </p>
            </div>
            {canEdit && (
              <div className="flex gap-2">
                {dirty && (
                  <Button variant="outline" onClick={() => setHidden(saved)}>
                    Undo changes
                  </Button>
                )}
                <Button disabled={!dirty || save.isPending} onClick={() => save.mutate()}>
                  {save.isPending ? "Saving…" : "Save modules"}
                </Button>
              </div>
            )}
          </div>

          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {groups.map((g) => (
              <div key={g.label}>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                  {g.label}
                </p>
                <div className="divide-y rounded-lg border">
                  {g.items.map((m) => {
                    const on = !hidden.includes(m.to);
                    const Icon = m.icon;
                    return (
                      <label
                        key={m.to}
                        className={`flex items-center gap-3 px-3 py-2 text-sm ${on ? "" : "text-muted-foreground"}`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="flex-1">{m.label}</span>
                        {m.locked ? (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground" title="Always shown">
                            <Lock className="h-3 w-3" /> Always on
                          </span>
                        ) : (
                          <Switch
                            checked={on}
                            disabled={!canEdit}
                            aria-label={`${on ? "Hide" : "Show"} ${m.label}`}
                            onCheckedChange={(v) =>
                              setHidden((cur) => (v ? cur.filter((x) => x !== m.to) : [...cur, m.to]))
                            }
                          />
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

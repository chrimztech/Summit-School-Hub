import { useState, useSyncExternalStore } from "react";
import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export function WorkspaceFeedback() {
  const client = useQueryClient();
  const fetching = useIsFetching();
  const [dismissed, setDismissed] = useState("");
  const errorKey = useSyncExternalStore(
    (notify) => client.getQueryCache().subscribe(notify),
    () =>
      client
        .getQueryCache()
        .getAll()
        .filter((query) => query.getObserversCount() > 0 && query.state.status === "error")
        .map((query) => query.queryHash)
        .sort()
        .join("|"),
    () => "",
  );
  return (
    <>
      {fetching > 0 && (
        <div
          className="workspace-loading-bar no-print"
          role="status"
          aria-label="Updating workspace"
        >
          <span />
        </div>
      )}
      {errorKey && errorKey !== dismissed && (
        <div className="workspace-error-notice no-print" role="alert">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <div>
            <strong>Some information couldn’t be loaded</strong>
            <p>Please try again. If the problem continues, contact your school administrator.</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={fetching > 0}
            onClick={() =>
              client.refetchQueries({
                predicate: (query) =>
                  query.getObserversCount() > 0 && query.state.status === "error",
              })
            }
          >
            <RefreshCw className={fetching ? "animate-spin" : ""} />
            Try again
          </Button>
          <button
            type="button"
            aria-label="Dismiss loading error"
            onClick={() => setDismissed(errorKey)}
            className="rounded-lg p-2 hover:bg-destructive/10"
          >
            <X size={16} />
          </button>
        </div>
      )}
    </>
  );
}

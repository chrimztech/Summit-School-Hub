import { useState, useSyncExternalStore } from "react";
import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, RefreshCw, X } from "lucide-react";
import IconButton from "@mui/material/IconButton";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import LinearProgress from "@mui/material/LinearProgress";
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
        <LinearProgress
          className="workspace-mui-loading no-print"
          color="secondary"
          aria-label="Updating workspace"
        />
      )}
      {errorKey && errorKey !== dismissed && (
        <Alert
          severity="error"
          variant="outlined"
          className="workspace-mui-alert no-print"
          icon={<AlertCircle size={20} />}
          action={
            <>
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
                <RefreshCw className={fetching ? "animate-spin" : ""} /> Try again
              </Button>
              <IconButton
                size="small"
                aria-label="Dismiss loading error"
                onClick={() => setDismissed(errorKey)}
              >
                <X size={16} />
              </IconButton>
            </>
          }
        >
          <AlertTitle>Some information couldn’t be loaded</AlertTitle>
          <p>Please try again. If the problem continues, contact your school administrator.</p>
        </Alert>
      )}
    </>
  );
}

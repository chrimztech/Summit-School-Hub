import { createFileRoute } from "@tanstack/react-router";
import { ReportsWorkspace } from "@/components/ReportsWorkspace";

export const Route = createFileRoute("/_authenticated/reports")({
  head: () => ({ meta: [{ title: "Reports & insights" }] }),
  component: ReportsWorkspace,
});

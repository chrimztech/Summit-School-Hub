import React from "react";
import { renderToString } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { MaterialThemeProvider } from "@/components/MaterialThemeProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { DirectorySummary } from "@/components/DirectorySummary";
import {
  Table,
  TableHeader,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { PageHeader } from "@/components/PageHeader";
import { ThemeToggle } from "@/components/ThemeToggle";
import SignInPage from "@/components/SignInPage";
import LandingPage from "@/components/LandingPage";
import { Users } from "lucide-react";
import { DashboardAgenda } from "@/components/DashboardAgenda";
import { AppSidebar } from "@/components/AppSidebar";
import { Route as DashboardRoute } from "@/routes/_authenticated/dashboard";

function Components() {
  return (
    <>
      <PageHeader title="MUI review" />
      <ThemeToggle />
      <DirectorySummary items={[{ label: "Records", value: 24, icon: Users }]} />
      <Card>
        <CardContent>
          <form>
            <Button>Default submit</Button>
            <Button type="button">Explicit action</Button>
            <Button disabled>Disabled action</Button>
          </form>
          <Button asChild variant="outline">
            <a href="/records">Composed link</a>
          </Button>
          <Dialog>
            <DialogTrigger asChild>
              <Button type="button">Dialog trigger</Button>
            </DialogTrigger>
          </Dialog>
          {(
            [
              "default",
              "secondary",
              "success",
              "warning",
              "info",
              "purple",
              "destructive",
              "outline",
            ] as const
          ).map((variant) => (
            <Badge key={variant} variant={variant}>
              {variant}
            </Badge>
          ))}
          <Progress
            value={25}
            max={50}
            getValueLabel={(value, max) => `${value} of ${max}`}
            aria-label="Record progress"
          />
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Record</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell>Sample record</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
export async function renderReview(kind: "components" | "login" | "landing") {
  const Component = kind === "login" ? SignInPage : kind === "landing" ? LandingPage : Components;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const route = createRootRoute({
    component: () => (
      <QueryClientProvider client={client}>
        <MaterialThemeProvider>
          <Component />
        </MaterialThemeProvider>
      </QueryClientProvider>
    ),
  });
  const router = createRouter({
    routeTree: route,
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  await router.load();
  const html = renderToString(<RouterProvider router={router} />);
  client.clear();
  return html;
}

export async function renderExperience(
  kind: "dashboard" | "dashboard-hidden" | "agenda" | "agenda-empty" | "sidebar",
) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["hidden-modules"], kind === "dashboard-hidden" ? ["/calendar"] : []);
  client.setQueryData(["school-settings-print"], { name: "Review Academy" });
  client.setQueryData(["ann"], []);
  const day = 86_400_000;
  const date = (offset: number) => new Date(Date.now() + offset * day).toISOString();
  client.setQueryData(
    ["events", ""],
    kind === "agenda"
      ? [
          { id: "past", title: "Past review event", startsAt: date(-3), endsAt: date(-2) },
          { id: "late", title: "Later review event", startsAt: date(5) },
          { id: "ongoing", title: "Ongoing review event", startsAt: date(-1), endsAt: date(1) },
          { id: "next", title: "Next review event", startsAt: date(2), location: "Review hall" },
          { id: "third", title: "Third review event", startsAt: date(3) },
          { id: "last", title: "Beyond review limit", startsAt: date(7) },
        ]
      : [],
  );
  const Component = kind.startsWith("dashboard")
    ? DashboardRoute.options.component!
    : kind === "sidebar"
      ? AppSidebar
      : DashboardAgenda;
  const route = createRootRoute({
    component: () => (
      <QueryClientProvider client={client}>
        <MaterialThemeProvider>
          <Component />
        </MaterialThemeProvider>
      </QueryClientProvider>
    ),
  });
  const router = createRouter({
    routeTree: route,
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  await router.load();
  const html = renderToString(<RouterProvider router={router} />);
  client.clear();
  return html;
}

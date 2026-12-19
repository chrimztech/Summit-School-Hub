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

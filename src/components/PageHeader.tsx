import type { ReactNode } from "react";

import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronRight, LayoutGrid } from "lucide-react";
import { getModuleInfo } from "@/lib/navigation";
import Avatar from "@mui/material/Avatar";
import Breadcrumbs from "@mui/material/Breadcrumbs";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const module = getModuleInfo(pathname);
  const Icon = module.icon;
  return (
    <header className="page-heading no-print" data-module-group={module.group}>
      <Breadcrumbs
        aria-label="Breadcrumb"
        className="page-breadcrumb"
        separator={<ChevronRight className="h-3 w-3 opacity-50" />}
      >
        <Link to="/dashboard" aria-label="School overview">
          <LayoutGrid className="h-3.5 w-3.5" />
        </Link>
        <span>{module.group}</span>
        <span aria-current="page">{title}</span>
      </Breadcrumbs>
      <div className="page-heading-row">
        <div className="page-heading-copy">
          <Avatar component="span" variant="rounded" className="page-heading-icon">
            <Icon className="h-6 w-6" strokeWidth={1.65} />
          </Avatar>
          <div className="min-w-0">
            <h1>{title}</h1>
            <p>{description || module.description}</p>
          </div>
        </div>
        {actions && <div className="page-heading-actions">{actions}</div>}
      </div>
    </header>
  );
}

import type { ReactNode } from "react";

import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronRight, LayoutGrid } from "lucide-react";
import { getModuleInfo } from "@/lib/navigation";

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
    <header className="page-heading no-print">
      <nav aria-label="Breadcrumb" className="page-breadcrumb">
        <Link to="/dashboard" aria-label="School overview">
          <LayoutGrid className="h-3.5 w-3.5" />
        </Link>
        <ChevronRight className="h-3 w-3 opacity-50" />
        <span>{module.group}</span>
        <ChevronRight className="h-3 w-3 opacity-50" />
        <span aria-current="page">{title}</span>
      </nav>
      <div className="page-heading-row">
        <div className="page-heading-copy">
          <span className="page-heading-icon">
            <Icon className="h-6 w-6" strokeWidth={1.65} />
          </span>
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

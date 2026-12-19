import type { LucideIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import Paper from "@mui/material/Paper";
import Avatar from "@mui/material/Avatar";

export function DirectorySummary({
  items,
  loading = false,
}: {
  items: { label: string; value: number; icon: LucideIcon }[];
  loading?: boolean;
}) {
  return (
    <div className="directory-summary">
      {items.map((item, index) => (
        <Paper
          elevation={0}
          key={item.label}
          className={`directory-summary-card directory-summary-tone-${index % 4}`}
        >
          <Avatar variant="rounded" className="directory-summary-icon">
            <item.icon size={20} strokeWidth={1.6} />
          </Avatar>
          <div>
            <p>{item.label}</p>
            {loading ? (
              <Skeleton className="mt-2 h-6 w-14" />
            ) : (
              <strong>{item.value.toLocaleString()}</strong>
            )}
          </div>
        </Paper>
      ))}
    </div>
  );
}

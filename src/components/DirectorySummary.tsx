import type { LucideIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export function DirectorySummary({
  items,
  loading = false,
}: {
  items: { label: string; value: number; icon: LucideIcon }[];
  loading?: boolean;
}) {
  return (
    <div className="directory-summary">
      {items.map((item) => (
        <div key={item.label}>
          <span className="directory-summary-icon">
            <item.icon size={20} strokeWidth={1.6} />
          </span>
          <div>
            <p>{item.label}</p>
            {loading ? (
              <Skeleton className="mt-2 h-6 w-14" />
            ) : (
              <strong>{item.value.toLocaleString()}</strong>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

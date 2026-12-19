import { CalendarRange } from "lucide-react";
import { useAcademicYear } from "@/lib/academicYear";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// The one app-wide "which year am I looking at" control — every page that used to carry
// its own local Year filter now reads the same selection (see lib/academicYear.tsx), so
// this is the only place it gets changed from. Rendered twice: compact in the header
// (reachable from anywhere) and full-width on the Dashboard.
export function YearSwitcher({ variant = "compact" }: { variant?: "compact" | "full" | "inline" }) {
  const { years, selectedYearId, setSelectedYearId, isLoading } = useAcademicYear();

  if (isLoading || years.length === 0) return null;

  const select = (
    <Select
      value={selectedYearId || "ALL_YEARS"}
      onValueChange={(value) => setSelectedYearId(value === "ALL_YEARS" ? "" : value)}
    >
      <SelectTrigger
        aria-label="Academic year"
        className={variant === "full" ? "w-full sm:w-56" : "h-10 w-36"}
      >
        <SelectValue placeholder="All years" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="ALL_YEARS">All years</SelectItem>
        {years.map((y) => (
          <SelectItem key={y.id} value={y.id}>
            {y.name}
            {y.isCurrent ? " (current)" : ""}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  if (variant === "full") {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
        <div className="rounded-lg bg-primary/8 p-2 shrink-0">
          <CalendarRange className="h-4 w-4 text-primary/60" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-foreground">Academic year</p>
          <p className="text-xs text-muted-foreground/80 mt-0.5">
            Choose the year for pupil, class and financial records.
          </p>
        </div>
        {select}
      </div>
    );
  }
  if (variant === "inline")
    return (
      <div className="dashboard-year-control">
        <CalendarRange size={16} />
        {select}
      </div>
    );

  return (
    <div className="hidden items-center gap-1.5 md:flex">
      <CalendarRange className="h-3.5 w-3.5 text-primary/55 shrink-0" />
      {select}
    </div>
  );
}

import { History } from "lucide-react";
import { useAcademicYear } from "@/lib/academicYear";
import { Button } from "@/components/ui/button";

export function AcademicYearNotice() {
  const { selectedYear, currentYear, isHistoricalYear, setSelectedYearId } = useAcademicYear();
  if (!isHistoricalYear) return null;
  return (
    <div className="academic-year-notice no-print" role="status">
      <History size={17} className="shrink-0" />
      <div>
        <strong>Viewing {selectedYear?.name || "a previous academic year"}</strong>
        <span>Year-based records are filtered to this academic year.</span>
      </div>
      {currentYear && (
        <Button variant="outline" size="sm" onClick={() => setSelectedYearId(currentYear.id)}>
          Return to {currentYear.name}
        </Button>
      )}
    </div>
  );
}

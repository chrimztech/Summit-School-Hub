import { useQuery } from "@tanstack/react-query";
import {
  Users,
  GraduationCap,
  Wallet,
  Receipt,
  BookOpen,
  Boxes,
  ClipboardCheck,
  UserPlus,
  Bus,
  HeartPulse,
  Download,
  Printer,
  ArrowUpRight,
  Banknote,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAcademicYear } from "@/lib/academicYear";
import { money } from "@/lib/format";
import { downloadCsv } from "@/lib/csv";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function ReportsWorkspace() {
  const { selectedYearId, selectedYear } = useAcademicYear();
  const { data, isLoading } = useQuery({
    queryKey: ["reports", selectedYearId],
    queryFn: () => api.reports.get(selectedYearId || undefined),
  });
  const cards = [
    {
      icon: Users,
      label: "Enrolled pupils",
      value: data?.totalPupils,
      exportLabel: "Pupils",
      group: "community",
    },
    {
      icon: GraduationCap,
      label: "Teachers & staff",
      value: data?.totalStaff,
      exportLabel: "Staff",
      group: "community",
    },
    {
      icon: ClipboardCheck,
      label: "Present attendance records",
      value: data?.attendancePresent,
      exportLabel: "Attendances (present)",
      group: "community",
    },
    {
      icon: UserPlus,
      label: "Admissions on file",
      value: data?.totalAdmissions,
      exportLabel: "Admissions on file",
      group: "community",
    },
    {
      icon: Wallet,
      label: "Fees collected",
      value: data ? money(data.feesCollected ?? 0) : undefined,
      exportLabel: "Fees collected",
      group: "finance",
    },
    {
      icon: Receipt,
      label: "Outstanding fees",
      value: data ? money((data.feesBilled ?? 0) - (data.feesCollected ?? 0)) : undefined,
      exportLabel: "Outstanding fees",
      group: "finance",
    },
    {
      icon: Banknote,
      label: "Total expenses",
      value: data ? money(data.totalExpenses ?? 0) : undefined,
      exportLabel: "Total expenses",
      group: "finance",
    },
    {
      icon: BookOpen,
      label: "Library books",
      value: data?.libraryBooks,
      exportLabel: "Library books",
      group: "operations",
    },
    {
      icon: Boxes,
      label: "Active library loans",
      value: data?.activeLoans,
      exportLabel: "Active loans",
      group: "operations",
    },
    {
      icon: Bus,
      label: "School vehicles",
      value: data?.totalVehicles,
      exportLabel: "Vehicles",
      group: "operations",
    },
    {
      icon: HeartPulse,
      label: "Clinic visits",
      value: data?.clinicVisits,
      exportLabel: "Clinic visits",
      group: "operations",
    },
  ];
  const collectionRate =
    data && data.feesBilled > 0 ? (data.feesCollected / data.feesBilled) * 100 : 0;
  return (
    <>
      <PageHeader
        title="Reports & insights"
        description="A clear picture of your school community, finances and day-to-day operations."
        actions={
          <>
            <Button
              variant="outline"
              disabled={!data}
              onClick={() =>
                downloadCsv(
                  "school-report-" + new Date().toISOString().slice(0, 10) + ".csv",
                  ["Metric", "Value"],
                  cards.map((card) => [card.exportLabel, String(card.value ?? "")]),
                )
              }
            >
              <Download />
              Export report
            </Button>
            <Button variant="outline" disabled={!data} onClick={() => window.print()}>
              <Printer />
              Print
            </Button>
          </>
        }
      />
      <div className="workspace-page space-y-7">
        <div className="hidden print:block">
          <h1 className="text-2xl font-bold">School report</h1>
          <p>
            {selectedYear?.name || "All academic years"} · {new Date().toLocaleDateString()}
          </p>
        </div>
        <div className="report-context">
          <span className="report-context-dot" />
          <span>
            {selectedYear?.name ? "Academic year " + selectedYear.name : "All academic years"}
          </span>
          <span className="ml-auto text-muted-foreground">School-wide summary</span>
        </div>
        {[
          {
            key: "community",
            title: "Your school community",
            description: "The people and participation at the heart of your school.",
          },
          {
            key: "finance",
            title: "Financial overview",
            description: "Understand fees, outstanding balances and school expenses.",
          },
          {
            key: "operations",
            title: "School operations",
            description: "A snapshot of the services that support the school day.",
          },
        ].map((section) => (
          <section key={section.key} aria-labelledby={"report-" + section.key}>
            <div className="report-section-heading">
              <div>
                <h2 id={"report-" + section.key}>{section.title}</h2>
                <p>{section.description}</p>
              </div>
            </div>
            <div
              className={
                "grid gap-4 sm:grid-cols-2 " +
                (section.key === "finance" ? "xl:grid-cols-3" : "xl:grid-cols-4")
              }
            >
              {cards
                .filter((card) => card.group === section.key)
                .map((card) => (
                  <Card className="report-metric" key={card.label}>
                    <div className="flex items-center justify-between gap-3">
                      <span className="report-metric-icon">
                        <card.icon size={18} strokeWidth={1.7} />
                      </span>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {section.key === "finance" ? "Finance" : "Overview"}
                      </span>
                    </div>
                    <p className="mt-5 text-xs font-medium text-muted-foreground">{card.label}</p>
                    {isLoading ? (
                      <Skeleton className="mt-3 h-8 w-24" />
                    ) : (
                      <p className="mt-2 break-words text-2xl font-bold tracking-tight tabular-nums">
                        {typeof card.value === "number"
                          ? card.value.toLocaleString()
                          : (card.value ?? "—")}
                      </p>
                    )}
                  </Card>
                ))}
            </div>
            {section.key === "finance" && (
              <Card className="report-collection">
                <div>
                  <span className="report-metric-icon">
                    <Wallet size={19} />
                  </span>
                  <div>
                    <h3>Fee collection progress</h3>
                    <p>
                      {!data
                        ? "Awaiting financial information"
                        : data.feesBilled > 0
                          ? money(data.feesCollected) +
                            " collected of " +
                            money(data.feesBilled) +
                            " billed"
                          : "No fees billed in this selection."}
                    </p>
                  </div>
                  <strong>
                    {data && data.feesBilled > 0 ? collectionRate.toFixed(1) + "%" : "—"}
                  </strong>
                </div>
                <div
                  className="report-progress-track"
                  role="progressbar"
                  aria-label="Fee collection progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(Math.min(100, Math.max(0, collectionRate)))}
                >
                  <span style={{ width: Math.min(100, Math.max(0, collectionRate)) + "%" }} />
                </div>
              </Card>
            )}
          </section>
        ))}
      </div>
    </>
  );
}

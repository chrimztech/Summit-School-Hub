import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  api,
  isSecondary,
  type Mark,
  type Pupil,
  type PupilActivities,
  type TermTrend,
  type DepartmentResult,
} from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  Printer,
  Download,
  TrendingUp,
  School,
  Trophy,
  LineChart as LineChartIcon,
  ArrowUp,
  ArrowDown,
  Minus,
  Network,
} from "lucide-react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  Legend,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  CartesianGrid,
} from "recharts";
import { gradeFor, DEFAULT_BANDS } from "@/lib/grading";
import { useAuth, ADMIN_ROLES, hasAny, isClassScopedTeacher } from "@/lib/auth";
import { useAcademicYear } from "@/lib/academicYear";
import { PrintOverlay, DocHeader, useSchool } from "@/components/PrintableDoc";
import { ActivitiesOnReport } from "@/components/PupilActivitiesPanel";
import { useHiddenModules } from "@/lib/modules";

export const Route = createFileRoute("/_authenticated/report-cards")({
  head: () => ({ meta: [{ title: "Report cards" }] }),
  component: ReportCardsPage,
});

// ─── Colour map ───────────────────────────────────────────────────────────────
const GC: Record<string, string> = {
  A: "#16a34a",
  B: "#2563eb",
  C: "#ca8a04",
  D: "#ea580c",
  E: "#dc2626",
};

// ─── Data helpers ─────────────────────────────────────────────────────────────
function groupByPupil(marks: Mark[]) {
  const m = new Map<string, { pupil: Pupil; marks: Mark[] }>();
  for (const mk of marks) {
    if (!m.has(mk.pupil.id)) m.set(mk.pupil.id, { pupil: mk.pupil, marks: [] });
    m.get(mk.pupil.id)!.marks.push(mk);
  }
  return m;
}

function pupilAvg(marks: Mark[], outOf: number) {
  if (!marks.length) return 0;
  return (marks.reduce((s, m) => s + Number(m.score), 0) / (marks.length * outOf)) * 100;
}

function buildRanked(marks: Mark[], outOf: number) {
  return [...groupByPupil(marks).values()]
    .map(({ pupil, marks: pm }) => ({
      pupil,
      marks: pm,
      total: pm.reduce((s, m) => s + Number(m.score), 0),
      maxTotal: pm.length * outOf,
      average: pupilAvg(pm, outOf),
    }))
    .sort((a, b) => b.average - a.average)
    .map((r, i) => ({ ...r, position: i + 1 }));
}

function buildSubjectStats(marks: Mark[], outOf: number) {
  const map = new Map<string, { name: string; scores: number[] }>();
  for (const m of marks) {
    const k = m.subject?.id ?? "?";
    if (!map.has(k)) map.set(k, { name: m.subject?.name ?? "—", scores: [] });
    map.get(k)!.scores.push(Number(m.score));
  }
  return [...map.values()]
    .map(({ name, scores }) => {
      const pcts = scores.map((s) => (s / outOf) * 100);
      const a = pcts.reduce((s, x) => s + x, 0) / pcts.length;
      return {
        name,
        avg: a,
        highest: Math.max(...pcts),
        lowest: Math.min(...pcts),
        passRate: (pcts.filter((p) => p >= 50).length / pcts.length) * 100,
        count: scores.length,
      };
    })
    .sort((a, b) => b.avg - a.avg);
}

// ─── Term report card pivot ────────────────────────────────────────────────────
// A term report card pivots up to 4 exams (Test 1, Test 2, Mid Term, End of Term) into one row
// per subject. These operate on a flat Mark[] already scoped to "marks from exams in this term"
// — each Mark carries its own exam (with assessmentType/outOf), so no separate exam list is
// needed once the marks are in hand.
type AssessmentKey = "TEST_1" | "TEST_2" | "MID_TERM" | "END_OF_TERM";
const TERM_ASSESSMENT_TYPES: AssessmentKey[] = ["TEST_1", "TEST_2", "MID_TERM", "END_OF_TERM"];
const ASSESSMENT_COLUMN_LABEL: Record<AssessmentKey, string> = {
  TEST_1: "Test 1",
  TEST_2: "Test 2",
  MID_TERM: "Mid Term",
  END_OF_TERM: "End of Term",
};
const ASSESSMENT_CELL_KEY: Record<AssessmentKey, "test1" | "test2" | "midTerm" | "endOfTerm"> = {
  TEST_1: "test1",
  TEST_2: "test2",
  MID_TERM: "midTerm",
  END_OF_TERM: "endOfTerm",
};

type AssessmentCell = { score: number; outOf: number; pct: number };
type SubjectPivotRow = {
  subjectId: string;
  subjectName: string;
  test1: AssessmentCell | null;
  test2: AssessmentCell | null;
  midTerm: AssessmentCell | null;
  endOfTerm: AssessmentCell | null;
  average: number | null;
  comment?: string;
  // 1-indexed rank among the pupil's own class in just this subject — independent of the
  // overall term position below, which averages across all subjects.
  subjectPosition?: number;
};

// One pupil's marks (already scoped to one term) → one pivot row per subject.
function pivotRowsFor(marksForPupil: Mark[]): SubjectPivotRow[] {
  const bySubject = new Map<
    string,
    { name: string; byType: Partial<Record<AssessmentKey, Mark>> }
  >();
  for (const m of marksForPupil) {
    const type = m.exam.assessmentType as AssessmentKey | undefined;
    if (!type || !TERM_ASSESSMENT_TYPES.includes(type)) continue;
    const sid = m.subject.id;
    if (!bySubject.has(sid)) bySubject.set(sid, { name: m.subject.name, byType: {} });
    bySubject.get(sid)!.byType[type] = m;
  }
  const rows = [...bySubject.entries()].map(([subjectId, { name, byType }]) => {
    const cellFor = (type: AssessmentKey): AssessmentCell | null => {
      const m = byType[type];
      if (!m) return null;
      const outOf = m.exam.outOf || 100;
      return { score: Number(m.score), outOf, pct: (Number(m.score) / outOf) * 100 };
    };
    const test1 = cellFor("TEST_1");
    const test2 = cellFor("TEST_2");
    const midTerm = cellFor("MID_TERM");
    const endOfTerm = cellFor("END_OF_TERM");
    const present = [test1, test2, midTerm, endOfTerm].filter(
      (c): c is AssessmentCell => c != null,
    );
    const average = present.length ? present.reduce((s, c) => s + c.pct, 0) / present.length : null;
    // Prefer whatever the subject teacher actually typed, most recent assessment first (End of
    // Term > Mid Term > Test 2 > Test 1) — that's the real narrative. Only fall back to the bare
    // grade label when none of this term's assessments got a typed comment at all.
    const typedComment = [byType.END_OF_TERM, byType.MID_TERM, byType.TEST_2, byType.TEST_1]
      .map((m) => m?.comment?.trim())
      .find((c) => !!c);
    return {
      subjectId,
      subjectName: name,
      test1,
      test2,
      midTerm,
      endOfTerm,
      average,
      comment: typedComment ?? (average != null ? gradeFor(average).label : undefined),
    };
  });
  rows.sort((a, b) => a.subjectName.localeCompare(b.subjectName));
  return rows;
}

// Mean of whichever subjects have an average — missing subjects are excluded, not zeroed.
function termAverageOf(rows: SubjectPivotRow[]): number {
  const present = rows.map((r) => r.average).filter((a): a is number => a != null);
  return present.length ? present.reduce((s, a) => s + a, 0) / present.length : 0;
}

// All of a class's (or a whole batch's) marks for one term → each pupil's pivot rows, term
// average, and 1-indexed rank by that average.
function buildTermRanked(allMarksInTerm: Mark[]) {
  const byPupil = new Map<string, { pupil: Pupil; marks: Mark[] }>();
  for (const m of allMarksInTerm) {
    if (!byPupil.has(m.pupil.id)) byPupil.set(m.pupil.id, { pupil: m.pupil, marks: [] });
    byPupil.get(m.pupil.id)!.marks.push(m);
  }
  return [...byPupil.values()]
    .map(({ pupil, marks }) => {
      const rows = pivotRowsFor(marks);
      return { pupil, rows, average: termAverageOf(rows) };
    })
    .sort((a, b) => b.average - a.average)
    .map((r, i) => ({ ...r, position: i + 1 }));
}

// For every subject taught in the term, ranks all of a class's pupils by their average in just
// that subject — separate from the overall term rank, which averages across every subject.
// Returns a `${pupilId}:${subjectId}` -> 1-indexed position lookup.
function buildSubjectPositions(classMarksInTerm: Mark[]): Map<string, number> {
  const byPupil = new Map<string, Mark[]>();
  for (const m of classMarksInTerm) {
    if (!byPupil.has(m.pupil.id)) byPupil.set(m.pupil.id, []);
    byPupil.get(m.pupil.id)!.push(m);
  }
  const bySubject = new Map<string, { pupilId: string; average: number }[]>();
  for (const [pupilId, marks] of byPupil) {
    for (const row of pivotRowsFor(marks)) {
      if (row.average == null) continue;
      if (!bySubject.has(row.subjectId)) bySubject.set(row.subjectId, []);
      bySubject.get(row.subjectId)!.push({ pupilId, average: row.average });
    }
  }
  const positions = new Map<string, number>();
  for (const [subjectId, entries] of bySubject) {
    entries
      .sort((a, b) => b.average - a.average)
      .forEach((e, i) => positions.set(`${e.pupilId}:${subjectId}`, i + 1));
  }
  return positions;
}

// ─── Whole-term analysis ──────────────────────────────────────────────────────
// The analysis tabs normally look at one exam. Choosing "Whole term" combines the term's Test 1,
// Test 2, Mid Term and End of Term exactly as the report card does: each pupil's subject score is
// the mean percentage of those assessments. The result is expressed as synthetic marks out of
// 100, so every chart and table below works on it unchanged.
const WHOLE_TERM = "__term__";

function wholeTermMarks(marksInTerm: Mark[]): Mark[] {
  const byPupil = new Map<string, Mark[]>();
  for (const m of marksInTerm) {
    if (!byPupil.has(m.pupil.id)) byPupil.set(m.pupil.id, []);
    byPupil.get(m.pupil.id)!.push(m);
  }
  const out: Mark[] = [];
  for (const marks of byPupil.values()) {
    const pupil = marks[0].pupil;
    for (const row of pivotRowsFor(marks)) {
      if (row.average == null) continue;
      const src = marks.find((m) => m.subject.id === row.subjectId)!;
      out.push({
        ...src,
        id: `${pupil.id}:${row.subjectId}`,
        score: Math.round(row.average * 10) / 10,
        exam: { ...src.exam, id: WHOLE_TERM, name: "Whole term", outOf: 100 },
      });
    }
  }
  return out;
}

/** Marks for the analysis tabs: one exam's marks, or the whole term combined. */
function useAnalysisMarks(examId: string, exams: { id: string; name: string; assessmentType?: string; outOf: number }[]) {
  const wholeTerm = examId === WHOLE_TERM;
  const termExams = useMemo(
    () =>
      wholeTerm
        ? exams.filter(
            (e) => e.assessmentType && (TERM_ASSESSMENT_TYPES as string[]).includes(e.assessmentType),
          )
        : [],
    [exams, wholeTerm],
  );
  const single = useQuery({
    queryKey: ["rc-marks", examId],
    enabled: !!examId && !wholeTerm,
    queryFn: () => api.exams.marks.list(examId),
  });
  const term = useQueries({
    queries: termExams.map((e) => ({
      queryKey: ["rc-marks", e.id],
      queryFn: () => api.exams.marks.list(e.id),
    })),
    combine: (results) => ({
      loading: results.some((r) => r.isLoading),
      marks: results.flatMap((r) => r.data ?? []),
    }),
  });
  const termMarks = useMemo(() => wholeTermMarks(term.marks), [term.marks]);
  const exam = wholeTerm ? undefined : exams.find((e) => e.id === examId);
  return {
    marks: wholeTerm ? termMarks : (single.data ?? NO_MARKS),
    outOf: wholeTerm ? 100 : (exam?.outOf ?? 100),
    loading: wholeTerm ? term.loading : single.isLoading,
    label: wholeTerm ? "Whole term (Tests, Mid Term & End of Term)" : exam?.name,
    termExamCount: termExams.length,
    wholeTerm,
  };
}
const NO_MARKS: Mark[] = [];

function AnalysisStatus({
  examId,
  analysis,
  hasData,
}: {
  examId: string;
  analysis: ReturnType<typeof useAnalysisMarks>;
  hasData: boolean;
}) {
  if (!examId || hasData) return null;
  let text = "No marks have been entered for this exam yet.";
  if (analysis.loading) text = "Loading marks…";
  else if (analysis.wholeTerm && analysis.termExamCount === 0)
    text =
      "This term has no Test 1, Test 2, Mid Term or End of Term exams yet, so there's nothing to combine.";
  else if (analysis.wholeTerm) text = "No marks have been entered for this term's assessments yet.";
  return <div className="text-center text-muted-foreground py-16">{text}</div>;
}

function WholeTermNote() {
  return (
    <p className="rounded-md border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
      Whole-term figures combine Test 1, Test 2, Mid Term and End of Term the same way as report
      cards: each subject score is the average percentage of those assessments, so every score below
      is out of 100.
    </p>
  );
}

function gradeDist(averages: number[]) {
  return DEFAULT_BANDS.map((b) => ({
    grade: b.grade,
    label: b.label,
    count: averages.filter((a) => a >= b.min && a <= b.max).length,
  }));
}

function toCsv(rows: string[][], filename: string) {
  const csv = rows
    .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = filename;
  a.click();
}

// ─── Page ──────────────────────────────────────────────────────────────────────
function ReportCardsPage() {
  const { roles } = useAuth();
  const isAdmin = hasAny(roles, ADMIN_ROLES);
  const isParentOnly = roles.length > 0 && roles.every((r) => r === "PARENT");
  const isTeacher = isClassScopedTeacher(roles);
  // Heads of Department get a Department tab for their own department(s).
  const { data: headed = [] } = useQuery({
    queryKey: ["departments", "mine"],
    enabled: !isParentOnly,
    queryFn: () => api.departments.mine(),
  });
  const hidden = useHiddenModules();
  const showDepartments =
    !isParentOnly && !hidden.includes("/departments") && (isAdmin || headed.length > 0);

  return (
    <>
      <PageHeader title="Report cards & performance analysis" />
      <div className="workspace-page p-6">
        <Tabs defaultValue="report-card">
          <TabsList className="mb-5">
            <TabsTrigger value="report-card">
              <Printer className="h-3.5 w-3.5 mr-1.5" />
              Report Card
            </TabsTrigger>
            {!isParentOnly && (
              <TabsTrigger value="class">
                <TrendingUp className="h-3.5 w-3.5 mr-1.5" />
                Class Analysis
              </TabsTrigger>
            )}
            {/* Whole-school aggregate analytics — admin-only. A teacher is restricted to their
                own class(es) everywhere else in this app; exposing this here would let them
                see school-wide averages/rankings across every class, not just theirs. */}
            {isAdmin && (
              <TabsTrigger value="school">
                <School className="h-3.5 w-3.5 mr-1.5" />
                School Analysis
              </TabsTrigger>
            )}
            {showDepartments && (
              <TabsTrigger value="departments">
                <Network className="h-3.5 w-3.5 mr-1.5" />
                Departments
              </TabsTrigger>
            )}
            {!isParentOnly && (
              <TabsTrigger value="trends">
                <LineChartIcon className="h-3.5 w-3.5 mr-1.5" />
                Trends
              </TabsTrigger>
            )}
          </TabsList>
          <TabsContent value="report-card">
            <ReportCardTab isParentOnly={isParentOnly} isTeacher={isTeacher} isAdmin={isAdmin} />
          </TabsContent>
          {!isParentOnly && (
            <TabsContent value="class">
              <ClassAnalysisTab isTeacher={isTeacher} />
            </TabsContent>
          )}
          {isAdmin && (
            <TabsContent value="school">
              <SchoolAnalysisTab />
            </TabsContent>
          )}
          {showDepartments && (
            <TabsContent value="departments">
              <DepartmentAnalysisTab />
            </TabsContent>
          )}
          {!isParentOnly && (
            <TabsContent value="trends">
              <TrendsTab isTeacher={isTeacher} />
            </TabsContent>
          )}
        </Tabs>
      </div>
    </>
  );
}

// ─── Tab 1: Individual report card ────────────────────────────────────────────
function ReportCardTab({
  isParentOnly,
  isTeacher,
  isAdmin,
}: {
  isParentOnly: boolean;
  isTeacher: boolean;
  isAdmin: boolean;
}) {
  const qc = useQueryClient();
  const { selectedYearId: yearFilter } = useAcademicYear();
  const [termId, setTermId] = useState("");
  const [pupilId, setPupilId] = useState("");
  const [classTeacherRemark, setClassTeacherRemark] = useState("");
  const [headTeacherRemark, setHeadTeacherRemark] = useState("");
  const [printOpen, setPrintOpen] = useState(false);
  const [batchClassId, setBatchClassId] = useState("");
  const [batchOpen, setBatchOpen] = useState(false);

  const { data: school } = useSchool();
  const { data: savedRemark } = useQuery({
    queryKey: ["report-card-remark", pupilId, termId],
    enabled: !isParentOnly && !!pupilId && !!termId,
    queryFn: () => api.reportCardRemarks.get(pupilId, termId),
  });
  useEffect(() => {
    setClassTeacherRemark(savedRemark?.classTeacherRemark ?? "");
    setHeadTeacherRemark(savedRemark?.headTeacherRemark ?? "");
  }, [savedRemark]);
  const saveRemark = useMutation({
    mutationFn: () =>
      api.reportCardRemarks.save({ pupilId, termId, classTeacherRemark, headTeacherRemark }),
    onSuccess: () => {
      toast.success("Remarks saved");
      qc.invalidateQueries({ queryKey: ["report-card-remark", pupilId, termId] });
    },
    onError: (e: any) => toast.error(e.message),
  });
  const { data: allTerms = [] } = useQuery({
    queryKey: ["terms-all"],
    queryFn: () => api.academicYears.terms.all(),
  });
  // Scoped to the globally-selected academic year so switching years here behaves the same
  // way it does everywhere else — stale selections from a different year are reset below
  // rather than silently left showing a report from the year you just switched away from.
  const terms = useMemo(
    () => (yearFilter ? allTerms.filter((t) => t.academicYear?.id === yearFilter) : allTerms),
    [allTerms, yearFilter],
  );
  useEffect(() => {
    if (termId && !terms.some((t) => t.id === termId)) setTermId("");
  }, [terms, termId]);
  const { data: examsForTerm = [] } = useQuery({
    queryKey: ["exams-rc", termId],
    enabled: !!termId,
    queryFn: () => api.exams.list(termId),
  });
  // Only the 4 recognized assessment types feed into a term report card — an ad-hoc MOCK/OPENER/
  // OTHER exam in the same term is analysis-only (Class/School Analysis tabs) and never appears
  // here. Sorted into a fixed column order regardless of creation order.
  const examsInTerm = useMemo(() => {
    const recognized = examsForTerm.filter(
      (e) => e.assessmentType && (TERM_ASSESSMENT_TYPES as string[]).includes(e.assessmentType),
    );
    return recognized.sort(
      (a, b) =>
        TERM_ASSESSMENT_TYPES.indexOf(a.assessmentType as AssessmentKey) -
        TERM_ASSESSMENT_TYPES.indexOf(b.assessmentType as AssessmentKey),
    );
  }, [examsForTerm]);
  // A term's report card pulls marks from up to 4 exams — fetched in parallel, reusing the same
  // per-exam endpoint/cache key as before, so batch-printing a whole class costs at most 4 HTTP
  // calls total (one per exam-in-term), not one per pupil.
  const marksQueries = useQueries({
    queries: examsInTerm.map((e) => ({
      queryKey: ["rc-marks", e.id],
      queryFn: () => api.exams.marks.list(e.id),
    })),
  });
  const marksLoading = marksQueries.some((q) => q.isLoading);
  const allMarksInTerm = marksQueries.flatMap((q) => q.data ?? []);
  // Same reasoning as ClassAnalysisTab: a teacher's batch-print class picker should only
  // ever list the class(es) they actually teach, matching server-side scoping.
  const { data: allClassesRc = [] } = useQuery({
    queryKey: ["classes-rc"],
    enabled: !isParentOnly && !isTeacher,
    queryFn: () => api.classes.list(),
  });
  const { data: myClassesRc = [] } = useQuery({
    queryKey: ["classes-rc-mine"],
    enabled: isTeacher,
    queryFn: () => api.classes.myClasses(),
  });
  const classes = isTeacher ? myClassesRc : allClassesRc;
  const { data: allPupils = [] } = useQuery({
    queryKey: ["pupils-rc", yearFilter],
    enabled: !isParentOnly,
    queryFn: () => api.pupils.all(yearFilter || undefined),
  });
  const { data: myChildren = [] } = useQuery({
    queryKey: ["my-children-rc"],
    enabled: isParentOnly,
    queryFn: () => api.guardians.myPupils(),
  });
  const pupils = isParentOnly ? myChildren : allPupils;
  useEffect(() => {
    if (pupilId && !pupils.some((p) => p.id === pupilId)) setPupilId("");
  }, [pupils, pupilId]);

  const selectedTerm = terms.find((t) => t.id === termId);
  const pupil = pupils.find((p) => p.id === pupilId);
  const myMarks = useMemo(
    () => allMarksInTerm.filter((m) => m.pupil.id === pupilId),
    [allMarksInTerm, pupilId],
  );
  const myRows = useMemo(() => pivotRowsFor(myMarks), [myMarks]);
  const myAverage = termAverageOf(myRows);

  const classMarks = useMemo(() => {
    const cid = pupil?.schoolClass?.id;
    return cid ? allMarksInTerm.filter((m) => m.pupil.schoolClass?.id === cid) : [];
  }, [allMarksInTerm, pupil]);
  const ranking = useMemo(() => buildTermRanked(classMarks), [classMarks]);
  const myRank = ranking.find((r) => r.pupil.id === pupilId);
  const subjectPositions = useMemo(() => buildSubjectPositions(classMarks), [classMarks]);
  const myRowsRanked = useMemo(
    () =>
      myRows.map((r) => ({
        ...r,
        subjectPosition: subjectPositions.get(`${pupilId}:${r.subjectId}`),
      })),
    [myRows, subjectPositions, pupilId],
  );

  const { data: attendance = [] } = useQuery({
    queryKey: ["att-rc", pupilId, selectedTerm?.id],
    enabled: !!pupilId && !!selectedTerm,
    queryFn: () => api.attendance.byPupil(pupilId, selectedTerm!.startDate, selectedTerm!.endDate),
  });

  function csvExport() {
    const rows = [
      [
        "Subject",
        ...TERM_ASSESSMENT_TYPES.map((t) => `${ASSESSMENT_COLUMN_LABEL[t]} (%)`),
        "Average (%)",
        "Position",
        "Comment",
      ],
    ];
    myRowsRanked.forEach((r) => {
      rows.push([
        r.subjectName,
        ...TERM_ASSESSMENT_TYPES.map((t) => {
          const cell = r[ASSESSMENT_CELL_KEY[t]];
          return cell ? cell.pct.toFixed(1) + "%" : "—";
        }),
        r.average != null ? r.average.toFixed(1) + "%" : "—",
        r.subjectPosition != null ? String(r.subjectPosition) : "—",
        r.comment ?? "",
      ]);
    });
    toCsv(rows, `report-card-${pupil?.admissionNo}-${selectedTerm?.name}.csv`);
  }

  const batchMarks = useMemo(
    () =>
      batchClassId ? allMarksInTerm.filter((m) => m.pupil.schoolClass?.id === batchClassId) : [],
    [allMarksInTerm, batchClassId],
  );
  const batchRanked = useMemo(() => buildTermRanked(batchMarks), [batchMarks]);
  const batchSubjectPositions = useMemo(() => buildSubjectPositions(batchMarks), [batchMarks]);

  const { data: batchAttendance = [] } = useQuery({
    queryKey: ["att-rc-batch", batchClassId, selectedTerm?.id],
    enabled: !!batchClassId && !!selectedTerm,
    queryFn: () =>
      api.attendance.range(batchClassId, selectedTerm!.startDate, selectedTerm!.endDate),
  });
  // Saved class/head teacher remarks for every pupil in the batch, fetched only once the batch
  // print is opened — same cache key as the single-pupil remark query.
  const batchRemarkQueries = useQueries({
    queries: batchRanked.map(({ pupil: p }) => ({
      queryKey: ["report-card-remark", p.id, termId],
      enabled: batchOpen && !!termId,
      queryFn: () => api.reportCardRemarks.get(p.id, termId),
    })),
  });
  const batchRemarksLoading = batchRemarkQueries.some((q) => q.isLoading);

  const batchAttendanceByPupil = useMemo(() => {
    const m = new Map<string, typeof batchAttendance>();
    for (const a of batchAttendance) {
      const pid = a.pupil.id;
      if (!m.has(pid)) m.set(pid, []);
      m.get(pid)!.push(a);
    }
    return m;
  }, [batchAttendance]);

  const ready = !!pupilId && !!termId && !!pupil && !!selectedTerm;

  // Co-curricular activities & achievements for the term, printed on the card when present.
  // Staff read them per class (report_cards:view is enough); parents only ever their own children.
  const activitiesHidden = useHiddenModules().includes("/activities");
  const singleClassId = pupil?.schoolClass?.id ?? "";
  const { data: rcActivitiesSingle = [] } = useQuery({
    queryKey: ["rc-activities", singleClassId, termId],
    enabled: !activitiesHidden && !isParentOnly && !!singleClassId && !!termId,
    queryFn: () => api.activities.report(singleClassId, termId),
  });
  const { data: rcActivitiesBatch = [] } = useQuery({
    queryKey: ["rc-activities", batchClassId, termId],
    enabled: !activitiesHidden && !isParentOnly && batchOpen && !!batchClassId && !!termId,
    queryFn: () => api.activities.report(batchClassId, termId),
  });
  const { data: rcActivitiesParent = [] } = useQuery({
    queryKey: ["rc-activities", "my-children", termId],
    enabled: !activitiesHidden && isParentOnly && !!termId,
    queryFn: () => api.activities.myChildren(termId),
  });
  const activitiesByPupil = useMemo(() => {
    const m = new Map<string, PupilActivities>();
    for (const x of [...rcActivitiesSingle, ...rcActivitiesBatch, ...rcActivitiesParent]) m.set(x.id, x);
    return m;
  }, [rcActivitiesSingle, rcActivitiesBatch, rcActivitiesParent]);

  return (
    <div className="space-y-5">
      {/* Selectors */}
      <div className="flex flex-wrap gap-3 items-end">
        <div>
          <Label htmlFor="field-report-cards-519" className="text-xs text-muted-foreground">
            Term
          </Label>
          <Select value={termId} onValueChange={setTermId}>
            <SelectTrigger id="field-report-cards-519" className="w-48">
              <SelectValue placeholder="Select term" />
            </SelectTrigger>
            <SelectContent>
              {terms.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                  {t.academicYear ? ` — ${t.academicYear.name}` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="field-report-cards-535" className="text-xs text-muted-foreground">
            Pupil
          </Label>
          <Select value={pupilId} onValueChange={setPupilId}>
            <SelectTrigger id="field-report-cards-535" className="w-72">
              <SelectValue placeholder="Select pupil" />
            </SelectTrigger>
            <SelectContent>
              {pupils.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.fullName} — {p.admissionNo}
                  {p.schoolClass ? ` (${p.schoolClass.name})` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {ready && (
          <>
            <Button variant="outline" onClick={csvExport}>
              <Download className="h-4 w-4 mr-1" />
              CSV
            </Button>
            <Button onClick={() => setPrintOpen(true)}>
              <Printer className="h-4 w-4 mr-1" />
              Print / PDF
            </Button>
          </>
        )}
      </div>

      {/* Teacher & head teacher remarks */}
      {ready && !isParentOnly && (
        <div className="max-w-3xl mx-auto grid sm:grid-cols-2 gap-4 items-end">
          <div>
            <Label htmlFor="field-report-cards-568" className="text-xs text-muted-foreground">
              Class teacher's remarks (printed on report card)
            </Label>
            <Textarea
              id="field-report-cards-568"
              rows={2}
              placeholder="e.g. A hardworking and focused pupil. Keep it up!"
              value={classTeacherRemark}
              onChange={(e) => setClassTeacherRemark(e.target.value)}
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="field-report-cards-580" className="text-xs text-muted-foreground">
              Head teacher's remarks (printed on report card)
            </Label>
            <Textarea
              id="field-report-cards-580"
              rows={2}
              placeholder={
                isAdmin ? "e.g. Promoted to the next grade." : "Only the head teacher can set this"
              }
              value={headTeacherRemark}
              onChange={(e) => setHeadTeacherRemark(e.target.value)}
              disabled={!isAdmin}
              className="mt-1"
            />
            {!isAdmin && (
              <p className="text-[11px] text-muted-foreground mt-1">
                This is the head teacher's remark — a class teacher can only set the one on the
                left.
              </p>
            )}
          </div>
          <div className="sm:col-span-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => saveRemark.mutate()}
              disabled={saveRemark.isPending}
            >
              {saveRemark.isPending ? "Saving…" : "Save remarks"}
            </Button>
          </div>
        </div>
      )}

      {/* Preview card */}
      {ready && (
        <Card className="max-w-3xl mx-auto">
          <CardHeader className="border-b pb-4">
            <div className="flex items-center gap-4">
              <img
                src={school?.logoUrl || "/logo.png"}
                alt=""
                className="h-14 w-14 object-contain"
              />
              <div>
                <CardTitle className="text-xl">{school?.name ?? "School"}</CardTitle>
                {school?.motto && (
                  <p className="text-xs italic text-muted-foreground">"{school.motto}"</p>
                )}
                <p className="text-xs text-muted-foreground">
                  Pupil Report Card — {selectedTerm.name}
                  {selectedTerm.academicYear ? ` · ${selectedTerm.academicYear.name}` : ""}
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-4 space-y-4">
            {/* Pupil info */}
            <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm border rounded-lg p-3 bg-muted/30">
              <div>
                <span className="text-muted-foreground">Name: </span>
                <span className="font-semibold">{pupil.fullName}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Adm No: </span>
                <span className="font-mono font-semibold">{pupil.admissionNo}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Class: </span>
                <span className="font-semibold">
                  {pupil.schoolClass?.name ?? "—"}
                  {pupil.schoolClass?.stream ? " " + pupil.schoolClass.stream : ""}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">Gender: </span>
                <span>{pupil.gender ?? "—"}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Academic Year: </span>
                <span>{selectedTerm.academicYear?.name ?? "—"}</span>
              </div>
            </div>

            {/* Marks table */}
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead>Subject</TableHead>
                  {TERM_ASSESSMENT_TYPES.map((t) => (
                    <TableHead key={t} className="text-right">
                      {ASSESSMENT_COLUMN_LABEL[t]} (%)
                    </TableHead>
                  ))}
                  <TableHead className="text-right">Average (%)</TableHead>
                  <TableHead className="text-right">Position</TableHead>
                  <TableHead>Comment</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {marksLoading ? (
                  <TableRow>
                    <TableCell
                      colSpan={TERM_ASSESSMENT_TYPES.length + 4}
                      className="text-center text-muted-foreground py-6"
                    >
                      Loading marks…
                    </TableCell>
                  </TableRow>
                ) : examsInTerm.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={TERM_ASSESSMENT_TYPES.length + 4}
                      className="text-center text-muted-foreground py-6"
                    >
                      No Test 1 / Test 2 / Mid Term / End of Term exams have been created for this
                      term yet.
                    </TableCell>
                  </TableRow>
                ) : myRowsRanked.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={TERM_ASSESSMENT_TYPES.length + 4}
                      className="text-center text-muted-foreground py-6"
                    >
                      No marks recorded for this pupil this term.
                    </TableCell>
                  </TableRow>
                ) : (
                  myRowsRanked.map((r) => (
                    <TableRow key={r.subjectId}>
                      <TableCell className="font-medium">{r.subjectName}</TableCell>
                      {TERM_ASSESSMENT_TYPES.map((t) => {
                        const cell = r[ASSESSMENT_CELL_KEY[t]];
                        return (
                          <TableCell key={t} className="text-right font-mono">
                            {cell ? `${cell.pct.toFixed(1)}%` : "—"}
                          </TableCell>
                        );
                      })}
                      <TableCell className="text-right font-semibold">
                        {r.average != null ? (
                          <span style={{ color: GC[gradeFor(r.average).grade] }}>
                            {r.average.toFixed(1)}%
                          </span>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {r.subjectPosition ?? "—"}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {r.comment ?? (r.average != null ? gradeFor(r.average).label : "—")}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>

            {/* Summary row */}
            {myRows.length > 0 && (
              <div className="grid grid-cols-3 gap-3 border rounded-lg p-3 bg-muted/20 text-center">
                <div>
                  <p className="text-xs text-muted-foreground">Average</p>
                  <p className="text-lg font-bold">{myAverage.toFixed(1)}%</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Grade</p>
                  <p
                    className="text-2xl font-bold"
                    style={{ color: GC[gradeFor(myAverage).grade] }}
                  >
                    {gradeFor(myAverage).grade}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Class position</p>
                  <p className="text-lg font-bold">
                    {myRank ? `${myRank.position} / ${ranking.length}` : "—"}
                  </p>
                </div>
              </div>
            )}

            {/* Attendance — always shown (not just when records exist) so it never looks like
                a missing feature on a class where daily attendance hasn't been fully recorded. */}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">
                Attendance this term
              </p>
              {attendance.length > 0 ? (
                <div className="grid grid-cols-5 gap-3 border rounded-lg p-3 text-center text-sm">
                  {(["PRESENT", "ABSENT", "LATE", "EXCUSED"] as const).map((s) => (
                    <div key={s}>
                      <p className="text-xs text-muted-foreground">
                        {s.charAt(0) + s.slice(1).toLowerCase()}
                      </p>
                      <p className="font-bold">{attendance.filter((a) => a.status === s).length}</p>
                    </div>
                  ))}
                  <div>
                    <p className="text-xs text-muted-foreground">Rate</p>
                    <p className="font-bold">
                      {Math.round(
                        (attendance.filter((a) => a.status === "PRESENT").length /
                          attendance.length) *
                          100,
                      )}
                      %
                    </p>
                  </div>
                </div>
              ) : (
                <div className="border rounded-lg p-3 text-center text-sm text-muted-foreground">
                  No attendance recorded for this term yet.
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Batch print section */}
      {!isParentOnly && termId && (
        <div className="workspace-toolbar flex items-center gap-3 pt-2 border-t">
          <span className="text-sm text-muted-foreground">Batch print:</span>
          <Select value={batchClassId} onValueChange={setBatchClassId}>
            <SelectTrigger className="w-52">
              <SelectValue placeholder="Select class…" />
            </SelectTrigger>
            <SelectContent>
              {classes.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                  {c.stream ? " " + c.stream : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            disabled={!batchClassId || batchRanked.length === 0}
            onClick={() => setBatchOpen(true)}
          >
            <Printer className="h-4 w-4 mr-1" />
            Print all ({batchRanked.length} pupils)
          </Button>
        </div>
      )}

      {/* Individual print overlay */}
      {printOpen && ready && (
        <PrintOverlay onClose={() => setPrintOpen(false)}>
          <ReportCardPrint
            school={school}
            pupil={pupil}
            term={selectedTerm}
            subjectRows={myRowsRanked}
            termAverage={myAverage}
            attendance={attendance}
            position={myRank?.position ?? null}
            classSize={ranking.length}
            classTeacherRemark={classTeacherRemark}
            headTeacherRemark={headTeacherRemark}
            activities={activitiesByPupil.get(pupil.id)}
          />
        </PrintOverlay>
      )}

      {/* Batch print overlay */}
      {batchOpen && selectedTerm && !batchRemarksLoading && (
        <PrintOverlay onClose={() => setBatchOpen(false)}>
          {batchRanked.map(({ pupil: p, rows, average, position }, i) => (
            <div
              key={p.id}
              style={{ pageBreakAfter: i < batchRanked.length - 1 ? "always" : "auto" }}
            >
              <ReportCardPrint
                school={school}
                pupil={p}
                term={selectedTerm}
                subjectRows={rows.map((r) => ({
                  ...r,
                  subjectPosition: batchSubjectPositions.get(`${p.id}:${r.subjectId}`),
                }))}
                termAverage={average}
                attendance={batchAttendanceByPupil.get(p.id) ?? []}
                position={position}
                classSize={batchRanked.length}
                classTeacherRemark={batchRemarkQueries[i]?.data?.classTeacherRemark ?? ""}
                headTeacherRemark={batchRemarkQueries[i]?.data?.headTeacherRemark ?? ""}
                activities={activitiesByPupil.get(p.id)}
              />
            </div>
          ))}
        </PrintOverlay>
      )}
    </div>
  );
}

// ─── Printable report card ─────────────────────────────────────────────────────
function ReportCardPrint({
  school,
  pupil,
  term,
  subjectRows,
  termAverage,
  attendance,
  position,
  classSize,
  classTeacherRemark,
  headTeacherRemark,
  activities,
}: any) {
  const classTeacher = pupil.schoolClass?.classTeacher;
  const rows: SubjectPivotRow[] = subjectRows;
  const subjectsWithData = rows.filter((r) => r.average != null);
  const totalOfAverages = subjectsWithData.reduce((s, r) => s + (r.average ?? 0), 0);
  const maxTotal = subjectsWithData.length * 100;
  const g = gradeFor(termAverage);
  const present = attendance.filter((a: any) => a.status === "PRESENT").length;
  const absent = attendance.filter((a: any) => a.status === "ABSENT").length;
  const late = attendance.filter((a: any) => a.status === "LATE").length;
  const attPct = attendance.length ? Math.round((present / attendance.length) * 100) : null;

  return (
    <div className="p-8 font-sans text-black text-xs leading-snug">
      <DocHeader
        school={{ ...school, logoUrl: school?.logoUrl || "/logo.png" }}
        title="Pupil Report Card"
      />

      {/* Meta */}
      <div className="flex justify-between text-[11px] text-gray-600 mb-4">
        <span>
          Term: <strong>{term.name}</strong>
          {term.academicYear ? ` · ${term.academicYear.name}` : ""}
        </span>
        {term.startDate && term.endDate && (
          <span>
            Report period:{" "}
            <strong>
              {term.startDate} – {term.endDate}
            </strong>
          </span>
        )}
      </div>

      {/* Pupil info box */}
      <table className="w-full border border-gray-300 mb-4 text-xs">
        <tbody>
          <tr className="bg-gray-50">
            <td className="border border-gray-300 px-2.5 py-1">
              <span className="text-gray-500">Full name: </span>
              <strong>{pupil.fullName}</strong>
            </td>
            <td className="border border-gray-300 px-2.5 py-1">
              <span className="text-gray-500">Adm No: </span>
              <strong className="font-mono">{pupil.admissionNo}</strong>
            </td>
          </tr>
          <tr>
            <td className="border border-gray-300 px-2.5 py-1">
              <span className="text-gray-500">Class: </span>
              <strong>
                {pupil.schoolClass?.name ?? "—"}
                {pupil.schoolClass?.stream ? " " + pupil.schoolClass.stream : ""}
              </strong>
            </td>
            <td className="border border-gray-300 px-2.5 py-1">
              <span className="text-gray-500">Gender: </span>
              {pupil.gender ?? "—"}
            </td>
          </tr>
        </tbody>
      </table>

      {/* Marks table */}
      <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1.5">
        Academic Performance
      </p>
      <table className="w-full border-collapse mb-4 text-xs">
        <thead>
          <tr className="bg-gray-100 border-b-2 border-black">
            <th className="text-left py-1.5 px-2">Subject</th>
            {TERM_ASSESSMENT_TYPES.map((t) => (
              <th key={t} className="text-center py-1.5 px-2">
                {ASSESSMENT_COLUMN_LABEL[t]} (%)
              </th>
            ))}
            <th className="text-center py-1.5 px-2">Average (%)</th>
            <th className="text-center py-1.5 px-2">Position</th>
            <th className="text-left py-1.5 px-2">Comment</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td
                colSpan={TERM_ASSESSMENT_TYPES.length + 4}
                className="text-center py-3 text-gray-400"
              >
                No marks recorded.
              </td>
            </tr>
          ) : (
            rows.map((r, i) => {
              const mg = r.average != null ? gradeFor(r.average) : null;
              return (
                <tr key={r.subjectId} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                  <td className="py-1 px-2 border-b border-gray-200">{r.subjectName}</td>
                  {TERM_ASSESSMENT_TYPES.map((t) => {
                    const cell = r[ASSESSMENT_CELL_KEY[t]];
                    return (
                      <td
                        key={t}
                        className="py-1 px-2 border-b border-gray-200 text-center font-mono"
                      >
                        {cell ? `${cell.pct.toFixed(1)}%` : "—"}
                      </td>
                    );
                  })}
                  <td
                    className="py-1 px-2 border-b border-gray-200 text-center font-bold"
                    style={{ color: mg ? (GC[mg.grade] ?? "#000") : "#000" }}
                  >
                    {r.average != null ? `${r.average.toFixed(1)}%` : "—"}
                  </td>
                  <td className="py-1 px-2 border-b border-gray-200 text-center text-gray-600">
                    {r.subjectPosition ?? "—"}
                  </td>
                  <td className="py-1 px-2 border-b border-gray-200 text-gray-600">
                    {r.comment ?? mg?.label ?? "—"}
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>

      {/* Summary */}
      <div className="border-2 border-gray-300 rounded p-2.5 grid grid-cols-4 gap-3 text-center mb-4">
        <div>
          <p className="text-[10px] text-gray-500 uppercase">Total marks</p>
          <p className="text-lg font-bold">
            {totalOfAverages.toFixed(0)}
            <span className="text-xs text-gray-400">/{maxTotal}</span>
          </p>
        </div>
        <div>
          <p className="text-[10px] text-gray-500 uppercase">Average</p>
          <p className="text-lg font-bold">{termAverage.toFixed(1)}%</p>
        </div>
        <div>
          <p className="text-[10px] text-gray-500 uppercase">Overall grade</p>
          <p className="text-xl font-bold" style={{ color: GC[g.grade] }}>
            {g.grade}
          </p>
          <p className="text-[10px] text-gray-500">{g.label}</p>
        </div>
        <div>
          <p className="text-[10px] text-gray-500 uppercase">Position</p>
          <p className="text-lg font-bold">{position != null ? `${position}` : "—"}</p>
          {classSize > 0 && <p className="text-[10px] text-gray-400">out of {classSize}</p>}
        </div>
      </div>

      {/* Attendance — always printed (not just when records exist) so it never looks like a
          missing section of the report card when attendance wasn't fully recorded that term. */}
      <div className="border border-gray-300 rounded p-2.5 grid grid-cols-4 gap-2.5 text-center mb-4">
        <div>
          <p className="text-[10px] text-gray-500">Present</p>
          <p className="font-bold text-green-700">{present}</p>
        </div>
        <div>
          <p className="text-[10px] text-gray-500">Absent</p>
          <p className="font-bold text-red-600">{absent}</p>
        </div>
        <div>
          <p className="text-[10px] text-gray-500">Late</p>
          <p className="font-bold text-orange-500">{late}</p>
        </div>
        <div>
          <p className="text-[10px] text-gray-500">Attendance rate</p>
          <p className="font-bold">
            {attPct != null ? `${attPct}%` : "—"}
            <span className="font-normal text-gray-500 text-[10px]">
              {attPct != null ? ` (${present}/${attendance.length})` : ""}
            </span>
          </p>
        </div>
      </div>

      <ActivitiesOnReport data={activities as PupilActivities | undefined} />

      {/* Remarks */}
      <div className="grid grid-cols-2 gap-3 mb-5">
        <div className="border border-gray-300 rounded p-2.5 min-h-[44px]">
          <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">
            Class teacher's remarks
          </p>
          <p className="text-xs">{classTeacherRemark || " "}</p>
        </div>
        <div className="border border-gray-300 rounded p-2.5 min-h-[44px]">
          <p className="text-[10px] text-gray-500 uppercase tracking-wide mb-1">
            Head teacher's remarks
          </p>
          <p className="text-xs">{headTeacherRemark || " "}</p>
        </div>
      </div>

      {/* Signatures */}
      <div className="grid grid-cols-2 gap-16 mt-6">
        {[
          {
            title: "Class Teacher",
            name: classTeacher?.fullName,
            signatureUrl: classTeacher?.signatureUrl,
          },
          {
            title: "Head Teacher / Principal",
            name: school?.headTeacher,
            signatureUrl: school?.headTeacherSignatureUrl,
          },
        ].map(({ title, name, signatureUrl }) => (
          <div key={title}>
            {signatureUrl && (
              <img src={signatureUrl} alt="" className="h-10 object-contain object-left" />
            )}
            {/* An uploaded e-signature replaces the hand-signing blanks; without one the
                card keeps them so it can still be signed on paper. */}
            <div className="mt-1.5 border-t border-black pt-1.5">
              <p className="text-[11px]">{title}</p>
              {signatureUrl ? (
                <p className="text-[10px] text-gray-400 mt-1">Name: {name || "—"}</p>
              ) : (
                <>
                  <p className="text-[10px] text-gray-400 mt-1">
                    Name: {name || "_________________________"} Sign: _____________
                  </p>
                  <p className="text-[10px] text-gray-400 mt-1">Date: _________________________</p>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 pt-3 border-t border-gray-200 flex justify-between text-[10px] text-gray-400">
        <p>Next term begins: _________________________</p>
        <p>Generated {new Date().toLocaleString()}</p>
      </div>
    </div>
  );
}

// ─── Tab 2: Class Analysis ────────────────────────────────────────────────────
function ClassAnalysisTab({ isTeacher }: { isTeacher: boolean }) {
  const { selectedYearId: yearFilter } = useAcademicYear();
  const [classId, setClassId] = useState("");
  const [termId, setTermId] = useState("");
  const [examId, setExamId] = useState("");
  const [printOpen, setPrintOpen] = useState(false);

  const { data: school } = useSchool();
  // A teacher only ever gets marks back for their own class (server-side scoping in
  // ExamController), but the dropdown itself was still pulling every class in the school —
  // showing other classes' names and offering a meaningless "All classes" option. Restrict
  // it to the same class list ClassScopeService uses server-side (`/classes/my`).
  const { data: allClasses = [] } = useQuery({
    queryKey: ["classes-ca"],
    enabled: !isTeacher,
    queryFn: () => api.classes.list(),
  });
  const { data: myClasses = [] } = useQuery({
    queryKey: ["classes-ca-mine"],
    enabled: isTeacher,
    queryFn: () => api.classes.myClasses(),
  });
  const classes = isTeacher ? myClasses : allClasses;
  useEffect(() => {
    if (isTeacher && !classId && myClasses.length > 0) setClassId(myClasses[0].id);
  }, [isTeacher, myClasses, classId]);
  const { data: allTerms = [] } = useQuery({
    queryKey: ["terms-all"],
    queryFn: () => api.academicYears.terms.all(),
  });
  const terms = useMemo(
    () => (yearFilter ? allTerms.filter((t) => t.academicYear?.id === yearFilter) : allTerms),
    [allTerms, yearFilter],
  );
  useEffect(() => {
    if (termId && !terms.some((t) => t.id === termId)) {
      setTermId("");
      setExamId("");
    }
  }, [terms, termId]);
  const { data: exams = [] } = useQuery({
    queryKey: ["exams-ca", termId],
    queryFn: () => api.exams.list(termId || undefined),
  });
  const analysis = useAnalysisMarks(examId, exams);
  const allMarks = analysis.marks;

  const exam = analysis.wholeTerm
    ? { name: analysis.label }
    : exams.find((e) => e.id === examId);
  const cls = classes.find((c) => c.id === classId);
  const outOf = analysis.outOf;

  const classMarks = useMemo(
    () => (classId ? allMarks.filter((m) => m.pupil.schoolClass?.id === classId) : allMarks),
    [allMarks, classId],
  );
  const ranked = useMemo(() => buildRanked(classMarks, outOf), [classMarks, outOf]);
  const subStats = useMemo(() => buildSubjectStats(classMarks, outOf), [classMarks, outOf]);
  const averages = ranked.map((r) => r.average);
  const gradeData = gradeDist(averages);
  const classAvg = averages.length ? averages.reduce((s, x) => s + x, 0) / averages.length : 0;
  const passRate = averages.length
    ? (averages.filter((a) => a >= 50).length / averages.length) * 100
    : 0;

  function exportCsv() {
    const rows = [
      [
        "Position",
        "Name",
        "Admission",
        ...subStats.map((s) => s.name),
        "Total",
        "Average %",
        "Grade",
      ],
    ];
    ranked.forEach((r) => {
      const subScores = subStats.map((s) => {
        const mk = r.marks.find((m) => m.subject?.name === s.name);
        return mk ? String(mk.score) : "—";
      });
      rows.push([
        String(r.position),
        r.pupil.fullName,
        r.pupil.admissionNo,
        ...subScores,
        `${r.total}/${r.maxTotal}`,
        r.average.toFixed(1) + "%",
        gradeFor(r.average).grade,
      ]);
    });
    toCsv(rows, `class-analysis-${cls?.name ?? classId}-${exam?.name ?? examId}.csv`);
  }

  const hasData = ranked.length > 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-3 items-end">
        <div>
          <Label htmlFor="field-report-cards-1231" className="text-xs text-muted-foreground">
            Term
          </Label>
          <Select
            value={termId}
            onValueChange={(v) => {
              setTermId(v);
              setExamId("");
            }}
          >
            <SelectTrigger id="field-report-cards-1231" className="w-44">
              <SelectValue placeholder="All terms" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All terms</SelectItem>
              {terms.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                  {t.academicYear ? ` — ${t.academicYear.name}` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="field-report-cards-1254" className="text-xs text-muted-foreground">
            Exam
          </Label>
          <Select value={examId} onValueChange={setExamId}>
            <SelectTrigger id="field-report-cards-1254" className="w-64">
              <SelectValue placeholder="Select exam" />
            </SelectTrigger>
            <SelectContent>
              {termId && <SelectItem value={WHOLE_TERM}>Whole term (all assessments)</SelectItem>}
              {exams.map((e) => (
                <SelectItem key={e.id} value={e.id}>
                  {e.name}
                  {e.assessmentType ? ` (${e.assessmentType.replace("_", " ")})` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="field-report-cards-1270" className="text-xs text-muted-foreground">
            Class
          </Label>
          <Select value={classId} onValueChange={setClassId}>
            <SelectTrigger id="field-report-cards-1270" className="w-44">
              <SelectValue placeholder="All classes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All classes</SelectItem>
              {classes.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                  {c.stream ? " " + c.stream : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {hasData && (
          <>
            <Button variant="outline" onClick={exportCsv}>
              <Download className="h-4 w-4 mr-1" />
              CSV
            </Button>
            <Button variant="outline" onClick={() => setPrintOpen(true)}>
              <Printer className="h-4 w-4 mr-1" />
              Print analysis
            </Button>
          </>
        )}
      </div>

      {!examId && (
        <div className="text-center text-muted-foreground py-16">
          Select an exam to see class analysis, or pick a term and choose "Whole term".
        </div>
      )}
      <AnalysisStatus examId={examId} analysis={analysis} hasData={hasData} />
      {analysis.wholeTerm && hasData && <WholeTermNote />}

      {hasData && (
        <>
          {/* Summary stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Pupils examined", value: ranked.length },
              { label: "Class average", value: `${classAvg.toFixed(1)}%` },
              { label: "Pass rate (≥50%)", value: `${passRate.toFixed(1)}%` },
              { label: "Top score", value: `${ranked[0]?.average.toFixed(1) ?? "—"}%` },
            ].map((s) => (
              <Card key={s.label}>
                <CardContent className="p-4 text-center">
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                  <p className="text-2xl font-bold mt-1">{s.value}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* Grade distribution chart */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  Grade distribution
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={gradeData} margin={{ top: 0, right: 10, bottom: 0, left: -10 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="grade" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v: any) => [`${v} pupils`, "Count"]} />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                      {gradeData.map((d, i) => (
                        <Cell key={i} fill={GC[d.grade] ?? "#94a3b8"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                <div className="flex gap-3 flex-wrap mt-2">
                  {gradeData.map((d) => (
                    <div key={d.grade} className="flex items-center gap-1.5 text-xs">
                      <div className="h-3 w-3 rounded-sm" style={{ background: GC[d.grade] }} />
                      <span>
                        {d.grade}: <strong>{d.count}</strong> (
                        {averages.length ? ((d.count / averages.length) * 100).toFixed(0) : 0}%)
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Subject performance chart */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  Subject averages
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart
                    data={subStats.map((s) => ({
                      name: s.name.length > 10 ? s.name.slice(0, 10) + "…" : s.name,
                      avg: parseFloat(s.avg.toFixed(1)),
                      fullName: s.name,
                    }))}
                    layout="vertical"
                    margin={{ top: 0, right: 30, bottom: 0, left: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis
                      type="number"
                      domain={[0, 100]}
                      tick={{ fontSize: 11 }}
                      tickFormatter={(v) => `${v}%`}
                    />
                    <YAxis dataKey="name" type="category" tick={{ fontSize: 11 }} width={80} />
                    <Tooltip
                      formatter={(v: any) => [`${v}%`, "Average"]}
                      labelFormatter={(l, p) => p[0]?.payload?.fullName ?? l}
                    />
                    <Bar dataKey="avg" radius={[0, 4, 4, 0]}>
                      {subStats.map((s, i) => (
                        <Cell
                          key={i}
                          fill={
                            s.avg >= 75
                              ? GC.A
                              : s.avg >= 60
                                ? GC.B
                                : s.avg >= 50
                                  ? GC.C
                                  : s.avg >= 40
                                    ? GC.D
                                    : GC.E
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Ranked pupil table */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-2">
                <Trophy className="h-4 w-4" />
                Pupil ranking
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="w-12">#</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Adm</TableHead>
                    {subStats.map((s) => (
                      <TableHead key={s.name} className="text-right text-xs">
                        {s.name}
                      </TableHead>
                    ))}
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Avg %</TableHead>
                    <TableHead>Grade</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ranked.map((r) => {
                    const g = gradeFor(r.average);
                    return (
                      <TableRow
                        key={r.pupil.id}
                        className={
                          r.position <= 3 ? "bg-yellow-50/40 dark:bg-yellow-950/10" : undefined
                        }
                      >
                        <TableCell className="font-bold text-center">
                          {r.position <= 3 ? ["🥇", "🥈", "🥉"][r.position - 1] : r.position}
                        </TableCell>
                        <TableCell className="font-medium">{r.pupil.fullName}</TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {r.pupil.admissionNo}
                        </TableCell>
                        {subStats.map((s) => {
                          const mk = r.marks.find((m) => m.subject?.name === s.name);
                          const pct = mk ? (Number(mk.score) / outOf) * 100 : null;
                          return (
                            <TableCell key={s.name} className="text-right text-xs">
                              {mk ? (
                                <span style={{ color: GC[gradeFor(pct!).grade] }}>{mk.score}</span>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </TableCell>
                          );
                        })}
                        <TableCell className="text-right font-mono text-xs">
                          {r.total}/{r.maxTotal}
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          {r.average.toFixed(1)}%
                        </TableCell>
                        <TableCell>
                          <span className="font-bold" style={{ color: GC[g.grade] }}>
                            {g.grade}
                          </span>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Subject detail table */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Subject performance detail
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Subject</TableHead>
                    <TableHead className="text-right">Pupils</TableHead>
                    <TableHead className="text-right">Average</TableHead>
                    <TableHead className="text-right">Highest</TableHead>
                    <TableHead className="text-right">Lowest</TableHead>
                    <TableHead className="text-right">Pass rate</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {subStats.map((s) => (
                    <TableRow key={s.name}>
                      <TableCell className="font-medium">{s.name}</TableCell>
                      <TableCell className="text-right">{s.count}</TableCell>
                      <TableCell
                        className="text-right font-semibold"
                        style={{ color: GC[gradeFor(s.avg).grade] }}
                      >
                        {s.avg.toFixed(1)}%
                      </TableCell>
                      <TableCell className="text-right text-green-600">
                        {s.highest.toFixed(1)}%
                      </TableCell>
                      <TableCell className="text-right text-red-500">
                        {s.lowest.toFixed(1)}%
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge
                          variant={
                            s.passRate >= 80
                              ? "default"
                              : s.passRate >= 60
                                ? "secondary"
                                : "destructive"
                          }
                        >
                          {s.passRate.toFixed(0)}%
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}

      {printOpen && hasData && (
        <PrintOverlay onClose={() => setPrintOpen(false)}>
          <ClassAnalysisPrint
            school={school}
            cls={cls}
            exam={exam}
            ranked={ranked}
            subStats={subStats}
            gradeData={gradeData}
            classAvg={classAvg}
            passRate={passRate}
            outOf={outOf}
          />
        </PrintOverlay>
      )}
    </div>
  );
}

function ClassAnalysisPrint({
  school,
  cls,
  exam,
  ranked,
  subStats,
  gradeData,
  classAvg,
  passRate,
  outOf,
}: any) {
  return (
    <div className="p-10 font-sans text-black text-sm">
      <DocHeader
        school={{ ...school, logoUrl: school?.logoUrl || "/logo.png" }}
        title="Class Performance Analysis"
      />
      <div className="flex justify-between text-xs text-gray-600 mb-6">
        <span>
          Class:{" "}
          <strong>
            {cls ? `${cls.name}${cls.stream ? " " + cls.stream : ""}` : "All classes"}
          </strong>
        </span>
        <span>
          Assessment: <strong>{exam?.name}</strong>
        </span>
        <span>Generated: {new Date().toLocaleDateString()}</span>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {[
          { l: "Pupils", v: ranked.length },
          { l: "Class average", v: `${classAvg.toFixed(1)}%` },
          { l: "Pass rate", v: `${passRate.toFixed(1)}%` },
          { l: "Top score", v: `${ranked[0]?.average.toFixed(1) ?? "—"}%` },
        ].map((s) => (
          <div key={s.l} className="border rounded p-3 text-center">
            <p className="text-xs text-gray-500">{s.l}</p>
            <p className="text-2xl font-bold">{s.v}</p>
          </div>
        ))}
      </div>

      {/* Grade distribution */}
      <div className="mb-6">
        <p className="text-xs font-bold uppercase tracking-widest text-gray-500 mb-2">
          Grade Distribution
        </p>
        <div className="flex gap-4">
          {gradeData.map((d: any) => (
            <div key={d.grade} className="text-center">
              <div className="h-16 w-12 flex items-end border-b-2 border-gray-300 mx-auto">
                <div
                  className="w-full"
                  style={{
                    height: `${ranked.length ? (d.count / ranked.length) * 100 : 0}%`,
                    background: GC[d.grade],
                    minHeight: d.count > 0 ? 4 : 0,
                  }}
                />
              </div>
              <p className="text-xs font-bold mt-1" style={{ color: GC[d.grade] }}>
                {d.grade}
              </p>
              <p className="text-xs text-gray-600">{d.count}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Subject table */}
      <p className="text-xs font-bold uppercase tracking-widest text-gray-500 mb-2">
        Subject Performance
      </p>
      <table className="w-full border-collapse mb-6 text-sm">
        <thead>
          <tr className="bg-gray-100 border-b-2 border-black">
            <th className="text-left py-1.5 px-2">Subject</th>
            <th className="text-center py-1.5 px-2">Pupils</th>
            <th className="text-center py-1.5 px-2">Average</th>
            <th className="text-center py-1.5 px-2">Highest</th>
            <th className="text-center py-1.5 px-2">Lowest</th>
            <th className="text-center py-1.5 px-2">Pass rate</th>
          </tr>
        </thead>
        <tbody>
          {subStats.map((s: any) => (
            <tr key={s.name} className="border-b border-gray-200">
              <td className="py-1.5 px-2 font-medium">{s.name}</td>
              <td className="py-1.5 px-2 text-center">{s.count}</td>
              <td
                className="py-1.5 px-2 text-center font-bold"
                style={{ color: GC[gradeFor(s.avg).grade] }}
              >
                {s.avg.toFixed(1)}%
              </td>
              <td className="py-1.5 px-2 text-center text-green-700">{s.highest.toFixed(1)}%</td>
              <td className="py-1.5 px-2 text-center text-red-600">{s.lowest.toFixed(1)}%</td>
              <td className="py-1.5 px-2 text-center">{s.passRate.toFixed(0)}%</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Ranking */}
      <p className="text-xs font-bold uppercase tracking-widest text-gray-500 mb-2">
        Pupil Ranking
      </p>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="bg-gray-100 border-b-2 border-black">
            <th className="py-1.5 px-2 text-center">#</th>
            <th className="py-1.5 px-2 text-left">Name</th>
            <th className="py-1.5 px-2 text-left">Adm</th>
            <th className="py-1.5 px-2 text-right">Total</th>
            <th className="py-1.5 px-2 text-right">Average</th>
            <th className="py-1.5 px-2 text-center">Grade</th>
          </tr>
        </thead>
        <tbody>
          {ranked.map((r: any) => {
            const g = gradeFor(r.average);
            return (
              <tr key={r.pupil.id} className={r.position % 2 === 0 ? "bg-gray-50" : "bg-white"}>
                <td className="py-1 px-2 text-center font-bold">{r.position}</td>
                <td className="py-1 px-2">{r.pupil.fullName}</td>
                <td className="py-1 px-2 font-mono text-xs text-gray-500">{r.pupil.admissionNo}</td>
                <td className="py-1 px-2 text-right">
                  {r.total}/{r.maxTotal}
                </td>
                <td className="py-1 px-2 text-right font-semibold">{r.average.toFixed(1)}%</td>
                <td className="py-1 px-2 text-center font-bold" style={{ color: GC[g.grade] }}>
                  {g.grade}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ─── Tab 3: School Analysis ───────────────────────────────────────────────────
function SchoolAnalysisTab() {
  const { selectedYearId: yearFilter } = useAcademicYear();
  const [termId, setTermId] = useState("");
  const [examId, setExamId] = useState("");
  const [printOpen, setPrintOpen] = useState(false);

  const { data: school } = useSchool();
  const { data: allTerms = [] } = useQuery({
    queryKey: ["terms-all"],
    queryFn: () => api.academicYears.terms.all(),
  });
  const terms = useMemo(
    () => (yearFilter ? allTerms.filter((t) => t.academicYear?.id === yearFilter) : allTerms),
    [allTerms, yearFilter],
  );
  useEffect(() => {
    if (termId && !terms.some((t) => t.id === termId)) {
      setTermId("");
      setExamId("");
    }
  }, [terms, termId]);
  const { data: exams = [] } = useQuery({
    queryKey: ["exams-sa", termId],
    queryFn: () => api.exams.list(termId || undefined),
  });
  const analysis = useAnalysisMarks(examId, exams);
  const [section, setSection] = useState<"" | "PRIMARY" | "SECONDARY">("");
  const hasSecondary = analysis.marks.some((m) => isSecondary(m.pupil.schoolClass));
  const allMarks = useMemo(
    () =>
      section
        ? analysis.marks.filter(
            (m) => isSecondary(m.pupil.schoolClass) === (section === "SECONDARY"),
          )
        : analysis.marks,
    [analysis.marks, section],
  );

  const exam = analysis.wholeTerm
    ? { name: analysis.label }
    : exams.find((e) => e.id === examId);
  const outOf = analysis.outOf;

  const allRanked = useMemo(() => buildRanked(allMarks, outOf), [allMarks, outOf]);
  const subStats = useMemo(() => buildSubjectStats(allMarks, outOf), [allMarks, outOf]);
  const averages = allRanked.map((r) => r.average);
  const gradeData = gradeDist(averages);
  const schoolAvg = averages.length ? averages.reduce((s, x) => s + x, 0) / averages.length : 0;
  const passRate = averages.length
    ? (averages.filter((a) => a >= 50).length / averages.length) * 100
    : 0;

  const byClass = useMemo(() => {
    const map = new Map<string, { label: string; marks: Mark[] }>();
    for (const m of allMarks) {
      const k = m.pupil.schoolClass?.id ?? "__none";
      const label = m.pupil.schoolClass
        ? `${m.pupil.schoolClass.name}${m.pupil.schoolClass.stream ? " " + m.pupil.schoolClass.stream : ""}`
        : "No class";
      if (!map.has(k)) map.set(k, { label, marks: [] });
      map.get(k)!.marks.push(m);
    }
    return [...map.values()];
  }, [allMarks]);

  const classStats = useMemo(
    () =>
      byClass
        .map(({ label, marks }) => {
          const r = buildRanked(marks, outOf);
          const avgs = r.map((x) => x.average);
          const a = avgs.length ? avgs.reduce((s, x) => s + x, 0) / avgs.length : 0;
          return {
            label,
            pupils: r.length,
            avg: a,
            passRate: avgs.length ? (avgs.filter((x) => x >= 50).length / avgs.length) * 100 : 0,
            top: r[0],
          };
        })
        .sort((a, b) => b.avg - a.avg)
        .map((c, i) => ({ ...c, position: i + 1 })),
    [byClass, outOf],
  );

  function exportCsv() {
    const rows = [["Position", "Class", "Pupils", "Average %", "Pass rate", "Top performer"]];
    classStats.forEach((c) =>
      rows.push([
        String(c.position),
        c.label,
        String(c.pupils),
        c.avg.toFixed(1) + "%",
        c.passRate.toFixed(1) + "%",
        c.top?.pupil.fullName ?? "—",
      ]),
    );
    toCsv(rows, `school-analysis-${exam?.name ?? examId}.csv`);
  }

  const hasData = allRanked.length > 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-3 items-end">
        <div>
          <Label htmlFor="field-report-cards-1806" className="text-xs text-muted-foreground">
            Term
          </Label>
          <Select
            value={termId}
            onValueChange={(v) => {
              setTermId(v);
              setExamId("");
            }}
          >
            <SelectTrigger id="field-report-cards-1806" className="w-44">
              <SelectValue placeholder="All terms" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All terms</SelectItem>
              {terms.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                  {t.academicYear ? ` — ${t.academicYear.name}` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="field-report-cards-1829" className="text-xs text-muted-foreground">
            Exam
          </Label>
          <Select value={examId} onValueChange={setExamId}>
            <SelectTrigger id="field-report-cards-1829" className="w-64">
              <SelectValue placeholder="Select exam" />
            </SelectTrigger>
            <SelectContent>
              {termId && <SelectItem value={WHOLE_TERM}>Whole term (all assessments)</SelectItem>}
              {exams.map((e) => (
                <SelectItem key={e.id} value={e.id}>
                  {e.name}
                  {e.assessmentType ? ` (${e.assessmentType.replace("_", " ")})` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {(hasSecondary || section) && (
          <SectionSelect id="field-sa-section" value={section} onChange={setSection} />
        )}
        {hasData && (
          <>
            <Button variant="outline" onClick={exportCsv}>
              <Download className="h-4 w-4 mr-1" />
              CSV
            </Button>
            <Button variant="outline" onClick={() => setPrintOpen(true)}>
              <Printer className="h-4 w-4 mr-1" />
              Print analysis
            </Button>
          </>
        )}
      </div>

      {!examId && (
        <div className="text-center text-muted-foreground py-16">
          Select an exam to see school-wide analysis, or pick a term and choose "Whole term".
        </div>
      )}
      <AnalysisStatus examId={examId} analysis={analysis} hasData={hasData} />
      {analysis.wholeTerm && hasData && <WholeTermNote />}

      {hasData && (
        <>
          {/* School stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Total pupils examined", value: allRanked.length },
              { label: "School average", value: `${schoolAvg.toFixed(1)}%` },
              { label: "Pass rate (≥50%)", value: `${passRate.toFixed(1)}%` },
              { label: "Classes with data", value: classStats.length },
            ].map((s) => (
              <Card key={s.label}>
                <CardContent className="p-4 text-center">
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                  <p className="text-2xl font-bold mt-1">{s.value}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* Grade distribution */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  School-wide grade distribution
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={gradeData} margin={{ top: 0, right: 10, bottom: 0, left: -10 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="grade" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v: any) => [`${v} pupils`, "Count"]} />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                      {gradeData.map((d, i) => (
                        <Cell key={i} fill={GC[d.grade] ?? "#94a3b8"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                <div className="flex gap-3 flex-wrap mt-2">
                  {gradeData.map((d) => (
                    <div key={d.grade} className="flex items-center gap-1.5 text-xs">
                      <div className="h-3 w-3 rounded-sm" style={{ background: GC[d.grade] }} />
                      <span>
                        {d.grade} ({d.label}): <strong>{d.count}</strong>
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Class comparison */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  Class comparison
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart
                    data={classStats.map((c) => ({
                      name: c.label,
                      avg: parseFloat(c.avg.toFixed(1)),
                    }))}
                    margin={{ top: 0, right: 10, bottom: 0, left: -10 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fontSize: 11 }}
                      tickFormatter={(v) => `${v}%`}
                    />
                    <Tooltip formatter={(v: any) => [`${v}%`, "Average"]} />
                    <Bar dataKey="avg" radius={[4, 4, 0, 0]}>
                      {classStats.map((c, i) => (
                        <Cell
                          key={i}
                          fill={
                            c.avg >= 75
                              ? GC.A
                              : c.avg >= 60
                                ? GC.B
                                : c.avg >= 50
                                  ? GC.C
                                  : c.avg >= 40
                                    ? GC.D
                                    : GC.E
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Class ranking table */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-2">
                <Trophy className="h-4 w-4" />
                Class rankings
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="w-12">#</TableHead>
                    <TableHead>Class</TableHead>
                    <TableHead className="text-right">Pupils</TableHead>
                    <TableHead className="text-right">Average</TableHead>
                    <TableHead className="text-right">Pass rate</TableHead>
                    <TableHead>Grade</TableHead>
                    <TableHead>Top performer</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {classStats.map((c) => (
                    <TableRow
                      key={c.label}
                      className={
                        c.position <= 3 ? "bg-yellow-50/40 dark:bg-yellow-950/10" : undefined
                      }
                    >
                      <TableCell className="font-bold text-center">
                        {c.position <= 3 ? ["🥇", "🥈", "🥉"][c.position - 1] : c.position}
                      </TableCell>
                      <TableCell className="font-medium">{c.label}</TableCell>
                      <TableCell className="text-right">{c.pupils}</TableCell>
                      <TableCell
                        className="text-right font-semibold"
                        style={{ color: GC[gradeFor(c.avg).grade] }}
                      >
                        {c.avg.toFixed(1)}%
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge
                          variant={
                            c.passRate >= 80
                              ? "default"
                              : c.passRate >= 60
                                ? "secondary"
                                : "destructive"
                          }
                        >
                          {c.passRate.toFixed(0)}%
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className="font-bold" style={{ color: GC[gradeFor(c.avg).grade] }}>
                          {gradeFor(c.avg).grade}
                        </span>
                      </TableCell>
                      <TableCell className="text-sm">
                        {c.top?.pupil.fullName ?? "—"}{" "}
                        {c.top ? (
                          <span className="text-muted-foreground text-xs">
                            ({c.top.average.toFixed(1)}%)
                          </span>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Subject performance school-wide */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Subject performance — school-wide
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Subject</TableHead>
                    <TableHead className="text-right">Pupils</TableHead>
                    <TableHead className="text-right">Average</TableHead>
                    <TableHead className="text-right">Highest</TableHead>
                    <TableHead className="text-right">Lowest</TableHead>
                    <TableHead className="text-right">Pass rate</TableHead>
                    <TableHead>Grade</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {subStats.map((s) => (
                    <TableRow key={s.name}>
                      <TableCell className="font-medium">{s.name}</TableCell>
                      <TableCell className="text-right">{s.count}</TableCell>
                      <TableCell
                        className="text-right font-semibold"
                        style={{ color: GC[gradeFor(s.avg).grade] }}
                      >
                        {s.avg.toFixed(1)}%
                      </TableCell>
                      <TableCell className="text-right text-green-600">
                        {s.highest.toFixed(1)}%
                      </TableCell>
                      <TableCell className="text-right text-red-500">
                        {s.lowest.toFixed(1)}%
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge
                          variant={
                            s.passRate >= 80
                              ? "default"
                              : s.passRate >= 60
                                ? "secondary"
                                : "destructive"
                          }
                        >
                          {s.passRate.toFixed(0)}%
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className="font-bold" style={{ color: GC[gradeFor(s.avg).grade] }}>
                          {gradeFor(s.avg).grade}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Top 10 school-wide */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-2">
                <Trophy className="h-4 w-4 text-yellow-500" />
                Top 10 performers — school-wide
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="w-12">#</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Adm</TableHead>
                    <TableHead>Class</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Average</TableHead>
                    <TableHead>Grade</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {allRanked.slice(0, 10).map((r) => {
                    const g = gradeFor(r.average);
                    return (
                      <TableRow
                        key={r.pupil.id}
                        className={
                          r.position <= 3 ? "bg-yellow-50/40 dark:bg-yellow-950/10" : undefined
                        }
                      >
                        <TableCell className="font-bold text-center">
                          {r.position <= 3 ? ["🥇", "🥈", "🥉"][r.position - 1] : r.position}
                        </TableCell>
                        <TableCell className="font-medium">{r.pupil.fullName}</TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {r.pupil.admissionNo}
                        </TableCell>
                        <TableCell className="text-sm">
                          {r.pupil.schoolClass?.name ?? "—"}
                          {r.pupil.schoolClass?.stream ? " " + r.pupil.schoolClass.stream : ""}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs">
                          {r.total}/{r.maxTotal}
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          {r.average.toFixed(1)}%
                        </TableCell>
                        <TableCell>
                          <span className="font-bold" style={{ color: GC[g.grade] }}>
                            {g.grade}
                          </span>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}

      {printOpen && hasData && (
        <PrintOverlay onClose={() => setPrintOpen(false)}>
          <div className="p-10 font-sans text-black text-sm">
            <DocHeader
              school={{ ...school, logoUrl: school?.logoUrl || "/logo.png" }}
              title="School Performance Analysis"
            />
            <p className="text-xs text-gray-600 mb-6">
              Assessment: <strong>{exam?.name}</strong> · Generated:{" "}
              {new Date().toLocaleDateString()}
            </p>
            <div className="grid grid-cols-4 gap-4 mb-6">
              {[
                { l: "Total pupils", v: allRanked.length },
                { l: "School average", v: `${schoolAvg.toFixed(1)}%` },
                { l: "Pass rate", v: `${passRate.toFixed(1)}%` },
                { l: "Classes", v: classStats.length },
              ].map((s) => (
                <div key={s.l} className="border rounded p-3 text-center">
                  <p className="text-xs text-gray-500">{s.l}</p>
                  <p className="text-2xl font-bold">{s.v}</p>
                </div>
              ))}
            </div>
            <p className="text-xs font-bold uppercase tracking-widest text-gray-500 mb-2">
              Class Rankings
            </p>
            <table className="w-full border-collapse mb-6 text-sm">
              <thead>
                <tr className="bg-gray-100 border-b-2 border-black">
                  <th className="py-1.5 px-2 text-center">#</th>
                  <th className="py-1.5 px-2 text-left">Class</th>
                  <th className="py-1.5 px-2 text-right">Pupils</th>
                  <th className="py-1.5 px-2 text-right">Average</th>
                  <th className="py-1.5 px-2 text-right">Pass rate</th>
                  <th className="py-1.5 px-2 text-center">Grade</th>
                  <th className="py-1.5 px-2 text-left">Top performer</th>
                </tr>
              </thead>
              <tbody>
                {classStats.map((c: any) => (
                  <tr key={c.label} className={c.position % 2 === 0 ? "bg-gray-50" : "bg-white"}>
                    <td className="py-1 px-2 text-center font-bold">{c.position}</td>
                    <td className="py-1 px-2 font-medium">{c.label}</td>
                    <td className="py-1 px-2 text-right">{c.pupils}</td>
                    <td
                      className="py-1 px-2 text-right font-bold"
                      style={{ color: GC[gradeFor(c.avg).grade] }}
                    >
                      {c.avg.toFixed(1)}%
                    </td>
                    <td className="py-1 px-2 text-right">{c.passRate.toFixed(0)}%</td>
                    <td
                      className="py-1 px-2 text-center font-bold"
                      style={{ color: GC[gradeFor(c.avg).grade] }}
                    >
                      {gradeFor(c.avg).grade}
                    </td>
                    <td className="py-1 px-2 text-xs">{c.top?.pupil.fullName ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-xs font-bold uppercase tracking-widest text-gray-500 mb-2">
              Subject Performance
            </p>
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-gray-100 border-b-2 border-black">
                  <th className="py-1.5 px-2 text-left">Subject</th>
                  <th className="py-1.5 px-2 text-right">Pupils</th>
                  <th className="py-1.5 px-2 text-right">Average</th>
                  <th className="py-1.5 px-2 text-right">Pass rate</th>
                  <th className="py-1.5 px-2 text-center">Grade</th>
                </tr>
              </thead>
              <tbody>
                {subStats.map((s: any) => (
                  <tr key={s.name} className="border-b border-gray-200">
                    <td className="py-1 px-2 font-medium">{s.name}</td>
                    <td className="py-1 px-2 text-right">{s.count}</td>
                    <td
                      className="py-1 px-2 text-right font-bold"
                      style={{ color: GC[gradeFor(s.avg).grade] }}
                    >
                      {s.avg.toFixed(1)}%
                    </td>
                    <td className="py-1 px-2 text-right">{s.passRate.toFixed(0)}%</td>
                    <td
                      className="py-1 px-2 text-center font-bold"
                      style={{ color: GC[gradeFor(s.avg).grade] }}
                    >
                      {gradeFor(s.avg).grade}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </PrintOverlay>
      )}
    </div>
  );
}

// ─── Tab 4: Trends across terms ───────────────────────────────────────────────
// How results move from term to term, computed on the server the same way as report cards
// (Test 1, Test 2, Mid Term and End of Term combined). Teachers only see their own classes.
const termLabel = (t: TermTrend) => `${t.termName} ${t.yearName}`;

function Delta({ now, prev, unit = "%" }: { now?: number; prev?: number; unit?: string }) {
  if (now == null || prev == null) return <span className="text-muted-foreground">—</span>;
  const d = now - prev;
  if (Math.abs(d) < 0.05)
    return (
      <span className="inline-flex items-center gap-0.5 text-muted-foreground">
        <Minus className="h-3 w-3" /> 0.0{unit}
      </span>
    );
  const up = d > 0;
  return (
    <span className={`inline-flex items-center gap-0.5 font-medium ${up ? "text-green-600" : "text-red-600"}`}>
      {up ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
      {up ? "+" : ""}
      {d.toFixed(1)}
      {unit}
    </span>
  );
}

type TrendRow = { id: string; name: string; byTerm: Map<string, { average: number; passRate: number; pupils: number }> };

function pivotTrend(
  terms: TermTrend[],
  pick: (t: TermTrend) => { id: string; name: string; average: number; passRate: number; pupils: number }[],
): TrendRow[] {
  const rows = new Map<string, TrendRow>();
  for (const t of terms) {
    for (const s of pick(t)) {
      if (!rows.has(s.id)) rows.set(s.id, { id: s.id, name: s.name, byTerm: new Map() });
      rows.get(s.id)!.byTerm.set(t.termId, s);
    }
  }
  return [...rows.values()];
}

function TrendTable({
  title,
  label,
  rows,
  terms,
  sortByName = true,
}: {
  title: string;
  label: string;
  rows: TrendRow[];
  terms: TermTrend[];
  sortByName?: boolean;
}) {
  const last = terms[terms.length - 1];
  const prev = terms[terms.length - 2];
  const sorted = sortByName ? [...rows].sort((a, b) => a.name.localeCompare(b.name)) : rows;
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0 overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40">
              <TableHead>{label}</TableHead>
              {terms.map((t) => (
                <TableHead key={t.termId} className="text-right whitespace-nowrap">
                  {termLabel(t)}
                </TableHead>
              ))}
              {prev && <TableHead className="text-right whitespace-nowrap">Change</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.name}</TableCell>
                {terms.map((t) => {
                  const v = r.byTerm.get(t.termId);
                  return (
                    <TableCell key={t.termId} className="text-right">
                      {v ? (
                        <span title={`${v.pupils} pupils · pass rate ${v.passRate.toFixed(0)}%`}>
                          <span className="font-semibold" style={{ color: GC[gradeFor(v.average).grade] }}>
                            {v.average.toFixed(1)}%
                          </span>
                          <span className="ml-1 text-xs text-muted-foreground">
                            ({v.passRate.toFixed(0)}% pass)
                          </span>
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  );
                })}
                {prev && (
                  <TableCell className="text-right text-xs">
                    <Delta
                      now={r.byTerm.get(last.termId)?.average}
                      prev={r.byTerm.get(prev.termId)?.average}
                    />
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function SectionSelect({
  id,
  value,
  onChange,
}: {
  id: string;
  value: "" | "PRIMARY" | "SECONDARY";
  onChange: (v: "" | "PRIMARY" | "SECONDARY") => void;
}) {
  return (
    <div>
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        Section
      </Label>
      <Select value={value} onValueChange={(v) => onChange(v as "" | "PRIMARY" | "SECONDARY")}>
        <SelectTrigger id={id} className="w-40">
          <SelectValue placeholder="All sections" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="">All sections</SelectItem>
          <SelectItem value="PRIMARY">Primary</SelectItem>
          <SelectItem value="SECONDARY">Secondary</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}

function TrendsTab({ isTeacher }: { isTeacher: boolean }) {
  const [classId, setClassId] = useState("");
  const [section, setSection] = useState<"" | "PRIMARY" | "SECONDARY">("");
  const { data: allClasses = [] } = useQuery({
    queryKey: ["classes-ca"],
    enabled: !isTeacher,
    queryFn: () => api.classes.list(),
  });
  const { data: myClasses = [] } = useQuery({
    queryKey: ["classes-ca-mine"],
    enabled: isTeacher,
    queryFn: () => api.classes.myClasses(),
  });
  const hasSecondary = allClasses.some(isSecondary);
  const classes = (isTeacher ? myClasses : allClasses).filter(
    (c) => !section || isSecondary(c) === (section === "SECONDARY"),
  );
  useEffect(() => {
    if (isTeacher && !classId && myClasses.length > 0) setClassId(myClasses[0].id);
  }, [isTeacher, myClasses, classId]);

  const ready = !isTeacher || !!classId;
  const { data: terms = [], isLoading } = useQuery({
    queryKey: ["results-trends", classId, section],
    enabled: ready,
    queryFn: () => api.exams.trends(classId || undefined, classId ? undefined : section || undefined),
  });

  const subjectRows = useMemo(
    () => pivotTrend(terms, (t) => t.subjects.map((s) => ({ ...s, id: s.subjectId }))),
    [terms],
  );
  const classRows = useMemo(
    () => pivotTrend(terms, (t) => t.classes.map((c) => ({ ...c, id: c.classId }))),
    [terms],
  );
  const chartData = terms.map((t) => ({
    term: termLabel(t),
    average: t.average,
    passRate: t.passRate,
    pupils: t.pupils,
  }));
  const last = terms[terms.length - 1];
  const prev = terms[terms.length - 2];
  const cls = classes.find((c) => c.id === classId);
  const scopeName = cls
    ? `${cls.name}${cls.stream ? " " + cls.stream : ""}`
    : section === "PRIMARY"
      ? "Primary section"
      : section === "SECONDARY"
        ? "Secondary section"
        : "Whole school";

  function exportCsv() {
    const head = ["Subject", ...terms.map(termLabel)];
    const rows = [head];
    rows.push(["Overall average", ...terms.map((t) => t.average.toFixed(1) + "%")]);
    rows.push(["Overall pass rate", ...terms.map((t) => t.passRate.toFixed(1) + "%")]);
    for (const r of [...subjectRows].sort((a, b) => a.name.localeCompare(b.name)))
      rows.push([r.name, ...terms.map((t) => {
        const v = r.byTerm.get(t.termId);
        return v ? v.average.toFixed(1) + "%" : "";
      })]);
    toCsv(rows, `results-trends-${scopeName.replace(/\s+/g, "-").toLowerCase()}.csv`);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-3 items-end">
        <div>
          <Label htmlFor="field-trends-class" className="text-xs text-muted-foreground">
            Class
          </Label>
          <Select value={classId} onValueChange={setClassId}>
            <SelectTrigger id="field-trends-class" className="w-48">
              <SelectValue placeholder={isTeacher ? "Select class" : scopeName} />
            </SelectTrigger>
            <SelectContent>
              {!isTeacher && (
                <SelectItem value="">{section ? `All ${section.toLowerCase()} classes` : "Whole school"}</SelectItem>
              )}
              {classes.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                  {c.stream ? " " + c.stream : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {!isTeacher && hasSecondary && (
          <SectionSelect
            id="field-trends-section"
            value={section}
            onChange={(v) => {
              setSection(v);
              setClassId("");
            }}
          />
        )}
        {terms.length > 0 && (
          <Button variant="outline" onClick={exportCsv}>
            <Download className="h-4 w-4 mr-1" />
            CSV
          </Button>
        )}
      </div>

      <p className="text-xs text-muted-foreground max-w-3xl">
        Each term combines Test 1, Test 2, Mid Term and End of Term the same way as report cards. A
        pupil passes with a term average of 50% or more. Class figures follow the pupils currently in
        the class, so earlier terms show how that group of pupils did then.
      </p>

      {isLoading && ready && (
        <div className="text-center text-muted-foreground py-16">Loading trends…</div>
      )}
      {!isLoading && ready && terms.length === 0 && (
        <div className="text-center text-muted-foreground py-16">
          No term results yet. Trends appear once marks are entered for Test 1, Test 2, Mid Term or
          End of Term exams.
        </div>
      )}

      {last && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Card>
              <CardContent className="p-4 text-center">
                <p className="text-xs text-muted-foreground">Average · {termLabel(last)}</p>
                <p className="text-2xl font-bold mt-1">{last.average.toFixed(1)}%</p>
                <p className="text-xs mt-1">
                  <Delta now={last.average} prev={prev?.average} /> {prev && "vs last term"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <p className="text-xs text-muted-foreground">Pass rate · {termLabel(last)}</p>
                <p className="text-2xl font-bold mt-1">{last.passRate.toFixed(1)}%</p>
                <p className="text-xs mt-1">
                  <Delta now={last.passRate} prev={prev?.passRate} /> {prev && "vs last term"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <p className="text-xs text-muted-foreground">Pupils with results</p>
                <p className="text-2xl font-bold mt-1">{last.pupils}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <p className="text-xs text-muted-foreground">Terms compared</p>
                <p className="text-2xl font-bold mt-1">{terms.length}</p>
              </CardContent>
            </Card>
          </div>

          {terms.length < 2 && (
            <p className="rounded-md border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
              Only one term has results so far. Changes will show here once a second term has marks.
            </p>
          )}

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                {scopeName}: average and pass rate by term
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={chartData} margin={{ top: 10, right: 20, bottom: 0, left: -10 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="term" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} tickFormatter={(v) => `${v}%`} />
                  <Tooltip formatter={(v: any, n: any) => [`${Number(v).toFixed(1)}%`, n]} />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="average"
                    name="Average"
                    stroke={GC.B}
                    strokeWidth={2}
                    dot={{ r: 4 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="passRate"
                    name="Pass rate"
                    stroke={GC.A}
                    strokeWidth={2}
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <TrendTable title="Subjects by term" label="Subject" rows={subjectRows} terms={terms} />
          {!classId && classRows.length > 0 && (
            <TrendTable
              title="Classes by term"
              label="Class"
              rows={classRows}
              terms={terms}
              sortByName={false}
            />
          )}
        </>
      )}
    </div>
  );
}

// ─── Tab: Department analysis (secondary) ─────────────────────────────────────
// Results for each department's subjects in secondary classes, term by term, with a
// subject × class × teacher breakdown. Administrators see every department; a Head of
// Department sees their own.
function DepartmentAnalysisTab() {
  const { data: depts = [], isLoading, error } = useQuery({
    queryKey: ["department-analysis"],
    queryFn: () => api.departments.analysis(),
  });
  const [deptId, setDeptId] = useState("");
  const [termId, setTermId] = useState("");
  useEffect(() => {
    if (!deptId && depts.length) setDeptId(depts[0].departmentId);
  }, [depts, deptId]);
  const dept: DepartmentResult | undefined = depts.find((d) => d.departmentId === deptId);
  const terms = dept?.terms ?? [];
  useEffect(() => {
    if (terms.length && !terms.some((t) => t.termId === termId))
      setTermId(terms[terms.length - 1].termId);
  }, [terms, termId]);
  const idx = terms.findIndex((t) => t.termId === termId);
  const term = idx >= 0 ? terms[idx] : undefined;
  const prev = idx > 0 ? terms[idx - 1] : undefined;
  const label = (t: { termName: string; yearName: string }) => `${t.termName} ${t.yearName}`;

  const teacherRows = useMemo(
    () =>
      (term?.subjects ?? []).flatMap((s) =>
        s.classes.map((c) => ({
          subject: s.name,
          subjectId: s.subjectId,
          ...c,
          prevAvg: prev?.subjects
            .find((ps) => ps.subjectId === s.subjectId)
            ?.classes.find((pc) => pc.classId === c.classId)?.average,
        })),
      ),
    [term, prev],
  );

  function exportCsv() {
    if (!dept || !term) return;
    const rows = [["Subject", "Class", "Teacher(s)", "Pupils", "Average %", "Pass rate %"]];
    for (const r of teacherRows)
      rows.push([
        r.subject,
        r.className,
        r.teachers.join("; ") || "Unassigned",
        String(r.pupils),
        r.average.toFixed(1),
        r.passRate.toFixed(1),
      ]);
    toCsv(rows, `department-${dept.name.replace(/\s+/g, "-").toLowerCase()}-${label(term).replace(/\s+/g, "-").toLowerCase()}.csv`);
  }

  if (isLoading) return <div className="text-center text-muted-foreground py-16">Loading…</div>;
  if (error)
    return <div className="text-center text-muted-foreground py-16">{(error as Error).message}</div>;
  if (depts.length === 0)
    return (
      <div className="text-center text-muted-foreground py-16">
        No departments yet. Set them up under Academic → Departments.
      </div>
    );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-3 items-end">
        <div>
          <Label htmlFor="field-dept" className="text-xs text-muted-foreground">
            Department
          </Label>
          <Select value={deptId} onValueChange={(v) => { setDeptId(v); setTermId(""); }}>
            <SelectTrigger id="field-dept" className="w-52">
              <SelectValue placeholder="Department" />
            </SelectTrigger>
            <SelectContent>
              {depts.map((d) => (
                <SelectItem key={d.departmentId} value={d.departmentId}>
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {terms.length > 0 && (
          <div>
            <Label htmlFor="field-dept-term" className="text-xs text-muted-foreground">
              Term
            </Label>
            <Select value={termId} onValueChange={setTermId}>
              <SelectTrigger id="field-dept-term" className="w-44">
                <SelectValue placeholder="Term" />
              </SelectTrigger>
              <SelectContent>
                {terms.map((t) => (
                  <SelectItem key={t.termId} value={t.termId}>
                    {label(t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        {term && (
          <Button variant="outline" onClick={exportCsv}>
            <Download className="h-4 w-4 mr-1" />
            CSV
          </Button>
        )}
      </div>

      <p className="text-xs text-muted-foreground max-w-3xl">
        Covers secondary classes only, using Test 1, Test 2, Mid Term and End of Term combined as on
        report cards. A pupil's department score is the average of their subjects in this
        department; they pass with 50% or more.
      </p>

      {!term ? (
        <div className="text-center text-muted-foreground py-16">
          No results yet for {dept?.name}'s subjects in secondary classes.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Card>
              <CardContent className="p-4 text-center">
                <p className="text-xs text-muted-foreground">Department average</p>
                <p className="text-2xl font-bold mt-1">{term.average.toFixed(1)}%</p>
                <p className="text-xs mt-1">
                  <Delta now={term.average} prev={prev?.average} /> {prev && "vs previous term"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <p className="text-xs text-muted-foreground">Pass rate</p>
                <p className="text-2xl font-bold mt-1">{term.passRate.toFixed(1)}%</p>
                <p className="text-xs mt-1">
                  <Delta now={term.passRate} prev={prev?.passRate} /> {prev && "vs previous term"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <p className="text-xs text-muted-foreground">Pupils with results</p>
                <p className="text-2xl font-bold mt-1">{term.pupils}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <p className="text-xs text-muted-foreground">Subjects</p>
                <p className="text-2xl font-bold mt-1">{term.subjects.length}</p>
              </CardContent>
            </Card>
          </div>

          {terms.length > 1 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  {dept?.name}: average and pass rate by term
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart
                    data={terms.map((t) => ({ term: label(t), average: t.average, passRate: t.passRate }))}
                    margin={{ top: 10, right: 20, bottom: 0, left: -10 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="term" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} tickFormatter={(v) => `${v}%`} />
                    <Tooltip formatter={(v: any, n: any) => [`${Number(v).toFixed(1)}%`, n]} />
                    <Legend />
                    <Line type="monotone" dataKey="average" name="Average" stroke={GC.B} strokeWidth={2} dot={{ r: 4 }} />
                    <Line type="monotone" dataKey="passRate" name="Pass rate" stroke={GC.A} strokeWidth={2} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Subjects · {label(term)}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Subject</TableHead>
                    <TableHead className="text-right">Pupils</TableHead>
                    <TableHead className="text-right">Average</TableHead>
                    <TableHead className="text-right">Pass rate</TableHead>
                    {prev && <TableHead className="text-right">Change</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {term.subjects.map((s) => (
                    <TableRow key={s.subjectId}>
                      <TableCell className="font-medium">{s.name}</TableCell>
                      <TableCell className="text-right">{s.pupils}</TableCell>
                      <TableCell className="text-right font-semibold" style={{ color: GC[gradeFor(s.average).grade] }}>
                        {s.average.toFixed(1)}%
                      </TableCell>
                      <TableCell className="text-right">{s.passRate.toFixed(0)}%</TableCell>
                      {prev && (
                        <TableCell className="text-right text-xs">
                          <Delta
                            now={s.average}
                            prev={prev.subjects.find((p) => p.subjectId === s.subjectId)?.average}
                          />
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Results by teacher · {label(term)}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Subject</TableHead>
                    <TableHead>Class</TableHead>
                    <TableHead>Teacher</TableHead>
                    <TableHead className="text-right">Pupils</TableHead>
                    <TableHead className="text-right">Average</TableHead>
                    <TableHead className="text-right">Pass rate</TableHead>
                    {prev && <TableHead className="text-right">Change</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {teacherRows.map((r) => (
                    <TableRow key={`${r.subjectId}:${r.classId}`}>
                      <TableCell className="font-medium">{r.subject}</TableCell>
                      <TableCell>{r.className}</TableCell>
                      <TableCell className={r.teachers.length ? "" : "text-muted-foreground"}>
                        {r.teachers.length ? r.teachers.join(", ") : "Unassigned"}
                      </TableCell>
                      <TableCell className="text-right">{r.pupils}</TableCell>
                      <TableCell className="text-right font-semibold" style={{ color: GC[gradeFor(r.average).grade] }}>
                        {r.average.toFixed(1)}%
                      </TableCell>
                      <TableCell className="text-right">{r.passRate.toFixed(0)}%</TableCell>
                      {prev && (
                        <TableCell className="text-right text-xs">
                          <Delta now={r.average} prev={r.prevAvg} />
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
          <p className="text-xs text-muted-foreground">
            "Teacher" shows who is assigned to that subject in that class today.
          </p>
        </>
      )}
    </div>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Network, Plus, Pencil, Trash2, Crown, X, Info, BookOpen, Users, School } from "lucide-react";
import {
  api,
  isSecondary,
  type DepartmentDetail,
  type DepartmentInput,
  type DepartmentSummary,
  type SchoolClass,
} from "@/lib/api";
import { useAuth, hasPermission } from "@/lib/auth";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/_authenticated/departments")({
  head: () => ({ meta: [{ title: "Departments" }] }),
  component: DepartmentsPage,
});

const classLabel = (c: { name: string; stream?: string }) =>
  `${c.name}${c.stream ? " " + c.stream : ""}`;

function DepartmentsPage() {
  const { permissions } = useAuth();
  const canManage = hasPermission(permissions, "departments:manage");
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const { data: departments = [], isLoading } = useQuery({
    queryKey: ["departments"],
    queryFn: () => api.departments.list(),
  });
  const { data: mine = [] } = useQuery({
    queryKey: ["departments", "mine"],
    queryFn: () => api.departments.mine(),
  });
  const { data: classes = [] } = useQuery({
    queryKey: ["classes-list"],
    queryFn: () => api.classes.list(),
  });
  const secondaryClasses = classes.filter(isSecondary);
  const headed = new Set(mine.map((d) => d.id));

  return (
    <>
      <PageHeader
        title="Departments"
        description="Group secondary subjects and teachers into departments, choose heads of department and decide who teaches what."
        actions={
          canManage ? (
            <Button onClick={() => setCreating(true)}>
              <Plus className="mr-1 h-4 w-4" /> Add department
            </Button>
          ) : undefined
        }
      />
      <div className="workspace-page space-y-4 p-6">
        <div className="flex items-start gap-2 rounded-lg border bg-muted/30 px-3 py-2.5 text-sm text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Departments and subject teachers apply to <strong>secondary</strong> classes only. In a
            primary class the class teacher teaches every subject.{" "}
            {secondaryClasses.length === 0 && (
              <>
                You don't have any secondary classes yet. Set a class's section on the{" "}
                <Link to="/classes" className="font-medium text-primary hover:underline">
                  Classes
                </Link>{" "}
                page.
              </>
            )}
          </p>
        </div>

        {isLoading ? null : departments.length === 0 ? (
          <EmptyState
            icon={Network}
            message="No departments yet"
            description={
              canManage
                ? "Add departments such as Sciences, Languages or Business, then give each its subjects and teachers."
                : "An administrator hasn't set up any departments yet."
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {departments.map((d) => (
              <DepartmentCard
                key={d.department.id}
                summary={d}
                isHead={headed.has(d.department.id)}
                onOpen={() => setOpenId(d.department.id)}
              />
            ))}
          </div>
        )}
      </div>

      {creating && (
        <Dialog open onOpenChange={() => setCreating(false)}>
          <DialogContent>
            <DepartmentForm onDone={() => setCreating(false)} />
          </DialogContent>
        </Dialog>
      )}
      {openId && (
        <Dialog open onOpenChange={() => setOpenId(null)}>
          <DepartmentDialog
            id={openId}
            canManage={canManage}
            isHead={headed.has(openId)}
            secondaryClasses={secondaryClasses}
            onDeleted={() => setOpenId(null)}
          />
        </Dialog>
      )}
    </>
  );
}

function DepartmentCard({
  summary,
  isHead,
  onOpen,
}: {
  summary: DepartmentSummary;
  isHead: boolean;
  onOpen: () => void;
}) {
  const d = summary.department;
  return (
    <Card className="cursor-pointer transition hover:shadow-md" onClick={onOpen}>
      <CardContent className="space-y-3 p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-base font-bold">{d.name}</p>
            {d.code && <p className="text-xs text-muted-foreground">{d.code}</p>}
          </div>
          {isHead && <Badge>You're head</Badge>}
        </div>
        <p className="flex items-center gap-1.5 text-sm">
          <Crown className="h-3.5 w-3.5 text-amber-500" />
          {d.headName ?? <span className="text-muted-foreground">No head of department</span>}
        </p>
        <div className="flex gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <BookOpen className="h-3.5 w-3.5" /> {summary.subjects} subjects
          </span>
          <span className="flex items-center gap-1">
            <Users className="h-3.5 w-3.5" /> {summary.teachers} teachers
          </span>
          {summary.classes > 0 && (
            <span className="flex items-center gap-1">
              <School className="h-3.5 w-3.5" /> {summary.classes} pathway classes
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function useTeachers(enabled = true) {
  return useQuery({
    queryKey: ["department-teachers"],
    enabled,
    queryFn: () => api.departments.teachers(),
  });
}

function DepartmentForm({
  initial,
  onDone,
}: {
  initial?: DepartmentDetail["department"];
  onDone: () => void;
}) {
  const qc = useQueryClient();
  const { data: teachers = [] } = useTeachers();
  const [f, setF] = useState<DepartmentInput>({
    name: initial?.name ?? "",
    code: initial?.code ?? "",
    description: initial?.description ?? "",
    headStaffId: initial?.headStaffId ?? null,
  });
  const save = useMutation({
    mutationFn: () =>
      initial ? api.departments.update(initial.id, f) : api.departments.create(f),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["departments"] });
      qc.invalidateQueries({ queryKey: ["department"] });
      toast.success(initial ? "Department updated" : "Department added");
      onDone();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <>
      <DialogHeader>
        <DialogTitle>{initial ? "Edit department" : "New department"}</DialogTitle>
      </DialogHeader>
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2">
            <Label htmlFor="dept-name">Name</Label>
            <Input
              id="dept-name"
              placeholder="Sciences"
              value={f.name}
              onChange={(e) => setF({ ...f, name: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="dept-code">Code</Label>
            <Input
              id="dept-code"
              placeholder="SCI"
              value={f.code ?? ""}
              onChange={(e) => setF({ ...f, code: e.target.value })}
            />
          </div>
        </div>
        <div>
          <Label htmlFor="dept-head">Head of department</Label>
          <Select
            value={f.headStaffId ?? "__none"}
            onValueChange={(v) => setF({ ...f, headStaffId: v === "__none" ? null : v })}
          >
            <SelectTrigger id="dept-head">
              <SelectValue placeholder="None" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none">— None —</SelectItem>
              {teachers.map((t) => (
                <SelectItem key={t.staffId} value={t.staffId}>
                  {t.fullName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="mt-1 text-xs text-muted-foreground">
            The head of department can see results for this department's subjects in every class,
            and can assign teachers to its subjects.
          </p>
        </div>
        <div>
          <Label htmlFor="dept-desc">Description</Label>
          <Textarea
            id="dept-desc"
            rows={2}
            value={f.description ?? ""}
            onChange={(e) => setF({ ...f, description: e.target.value })}
          />
        </div>
      </div>
      <DialogFooter>
        <Button onClick={() => save.mutate()} disabled={!f.name.trim() || save.isPending}>
          {save.isPending ? "Saving…" : "Save"}
        </Button>
      </DialogFooter>
    </>
  );
}

function DepartmentDialog({
  id,
  canManage,
  isHead,
  secondaryClasses,
  onDeleted,
}: {
  id: string;
  canManage: boolean;
  isHead: boolean;
  secondaryClasses: SchoolClass[];
  onDeleted: () => void;
}) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const { data: detail } = useQuery({
    queryKey: ["department", id],
    queryFn: () => api.departments.get(id),
  });
  const remove = useMutation({
    mutationFn: () => api.departments.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["departments"] });
      qc.invalidateQueries({ queryKey: ["subjects"] });
      toast.success("Department deleted");
      onDeleted();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!detail)
    return (
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>Loading…</DialogTitle>
        </DialogHeader>
      </DialogContent>
    );
  const d = detail.department;

  return (
    <DialogContent className="max-h-[88vh] max-w-5xl overflow-y-auto">
      <DialogHeader>
        <DialogTitle className="flex flex-wrap items-center justify-between gap-2 pr-6">
          <span className="flex items-center gap-2">
            {d.name}
            {d.code && <Badge variant="outline">{d.code}</Badge>}
          </span>
          {canManage && (
            <span className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (
                    confirm(
                      `Delete ${d.name}? Its subjects, teachers and classes stay; they just won't belong to a department any more.`,
                    )
                  )
                    remove.mutate();
                }}
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5 text-destructive" /> Delete
              </Button>
            </span>
          )}
        </DialogTitle>
      </DialogHeader>
      <p className="-mt-2 flex items-center gap-1.5 text-sm">
        <Crown className="h-3.5 w-3.5 text-amber-500" />
        Head of department: {d.headName ?? <span className="text-muted-foreground">none</span>}
      </p>
      {d.description && <p className="text-sm text-muted-foreground">{d.description}</p>}

      <Tabs defaultValue="teaching">
        <TabsList>
          <TabsTrigger value="teaching">Who teaches what</TabsTrigger>
          <TabsTrigger value="subjects">Subjects ({detail.subjects.length})</TabsTrigger>
          <TabsTrigger value="teachers">Teachers ({detail.members.length})</TabsTrigger>
          <TabsTrigger value="classes">Pathway classes ({detail.classes.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="teaching" className="pt-2">
          <TeachingGrid
            detail={detail}
            secondaryClasses={secondaryClasses}
            canAssign={canManage || isHead}
          />
        </TabsContent>
        <TabsContent value="subjects" className="pt-2">
          <SubjectsTab detail={detail} canManage={canManage} />
        </TabsContent>
        <TabsContent value="teachers" className="pt-2">
          <TeachersTab detail={detail} canManage={canManage} />
        </TabsContent>
        <TabsContent value="classes" className="pt-2">
          {detail.classes.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No secondary classes follow this department's pathway. Set a class's pathway on the{" "}
              <Link to="/classes" className="font-medium text-primary hover:underline">
                Classes
              </Link>{" "}
              page (for example "Grade 11 Sciences").
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {detail.classes.map((c) => (
                <Badge key={c.id} variant="secondary" className="font-normal">
                  {classLabel(c)}
                </Badge>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {editing && (
        <Dialog open onOpenChange={() => setEditing(false)}>
          <DialogContent>
            <DepartmentForm initial={d} onDone={() => setEditing(false)} />
          </DialogContent>
        </Dialog>
      )}
    </DialogContent>
  );
}

function TeachingGrid({
  detail,
  secondaryClasses,
  canAssign,
}: {
  detail: DepartmentDetail;
  secondaryClasses: SchoolClass[];
  canAssign: boolean;
}) {
  const qc = useQueryClient();
  const { data: teachers = [] } = useTeachers(canAssign);
  const memberIds = new Set(detail.members.map((m) => m.staffId));
  // Department teachers first, then everyone else.
  const ordered = useMemo(
    () =>
      [...teachers].sort(
        (a, b) =>
          Number(memberIds.has(b.staffId)) - Number(memberIds.has(a.staffId)) ||
          a.fullName.localeCompare(b.fullName),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [teachers, detail.members],
  );
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["department", detail.department.id] });
    qc.invalidateQueries({ queryKey: ["teaching-assignments"] });
  };
  const assign = useMutation({
    mutationFn: (v: { teacherId: string; subjectId: string; classIds: string[] }) =>
      api.teachingAssignments.assign(v),
    onSuccess: (created) => {
      invalidate();
      toast.success(created.length ? "Teacher assigned" : "Already assigned");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const unassign = useMutation({
    mutationFn: (assignmentId: string) => api.teachingAssignments.remove(assignmentId),
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(e.message),
  });

  if (detail.subjects.length === 0)
    return (
      <p className="text-sm text-muted-foreground">
        Add subjects to this department first (Subjects tab).
      </p>
    );
  if (secondaryClasses.length === 0)
    return (
      <p className="text-sm text-muted-foreground">
        There are no secondary classes to assign teachers to. Set a class's section on the{" "}
        <Link to="/classes" className="font-medium text-primary hover:underline">
          Classes
        </Link>{" "}
        page.
      </p>
    );

  return (
    <div className="space-y-3">
      {canAssign && (
        <BulkAssign
          subjects={detail.subjects}
          classes={secondaryClasses}
          teachers={ordered}
          memberIds={memberIds}
          pending={assign.isPending}
          onAssign={(v) => assign.mutate(v)}
        />
      )}
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40">
              <TableHead className="sticky left-0 bg-muted/40">Subject</TableHead>
              {secondaryClasses.map((c) => (
                <TableHead key={c.id} className="whitespace-nowrap text-center">
                  {classLabel(c)}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {detail.subjects.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="sticky left-0 bg-card font-medium">{s.name}</TableCell>
                {secondaryClasses.map((c) => {
                  const here = detail.assignments.filter(
                    (a) => a.subjectId === s.id && a.classId === c.id,
                  );
                  return (
                    <TableCell key={c.id} className="min-w-[150px] align-top">
                      <div className="flex flex-col items-center gap-1">
                        {here.map((a) => (
                          <span
                            key={a.id}
                            className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-xs"
                          >
                            {a.teacherName}
                            {canAssign && (
                              <button
                                type="button"
                                aria-label={`Remove ${a.teacherName} from ${s.name} in ${a.className}`}
                                className="text-muted-foreground hover:text-destructive"
                                onClick={() => unassign.mutate(a.id)}
                              >
                                <X className="h-3 w-3" />
                              </button>
                            )}
                          </span>
                        ))}
                        {canAssign ? (
                          <Select
                            value=""
                            onValueChange={(teacherId) =>
                              assign.mutate({ teacherId, subjectId: s.id, classIds: [c.id] })
                            }
                          >
                            <SelectTrigger
                              className="h-7 w-[130px] text-xs"
                              aria-label={`Assign a teacher to ${s.name} in ${classLabel(c)}`}
                            >
                              <SelectValue placeholder={here.length ? "+ Add" : "Assign…"} />
                            </SelectTrigger>
                            <SelectContent>
                              {ordered.map((t) => (
                                <SelectItem key={t.staffId} value={t.staffId}>
                                  {t.fullName}
                                  {memberIds.has(t.staffId) ? "" : " (other dept.)"}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          here.length === 0 && <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </div>
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground">
        An assigned teacher can enter marks for that subject in that class and see the class's
        pupils, attendance and results. The class teacher keeps the class-teacher remark.
      </p>
    </div>
  );
}

/** One teacher, one subject, several classes at once (e.g. Maths in 10A, 10B and 10C). */
function BulkAssign({
  subjects,
  classes,
  teachers,
  memberIds,
  pending,
  onAssign,
}: {
  subjects: DepartmentDetail["subjects"];
  classes: SchoolClass[];
  teachers: { staffId: string; fullName: string }[];
  memberIds: Set<string>;
  pending: boolean;
  onAssign: (v: { teacherId: string; subjectId: string; classIds: string[] }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [teacherId, setTeacherId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [classIds, setClassIds] = useState<string[]>([]);
  if (!open)
    return (
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Plus className="mr-1 h-3.5 w-3.5" /> Assign a teacher to several classes
      </Button>
    );
  const toggle = (id: string) =>
    setClassIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  return (
    <div className="space-y-3 rounded-lg border p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label>Teacher</Label>
          <Select value={teacherId} onValueChange={setTeacherId}>
            <SelectTrigger>
              <SelectValue placeholder="Choose teacher" />
            </SelectTrigger>
            <SelectContent>
              {teachers.map((t) => (
                <SelectItem key={t.staffId} value={t.staffId}>
                  {t.fullName}
                  {memberIds.has(t.staffId) ? "" : " (other dept.)"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Subject</Label>
          <Select value={subjectId} onValueChange={setSubjectId}>
            <SelectTrigger>
              <SelectValue placeholder="Choose subject" />
            </SelectTrigger>
            <SelectContent>
              {subjects.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div>
        <div className="mb-1 flex items-center justify-between">
          <Label>Classes</Label>
          <button
            type="button"
            className="text-xs font-medium text-primary hover:underline"
            onClick={() =>
              setClassIds(classIds.length === classes.length ? [] : classes.map((c) => c.id))
            }
          >
            {classIds.length === classes.length ? "Clear" : "Select all"}
          </button>
        </div>
        <div className="flex flex-wrap gap-3">
          {classes.map((c) => (
            <label key={c.id} className="flex items-center gap-1.5 text-sm">
              <Checkbox checked={classIds.includes(c.id)} onCheckedChange={() => toggle(c.id)} />
              {classLabel(c)}
            </label>
          ))}
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Cancel
        </Button>
        <Button
          size="sm"
          disabled={!teacherId || !subjectId || classIds.length === 0 || pending}
          onClick={() => {
            onAssign({ teacherId, subjectId, classIds });
            setClassIds([]);
          }}
        >
          Assign to {classIds.length || ""} class{classIds.length === 1 ? "" : "es"}
        </Button>
      </div>
    </div>
  );
}

function SubjectsTab({ detail, canManage }: { detail: DepartmentDetail; canManage: boolean }) {
  const qc = useQueryClient();
  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects"],
    queryFn: () => api.subjects.list(),
  });
  const [picked, setPicked] = useState<string[]>(detail.subjects.map((s) => s.id));
  useEffect(() => setPicked(detail.subjects.map((s) => s.id)), [detail.subjects]);
  const save = useMutation({
    mutationFn: () => api.departments.setSubjects(detail.department.id, picked),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["department", detail.department.id] });
      qc.invalidateQueries({ queryKey: ["departments"] });
      qc.invalidateQueries({ queryKey: ["subjects"] });
      toast.success("Subjects saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  if (!canManage)
    return detail.subjects.length === 0 ? (
      <p className="text-sm text-muted-foreground">No subjects in this department yet.</p>
    ) : (
      <div className="flex flex-wrap gap-2">
        {detail.subjects.map((s) => (
          <Badge key={s.id} variant="secondary" className="font-normal">
            {s.name}
          </Badge>
        ))}
      </div>
    );
  const dirty =
    [...picked].sort().join() !== detail.subjects.map((s) => s.id).sort().join();
  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
        {[...subjects]
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((s) => {
            const elsewhere =
              s.department && s.department.id !== detail.department.id ? s.department.name : null;
            return (
              <label key={s.id} className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
                <Checkbox
                  checked={picked.includes(s.id)}
                  onCheckedChange={(v) =>
                    setPicked((cur) => (v ? [...cur, s.id] : cur.filter((x) => x !== s.id)))
                  }
                />
                <span className="flex-1">{s.name}</span>
                {elsewhere && (
                  <span className="text-[11px] text-muted-foreground" title="Ticking moves it here">
                    in {elsewhere}
                  </span>
                )}
              </label>
            );
          })}
      </div>
      <div className="flex justify-end">
        <Button size="sm" disabled={!dirty || save.isPending} onClick={() => save.mutate()}>
          {save.isPending ? "Saving…" : "Save subjects"}
        </Button>
      </div>
    </div>
  );
}

function TeachersTab({ detail, canManage }: { detail: DepartmentDetail; canManage: boolean }) {
  const qc = useQueryClient();
  const { data: teachers = [] } = useTeachers(canManage);
  const initial = () =>
    Object.fromEntries(detail.members.map((m) => [m.staffId, m.primary])) as Record<string, boolean>;
  const [picked, setPicked] = useState<Record<string, boolean>>(initial);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setPicked(initial()), [detail.members]);
  const save = useMutation({
    mutationFn: () =>
      api.departments.setMembers(
        detail.department.id,
        Object.entries(picked).map(([staffId, primary]) => ({ staffId, primary })),
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["department"] });
      qc.invalidateQueries({ queryKey: ["departments"] });
      toast.success("Teachers saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!canManage)
    return detail.members.length === 0 ? (
      <p className="text-sm text-muted-foreground">No teachers in this department yet.</p>
    ) : (
      <ul className="space-y-1 text-sm">
        {detail.members.map((m) => (
          <li key={m.staffId}>
            {m.fullName}
            {m.primary && (
              <Badge variant="outline" className="ml-2 font-normal">
                Main department
              </Badge>
            )}
          </li>
        ))}
      </ul>
    );

  const dirty = JSON.stringify(Object.entries(picked).sort()) !== JSON.stringify(Object.entries(initial()).sort());
  return (
    <div className="space-y-3">
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40">
              <TableHead className="w-10" />
              <TableHead>Teacher</TableHead>
              <TableHead className="text-right">Main department</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {teachers.map((t) => {
              const inDept = t.staffId in picked;
              return (
                <TableRow key={t.staffId}>
                  <TableCell>
                    <Checkbox
                      checked={inDept}
                      aria-label={`${t.fullName} is in this department`}
                      onCheckedChange={(v) =>
                        setPicked((cur) => {
                          const next = { ...cur };
                          if (v) next[t.staffId] = false;
                          else delete next[t.staffId];
                          return next;
                        })
                      }
                    />
                  </TableCell>
                  <TableCell className={inDept ? "font-medium" : "text-muted-foreground"}>
                    {t.fullName}
                  </TableCell>
                  <TableCell className="text-right">
                    <Switch
                      checked={!!picked[t.staffId]}
                      disabled={!inDept}
                      aria-label={`This is ${t.fullName}'s main department`}
                      onCheckedChange={(v) => setPicked((cur) => ({ ...cur, [t.staffId]: v }))}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground">
        A teacher can belong to several departments. Marking this as their main department removes
        that mark from any other department.
      </p>
      <div className="flex justify-end">
        <Button size="sm" disabled={!dirty || save.isPending} onClick={() => save.mutate()}>
          {save.isPending ? "Saving…" : "Save teachers"}
        </Button>
      </div>
    </div>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Award,
  CalendarCheck,
  Clock,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  Trophy,
  UserMinus,
  UserPlus,
  Users,
} from "lucide-react";
import {
  api,
  type AchievementInput,
  type AchievementLevel,
  type Activity,
  type ActivityAchievement,
  type ActivityCategory,
  type ActivityEnrollment,
  type ActivityInput,
  type PupilBrief,
} from "@/lib/api";
import { useAuth, hasPermission } from "@/lib/auth";
import { money } from "@/lib/format";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/_authenticated/activities")({
  head: () => ({ meta: [{ title: "Activities & clubs" }] }),
  component: ActivitiesPage,
});

// ── shared labels ───────────────────────────────────────────────────
export const CATEGORY_LABEL: Record<ActivityCategory, string> = {
  SPORT: "Sport",
  CLUB: "Club",
  ARTS: "Arts & music",
  ACADEMIC: "Academic",
  FACILITY: "Facility",
  OTHER: "Other",
};
const CATEGORIES = Object.keys(CATEGORY_LABEL) as ActivityCategory[];
export const LEVEL_LABEL: Record<AchievementLevel, string> = {
  SCHOOL: "School",
  ZONE: "Zone",
  DISTRICT: "District",
  PROVINCIAL: "Provincial",
  NATIONAL: "National",
  INTERNATIONAL: "International",
};
const LEVELS = Object.keys(LEVEL_LABEL) as AchievementLevel[];
const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
const ROLES = ["Member", "Captain", "Vice captain", "Chairperson", "Secretary", "Treasurer"];
const today = () => new Date().toISOString().slice(0, 10);
const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString() : "—");
const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong");

function ActivitiesPage() {
  const { permissions } = useAuth();
  const canAdmin = hasPermission(permissions, "activities:manage");
  const [editing, setEditing] = useState<Activity | null | undefined>(undefined); // undefined = closed
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <>
      <PageHeader
        title="Activities & clubs"
        description="Sports, clubs and facilities pupils take part in: who's enrolled, registers and achievements."
        actions={
          canAdmin ? (
            <Button onClick={() => setEditing(null)}>
              <Plus className="mr-1 h-4 w-4" /> New activity
            </Button>
          ) : undefined
        }
      />
      <div className="workspace-page space-y-6 p-6">
        <Tabs defaultValue="activities">
          <TabsList>
            <TabsTrigger value="activities">Activities</TabsTrigger>
            <TabsTrigger value="achievements">Achievements</TabsTrigger>
          </TabsList>
          <TabsContent value="activities">
            <Catalogue onOpen={setOpenId} onEdit={(a) => setEditing(a)} canAdmin={canAdmin} />
          </TabsContent>
          <TabsContent value="achievements">
            <AllAchievements canAdmin={canAdmin} />
          </TabsContent>
        </Tabs>
      </div>
      {editing !== undefined && (
        <ActivityFormDialog activity={editing} onClose={() => setEditing(undefined)} />
      )}
      {openId && (
        <ActivityDetailDialog
          id={openId}
          onClose={() => setOpenId(null)}
          onEdit={canAdmin ? (a) => setEditing(a) : undefined}
        />
      )}
    </>
  );
}

// ── catalogue ───────────────────────────────────────────────────────
function Catalogue({
  onOpen,
  onEdit,
  canAdmin,
}: {
  onOpen: (id: string) => void;
  onEdit: (a: Activity) => void;
  canAdmin: boolean;
}) {
  const { data = [], isLoading } = useQuery({
    queryKey: ["activities"],
    queryFn: () => api.activities.list(),
  });
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("ALL");
  const [showInactive, setShowInactive] = useState(false);

  const shown = data.filter(
    (a) =>
      (showInactive || a.active) &&
      (cat === "ALL" || a.category === cat) &&
      (!q ||
        `${a.name} ${a.teacherName ?? ""} ${a.venue ?? ""}`.toLowerCase().includes(q.toLowerCase())),
  );

  return (
    <div className="mt-4 space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-8"
            placeholder="Search activities, teachers, venues"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <Select value={cat} onValueChange={setCat}>
          <SelectTrigger className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All categories</SelectItem>
            {CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>
                {CATEGORY_LABEL[c]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <Switch checked={showInactive} onCheckedChange={setShowInactive} /> Show inactive
        </label>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Loading…</p>
      ) : shown.length === 0 ? (
        <EmptyState
          icon={Trophy}
          message={data.length === 0 ? "No activities yet." : "No activities match your filters."}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((a) => (
            <Card
              key={a.id}
              role="button"
              tabIndex={0}
              onClick={() => onOpen(a.id)}
              onKeyDown={(e) => e.key === "Enter" && onOpen(a.id)}
              className={`cursor-pointer transition hover:shadow-md ${a.active ? "" : "opacity-60"}`}
            >
              <CardContent className="space-y-3 pt-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-base font-bold">{a.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {a.teacherName ? `In charge: ${a.teacherName}` : "No teacher assigned"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Badge variant="outline">{CATEGORY_LABEL[a.category]}</Badge>
                    {canAdmin && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        aria-label={`Edit ${a.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onEdit(a);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
                <div className="space-y-1 text-sm text-muted-foreground">
                  {a.schedule && (
                    <p className="flex items-center gap-2">
                      <Clock className="h-3.5 w-3.5" /> {a.schedule}
                    </p>
                  )}
                  {a.venue && (
                    <p className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5" /> {a.venue}
                    </p>
                  )}
                  <p className="flex items-center gap-2">
                    <Users className="h-3.5 w-3.5" /> {a.enrolledCount}
                    {a.capacity ? ` / ${a.capacity}` : ""} enrolled
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {!a.active && <Badge variant="secondary">Inactive</Badge>}
                  {a.fee ? <Badge variant="secondary">{money(a.fee)} / term</Badge> : null}
                  {a.classes.length > 0 && (
                    <Badge variant="secondary">
                      {a.classes.length <= 3
                        ? a.classes.map((c) => c.name).join(", ")
                        : `${a.classes.length} classes`}
                    </Badge>
                  )}
                  {a.canManage && !canAdmin && <Badge>You're in charge</Badge>}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ── create / edit ───────────────────────────────────────────────────
function ActivityFormDialog({ activity, onClose }: { activity: Activity | null; onClose: () => void }) {
  const qc = useQueryClient();
  const { data: teachers = [] } = useQuery({
    queryKey: ["staff-teachers"],
    queryFn: () => api.staff.teachers(),
  });
  const { data: classes = [] } = useQuery({ queryKey: ["classes"], queryFn: () => api.classes.list() });
  const [form, setForm] = useState<ActivityInput>(() => ({
    name: activity?.name ?? "",
    category: activity?.category ?? "CLUB",
    description: activity?.description ?? "",
    teacherId: activity?.teacherId ?? null,
    meetingDays: activity?.meetingDays ?? [],
    startTime: activity?.startTime?.slice(0, 5) ?? "",
    endTime: activity?.endTime?.slice(0, 5) ?? "",
    venue: activity?.venue ?? "",
    capacity: activity?.capacity ?? null,
    fee: activity?.fee ?? null,
    active: activity?.active ?? true,
    classIds: activity?.classes.map((c) => c.id) ?? [],
  }));
  const set = <K extends keyof ActivityInput>(k: K, v: ActivityInput[K]) =>
    setForm((f) => ({ ...f, [k]: v }));
  const toggle = (k: "meetingDays" | "classIds", v: string) =>
    setForm((f) => {
      const cur = f[k] ?? [];
      return { ...f, [k]: cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v] };
    });

  const save = useMutation({
    mutationFn: () => {
      const body: ActivityInput = {
        ...form,
        startTime: form.startTime || null,
        endTime: form.endTime || null,
      };
      return activity ? api.activities.update(activity.id, body) : api.activities.create(body);
    },
    onSuccess: () => {
      toast.success(activity ? "Activity updated" : "Activity created");
      qc.invalidateQueries({ queryKey: ["activities"] });
      qc.invalidateQueries({ queryKey: ["activity"] });
      onClose();
    },
    onError: (e) => toast.error(errMsg(e)),
  });
  const remove = useMutation({
    mutationFn: () => api.activities.delete(activity!.id),
    onSuccess: () => {
      toast.success("Activity deleted");
      qc.invalidateQueries({ queryKey: ["activities"] });
      onClose();
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{activity ? `Edit ${activity.name}` : "New activity"}</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="a-name">Name</Label>
            <Input
              id="a-name"
              required
              placeholder="e.g. Football team, Chess club, Choir, Computer lab"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Category</Label>
            <Select value={form.category} onValueChange={(v) => set("category", v as ActivityCategory)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {CATEGORY_LABEL[c]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Teacher in charge</Label>
            <Select
              value={form.teacherId ?? "none"}
              onValueChange={(v) => set("teacherId", v === "none" ? null : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Choose a teacher" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No teacher yet</SelectItem>
                {teachers.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.fullName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Meeting days</Label>
            <div className="flex flex-wrap gap-2">
              {DAYS.map((d) => {
                const on = form.meetingDays?.includes(d);
                return (
                  <Button
                    key={d}
                    type="button"
                    size="sm"
                    variant={on ? "default" : "outline"}
                    aria-pressed={on}
                    onClick={() => toggle("meetingDays", d)}
                  >
                    {d.charAt(0) + d.slice(1).toLowerCase()}
                  </Button>
                );
              })}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="a-start">Starts</Label>
            <Input
              id="a-start"
              type="time"
              value={form.startTime ?? ""}
              onChange={(e) => set("startTime", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="a-end">Ends</Label>
            <Input
              id="a-end"
              type="time"
              value={form.endTime ?? ""}
              onChange={(e) => set("endTime", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="a-venue">Venue</Label>
            <Input
              id="a-venue"
              placeholder="e.g. Main field, Music room"
              value={form.venue ?? ""}
              onChange={(e) => set("venue", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="a-cap">Capacity</Label>
            <Input
              id="a-cap"
              type="number"
              min={1}
              placeholder="No limit"
              value={form.capacity ?? ""}
              onChange={(e) => set("capacity", e.target.value ? Number(e.target.value) : null)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="a-fee">Fee per term (optional)</Label>
            <Input
              id="a-fee"
              type="number"
              min={0}
              step="0.01"
              placeholder="Free"
              value={form.fee ?? ""}
              onChange={(e) => set("fee", e.target.value ? Number(e.target.value) : null)}
            />
            <p className="text-xs text-muted-foreground">
              Charged to the pupil's fees account once per term when they join.
            </p>
          </div>
          <div className="flex items-center gap-3 pt-6">
            <Switch
              id="a-active"
              checked={form.active ?? true}
              onCheckedChange={(v) => set("active", v)}
            />
            <Label htmlFor="a-active">Active (accepting pupils)</Label>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label>Open to</Label>
              {classes.length > 0 && (
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => set("classIds", classes.map((c) => c.id))}
                  >
                    Select all
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => set("classIds", [])}>
                    Clear
                  </Button>
                </div>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {form.classIds?.length
                ? `Only pupils in the ${form.classIds.length} ticked class${form.classIds.length === 1 ? "" : "es"} can join.`
                : "Open to every class. Tick classes to limit who can join."}{" "}
              These are the classes set up on the{" "}
              <Link to="/classes" className="text-primary hover:underline">
                Classes
              </Link>{" "}
              page.
            </p>
            {classes.length === 0 ? (
              <p className="rounded-md border p-3 text-sm text-muted-foreground">
                No classes have been created yet.
              </p>
            ) : (
              <div className="max-h-56 space-y-1 overflow-y-auto rounded-md border p-3">
                {/* Grouped by grade, so a whole grade's streams can be ticked at once. */}
                {[...new Map(
                  [...classes]
                    .sort((a, b) => a.levelOrder - b.levelOrder || a.name.localeCompare(b.name))
                    .map((c) => [c.name, classes.filter((x) => x.name === c.name)]),
                ).entries()].map(([grade, streams]) => {
                  const ids = streams.map((s) => s.id);
                  const picked = ids.filter((id) => form.classIds?.includes(id)).length;
                  return (
                    <div key={grade} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-1">
                      <label className="flex min-w-32 items-center gap-2 text-sm font-medium">
                        <Checkbox
                          checked={picked === ids.length ? true : picked > 0 ? "indeterminate" : false}
                          onCheckedChange={(v) =>
                            setForm((f) => {
                              const rest = (f.classIds ?? []).filter((id) => !ids.includes(id));
                              return { ...f, classIds: v ? [...rest, ...ids] : rest };
                            })
                          }
                        />
                        {grade}
                      </label>
                      {streams.length > 1 &&
                        streams.map((s) => (
                          <label key={s.id} className="flex items-center gap-1.5 text-sm text-muted-foreground">
                            <Checkbox
                              checked={form.classIds?.includes(s.id)}
                              onCheckedChange={() => toggle("classIds", s.id)}
                            />
                            {s.stream || "—"}
                          </label>
                        ))}
                      {streams.length === 1 && streams[0].stream && (
                        <span className="text-xs text-muted-foreground">{streams[0].stream}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="a-desc">Description</Label>
            <Textarea
              id="a-desc"
              rows={3}
              value={form.description ?? ""}
              onChange={(e) => set("description", e.target.value)}
            />
          </div>
          <DialogFooter className="sm:col-span-2">
            {activity && (
              <Button
                type="button"
                variant="ghost"
                className="mr-auto text-destructive"
                disabled={remove.isPending}
                onClick={() => {
                  if (confirm(`Delete ${activity.name}? This can't be undone.`)) remove.mutate();
                }}
              >
                <Trash2 className="mr-1 h-4 w-4" /> Delete
              </Button>
            )}
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ── one activity: roster / register / achievements ──────────────────
function ActivityDetailDialog({
  id,
  onClose,
  onEdit,
}: {
  id: string;
  onClose: () => void;
  onEdit?: (a: Activity) => void;
}) {
  const { data: a, isLoading } = useQuery({
    queryKey: ["activity", id],
    queryFn: () => api.activities.get(id),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-4xl">
        {isLoading || !a ? (
          <p className="p-6 text-muted-foreground">Loading…</p>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="flex flex-wrap items-center gap-2">
                {a.name}
                <Badge variant="outline">{CATEGORY_LABEL[a.category]}</Badge>
                {!a.active && <Badge variant="secondary">Inactive</Badge>}
              </DialogTitle>
              <p className="text-sm text-muted-foreground">
                {[
                  a.teacherName ? `In charge: ${a.teacherName}` : "No teacher assigned",
                  a.schedule,
                  a.venue,
                  `${a.enrolledCount}${a.capacity ? ` / ${a.capacity}` : ""} enrolled`,
                  a.fee ? `${money(a.fee)} per term` : "Free",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {a.description && <p className="text-sm">{a.description}</p>}
            </DialogHeader>
            <Tabs defaultValue="roster">
              <div className="flex items-center justify-between gap-2">
                <TabsList>
                  <TabsTrigger value="roster">Roster</TabsTrigger>
                  <TabsTrigger value="register">Register</TabsTrigger>
                  <TabsTrigger value="achievements">Achievements</TabsTrigger>
                </TabsList>
                {onEdit && (
                  <Button size="sm" variant="outline" onClick={() => onEdit(a)}>
                    <Pencil className="mr-1 h-3.5 w-3.5" /> Edit details
                  </Button>
                )}
              </div>
              <TabsContent value="roster">
                <Roster activity={a} enrollments={a.enrollments} />
              </TabsContent>
              <TabsContent value="register">
                <Register activity={a} />
              </TabsContent>
              <TabsContent value="achievements">
                <ActivityAchievements activity={a} enrollments={a.enrollments} />
              </TabsContent>
            </Tabs>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Roster({ activity, enrollments }: { activity: Activity; enrollments: ActivityEnrollment[] }) {
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["activity", activity.id] });
    qc.invalidateQueries({ queryKey: ["activities"] });
    qc.invalidateQueries({ queryKey: ["pupil-activities"] });
  };
  const role = useMutation({
    mutationFn: ({ id, role }: { id: string; role: string }) =>
      api.activities.updateEnrollment(id, { role }),
    onSuccess: () => {
      toast.success("Role updated");
      refresh();
    },
    onError: (e) => toast.error(errMsg(e)),
  });
  const withdraw = useMutation({
    mutationFn: (id: string) => api.activities.withdraw(id, {}),
    onSuccess: (r) => {
      toast.success(
        r.invoiceRemoved
          ? `${r.pupil.fullName} withdrawn. The unpaid activity fee was removed.`
          : `${r.pupil.fullName} withdrawn.`,
      );
      refresh();
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const active = enrollments.filter((e) => e.status === "ACTIVE");
  const past = enrollments.filter((e) => e.status !== "ACTIVE");
  const full = activity.capacity != null && active.length >= activity.capacity;

  return (
    <div className="mt-3 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {active.length} active member{active.length === 1 ? "" : "s"}
          {full && " · full"}
        </p>
        <div className="flex items-center gap-3">
          {past.length > 0 && (
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <Switch checked={showPast} onCheckedChange={setShowPast} /> Show past members
            </label>
          )}
          {activity.canManage && (
            <Button size="sm" onClick={() => setAdding(true)} disabled={!activity.active || full}>
              <UserPlus className="mr-1 h-4 w-4" /> Enrol pupils
            </Button>
          )}
        </div>
      </div>
      {active.length === 0 && !showPast ? (
        <EmptyState icon={Users} message="No pupils enrolled yet." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Pupil</TableHead>
              <TableHead>Class</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead>Fee</TableHead>
              <TableHead className="text-right" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...active, ...(showPast ? past : [])].map((e) => (
              <TableRow key={e.id} className={e.status === "ACTIVE" ? "" : "opacity-60"}>
                <TableCell className="font-medium">
                  <Link
                    to="/pupils/$pupilId"
                    params={{ pupilId: e.pupil.id }}
                    className="hover:underline"
                  >
                    {e.pupil.fullName}
                  </Link>
                  {e.status !== "ACTIVE" && (
                    <span className="ml-2 text-xs text-muted-foreground">left {fmtDate(e.endDate)}</span>
                  )}
                </TableCell>
                <TableCell>{e.pupil.className ?? "—"}</TableCell>
                <TableCell>
                  {activity.canManage && e.status === "ACTIVE" ? (
                    <Select value={e.role} onValueChange={(v) => role.mutate({ id: e.id, role: v })}>
                      <SelectTrigger className="h-8 w-36">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[...new Set([...ROLES, e.role])].map((r) => (
                          <SelectItem key={r} value={r}>
                            {r}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    e.role
                  )}
                </TableCell>
                <TableCell>{fmtDate(e.startDate)}</TableCell>
                <TableCell>
                  {e.invoice ? (
                    <span className="text-xs">
                      {e.invoice.invoiceNo} ·{" "}
                      <Badge variant={e.invoice.status === "PAID" ? "default" : "secondary"}>
                        {e.invoice.status.toLowerCase()}
                      </Badge>
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  {activity.canManage && e.status === "ACTIVE" && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive"
                      disabled={withdraw.isPending}
                      onClick={() => {
                        const note =
                          e.invoice && e.invoice.paid === 0
                            ? " Their unpaid activity fee will be removed."
                            : e.invoice
                              ? " Their partly or fully paid activity fee stays on their account."
                              : "";
                        if (confirm(`Withdraw ${e.pupil.fullName} from ${activity.name}?${note}`))
                          withdraw.mutate(e.id);
                      }}
                    >
                      <UserMinus className="mr-1 h-4 w-4" /> Withdraw
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {adding && <EnrolDialog activity={activity} onClose={() => setAdding(false)} onDone={refresh} />}
    </div>
  );
}

function EnrolDialog({
  activity,
  onClose,
  onDone,
}: {
  activity: Activity;
  onClose: () => void;
  onDone: () => void;
}) {
  const { data: pupils = [], isLoading } = useQuery({
    queryKey: ["activity-eligible", activity.id],
    queryFn: () => api.activities.eligiblePupils(activity.id),
  });
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [role, setRole] = useState("Member");
  const [startDate, setStartDate] = useState(today());
  const [bill, setBill] = useState(true);
  const spaces = activity.capacity != null ? activity.capacity - activity.enrolledCount : null;

  const [classFilter, setClassFilter] = useState("ALL");
  // Classes that have at least one eligible pupil, in grade order of first appearance.
  const classOptions = useMemo(() => {
    const m = new Map<string, string>();
    pupils.forEach((p) => m.set(p.classId ?? "NONE", p.className ?? "No class"));
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1], undefined, { numeric: true }));
  }, [pupils]);
  const shown = pupils.filter(
    (p) =>
      (classFilter === "ALL" || (p.classId ?? "NONE") === classFilter) &&
      (!q || `${p.fullName} ${p.admissionNo ?? ""} ${p.className ?? ""}`.toLowerCase().includes(q.toLowerCase())),
  );
  const allShownPicked = shown.length > 0 && shown.every((p) => picked.includes(p.id));
  const enrol = useMutation({
    mutationFn: () =>
      api.activities.enroll(activity.id, { pupilIds: picked, role, startDate, bill }),
    onSuccess: (r) => {
      if (r.enrolled.length) {
        toast.success(
          `${r.enrolled.length} pupil${r.enrolled.length === 1 ? "" : "s"} enrolled` +
            (Number(r.amountBilled) > 0 ? ` · ${money(r.amountBilled)} invoiced` : ""),
        );
      }
      r.skipped.forEach((s) => toast.warning(`${s.name}: ${s.reason}`));
      onDone();
      onClose();
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Enrol pupils in {activity.name}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          {spaces != null && (
            <p className="text-sm text-muted-foreground">
              {spaces} place{spaces === 1 ? "" : "s"} left.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Select value={classFilter} onValueChange={setClassFilter}>
              <SelectTrigger className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All classes</SelectItem>
                {classOptions.map(([id, name]) => (
                  <SelectItem key={id} value={id}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              className="min-w-40 flex-1"
              placeholder="Search by name or admission no."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          {shown.length > 0 && (
            <div className="flex items-center justify-between text-sm">
              <label className="flex items-center gap-2 font-medium">
                <Checkbox
                  checked={allShownPicked}
                  onCheckedChange={(v) =>
                    setPicked((cur) => {
                      const ids = shown.map((p) => p.id);
                      return v ? [...new Set([...cur, ...ids])] : cur.filter((id) => !ids.includes(id));
                    })
                  }
                />
                {classFilter === "ALL" ? "Select all listed" : "Select the whole class"} ({shown.length})
              </label>
              <span className="text-muted-foreground">{picked.length} selected</span>
            </div>
          )}
          <div className="max-h-64 space-y-1 overflow-y-auto rounded-md border p-2">
            {isLoading ? (
              <p className="p-2 text-sm text-muted-foreground">Loading…</p>
            ) : shown.length === 0 ? (
              <p className="p-2 text-sm text-muted-foreground">No eligible pupils.</p>
            ) : (
              shown.map((p) => (
                <label key={p.id} className="flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted">
                  <Checkbox
                    checked={picked.includes(p.id)}
                    onCheckedChange={(v) =>
                      setPicked((cur) => (v ? [...cur, p.id] : cur.filter((x) => x !== p.id)))
                    }
                  />
                  <span className="flex-1">{p.fullName}</span>
                  <span className="text-xs text-muted-foreground">{p.className ?? "No class"}</span>
                </label>
              ))
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Select value={role} onValueChange={setRole}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => (
                    <SelectItem key={r} value={r}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="enrol-start">Joining date</Label>
              <Input id="enrol-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
          </div>
          {activity.fee ? (
            <label className="flex items-start gap-2 text-sm">
              <Checkbox checked={bill} onCheckedChange={(v) => setBill(!!v)} className="mt-0.5" />
              <span>
                Charge the {money(activity.fee)} term fee to each pupil's fees account
                <span className="block text-xs text-muted-foreground">
                  A pupil is charged at most once per term, even if they leave and re-join.
                </span>
              </span>
            </label>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={picked.length === 0 || enrol.isPending} onClick={() => enrol.mutate()}>
            {enrol.isPending ? "Enrolling…" : `Enrol ${picked.length || ""}`.trim()}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type Mark = "PRESENT" | "ABSENT" | "EXCUSED";

function Register({ activity }: { activity: Activity }) {
  const qc = useQueryClient();
  const [date, setDate] = useState(today());
  const { data: reg, isLoading } = useQuery({
    queryKey: ["activity-register", activity.id, date],
    queryFn: () => api.activities.register(activity.id, date),
    enabled: !!date,
  });
  const { data: sessions = [] } = useQuery({
    queryKey: ["activity-sessions", activity.id],
    queryFn: () => api.activities.sessions(activity.id),
  });
  const [marks, setMarks] = useState<Record<string, Mark>>({});
  const [notes, setNotes] = useState("");
  useEffect(() => {
    if (!reg) return;
    const m: Record<string, Mark> = {};
    reg.rows.forEach((r) => {
      if (r.status) m[r.id] = r.status;
    });
    setMarks(m);
    setNotes(reg.notes ?? "");
  }, [reg]);

  const save = useMutation({
    mutationFn: () =>
      api.activities.saveRegister(activity.id, {
        date,
        notes,
        records: Object.entries(marks).map(([pupilId, status]) => ({ pupilId, status })),
      }),
    onSuccess: () => {
      toast.success("Register saved");
      qc.invalidateQueries({ queryKey: ["activity-register", activity.id] });
      qc.invalidateQueries({ queryKey: ["activity-sessions", activity.id] });
      qc.invalidateQueries({ queryKey: ["pupil-activities"] });
    },
    onError: (e) => toast.error(errMsg(e)),
  });
  const removeSession = useMutation({
    mutationFn: (sid: string) => api.activities.deleteSession(sid),
    onSuccess: () => {
      toast.success("Session deleted");
      qc.invalidateQueries({ queryKey: ["activity-register", activity.id] });
      qc.invalidateQueries({ queryKey: ["activity-sessions", activity.id] });
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const rows = reg?.rows ?? [];
  const editable = activity.canManage && date <= today();
  const unmarked = rows.filter((r) => !marks[r.id]).length;

  return (
    <div className="mt-3 grid gap-6 lg:grid-cols-[1fr_260px]">
      <div className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="reg-date">Session date</Label>
            <Input id="reg-date" type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          {editable && rows.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setMarks(Object.fromEntries(rows.map((r) => [r.id, "PRESENT" as Mark])))}
            >
              Mark all present
            </Button>
          )}
        </div>
        {isLoading ? (
          <p className="text-muted-foreground">Loading…</p>
        ) : rows.length === 0 ? (
          <EmptyState icon={CalendarCheck} message="Nobody was enrolled on this date." />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Pupil</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead className="text-right">Attendance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.fullName}</TableCell>
                    <TableCell>{r.className ?? "—"}</TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex gap-1">
                        {(["PRESENT", "ABSENT", "EXCUSED"] as Mark[]).map((m) => (
                          <Button
                            key={m}
                            size="sm"
                            type="button"
                            disabled={!editable}
                            variant={marks[r.id] === m ? (m === "ABSENT" ? "destructive" : "default") : "outline"}
                            aria-pressed={marks[r.id] === m}
                            onClick={() => setMarks((cur) => ({ ...cur, [r.id]: m }))}
                          >
                            {m.charAt(0) + m.slice(1).toLowerCase()}
                          </Button>
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="space-y-1.5">
              <Label htmlFor="reg-notes">Session notes</Label>
              <Textarea
                id="reg-notes"
                rows={2}
                disabled={!editable}
                placeholder="e.g. Practice match against Grade 7"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
            {editable && (
              <div className="flex items-center justify-end gap-3">
                {unmarked > 0 && (
                  <span className="text-xs text-muted-foreground">{unmarked} not marked yet</span>
                )}
                <Button disabled={save.isPending || Object.keys(marks).length === 0} onClick={() => save.mutate()}>
                  {save.isPending ? "Saving…" : "Save register"}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
      <div className="space-y-2">
        <p className="text-sm font-semibold">Past sessions</p>
        {sessions.length === 0 ? (
          <p className="text-sm text-muted-foreground">No registers taken yet.</p>
        ) : (
          sessions.map((s) => (
            <div
              key={s.id}
              className={`flex items-center justify-between rounded-md border px-3 py-2 text-sm ${s.date === date ? "border-primary" : ""}`}
            >
              <button type="button" className="text-left" onClick={() => setDate(s.date)}>
                <span className="block font-medium">{fmtDate(s.date)}</span>
                <span className="text-xs text-muted-foreground">
                  {s.present} present · {s.absent} absent{s.excused ? ` · ${s.excused} excused` : ""}
                </span>
              </button>
              {activity.canManage && (
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7"
                  aria-label={`Delete session ${s.date}`}
                  onClick={() => confirm(`Delete the register for ${fmtDate(s.date)}?`) && removeSession.mutate(s.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function ActivityAchievements({
  activity,
  enrollments,
}: {
  activity: Activity;
  enrollments: ActivityEnrollment[];
}) {
  const { data = [] } = useQuery({
    queryKey: ["achievements", { activityId: activity.id }],
    queryFn: () => api.activities.achievements({ activityId: activity.id }),
  });
  const [editing, setEditing] = useState<ActivityAchievement | null | undefined>(undefined);
  const members = useMemo(() => {
    const seen = new Map<string, PupilBrief>();
    enrollments.forEach((e) => seen.set(e.pupil.id, e.pupil));
    return [...seen.values()].sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [enrollments]);

  return (
    <div className="mt-3 space-y-3">
      {activity.canManage && (
        <div className="flex justify-end">
          <Button size="sm" onClick={() => setEditing(null)} disabled={members.length === 0}>
            <Award className="mr-1 h-4 w-4" /> Record achievement
          </Button>
        </div>
      )}
      <AchievementTable
        items={data}
        showActivity={false}
        onEdit={activity.canManage ? setEditing : undefined}
      />
      {editing !== undefined && (
        <AchievementDialog
          achievement={editing}
          pupils={members}
          fixedActivity={activity}
          onClose={() => setEditing(undefined)}
        />
      )}
    </div>
  );
}

function AchievementTable({
  items,
  showActivity = true,
  onEdit,
}: {
  items: ActivityAchievement[];
  showActivity?: boolean;
  onEdit?: (a: ActivityAchievement) => void;
}) {
  if (items.length === 0) return <EmptyState icon={Award} message="No achievements recorded yet." />;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Pupil</TableHead>
          <TableHead>Achievement</TableHead>
          {showActivity && <TableHead>Activity</TableHead>}
          <TableHead>Level</TableHead>
          <TableHead>Date</TableHead>
          {onEdit && <TableHead />}
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((x) => (
          <TableRow key={x.id}>
            <TableCell className="font-medium">
              {x.pupil.fullName}
              <span className="block text-xs text-muted-foreground">{x.pupil.className ?? ""}</span>
            </TableCell>
            <TableCell>
              {x.title}
              {x.award && <span className="block text-xs text-muted-foreground">{x.award}</span>}
              {x.certificateUrl && (
                <a href={x.certificateUrl} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline">
                  Certificate
                </a>
              )}
            </TableCell>
            {showActivity && <TableCell>{x.activityName ?? "—"}</TableCell>}
            <TableCell>
              <Badge variant="outline">{LEVEL_LABEL[x.level]}</Badge>
            </TableCell>
            <TableCell>{fmtDate(x.achievedOn)}</TableCell>
            {onEdit && (
              <TableCell className="text-right">
                <Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Edit achievement" onClick={() => onEdit(x)}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function AchievementDialog({
  achievement,
  pupils,
  fixedActivity,
  activities,
  pupilSearch,
  onClose,
}: {
  achievement: ActivityAchievement | null;
  pupils: PupilBrief[];
  fixedActivity?: Activity;
  activities?: Activity[];
  /** When given, a search box above the pupil list narrows it (school-wide pupil lookup). */
  pupilSearch?: { value: string; onChange: (v: string) => void };
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const { data: terms = [] } = useQuery({
    queryKey: ["terms-all"],
    queryFn: () => api.academicYears.terms.all(),
  });
  const [form, setForm] = useState<AchievementInput>(() => ({
    pupilId: achievement?.pupil.id ?? "",
    activityId: achievement?.activityId ?? fixedActivity?.id ?? null,
    termId: achievement?.termId ?? null,
    title: achievement?.title ?? "",
    award: achievement?.award ?? "",
    level: achievement?.level ?? "SCHOOL",
    achievedOn: achievement?.achievedOn ?? today(),
    description: achievement?.description ?? "",
    certificateUrl: achievement?.certificateUrl ?? "",
  }));
  const set = <K extends keyof AchievementInput>(k: K, v: AchievementInput[K]) =>
    setForm((f) => ({ ...f, [k]: v }));
  const pupilOptions = useMemo(() => {
    if (!achievement || pupils.some((p) => p.id === achievement.pupil.id)) return pupils;
    return [achievement.pupil, ...pupils];
  }, [pupils, achievement]);

  const done = (msg: string) => {
    toast.success(msg);
    qc.invalidateQueries({ queryKey: ["achievements"] });
    qc.invalidateQueries({ queryKey: ["pupil-activities"] });
    onClose();
  };
  const save = useMutation({
    mutationFn: () =>
      achievement
        ? api.activities.updateAchievement(achievement.id, form)
        : api.activities.createAchievement(form),
    onSuccess: () => done(achievement ? "Achievement updated" : "Achievement recorded"),
    onError: (e) => toast.error(errMsg(e)),
  });
  const remove = useMutation({
    mutationFn: () => api.activities.deleteAchievement(achievement!.id),
    onSuccess: () => done("Achievement deleted"),
    onError: (e) => toast.error(errMsg(e)),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{achievement ? "Edit achievement" : "Record achievement"}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.pupilId) return toast.error("Choose a pupil");
            save.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label>Pupil</Label>
            {pupilSearch && (
              <Input
                placeholder="Search pupils by name or admission no."
                value={pupilSearch.value}
                onChange={(e) => pupilSearch.onChange(e.target.value)}
              />
            )}
            <Select value={form.pupilId || undefined} onValueChange={(v) => set("pupilId", v)}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a pupil" />
              </SelectTrigger>
              <SelectContent>
                {pupilOptions.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.fullName}
                    {p.className ? ` · ${p.className}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {!fixedActivity && activities && (
            <div className="space-y-1.5">
              <Label>Activity (optional)</Label>
              <Select
                value={form.activityId ?? "none"}
                onValueChange={(v) => set("activityId", v === "none" ? null : v)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Not tied to an activity</SelectItem>
                  {activities.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="ach-title">Title</Label>
            <Input
              id="ach-title"
              required
              placeholder="e.g. Inter-school football tournament"
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ach-award">Award / position</Label>
              <Input
                id="ach-award"
                placeholder="e.g. 1st place, Best player"
                value={form.award ?? ""}
                onChange={(e) => set("award", e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Level</Label>
              <Select value={form.level} onValueChange={(v) => set("level", v as AchievementLevel)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LEVELS.map((l) => (
                    <SelectItem key={l} value={l}>
                      {LEVEL_LABEL[l]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ach-date">Date</Label>
              <Input id="ach-date" type="date" value={form.achievedOn ?? ""} onChange={(e) => set("achievedOn", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Term (for report cards)</Label>
              <Select value={form.termId ?? "current"} onValueChange={(v) => set("termId", v === "current" ? null : v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="current">Current term</SelectItem>
                  {terms.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.academicYear?.name ? `${t.academicYear.name} · ` : ""}
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ach-cert">Certificate link (optional)</Label>
            <Input
              id="ach-cert"
              type="url"
              placeholder="https://…"
              value={form.certificateUrl ?? ""}
              onChange={(e) => set("certificateUrl", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ach-desc">Notes</Label>
            <Textarea id="ach-desc" rows={2} value={form.description ?? ""} onChange={(e) => set("description", e.target.value)} />
          </div>
          <DialogFooter>
            {achievement && (
              <Button
                type="button"
                variant="ghost"
                className="mr-auto text-destructive"
                disabled={remove.isPending}
                onClick={() => confirm("Delete this achievement?") && remove.mutate()}
              >
                <Trash2 className="mr-1 h-4 w-4" /> Delete
              </Button>
            )}
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ── all achievements (school-wide) ──────────────────────────────────
function AllAchievements({ canAdmin }: { canAdmin: boolean }) {
  const { data = [], isLoading } = useQuery({
    queryKey: ["achievements", "all"],
    queryFn: () => api.activities.achievements(),
  });
  const { data: activities = [] } = useQuery({
    queryKey: ["activities"],
    queryFn: () => api.activities.list(),
  });
  const [search, setSearch] = useState("");
  const { data: pupilPage } = useQuery({
    queryKey: ["pupil-search", search],
    queryFn: () => api.pupils.list(search || undefined, 0, 50),
    enabled: canAdmin,
  });
  const pupils: PupilBrief[] = (pupilPage?.content ?? []).map((p) => ({
    id: p.id,
    fullName: p.fullName,
    admissionNo: p.admissionNo,
    classId: p.schoolClass?.id ?? null,
    className: p.schoolClass ? `${p.schoolClass.name}${p.schoolClass.stream ? ` ${p.schoolClass.stream}` : ""}` : null,
  }));
  const [editing, setEditing] = useState<ActivityAchievement | null | undefined>(undefined);
  const [q, setQ] = useState("");
  const shown = data.filter(
    (x) =>
      !q ||
      `${x.pupil.fullName} ${x.title} ${x.award ?? ""} ${x.activityName ?? ""}`.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <div className="mt-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Input className="max-w-xs" placeholder="Search achievements" value={q} onChange={(e) => setQ(e.target.value)} />
        {canAdmin && (
          <Button onClick={() => setEditing(null)}>
            <Award className="mr-1 h-4 w-4" /> Record achievement
          </Button>
        )}
      </div>
      {isLoading ? (
        <p className="text-muted-foreground">Loading…</p>
      ) : (
        <AchievementTable items={shown} onEdit={canAdmin ? setEditing : undefined} />
      )}
      {editing !== undefined && (
        <AchievementDialog
          achievement={editing}
          pupils={pupils}
          activities={activities}
          pupilSearch={{ value: search, onChange: setSearch }}
          onClose={() => setEditing(undefined)}
        />
      )}
    </div>
  );
}


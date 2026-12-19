import { Award, Clock, MapPin, Trophy, User } from "lucide-react";
import type { AchievementLevel, ActivityCategory, PupilActivities } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/EmptyState";

const CATEGORY: Record<ActivityCategory, string> = {
  SPORT: "Sport",
  CLUB: "Club",
  ARTS: "Arts & music",
  ACADEMIC: "Academic",
  FACILITY: "Facility",
  OTHER: "Other",
};
const LEVEL: Record<AchievementLevel, string> = {
  SCHOOL: "School",
  ZONE: "Zone",
  DISTRICT: "District",
  PROVINCIAL: "Provincial",
  NATIONAL: "National",
  INTERNATIONAL: "International",
};
const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString() : "—");

/** A pupil's current and past activities, attendance rate and achievements. */
export function PupilActivitiesPanel({ data, compact = false }: { data: PupilActivities; compact?: boolean }) {
  const current = data.enrollments.filter((e) => e.status === "ACTIVE");
  const past = data.enrollments.filter((e) => e.status !== "ACTIVE");

  return (
    <div className="space-y-6">
      <div>
        <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
          Current activities
        </p>
        {current.length === 0 ? (
          <EmptyState icon={Trophy} message="Not enrolled in any activities." />
        ) : (
          <div className={`grid gap-3 ${compact ? "" : "sm:grid-cols-2"}`}>
            {current.map((e) => {
              const rate =
                e.sessionsMarked && e.sessionsMarked > 0
                  ? Math.round(((e.sessionsPresent ?? 0) / e.sessionsMarked) * 100)
                  : null;
              return (
                <div key={e.id} className="rounded-xl border p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{e.activityName}</p>
                      <p className="text-xs text-muted-foreground">
                        {e.category ? CATEGORY[e.category] : ""} · {e.role} since {fmtDate(e.startDate)}
                      </p>
                    </div>
                    {rate != null && (
                      <Badge variant={rate >= 75 ? "default" : "secondary"} title={`${e.sessionsPresent} of ${e.sessionsMarked} sessions`}>
                        {rate}% attendance
                      </Badge>
                    )}
                  </div>
                  <div className="mt-2 space-y-1 text-sm text-muted-foreground">
                    {e.schedule && (
                      <p className="flex items-center gap-2">
                        <Clock className="h-3.5 w-3.5" /> {e.schedule}
                      </p>
                    )}
                    {e.venue && (
                      <p className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5" /> {e.venue}
                      </p>
                    )}
                    {e.teacherName && (
                      <p className="flex items-center gap-2">
                        <User className="h-3.5 w-3.5" /> {e.teacherName}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {past.length > 0 && (
        <div>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Past activities
          </p>
          <ul className="space-y-1 text-sm">
            {past.map((e) => (
              <li key={e.id} className="text-muted-foreground">
                <span className="font-medium text-foreground">{e.activityName}</span> · {e.role} ·{" "}
                {fmtDate(e.startDate)} – {fmtDate(e.endDate)}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
          Achievements
        </p>
        {data.achievements.length === 0 ? (
          <p className="text-sm text-muted-foreground">No achievements recorded yet.</p>
        ) : (
          <ul className="space-y-2">
            {data.achievements.map((x) => (
              <li key={x.id} className="flex items-start gap-3 rounded-lg border p-3">
                <Award className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-medium">
                    {x.title}
                    {x.award ? ` — ${x.award}` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {[x.activityName, LEVEL[x.level] + " level", fmtDate(x.achievedOn)].filter(Boolean).join(" · ")}
                  </p>
                  {x.certificateUrl && (
                    <a href={x.certificateUrl} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline">
                      View certificate
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

// Co-curricular activities and achievements for the term. Renders nothing when the pupil took
// part in nothing, so report cards for schools not using the module look exactly as before.
export function ActivitiesOnReport({ data }: { data?: PupilActivities }) {
  if (!data) return null;
  const acts = data.enrollments;
  const ach = data.achievements;
  if (acts.length === 0 && ach.length === 0) return null;
  const uniq = [...new Map(acts.map((e) => [e.activityId, e])).values()];
  return (
    <div className="border border-gray-300 rounded p-2.5 mb-5">
      <p className="text-[10px] text-gray-500 uppercase tracking-wide mb-1.5">
        Co-curricular activities &amp; achievements
      </p>
      {uniq.length > 0 && (
        <p className="text-xs mb-1">
          <strong>Activities: </strong>
          {uniq
            .map((e) => {
              const rate =
                e.sessionsMarked && e.sessionsMarked > 0
                  ? ` (${Math.round(((e.sessionsPresent ?? 0) / e.sessionsMarked) * 100)}% attendance)`
                  : "";
              return `${e.activityName}${e.role && e.role !== "Member" ? ` – ${e.role}` : ""}${rate}`;
            })
            .join("; ")}
        </p>
      )}
      {ach.length > 0 && (
        <ul className="text-xs list-disc pl-4">
          {ach.map((x) => (
            <li key={x.id}>
              {x.title}
              {x.award ? ` — ${x.award}` : ""}
              <span className="text-gray-500"> ({x.level.charAt(0) + x.level.slice(1).toLowerCase()} level)</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, CalendarDays, MapPin } from "lucide-react";
import { api } from "@/lib/api";
import { useAcademicYear } from "@/lib/academicYear";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { useHiddenModules } from "@/lib/modules";

export function DashboardAgenda() {
  const { selectedYearId } = useAcademicYear();
  const hidden = useHiddenModules().includes("/calendar");
  const {
    data = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["events", selectedYearId],
    queryFn: () => api.events.list(selectedYearId || undefined),
    enabled: !hidden,
  });
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcoming = data
    .filter((event) => new Date(event.endsAt || event.startsAt).getTime() >= today.getTime())
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
    .slice(0, 4);
  if (hidden) return null;

  return (
    <Card className="dashboard-agenda">
      <div className="dashboard-panel-heading">
        <div>
          <span className="dashboard-section-kicker">MAKE ROOM FOR WHAT MATTERS</span>
          <h2>
            Coming up next<span>.</span>
          </h2>
        </div>
        <Link to="/calendar" aria-label="Open school calendar" className="dashboard-round-link">
          <ArrowUpRight size={19} />
        </Link>
      </div>
      {isLoading ? (
        <div className="space-y-5 py-5">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : isError ? (
        <div className="dashboard-agenda-empty">
          <CalendarDays size={28} />
          <h3>Calendar unavailable</h3>
          <p>Try again to see the latest school events.</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      ) : upcoming.length ? (
        <ol className="dashboard-agenda-list">
          {upcoming.map((event) => {
            const start = new Date(event.startsAt);
            return (
              <li key={event.id}>
                <div className="dashboard-event-date">
                  <span>{start.toLocaleDateString(undefined, { month: "short" })}</span>
                  <strong>{start.getDate()}</strong>
                </div>
                <div>
                  <h3>{event.title}</h3>
                  <p>
                    {start.toLocaleDateString(undefined, { weekday: "long" })} ·{" "}
                    {start.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
                  </p>
                  {event.location && (
                    <span className="dashboard-event-location">
                      <MapPin size={12} />
                      {event.location}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <div className="dashboard-agenda-empty">
          <span className="dashboard-agenda-empty-art">
            <CalendarDays size={31} strokeWidth={1.4} />
          </span>
          <h3>A little room in the diary.</h3>
          <p>Upcoming school events will appear here as they’re scheduled.</p>
          <Link to="/calendar">
            Explore the calendar <ArrowUpRight size={15} />
          </Link>
        </div>
      )}
      <div className="dashboard-agenda-foot">
        <span />
        <p>Your next school moment starts here.</p>
      </div>
    </Card>
  );
}

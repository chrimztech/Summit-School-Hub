import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";

/** Reads a stored poster value: a JSON array of URLs, or (older data) a single URL. */
export function parsePosters(raw?: string | null): string[] {
  if (!raw || !raw.trim()) return [];
  const t = raw.trim();
  if (t.startsWith("[")) {
    try {
      const v = JSON.parse(t);
      return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x.trim()) : [];
    } catch {
      return [];
    }
  }
  return [t];
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Rotating posters: cross-fades to the next image every `interval` ms. Pauses while hovered or
 * focused, and doesn't auto-advance at all for people who ask for reduced motion. Images that
 * fail to load are skipped.
 */
export function PosterCarousel({
  images,
  interval = 6000,
  className = "",
}: {
  images: string[];
  interval?: number;
  className?: string;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const list = images.filter((src) => !failed.includes(src));
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [stopped, setStopped] = useState(prefersReducedMotion);
  const count = list.length;
  const current = count ? index % count : 0;

  useEffect(() => {
    if (count < 2 || hovered || stopped) return;
    const id = window.setInterval(() => setIndex((i) => i + 1), interval);
    return () => window.clearInterval(id);
  }, [count, hovered, stopped, interval]);

  if (count === 0) return null;

  return (
    <div
      className={`group relative overflow-hidden rounded-3xl border shadow-depth ${className}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      role="region"
      aria-roledescription="carousel"
      aria-label="School posters"
    >
      {/* Stacked images; only the current one is opaque, so changes cross-fade. */}
      <div className="relative h-56 w-full sm:h-64">
        {list.map((src, i) => (
          <img
            key={src}
            src={src}
            alt={`Poster ${i + 1} of ${count}`}
            aria-hidden={i !== current}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ease-in-out ${
              i === current ? "opacity-100" : "opacity-0"
            }`}
            onError={() => setFailed((f) => [...f, src])}
          />
        ))}
      </div>

      {count > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous poster"
            onClick={() => setIndex((i) => (i - 1 + count) % count)}
            className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/40 p-2 text-white opacity-0 transition group-hover:opacity-100 focus:opacity-100"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Next poster"
            onClick={() => setIndex((i) => (i + 1) % count)}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/40 p-2 text-white opacity-0 transition group-hover:opacity-100 focus:opacity-100"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/35 px-3 py-1.5">
            {list.map((src, i) => (
              <button
                key={src}
                type="button"
                aria-label={`Show poster ${i + 1}`}
                aria-current={i === current}
                onClick={() => setIndex(i)}
                className={`h-2 rounded-full transition-all ${i === current ? "w-5 bg-white" : "w-2 bg-white/55"}`}
              />
            ))}
            <button
              type="button"
              aria-label={stopped ? "Play slideshow" : "Pause slideshow"}
              onClick={() => setStopped((s) => !s)}
              className="ml-1 text-white"
            >
              {stopped ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

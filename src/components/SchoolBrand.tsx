import { useEffect, useState } from "react";
import { BookOpen } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { api } from "@/lib/api";

export const DEFAULT_SCHOOL_NAME = "Summit Grove Academy";

type Brand = Awaited<ReturnType<typeof api.public.branding>>;
const rootRoute = getRouteApi("__root__");

export function useSchoolBrand() {
  // The root loader fetched branding during SSR and the router serialized it here, so the first
  // render on both server and client already has the real brand — this is what stops the reload
  // flicker. The query still revalidates in the background once stale.
  const loaderData = rootRoute.useLoaderData() as { brand?: Brand | null } | undefined;
  return useQuery({
    queryKey: ["public-branding"],
    queryFn: () => api.public.branding(),
    initialData: loaderData?.brand ?? undefined,
    staleTime: 60_000,
  });
}

export function SchoolMark({ src, className = "" }: { src?: string; className?: string }) {
  const [failedSrc, setFailedSrc] = useState<string>();
  const showImg = !!src && failedSrc !== src;
  // A real uploaded logo (a crest or photo) renders without the book-cover frame and padding that
  // suit the default icon, so it fills its box and reads clearly instead of shrinking inside it.
  return (
    <span className={"school-mark " + (showImg ? "has-logo " : "") + className} aria-hidden="true">
      {showImg ? (
        <img src={src} alt="" onError={() => setFailedSrc(src)} />
      ) : (
        <BookOpen strokeWidth={1.4} />
      )}
    </span>
  );
}

const DEFAULT_ICON = "/logo.png";

/**
 * Keeps the browser-tab icon (favicon) and home-screen icon in step with the school's uploaded
 * logo. Falls back to the built-in icon when no logo is set or the uploaded one can't load.
 * Renders nothing.
 */
export function SchoolFavicon() {
  const { data: brand } = useSchoolBrand();
  const logo = brand?.logoUrl?.trim();
  useEffect(() => {
    let cancelled = false;
    const apply = (href: string) => {
      if (cancelled) return;
      for (const rel of ["icon", "apple-touch-icon"]) {
        let link = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
        if (!link) {
          link = document.createElement("link");
          link.rel = rel;
          document.head.appendChild(link);
        }
        // The uploaded file may be a JPEG/SVG/WebP, so don't keep claiming image/png.
        link.removeAttribute("type");
        if (link.getAttribute("href") !== href) link.href = href;
      }
    };
    if (!logo) {
      apply(DEFAULT_ICON);
      return;
    }
    // Only switch once the image actually loads, so a broken upload never leaves a blank tab icon.
    const probe = new Image();
    probe.onload = () => apply(logo);
    probe.onerror = () => apply(DEFAULT_ICON);
    probe.src = logo;
    return () => {
      cancelled = true;
    };
  }, [logo]);

  // Tab titles: page titles are set per route ("Dashboard", "Sign in — <default name>"), and the
  // router rewrites <title> on every navigation. Swap the built-in default name for the school's
  // saved name, and add the school name to titles that don't mention it, e.g.
  // "Dashboard · Hope Christian School".
  const name = brand?.name?.trim();
  useEffect(() => {
    if (!name) return;
    const fix = () => {
      const t = document.title;
      let next = t.includes(DEFAULT_SCHOOL_NAME) ? t.split(DEFAULT_SCHOOL_NAME).join(name) : t;
      if (!next.includes(name)) next = next ? `${next} · ${name}` : name;
      if (next !== t) document.title = next;
    };
    fix();
    const observer = new MutationObserver(fix);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [name]);
  return null;
}

import { useEffect, useState } from "react";
import { BookOpen } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export const DEFAULT_SCHOOL_NAME = "Summit Grove Academy";

export function useSchoolBrand() {
  return useQuery({
    queryKey: ["public-branding"],
    queryFn: () => api.public.branding(),
    staleTime: 60_000,
  });
}

export function SchoolMark({ src, className = "" }: { src?: string; className?: string }) {
  const [failedSrc, setFailedSrc] = useState<string>();
  return (
    <span className={"school-mark " + className} aria-hidden="true">
      {src && failedSrc !== src ? (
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
  return null;
}

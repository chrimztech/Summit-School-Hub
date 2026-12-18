import { useState } from "react";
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

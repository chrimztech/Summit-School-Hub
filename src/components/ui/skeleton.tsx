import { cn } from "@/lib/utils";
import MaterialSkeleton from "@mui/material/Skeleton";

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <MaterialSkeleton
      component="div"
      aria-hidden="true"
      className={cn("rounded-md", className)}
      {...props}
    />
  );
}

export { Skeleton };

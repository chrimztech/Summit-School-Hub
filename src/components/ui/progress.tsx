"use client";

import * as React from "react";
import * as ProgressPrimitive from "@radix-ui/react-progress";
import LinearProgress from "@mui/material/LinearProgress";

import { cn } from "@/lib/utils";

const Progress = React.forwardRef<
  React.ElementRef<typeof ProgressPrimitive.Root>,
  Omit<React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root>, "color">
>(({ className, value, max = 100, getValueLabel, ...props }, ref) => (
  <LinearProgress
    ref={ref}
    variant={value == null ? "indeterminate" : "determinate"}
    value={
      value == null ? undefined : Math.min(100, Math.max(0, (value / (max > 0 ? max : 100)) * 100))
    }
    aria-valuetext={value != null && getValueLabel ? getValueLabel(value, max) : undefined}
    className={cn("w-full", className)}
    {...props}
  />
));
Progress.displayName = ProgressPrimitive.Root.displayName;

export { Progress };

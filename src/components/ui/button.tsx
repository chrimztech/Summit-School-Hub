import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import MaterialButton from "@mui/material/Button";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold cursor-pointer transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/55 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed active:translate-y-px [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90",
        destructive:
          "bg-destructive text-destructive-foreground shadow-sm hover:-translate-y-0.5 hover:bg-destructive/90",
        outline:
          "border border-input/90 bg-card/80 shadow-sm hover:-translate-y-0.5 hover:border-primary/20 hover:bg-accent hover:text-accent-foreground",
        secondary:
          "bg-secondary text-secondary-foreground shadow-sm hover:-translate-y-0.5 hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-lg px-3 text-xs",
        lg: "h-11 rounded-xl px-7",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends
    Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "color">,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

// A slow network response between click and the button actually disabling (most Save buttons
// disable via `mutation.isPending`, but that flips one render tick after the click, not
// synchronously) was letting an impatient second click fire the same create mutation twice —
// duplicate pupils, duplicate payments, etc. This is a same-tick guard against exactly that:
// it blocks a second click within this window of the first, independent of whichever
// `disabled` condition (if any) a given call site wires up itself.
// Kept short deliberately: a genuine accidental double-click (double-firing mouse event, or
// a habitual double-click reflex) lands well under 300ms between the two events, but a form
// with a repeatable "Add row" button (add another quick link, another hero image, …) is a
// legitimate rapid-fire interaction — a longer window silently ate the second, third, … click
// with no feedback, which looked like the button had quietly stopped working.
const DOUBLE_CLICK_GUARD_MS = 350;

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, onClick, ...props }, ref) => {
    const lastClickRef = React.useRef(0);
    const handleClick = React.useCallback(
      (event: React.MouseEvent<HTMLButtonElement>) => {
        if (!onClick) return;
        const now = Date.now();
        if (now - lastClickRef.current < DOUBLE_CLICK_GUARD_MS) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        lastClickRef.current = now;
        onClick(event);
      },
      [onClick],
    );
    if (asChild)
      return (
        <Slot
          className={cn(buttonVariants({ variant, size, className }))}
          ref={ref}
          onClick={onClick ? handleClick : undefined}
          {...props}
        />
      );
    return (
      <MaterialButton
        ref={ref}
        variant={
          variant === "outline"
            ? "outlined"
            : variant === "ghost" || variant === "link"
              ? "text"
              : "contained"
        }
        color={
          variant === "destructive" ? "error" : variant === "secondary" ? "secondary" : "primary"
        }
        size={size === "sm" ? "small" : size === "lg" ? "large" : "medium"}
        className={cn(
          "workspace-button",
          size === "icon" && "h-10 w-10 min-w-10 p-0",
          variant === "link" && "underline-offset-4 hover:underline",
          className,
        )}
        type={props.type ?? "submit"}
        onClick={onClick ? handleClick : undefined}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };

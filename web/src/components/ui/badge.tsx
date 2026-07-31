import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold uppercase tracking-wide",
  {
    variants: {
      variant: {
        accent: "bg-[var(--color-accent-500)] text-[var(--color-neutral-900)]",
        neutral: "bg-[var(--color-neutral-100)] text-[var(--color-neutral-700)] border-2 border-[var(--color-divider)]",
        danger: "bg-[var(--color-danger-500)] text-white",
      },
    },
    defaultVariants: { variant: "neutral" },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant, className }))} {...props} />;
}

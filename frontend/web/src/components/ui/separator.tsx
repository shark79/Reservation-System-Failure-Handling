import { cn } from "@/lib/utils";

export function Separator({ className }: { className?: string }) {
  return <div className={cn("h-0.5 bg-[var(--color-divider)]", className)} />;
}

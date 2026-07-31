import { Separator } from "@/components/ui/separator";

export type ActivityEntry = { id: number; text: string; accent: "accent" | "danger" | "neutral" };

const ACCENT_COLOR: Record<ActivityEntry["accent"], string> = {
  accent: "var(--color-accent-500)",
  danger: "var(--color-danger-500)",
  neutral: "var(--color-neutral-700)",
};

export function ActivitySidebar({ entries }: { entries: ActivityEntry[] }) {
  return (
    <aside className="sticky top-0 hidden h-screen w-[300px] shrink-0 flex-col gap-3.5 overflow-hidden border-l-2 border-[var(--color-divider)] bg-[var(--color-neutral-100)] p-6 lg:flex">
      <div className="flex items-center gap-2">
        <span className="animate-seat-pulse h-2 w-2 rounded-full bg-[var(--color-accent-500)]" />
        <span className="font-[var(--font-heading)] text-sm font-extrabold uppercase tracking-wide">
          Your Activity
        </span>
      </div>
      <Separator />
      <div className="flex flex-col gap-2.5 overflow-y-auto">
        {entries.length === 0 && (
          <p className="text-sm text-[var(--color-neutral-700)]">
            Select a seat to get started.
          </p>
        )}
        {entries.map((e) => (
          <div
            key={e.id}
            className="animate-activity-in flex flex-col gap-0.5 border-l-[3px] bg-white px-3 py-2.5 shadow-[var(--shadow-sm)]"
            style={{ borderLeftColor: ACCENT_COLOR[e.accent] }}
          >
            <span className="text-sm leading-snug">{e.text}</span>
          </div>
        ))}
      </div>
    </aside>
  );
}

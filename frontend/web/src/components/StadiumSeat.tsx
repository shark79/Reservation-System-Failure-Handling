import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export type SeatVisualStatus = "AVAILABLE" | "RESERVED_BY_ME" | "RESERVED_BY_OTHER" | "SOLD";

export function StadiumSeat({
  seatId,
  status,
  selected,
  declined,
  onSelect,
}: {
  seatId: string;
  status: SeatVisualStatus;
  selected: boolean;
  declined: boolean;
  onSelect: () => void;
}) {
  const [shaking, setShaking] = useState(false);

  useEffect(() => {
    if (!declined) return;
    setShaking(true);
    const t = setTimeout(() => setShaking(false), 500);
    return () => clearTimeout(t);
  }, [declined]);

  const clickable = status === "AVAILABLE" || (status === "RESERVED_BY_ME" && !selected);
  const label = seatId.toUpperCase().replace("-", " ");

  return (
    <button
      type="button"
      title={label}
      disabled={!clickable}
      onClick={clickable ? onSelect : undefined}
      className={cn(
        "relative flex h-14 w-14 items-center justify-center text-[10px] font-bold transition-transform sm:h-16 sm:w-16",
        selected && "animate-seat-select-zoom",
        shaking && "animate-seat-decline-shake",
        clickable && "cursor-pointer",
        !clickable && status !== "RESERVED_BY_ME" && "cursor-default",
      )}
      style={seatStyle(status, selected)}
    >
      {selected ? (
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="#fff"
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="4 12 9 17 20 6" />
        </svg>
      ) : (
        <span className="text-[var(--color-neutral-900)]/70">{seatId.split("-")[1]}</span>
      )}
    </button>
  );
}

function seatStyle(status: SeatVisualStatus, selected: boolean): React.CSSProperties {
  if (status === "SOLD") {
    return { background: "var(--color-neutral-300)", opacity: 0.55 };
  }
  if (status === "RESERVED_BY_OTHER") {
    return { background: "var(--color-neutral-300)", opacity: 0.8 };
  }
  if (selected || status === "RESERVED_BY_ME") {
    return {
      background: "var(--color-accent-700)",
      boxShadow: "0 0 0 2px var(--color-accent-900) inset",
    };
  }
  return {
    background: "var(--color-accent-500)",
    boxShadow: "var(--shadow-glow)",
    animation: "seat-pulse 1.8s ease-in-out infinite",
  };
}

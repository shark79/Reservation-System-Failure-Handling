import { useMemo } from "react";

const COLORS = [
  "var(--color-accent-500)",
  "var(--color-accent-700)",
  "var(--color-neutral-900)",
  "#f5b800",
  "#75aadb",
];

export function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => ({
        id: i,
        left: Math.round(Math.random() * 100),
        delay: Math.random() * 0.6,
        duration: 2 + Math.random() * 1.5,
        color: COLORS[i % COLORS.length],
        rotate: Math.round(Math.random() * 360),
      })),
    [],
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-[70] overflow-hidden">
      {pieces.map((p) => (
        <div
          key={p.id}
          className="absolute top-[-20px] h-3 w-[7px]"
          style={{
            left: `${p.left}%`,
            background: p.color,
            transform: `rotate(${p.rotate}deg)`,
            animation: `confetti-fall ${p.duration}s linear ${p.delay}s forwards`,
          }}
        />
      ))}
    </div>
  );
}

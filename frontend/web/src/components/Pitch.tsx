export function Pitch() {
  return (
    <div
      className="relative h-[280px] w-full overflow-hidden"
      style={{
        backgroundImage:
          "repeating-linear-gradient(90deg, #3f8a44 0px, #3f8a44 44px, #4a9a4d 44px, #4a9a4d 88px)",
      }}
    >
      <div className="absolute left-1/2 top-0 bottom-0 w-[3px] -translate-x-1/2 bg-white/85" />
      <div className="absolute left-1/2 top-1/2 h-[150px] w-[150px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white/85" />

      <div className="animate-ball-spin absolute left-1/2 top-1/2 h-[30px] w-[30px]">
        <svg viewBox="0 0 32 32" width="30" height="30">
          <circle cx="16" cy="16" r="14" fill="#fff" stroke="#1a1a1a" strokeWidth="1.5" />
          <polygon points="16,7 21,11 19,17 13,17 11,11" fill="#1a1a1a" />
        </svg>
      </div>

      <Crest side="left" label="NORTHGATE">
        <div className="flex h-full flex-col">
          <div className="flex-1 bg-[#1c3f7a]" />
          <div className="flex-[2] bg-[#e8e8e8]" />
          <div className="flex-1 bg-[#1c3f7a]" />
        </div>
      </Crest>

      <Crest side="right" label="IRONVALE">
        <div className="relative flex h-full flex-col">
          <div className="flex-1 bg-[#7a1c1c]" />
          <div className="flex-1 bg-[#1a1a1a]" />
          <div className="flex-1 bg-[#7a1c1c]" />
        </div>
      </Crest>
    </div>
  );
}

function Crest({
  side,
  label,
  children,
}: {
  side: "left" | "right";
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`absolute top-1/2 flex -translate-y-1/2 flex-col items-center gap-2 ${
        side === "left" ? "left-[11%]" : "right-[11%]"
      }`}
    >
      <div
        className="h-[94px] w-[78px] shadow-[var(--shadow-md)]"
        style={{ clipPath: "polygon(0 0,100% 0,100% 55%,50% 100%,0 55%)" }}
      >
        {children}
      </div>
      <div className="bg-white px-2.5 py-0.5 text-xs font-extrabold tracking-wide text-[var(--color-neutral-900)]">
        {label}
      </div>
    </div>
  );
}

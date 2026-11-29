export function Wordmark() {
  return (
    <span className="flex flex-col justify-center">
      <span className="font-mono text-xs font-semibold tracking-[0.22em] text-white transition-colors group-hover:text-neonBlue sm:text-sm">
        XPERTA<span className="text-neonBlue">SOCIAL</span>
      </span>
      <span className="mt-0.5 flex items-center gap-1.5 font-mono text-[8px] tracking-[0.2em] text-white/50 sm:text-[9px] lg:text-[10px]">
        GROWTH SYSTEMS
        <span className="hidden items-center gap-1 rounded-full bg-white/5 px-2 py-0.5 text-[9px] text-neonBlue lg:flex">
          <span className="h-1.5 w-1.5 animate-glow-pulse rounded-full bg-neonBlue" aria-hidden="true" />
          LIVE
        </span>
      </span>
    </span>
  );
}

"use client";

import { Marquee } from "@/components/motion";
import { cn } from "@/lib/utils";

function StarMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn("h-3.5 w-3.5 shrink-0", className)}>
      <path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9 4.9 19.1" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

function StripContent({ items, starClass }: { items: string[]; starClass: string }) {
  return (
    <>
      {Array.from({ length: 3 }).flatMap((_, round) =>
        items.map((item, index) => (
          <span key={`${round}-${index}`} className="mx-4 inline-flex items-center gap-4 sm:mx-6 sm:gap-6">
            <span>{item}</span>
            <StarMark className={starClass} />
          </span>
        )),
      )}
    </>
  );
}

export function RibbonTicker({
  topItems,
  bottomItems,
  className,
}: {
  topItems: string[];
  bottomItems: string[];
  className?: string;
}) {
  return (
    <div className={cn("relative isolate overflow-hidden py-9 sm:py-12", className)} aria-label="FCOM store highlights">
      <div className="relative left-1/2 z-0 w-[112%] -translate-x-1/2 rotate-[-2.2deg] bg-plum py-2.5 text-cream shadow-[0_14px_34px_-16px_rgba(41,29,29,0.5)] sm:py-3">
        <Marquee speed="slow" reverse className="font-display text-[11px] font-extrabold uppercase leading-none tracking-[0.1em] sm:text-sm lg:text-[15px]">
          <StripContent items={topItems} starClass="text-sunshine" />
        </Marquee>
      </div>
      <div className="relative left-1/2 z-10 -mt-3.5 w-[112%] -translate-x-1/2 rotate-[2.2deg] bg-espresso py-2.5 text-cream shadow-pop sm:-mt-4 sm:py-3">
        <Marquee speed="slow" className="font-display text-[11px] font-extrabold uppercase leading-none tracking-[0.1em] sm:text-sm lg:text-[15px]">
          <StripContent items={bottomItems} starClass="text-sunshine" />
        </Marquee>
      </div>
    </div>
  );
}

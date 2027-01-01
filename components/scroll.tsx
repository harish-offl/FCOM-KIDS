"use client";

import { motion, useInView, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from "framer-motion";
import { Fragment, useId, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/*
 * Scroll effects, all drawn from the opening film: a gold thread sews the page together.
 * Hidden start states live in globals.css under prefers-reduced-motion: no-preference,
 * so visitors who ask for less motion always get the finished page.
 */

/** Text whose words rise into place when scrolled to; `stitched` sews a gold thread beneath it. */
export function SewnText({ text, stitched = false }: { text: string; stitched?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -12% 0px" });
  return (
    <span ref={ref} className="sewn block" data-in={inView || undefined}>
      {text.split(/\s+/).map((word, index) => (
        <Fragment key={`${word}-${index}`}>
          {index > 0 ? " " : null}
          <span className="sewn-mask">
            <span className="sewn-word" style={{ transitionDelay: `${Math.min(index, 12) * 60}ms` }}>
              {word}
            </span>
          </span>
        </Fragment>
      ))}
      {stitched ? <span className="sewn-thread stitches" aria-hidden="true" /> : null}
    </span>
  );
}

/** Opens like cloth when scrolled to. */
export function Unveil({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -8% 0px" });
  return (
    <div ref={ref} className={cn("unveil", className)} data-in={inView || undefined}>
      <div className="unveil-cloth h-full w-full" style={{ transitionDelay: `${delay}s` }}>
        {children}
      </div>
    </div>
  );
}

/** Lets a photo drift slowly inside its frame as the page moves. The parent must clip. */
export function Drift({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["-5%", "5%"]);
  return (
    <div ref={ref} className="h-full w-full">
      <motion.div className="h-full w-full" style={reduce ? undefined : { y, scale: 1.12 }}>
        {children}
      </motion.div>
    </div>
  );
}

/** Gold stitching along the bottom of the header that shows how far down the page you are. */
export function ScrollThread() {
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 160, damping: 30, mass: 0.3 });
  const clipPath = useTransform(progress, (p) => `inset(0 ${(1 - p) * 100}% 0 0)`);
  const x = useTransform(progress, (p) => `${p * 100}%`);
  const opacity = useTransform(progress, [0, 0.01], [0, 1]);
  return (
    <div className="no-print pointer-events-none absolute inset-x-0 -bottom-[2px] h-[3px] overflow-hidden" aria-hidden="true">
      <motion.div className="stitches absolute inset-0" style={{ clipPath }} />
      <motion.div className="absolute inset-0" style={{ x, opacity }}>
        <span className="needle absolute right-full top-0 h-[3px] w-10" />
      </motion.div>
    </div>
  );
}

function InkWord({ word, progress, from, to }: { word: string; progress: MotionValue<number>; from: number; to: number }) {
  const opacity = useTransform(progress, [from, to], [0.16, 1]);
  return <motion.span style={{ opacity }}>{word}</motion.span>;
}

/** A large line of copy that inks in word by word while a thread is sewn across behind it. */
export function ThreadStatement({ text, backdrop }: { text: string; backdrop: string }) {
  const ref = useRef<HTMLElement>(null);
  const maskId = useId();
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const ink = useTransform(scrollYProgress, [0.2, 0.55], [0, 1]);
  const sew = useTransform(scrollYProgress, [0.12, 0.7], [0, 1]);
  const x = useTransform(scrollYProgress, [0, 1], ["4%", "-40%"]);
  const words = text.split(/\s+/);
  const path = "M-20 250C180 60 330 70 470 210S760 390 900 220 1190 40 1460 190";
  return (
    <section ref={ref} className="relative overflow-hidden bg-[#fbf7ee] py-24 text-espresso sm:py-36">
      <motion.p
        aria-hidden="true"
        className="thread-backdrop pointer-events-none absolute left-0 top-1/2 -mt-[0.5em] w-max whitespace-nowrap font-display text-[clamp(9rem,24vw,22rem)] font-semibold leading-none"
        style={reduce ? undefined : { x }}
      >
        {backdrop}
      </motion.p>
      <svg viewBox="0 0 1440 420" preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="1440" height="420">
          <motion.path d={path} fill="none" stroke="#fff" strokeWidth="12" style={{ pathLength: reduce ? 1 : sew }} />
        </mask>
        <path d={path} fill="none" stroke="#c8963e" strokeWidth="3" strokeLinecap="round" strokeDasharray="16 10" mask={`url(#${maskId})`} />
      </svg>
      <p className="container-page relative font-display text-[clamp(2.1rem,5.2vw,4.75rem)] font-medium leading-[1.12] tracking-[-0.03em]">
        <span className="block max-w-[17em]">
          {words.map((word, index) => (
            <Fragment key={`${word}-${index}`}>
              {index > 0 ? " " : null}
              {reduce ? word : <InkWord word={word} progress={ink} from={index / words.length} to={(index + 1) / words.length} />}
            </Fragment>
          ))}
        </span>
      </p>
    </section>
  );
}

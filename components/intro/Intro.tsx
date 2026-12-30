"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

/** Longest wait for the logo before playing anyway. */
const MAX_WAIT_MS = 2500;

const WAVE = "M1440 40C1340 8 1260 30 1130 44C960 62 860 26 700 34C520 44 450 74 300 58C180 44 110 38 0 56";
const LETTERS = ["f", "c", "o", "m"];

function Silk({ side }: { side: "top" | "bottom" }) {
  return (
    <span className={`intro-silk intro-silk-${side}`}>
      <svg viewBox="0 0 1440 70" preserveAspectRatio="none" className="intro-hem">
        <path d={`${WAVE}V0H1440Z`} className="intro-hem-silk" />
        <path d={WAVE} className="intro-hem-thread" />
      </svg>
    </span>
  );
}

/**
 * Loading intro, following the FCOM Mens & Kids brand film: a gold thread sews black silk shut,
 * the seam opens onto cream, the logo is traced and filled,
 * then it flies into the header, where the real logo (marked data-brand-logo) takes over in the same spot.
 * Plays in full on every entry (full page load); moving between pages keeps this layout mounted, so it does not replay.
 * It starts only once the page is interactive and the logo has loaded, and is removed when its own fade-out ends,
 * so a slow connection delays the start instead of cutting the film short.
 */
export function Intro() {
  const [stage, setStage] = useState<"waiting" | "playing" | "landing" | "fading" | "done">("waiting");
  const [flight, setFlight] = useState("none");
  const screen = useRef<HTMLDivElement>(null);
  const logo = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    // Reduced motion hides the film in CSS, so there is nothing to wait for.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const skip = setTimeout(() => setStage("done"), 0);
      return () => clearTimeout(skip);
    }
    let cancelled = false;
    // The header must not move while the logo is flying towards it.
    const node = screen.current;
    const holdStill = (event: Event) => event.preventDefault();
    node?.addEventListener("wheel", holdStill, { passive: false });
    const logos = Array.from(screen.current?.querySelectorAll("img") ?? []).map((img) => img.decode().catch(() => undefined));
    const timeout = new Promise((resolve) => setTimeout(resolve, MAX_WAIT_MS));
    void Promise.race([Promise.all(logos), timeout]).then(() => {
      if (!cancelled) setStage((current) => (current === "waiting" ? "playing" : current));
    });
    return () => {
      cancelled = true;
      node?.removeEventListener("wheel", holdStill);
    };
  }, []);

  /** Aim the finished logo at the header logo; pages without one (such as admin) simply fade. */
  const land = () => {
    const target = Array.from(document.querySelectorAll("[data-brand-logo]")).find((el) => el.getClientRects().length > 0);
    if (!target || !logo.current) {
      setStage("fading");
      return;
    }
    const from = logo.current.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    setFlight(`translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width})`);
    setStage("landing");
  };

  if (stage === "done") return null;

  return (
    <div
      ref={screen}
      className={`intro-screen ${stage === "waiting" ? "" : "intro-playing"} intro-${stage}`}
      style={{ "--flight": flight } as CSSProperties}
      onAnimationEnd={(event) => {
        if (event.animationName === "intro-tagline") land();
        if (["intro-fly", "intro-out", "intro-failsafe"].includes(event.animationName)) setStage("done");
      }}
    >
      <span ref={logo} className="intro-logo">
        {LETTERS.map((letter) => (
          <span key={letter} className={`intro-letter intro-letter-${letter}`}>
            <img src="/brand/fcom-logo-outline.webp" alt="" className="intro-outline" />
            <img src="/brand/fcom-logo.webp" alt="" className="intro-ink" />
          </span>
        ))}
        <img src="/brand/fcom-logo.webp" alt="" className="intro-tagline" />
        <span className="intro-spark" />
      </span>
      <Silk side="top" />
      <Silk side="bottom" />
      <span className="intro-seam" />
      <span className="intro-needle" />
      <button type="button" className="intro-skip" onClick={() => setStage("done")}>
        Skip
      </button>
    </div>
  );
}

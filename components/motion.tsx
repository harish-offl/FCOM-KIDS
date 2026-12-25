"use client";

import { motion, useInView, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { useRef, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Reveal({
  children,
  className,
  delay = 0,
  y = 24,
  once = true,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  once?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once, margin: "-60px" });
  const reduce = useReducedMotion();
  return (
    <motion.div
      ref={ref}
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      animate={inView || reduce ? { opacity: 1, y: 0 } : { opacity: 0, y }}
      transition={{ duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function SplitText({
  text,
  className,
  by = "word",
  delay = 0,
  as: Tag = "span",
}: {
  text: string;
  className?: string;
  by?: "word" | "char";
  delay?: number;
  as?: "span" | "h1" | "h2" | "h3" | "p";
}) {
  const reduce = useReducedMotion();
  const parts = by === "word" ? text.split(" ") : Array.from(text);
  if (reduce) return <Tag className={className}>{text}</Tag>;
  return (
    <Tag className={className}>
      {parts.map((part, index) => (
        <span key={`${part}-${index}`} className="inline-block overflow-hidden align-bottom">
          <motion.span
            className="inline-block"
            initial={{ y: "110%", opacity: 0 }}
            animate={{ y: "0%", opacity: 1 }}
            transition={{ duration: 0.7, delay: delay + index * (by === "word" ? 0.06 : 0.025), ease: [0.22, 1, 0.36, 1] }}
          >
            {part}
            {by === "word" && index < parts.length - 1 ? "\u00A0" : ""}
          </motion.span>
        </span>
      ))}
    </Tag>
  );
}

export function BlurText({
  text,
  className,
  delay = 0,
}: {
  text: string;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const reduce = useReducedMotion();
  const words = text.split(" ");
  return (
    <p ref={ref} className={className}>
      {words.map((word, index) => (
        <motion.span
          key={`${word}-${index}`}
          className="inline-block"
          initial={reduce ? false : { filter: "blur(10px)", opacity: 0, y: 8 }}
          animate={inView || reduce ? { filter: "blur(0px)", opacity: 1, y: 0 } : undefined}
          transition={{ duration: 0.5, delay: delay + index * 0.035 }}
        >
          {word}
          {index < words.length - 1 ? "\u00A0" : ""}
        </motion.span>
      ))}
    </p>
  );
}

export function Marquee({
  children,
  className,
  speed = "normal",
  pauseOnHover = true,
  reverse = false,
  durationSeconds,
}: {
  children: ReactNode;
  className?: string;
  speed?: "normal" | "slow";
  pauseOnHover?: boolean;
  reverse?: boolean;
  durationSeconds?: number;
}) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={cn("flex overflow-hidden whitespace-nowrap", className)}>{children}</div>;
  return (
    <div className={cn("group flex overflow-hidden", className)}>
      <div
        className={cn(
          "flex w-max shrink-0 items-center whitespace-nowrap",
          reverse ? "animate-marquee-reverse" : speed === "slow" ? "animate-marquee-slow" : "animate-marquee",
          pauseOnHover && "group-hover:[animation-play-state:paused]",
        )}
        style={durationSeconds ? { animationDuration: `${durationSeconds}s` } : undefined}
      >
        <div className="flex items-center">{children}</div>
        <div className="flex items-center" aria-hidden="true">
          {children}
        </div>
      </div>
    </div>
  );
}

export function Magnetic({
  children,
  className,
  strength = 0.25,
}: {
  children: ReactNode;
  className?: string;
  strength?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 260, damping: 18, mass: 0.4 });
  const springY = useSpring(y, { stiffness: 260, damping: 18, mass: 0.4 });

  return (
    <motion.div
      ref={ref}
      className={cn("inline-flex", className)}
      style={{ x: reduce ? 0 : springX, y: reduce ? 0 : springY }}
      onMouseMove={(event) => {
        if (reduce || !ref.current) return;
        const rect = ref.current.getBoundingClientRect();
        x.set((event.clientX - (rect.left + rect.width / 2)) * strength);
        y.set((event.clientY - (rect.top + rect.height / 2)) * strength);
      }}
      onMouseLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.div>
  );
}

export function TiltCard({
  children,
  className,
  intensity = 8,
  style,
}: {
  children: ReactNode;
  className?: string;
  intensity?: number;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const srx = useSpring(rx, { stiffness: 200, damping: 20 });
  const sry = useSpring(ry, { stiffness: 200, damping: 20 });
  return (
    <motion.div
      ref={ref}
      className={cn("[transform-style:preserve-3d]", className)}
      style={{ rotateX: reduce ? 0 : srx, rotateY: reduce ? 0 : sry, ...style }}
      onMouseMove={(event) => {
        if (reduce || !ref.current) return;
        const rect = ref.current.getBoundingClientRect();
        const px = (event.clientX - rect.left) / rect.width - 0.5;
        const py = (event.clientY - rect.top) / rect.height - 0.5;
        ry.set(px * intensity);
        rx.set(-py * intensity);
      }}
      onMouseLeave={() => {
        rx.set(0);
        ry.set(0);
      }}
    >
      {children}
    </motion.div>
  );
}

export function ScallopDivider({
  color = "var(--bg)",
  className,
  flip = false,
}: {
  color?: string;
  className?: string;
  flip?: boolean;
}) {
  return (
    <div className={cn("pointer-events-none w-full leading-none", flip && "rotate-180", className)} aria-hidden="true">
      <svg viewBox="0 0 1440 70" preserveAspectRatio="none" className="block h-[42px] w-full sm:h-[60px]">
        <g className="animate-scallop-wave">
          <path
            d="M0 70 V34 C40 34 40 6 80 6 C120 6 120 34 160 34 C200 34 200 6 240 6 C280 6 280 34 320 34 C360 34 360 6 400 6 C440 6 440 34 480 34 C520 34 520 6 560 6 C600 6 600 34 640 34 C680 34 680 6 720 6 C760 6 760 34 800 34 C840 34 840 6 880 6 C920 6 920 34 960 34 C1000 34 1000 6 1040 6 C1080 6 1080 34 1120 34 C1160 34 1160 6 1200 6 C1240 6 1240 34 1280 34 C1320 34 1320 6 1360 6 C1400 6 1400 34 1440 34 V70 Z"
            fill={color}
          />
          <path
            d="M0 70 V34 C40 34 40 6 80 6 C120 6 120 34 160 34 C200 34 200 6 240 6 C280 6 280 34 320 34 C360 34 360 6 400 6 C440 6 440 34 480 34 C520 34 520 6 560 6 C600 6 600 34 640 34 C680 34 680 6 720 6 C760 6 760 34 800 34 C840 34 840 6 880 6 C920 6 920 34 960 34 C1000 34 1000 6 1040 6 C1080 6 1080 34 1120 34 C1160 34 1160 6 1200 6 C1240 6 1240 34 1280 34 C1320 34 1320 6 1360 6 C1400 6 1400 34 1440 34 V70 Z"
            fill={color}
            transform="translate(1440 0)"
          />
        </g>
      </svg>
    </div>
  );
}

export function Counter({
  value,
  prefix = "",
  suffix = "",
  className,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  return (
    <span className={className}>
      {prefix}
      {value.toLocaleString("en-IN")}
      {suffix}
    </span>
  );
}

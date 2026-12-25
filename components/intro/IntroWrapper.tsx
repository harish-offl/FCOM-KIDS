"use client";

import { useEffect, useState } from "react";

type IntroWrapperProps = {
  onComplete: () => void;
  onSkip?: () => void;
};

export function IntroWrapper({ onComplete, onSkip }: IntroWrapperProps) {
  const [step, setStep] = useState(0);
  const [showSkip, setShowSkip] = useState(false);

  // Scene durations (ms) — total ~5s
  const durations = [800, 1200, 1300, 900];

  // Advance to next scene after its duration
  useEffect(() => {
    if (step >= durations.length) return;
    const id = setTimeout(() => {
      setStep((s) => {
        if (s >= durations.length - 1) {
          onComplete();
          return s;
        }
        return s + 1;
      });
    }, durations[step]);
    return () => clearTimeout(id);
  }, [step]);

  // Skip handling
  useEffect(() => {
    if (onSkip) {
      return () => {
        setStep(durations.length); // force exit
        onSkip();
      };
    }
  }, [onSkip]);

  // Schedule next scene when step changes
  useEffect(() => {
    if (step < durations.length) {
      const id = setTimeout(() => setStep((s) => s + 1), durations[step]);
      return () => clearTimeout(id);
    }
  }, [step]);

  // Initial kickoff
  useEffect(() => {
    if (step < durations.length) {
      const id = setTimeout(() => setStep((s) => s + 1), durations[step]);
    }
  }, []);

  return null; // content rendered by layout based on step state via CSS/classes
}
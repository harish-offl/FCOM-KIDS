"use client";

import { useEffect, useState } from "react";

const INTRO_KEY = "fcom_intro_shown";

export function FcomIntro({
  showIntro,
  onSkip,
  onIntroComplete,
}: {
  showIntro: boolean;
  onSkip: () => void;
  onIntroComplete: () => void;
}) {
  // When intro finishes, signal layout to hide it
  useEffect(() => {
    // Intro runs for ~5s; rely on layout's setTimeout to call onIntroComplete
    return;
  }, [onIntroComplete, showIntro]);

  if (!showIntro) {
    return <>{/* children will be rendered by caller */}</>;
  }

  return (
    <div
      className="fixed inset-0 bg-bg z-50 flex items-center justify-center overflow-hidden"
      aria-label="Brand introduction"
    >
      <div className="text-center pt-20">
        <p className="text-4xl font-bold font-extrabold text-plum">FCOM</p>
        <p className="text-lg text-plum/60 mt-2">A LITTLE MAGIC</p>
        <p className="text-base text-plum/60 mt-4">Soft cinematic entrance</p>
        <button
          onClick={onSkip}
          className="mt-6 rounded-full bg-plum/90 p-3 text-plum text-sm font-semibold hover:bg-plum transition"
          aria-label="Skip intro"
        >
          SKIP INTRO →
        </button>
      </div>
    </div>
  );
}

function IntroSkipButton({ onSkip }: { onSkip: () => void }) {
  return (
    <button
      onClick={onSkip}
      className="fixed top-6 right-6 rounded-full bg-plum/90 p-3 text-plum text-sm font-semibold hover:bg-plum transition"
      aria-label="Skip intro"
    >
      SKIP INTRO →
    </button>
  );
}
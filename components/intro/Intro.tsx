"use client";

import { useEffect, useState } from "react";

const INTRO_KEY = "fcom_intro_shown";

export function Intro() {
  const [showIntro, setShowIntro] = useState(
    !(typeof window !== "undefined" &&
      sessionStorage.getItem(INTRO_KEY)
    )
  );

  // Hide intro after 5 seconds or on skip
  useEffect(() => {
    const timer = setTimeout(() => setShowIntro(false), 5000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const handleStorage = () => {
      setShowIntro(
        !(typeof window !== "undefined" && sessionStorage.getItem(INTRO_KEY))
      );
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  // Skip handler
  const handleSkip = () => {
    sessionStorage.setItem(INTRO_KEY, "1");
    setShowIntro(false);
  };

  if (!showIntro) {
    return null;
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
          onClick={handleSkip}
          className="mt-6 rounded-full bg-plum/90 p-3 text-plum text-sm font-semibold hover:bg-plum transition"
          aria-label="Skip intro"
        >
          SKIP INTRO →
        </button>
      </div>
    </div>
  );
}
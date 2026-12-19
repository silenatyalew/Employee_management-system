import { useEffect, useState } from "react";
import InteractiveCard from "./InteractiveCard";

export default function StatCard({ title, value, change, icon: Icon, color }) {
  const isNumber = typeof value === "number";
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!isNumber) return;

    const end = value;
    const duration = 700;

    // A hidden tab or a reduced-motion setting can pause animation frames.
    // Show the final number at once in those cases.
    if (
      document.hidden ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const timer = setTimeout(() => setDisplay(end), 0);
      return () => clearTimeout(timer);
    }

    const startTime = performance.now();
    let raf;
    let finished = false;

    function step(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(end * eased));
      if (progress < 1) {
        raf = requestAnimationFrame(step);
      } else {
        finished = true;
      }
    }

    raf = requestAnimationFrame(step);

    // Safety timer: make sure the last number appears even if frames stop.
    const fallback = setTimeout(() => {
      if (!finished) setDisplay(end);
    }, duration + 250);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(fallback);
    };
  }, [value, isNumber]);

  const shown = isNumber ? display : value;

  return (
    <InteractiveCard className="group bg-white p-4 rounded-lg border border-slate-200 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-slate-500 leading-tight">
          {title}
        </p>

        <div
          className={`p-1.5 rounded-md shrink-0 transition-transform duration-300 group-hover:scale-110 ${color}`}
        >
          <Icon size={16} className="stat-icon" />
        </div>
      </div>

      <h2 className="text-2xl font-bold text-slate-800 mt-2 tabular-nums leading-none">
        {shown}
      </h2>

      <p className="text-[11px] text-green-600 mt-1.5 truncate">{change}</p>
    </InteractiveCard>
  );
}
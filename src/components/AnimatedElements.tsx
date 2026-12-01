"use client";

import { useState, useEffect, useRef } from "react";
import { useInView } from "framer-motion";

// --- CountUp Component ---
export function CountUp({
  target,
  suffix = "",
  decimals = 0,
}: {
  target: number;
  suffix?: string;
  decimals?: number;
}) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!inView) return;
    let current = 0;
    const duration = 1200;
    const steps = duration / 16;
    const increment = target / steps;
    const timer = setInterval(() => {
      current += increment;
      if (current >= target) {
        setCount(target);
        clearInterval(timer);
      } else {
        setCount(decimals > 0 ? parseFloat(current.toFixed(decimals)) : Math.floor(current));
      }
    }, 16);
    return () => clearInterval(timer);
  }, [inView, target, decimals]);

  return (
    <span ref={ref} className="tabular-nums">
      {decimals > 0 ? count.toFixed(decimals) : count}
      {suffix}
    </span>
  );
}

// --- Studio Compatibility Strip ---
export function Marquee({ items = [] }: { items?: string[] }) {
  const defaultItems = [
    "After Effects 2026",
    "Premiere Pro 2026",
    "VFX & Color LUTs",
    "Automation Scripts",
    "Personal Cloud",
  ];
  const displayItems = items.length > 0 ? items : defaultItems;

  return (
    <div className="w-full border-y border-white/[0.08] bg-[#0f0f10] py-3 px-4">
      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        {displayItems.map((item) => (
          <span
            key={item}
            className="font-mono text-xs text-[#85858b] tracking-normal"
          >
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}

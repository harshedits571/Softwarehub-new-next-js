"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Check, ChevronRight } from "lucide-react";

interface HeroProps {
  onExploreClick: () => void;
  onPremiumClick: () => void;
  onSelectCategory?: (tab: string) => void;
}

const SUITE_ITEMS = [
  {
    tab: "plugins",
    name: "After Effects Plugins",
    format: "AEX · Win / Mac",
    status: "Tested",
    host: "After Effects 2024 – 2026",
    delivery: "Pre-configured installer",
    timecode: "00:04:12:08",
  },
  {
    tab: "plugins",
    name: "Premiere Pro Extensions",
    format: "CEP 12 · Panel",
    status: "Tested",
    host: "Premiere Pro 2024 – 2026",
    delivery: "ZXP / Native panel package",
    timecode: "00:08:27:14",
  },
  {
    tab: "scripts",
    name: "Automation Scripts",
    format: "JSX · One-click",
    status: "Tested",
    host: "After Effects ScriptUI",
    delivery: "Dockable .jsxbin / .jsx",
    timecode: "00:12:05:22",
  },
  {
    tab: "assets",
    name: "Color & VFX Packs",
    format: "CUBE · ProRes 4444",
    status: "Tested",
    host: "Ae · Pr · DaVinci Resolve",
    delivery: "Alpha-ready 4K assets & LUTs",
    timecode: "00:16:40:03",
  },
];

export const Hero: React.FC<HeroProps> = ({
  onExploreClick,
  onPremiumClick,
  onSelectCategory,
}) => {
  const { userProfile } = useAuth();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const isPremium =
    !!userProfile?.isPaid ||
    !!userProfile?.purchased?.["PRO_BUNDLE"] ||
    userProfile?.role === "admin" ||
    userProfile?.role === "sub-admin" ||
    userProfile?.role === "creator";

  useEffect(() => {
    if (isPaused) return;
    const interval = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % SUITE_ITEMS.length);
    }, 3500);
    return () => clearInterval(interval);
  }, [isPaused]);

  const currentItem = SUITE_ITEMS[activeIndex];

  return (
    <section className="py-10 md:py-16 border-b border-white/[0.08]">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left: Calm Headline & Actions */}
        <div className="lg:col-span-7 text-left">
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0, ease: [0.22, 1, 0.36, 1] }}
            className="font-mono text-xs text-[#85858b] mb-4 tabular-nums"
          >
            HarshEdits · Post-production catalog
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
            className="text-[30px] sm:text-[44px] lg:text-[56px] font-medium tracking-[-0.03em] leading-[1.06] text-[#ededed] mb-4"
          >
            Post-production tools for video editors
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            className="text-base md:text-lg text-[#a1a1a6] leading-relaxed max-w-[36rem] mb-8 font-normal"
          >
            Tested plugins, automation scripts, Adobe packages, and VFX assets built for Premiere Pro and After Effects workflows.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
          >
            <button
              onClick={onExploreClick}
              className="h-11 px-5 rounded-lg bg-[#ededed] hover:bg-white text-[#141415] text-sm font-medium transition-colors active:scale-[0.98] inline-flex items-center justify-center gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] group"
            >
              <span>Explore catalog</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5"
                strokeWidth={1.5}
              />
            </button>
            {!isPremium && (
              <button
                onClick={onPremiumClick}
                className="h-11 px-5 rounded-lg bg-[#232325] hover:bg-[#2c2c30] border border-white/[0.08] hover:border-white/[0.16] text-[#ededed] text-sm font-medium transition-colors active:scale-[0.98] inline-flex items-center justify-center"
              >
                Pro membership
              </button>
            )}
          </motion.div>
        </div>

        {/* Right: Interactive Suite Inspector Preview */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-5"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
        >
          <div className="bg-[#19191b] border border-white/[0.08] rounded-2xl p-5">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-white/[0.08]">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#4cc38a]" />
                <span className="text-xs font-medium text-[#ededed]">Suite manifest</span>
              </div>
              <AnimatePresence mode="wait">
                <motion.span
                  key={currentItem.timecode}
                  initial={{ opacity: 0, y: 3 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -3 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="font-mono text-xs text-[#85858b] tabular-nums"
                >
                  TC {currentItem.timecode}
                </motion.span>
              </AnimatePresence>
            </div>

            <div className="space-y-1.5">
              {SUITE_ITEMS.map((row, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <button
                    key={row.name}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`relative w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left transition-colors ${
                      isSelected
                        ? "text-[#ededed]"
                        : "text-[#a1a1a6] hover:bg-white/[0.02]"
                    }`}
                  >
                    {isSelected && (
                      <motion.div
                        layoutId="hero-suite-highlight"
                        transition={{ type: "spring", stiffness: 400, damping: 34 }}
                        className="absolute inset-0 rounded-lg bg-[#232325] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] -z-0"
                      />
                    )}
                    <div className="relative z-10 min-w-0">
                      <p className="text-[13px] font-medium truncate">{row.name}</p>
                      <p className="font-mono text-[11px] text-[#85858b] tabular-nums mt-0.5">
                        {row.format}
                      </p>
                    </div>
                    <span className="relative z-10 inline-flex items-center gap-1 font-mono text-[11px] text-[#4cc38a] shrink-0 ml-3">
                      <Check className="w-3.5 h-3.5" strokeWidth={1.5} />
                      {row.status}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Active Inspector Detail Bar */}
            <div className="mt-4 pt-3.5 border-t border-white/[0.08]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentItem.name}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-[#ededed] font-medium truncate">
                      {currentItem.host}
                    </p>
                    <p className="font-mono text-[11px] text-[#85858b] truncate mt-0.5">
                      {currentItem.delivery}
                    </p>
                  </div>
                  {onSelectCategory && (
                    <button
                      type="button"
                      onClick={() => onSelectCategory(currentItem.tab)}
                      className="h-7 px-2.5 rounded-md bg-[#141415] hover:bg-[#232325] border border-white/[0.08] text-xs font-medium text-[#ededed] inline-flex items-center gap-1 shrink-0 transition-colors"
                    >
                      <span>Open</span>
                      <ChevronRight className="w-3 h-3" strokeWidth={1.5} />
                    </button>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

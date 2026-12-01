"use client";

import React, { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface Banner {
  id: string;
  imageURL: string;
  subtitle?: string;
  title: string;
  description?: string;
  buttonText?: string;
  buttonURL?: string;
  active: boolean;
  order?: number;
}

interface BannerCarouselProps {
  banners: Banner[];
  settings?: {
    autoSlide: boolean;
    slideSpeed: number;
  };
}

export const BannerCarousel: React.FC<BannerCarouselProps> = ({
  banners = [],
  settings = { autoSlide: true, slideSpeed: 5 },
}) => {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const activeBanners = banners
    .filter((b) => b.active)
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  const progressTimerRef = useRef<number | null>(null);
  const [progressWidth, setProgressWidth] = useState(0);

  const speedMs = (settings?.slideSpeed || 5) * 1000;

  useEffect(() => {
    if (activeBanners.length <= 1 || isPaused) return;

    const startTime = Date.now() - (progressWidth / 100) * speedMs;
    const tick = () => {
      const elapsed = Date.now() - startTime;
      const percent = Math.min((elapsed / speedMs) * 100, 100);
      setProgressWidth(percent);

      if (percent < 100) {
        progressTimerRef.current = requestAnimationFrame(tick);
      } else {
        setCurrentSlide((prev) => (prev + 1) % activeBanners.length);
        setProgressWidth(0);
      }
    };

    if (settings?.autoSlide) {
      progressTimerRef.current = requestAnimationFrame(tick);
    }

    return () => {
      if (progressTimerRef.current) {
        cancelAnimationFrame(progressTimerRef.current);
      }
    };
  }, [currentSlide, activeBanners.length, speedMs, settings?.autoSlide, isPaused]);

  if (activeBanners.length === 0) {
    return (
      <section className="max-w-6xl mx-auto w-full">
        <div className="rounded-2xl border border-white/[0.08] bg-[#19191b] px-6 py-10 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-[#85858b] mb-2">HarshEdits</p>
            <h2 className="text-xl sm:text-2xl font-medium text-[#ededed]">
              Curated tools for Premiere Pro and After Effects
            </h2>
          </div>
          <span className="font-mono text-xs text-[#a1a1a6] shrink-0">
            Updated weekly
          </span>
        </div>
      </section>
    );
  }

  const handlePrev = () => {
    setCurrentSlide((prev) => (prev - 1 + activeBanners.length) % activeBanners.length);
    setProgressWidth(0);
  };

  const handleNext = () => {
    setCurrentSlide((prev) => (prev + 1) % activeBanners.length);
    setProgressWidth(0);
  };

  const handleDotClick = (idx: number) => {
    setCurrentSlide(idx);
    setProgressWidth(0);
  };

  const currentBanner = activeBanners[currentSlide] || activeBanners[0];
  const isEasyWorkflow = currentBanner.buttonURL?.includes("showEasyWorkflowView");
  const btnUrl = isEasyWorkflow ? "#" : currentBanner.buttonURL || "#";

  return (
    <section
      id="banner-carousel-section"
      className="max-w-6xl mx-auto w-full relative group"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="relative w-full rounded-2xl overflow-hidden border border-white/[0.08] bg-[#19191b]">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentBanner.id}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="w-full text-left"
          >
            <div className="flex flex-col md:flex-row items-center gap-6 p-5 md:p-8">
              {/* Left: Image */}
              <div className="w-full md:w-[44%] shrink-0">
                <div className="relative rounded-lg overflow-hidden aspect-video bg-[#141415] border border-white/[0.06]">
                  <img
                    src={currentBanner.imageURL}
                    className="w-full h-full object-cover"
                    alt={currentBanner.title}
                    loading="lazy"
                  />
                </div>
              </div>

              {/* Right: Content */}
              <div className="w-full md:flex-1 min-w-0">
                <span className="inline-block font-mono text-xs text-[#4f8df5] mb-2">
                  {currentBanner.subtitle || "Featured"}
                </span>
                <h2 className="text-xl sm:text-2xl md:text-3xl font-medium text-[#ededed] leading-tight mb-2 tracking-[-0.01em]">
                  {currentBanner.title}
                </h2>
                {currentBanner.description && (
                  <p className="text-sm text-[#a1a1a6] leading-relaxed mb-5 line-clamp-2 max-w-xl">
                    {currentBanner.description}
                  </p>
                )}
                {currentBanner.buttonText && currentBanner.buttonURL && (
                  <a
                    href={btnUrl}
                    target={isEasyWorkflow ? undefined : "_blank"}
                    rel={isEasyWorkflow ? undefined : "noopener noreferrer"}
                    className="inline-flex items-center justify-center h-10 px-4 rounded-lg bg-[#ededed] hover:bg-white text-[#141415] text-xs font-medium transition-colors active:scale-[0.98]"
                  >
                    {currentBanner.buttonText}
                  </a>
                )}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Navigation Arrows */}
        {activeBanners.length > 1 && (
          <>
            <motion.button
              whileTap={{ scale: 0.92 }}
              id="carousel-prev"
              onClick={handlePrev}
              aria-label="Previous slide"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-[#141415]/90 hover:bg-[#232325] border border-white/[0.1] text-[#ededed] flex items-center justify-center transition-opacity opacity-0 group-hover:opacity-100"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.92 }}
              id="carousel-next"
              onClick={handleNext}
              aria-label="Next slide"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-[#141415]/90 hover:bg-[#232325] border border-white/[0.1] text-[#ededed] flex items-center justify-center transition-opacity opacity-0 group-hover:opacity-100"
            >
              <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
            </motion.button>
          </>
        )}

        {/* Auto-slide progress bar */}
        {activeBanners.length > 1 && settings?.autoSlide && (
          <div
            id="slide-progress-bar"
            className="absolute bottom-0 left-0 h-[2px] bg-[#4f8df5]"
            style={{ width: `${progressWidth}%`, transition: "none" }}
          />
        )}

        {/* Indicator dots */}
        {activeBanners.length > 1 && (
          <div id="carousel-dots" className="absolute bottom-3 right-5 flex gap-1.5 z-10">
            {activeBanners.map((_, idx) => (
              <button
                key={idx}
                onClick={() => handleDotClick(idx)}
                className={`h-1.5 rounded-full transition-all duration-200 ${
                  idx === currentSlide
                    ? "bg-[#ededed] w-5"
                    : "bg-white/25 hover:bg-white/50 w-1.5"
                }`}
                aria-label={`Go to slide ${idx + 1}`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

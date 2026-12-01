"use client";

import React, { useEffect, useState } from "react";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { firestore } from "../utils/firebase";
import { motion } from "framer-motion";
import { Heart, Layers, ArrowUpRight } from "lucide-react";

export interface ResourceItem {
  id: string;
  Title: string;
  Description?: string;
  ImageURL?: string;
  price?: string | number;
  priceUSD?: string | number;
  isPro?: boolean;
  compatibleWith?: string[];
  Versions?: Record<string, any>;
}

interface CatalogCardProps {
  item: ResourceItem;
  collectionName: string;
  currency: "INR" | "USD";
  isFavorite: boolean;
  onToggleFavorite: (e: React.MouseEvent) => void;
  onClick: () => void;
  index?: number;
}

const CATEGORY_LABELS: Record<string, string> = {
  adobeSoftware: "Software",
  plugins: "Plugin",
  scripts: "Script",
  assets: "VFX Asset",
  utilities: "Utility",
  courses: "Course",
  creator_product: "Community",
};

const COMP_APP_TAGS: Record<string, string> = {
  afterEffects: "Ae",
  premierePro: "Pr",
  photoshop: "Ps",
  illustrator: "Ai",
  davinciResolve: "Dr",
  all: "All",
};

function getInitials(title: string) {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return title.slice(0, 2).toUpperCase() || "HE";
}

export const CatalogCard: React.FC<CatalogCardProps> = ({
  item,
  collectionName,
  currency,
  isFavorite,
  onToggleFavorite,
  onClick,
  index = 0,
}) => {
  const [rating, setRating] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);
  const [isSquareMedia, setIsSquareMedia] = useState(false);

  useEffect(() => {
    setImgError(false);
    setIsSquareMedia(false);
  }, [item.ImageURL]);

  useEffect(() => {
    const ratingsCol = collection(firestore, "ratings");
    const q = query(ratingsCol, where("resourceId", "==", item.id));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      if (!snapshot.empty) {
        let total = 0;
        snapshot.forEach((docSnap) => {
          total += Number(docSnap.data().stars || docSnap.data().rating || 5);
        });
        setRating((total / snapshot.size).toFixed(1));
      } else {
        setRating(null);
      }
    });

    return () => {
      unsubscribe();
    };
  }, [item.id]);

  const priceVal = parseFloat(item.price as string) || 0;
  const priceUSDVal = parseFloat(item.priceUSD as string) || 0;

  const displayPrice =
    currency === "USD"
      ? priceUSDVal > 0
        ? "$" + priceUSDVal.toFixed(2)
        : ""
      : priceVal > 0
      ? "₹" + priceVal
      : "";

  const tierTag =
    priceVal > 0 || priceUSDVal > 0 ? "Paid" : item.isPro ? "Pro" : null;

  const versionsCount = item.Versions ? Object.keys(item.Versions).length : 0;
  const compatList = Array.isArray(item.compatibleWith)
    ? item.compatibleWith.slice(0, 3)
    : [];

  const hasValidImage =
    Boolean(item.ImageURL) &&
    item.ImageURL !== "assets/SM.png" &&
    !imgError;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{
        duration: 0.32,
        delay: Math.min(index * 0.04, 0.28),
        ease: [0.22, 1, 0.36, 1],
      }}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.99 }}
      onMouseMove={handleMouseMove}
      onClick={onClick}
      className="studio-card group rounded-2xl p-4 flex flex-col gap-3 cursor-pointer"
    >
      {/* Thumbnail Area */}
      <div className="relative aspect-video rounded-lg overflow-hidden bg-[#111113] border border-white/[0.06] flex items-center justify-center">
        {hasValidImage ? (
          isSquareMedia ? (
            /* Framed Studio Stage for square app icons (Ae, Pr, Ps, Ai, Me) */
            <div className="relative w-full h-full flex items-center justify-center bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.04)_0%,transparent_70%)]">
              <img
                src={item.ImageURL}
                alt={item.Title}
                loading="lazy"
                onError={() => setImgError(true)}
                className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-xl object-contain shadow-[0_8px_24px_rgba(0,0,0,0.65)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06]"
              />
            </div>
          ) : (
            <img
              src={item.ImageURL}
              alt={item.Title}
              loading="lazy"
              onLoad={(e) => {
                const { naturalWidth, naturalHeight } = e.currentTarget;
                if (naturalWidth > 0 && naturalHeight > 0) {
                  const ratio = naturalWidth / naturalHeight;
                  if (ratio < 1.25) {
                    setIsSquareMedia(true);
                  }
                }
              }}
              onError={() => setImgError(true)}
              className="w-full h-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
            />
          )
        ) : (
          /* Clean Studio Fallback Tile (when image is missing or fails to load) */
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-[radial-gradient(circle_at_top,rgba(79,141,245,0.07),transparent_65%)] px-4 text-center">
            <div className="w-11 h-11 rounded-xl bg-[#19191b] border border-white/[0.1] flex items-center justify-center text-sm font-mono font-medium text-[#ededed] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.05]">
              {getInitials(item.Title)}
            </div>
            <span className="font-mono text-[10px] text-[#85858b] truncate max-w-full">
              {CATEGORY_LABELS[collectionName] || collectionName}
            </span>
          </div>
        )}

        {/* Tier Tag (Top Left) */}
        {tierTag && (
          <div className="absolute top-2 left-2 z-10 pointer-events-none">
            <span className="bg-[#141415]/90 backdrop-blur-sm border border-white/[0.1] text-[#ededed] font-mono text-[11px] px-2 py-0.5 rounded-md">
              {tierTag}
            </span>
          </div>
        )}

        {/* Category Tag (Top Right) */}
        <div className="absolute top-2 right-2 z-10 pointer-events-none">
          <span className="bg-[#141415]/90 backdrop-blur-sm border border-white/[0.1] text-[#a1a1a6] font-mono text-[11px] px-2 py-0.5 rounded-md">
            {CATEGORY_LABELS[collectionName] || collectionName}
          </span>
        </div>

        {/* Favorite Button (Bottom Right) */}
        <motion.button
          whileTap={{ scale: 0.84 }}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(e);
          }}
          aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
          className={`absolute bottom-2 right-2 w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
            isFavorite
              ? "bg-[#141415]/95 text-[#e5484d] border border-white/[0.14]"
              : "bg-[#141415]/85 text-[#a1a1a6] border border-white/[0.1] hover:text-[#ededed] hover:bg-[#19191b]"
          }`}
        >
          <Heart
            className="w-3.5 h-3.5 transition-transform duration-200"
            strokeWidth={1.5}
            fill={isFavorite ? "currentColor" : "none"}
          />
        </motion.button>
      </div>

      {/* Content Area */}
      <div className="flex flex-col flex-1">
        <div className="flex items-start justify-between gap-2 mb-1">
          <h4 className="text-[15px] font-medium text-[#ededed] group-hover:text-white line-clamp-2 leading-snug transition-colors">
            {item.Title}
          </h4>
          {rating && (
            <span className="font-mono text-xs text-[#85858b] tabular-nums shrink-0 pt-0.5">
              {rating}
            </span>
          )}
        </div>
        <p className="text-[13px] text-[#a1a1a6] line-clamp-2 leading-relaxed mb-3 min-h-[40px]">
          {item.Description || "Pre-configured creative resource"}
        </p>

        {/* Optional Compatibility / Version Meta */}
        {(compatList.length > 0 || versionsCount > 1) && (
          <div className="flex items-center gap-1.5 mb-3 flex-wrap">
            {compatList.map((c) => (
              <span
                key={c}
                className="font-mono text-[10px] text-[#85858b] bg-[#141415] border border-white/[0.06] px-1.5 py-0.5 rounded"
              >
                {COMP_APP_TAGS[c] || c}
              </span>
            ))}
            {versionsCount > 1 && (
              <span className="font-mono text-[10px] text-[#85858b] inline-flex items-center gap-1 ml-auto tabular-nums">
                <Layers className="w-3 h-3" strokeWidth={1.5} />
                {versionsCount} builds
              </span>
            )}
          </div>
        )}

        {/* Footer (Price & CTA) */}
        <div className="flex items-center justify-between mt-auto pt-3 border-t border-white/[0.06]">
          <span className="font-mono text-sm font-medium text-[#ededed] tabular-nums">
            {priceVal > 0 || priceUSDVal > 0 ? displayPrice : "Free"}
          </span>

          <button
            className="h-8 px-3 rounded-lg bg-[#232325] group-hover:bg-[#ededed] border border-white/[0.08] group-hover:border-[#ededed] text-[#ededed] group-hover:text-[#141415] text-xs font-medium transition-colors inline-flex items-center gap-1"
            onClick={(e) => {
              e.stopPropagation();
              onClick();
            }}
          >
            <span>View details</span>
            <ArrowUpRight className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </motion.div>
  );
};

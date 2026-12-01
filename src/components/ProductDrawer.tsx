"use client";

import React, { useEffect, useState, useMemo } from "react";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { firestore } from "../utils/firebase";
import { useAuth } from "../context/AuthContext";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Download,
  Link2,
  Check,
  Star,
  ListChecks,
  ShieldCheck,
  Zap,
  CheckCircle2,
  ChevronDown,
  Sparkles,
} from "lucide-react";

interface Version {
  Name: string;
  Link: string;
  Description?: string;
  price?: number | string;
}

export interface ResourceItem {
  id: string;
  Title: string;
  Description?: string;
  DownloadDescription?: string;
  ImageURL?: string;
  price?: string | number;
  priceUSD?: string | number;
  isPro?: boolean;
  compatibleWith?: string[];
  Versions?: Version[];
  hasSubItems?: boolean;
  subItemsButtonText?: string;
  extraImages?: string[];
  presets?: string[];
  ownerUid?: string;
  isFlatCreatorProduct?: boolean;
  features?: { title: string; description: string; imageUrl: string }[];
}

interface ProductDrawerProps {
  isOpen: boolean;
  item: ResourceItem | null;
  collectionName: string | null;
  onClose: () => void;
  currency: "INR" | "USD";
  onDownload: (version: Version | null) => void;
  onShowSubItems: () => void;
  onToast: (msg: string, type: "success" | "error" | "info") => void;
}

function getRecommendedIndex(versions: Version[]): number {
  if (versions.length <= 1) return 0;
  let bestIdx = versions.length - 1;
  let bestScore = -1;
  versions.forEach((v, idx) => {
    const name = v?.Name || "";
    const yearMatch = name.match(/\b(20\d{2})\b/);
    if (yearMatch) {
      const score = parseInt(yearMatch[1], 10) * 10000;
      if (score >= bestScore) {
        bestScore = score;
        bestIdx = idx;
      }
      return;
    }
    const verMatch = name.match(/v?(\d+)(?:\.(\d+))?(?:\.(\d+))?/i);
    if (verMatch) {
      const score =
        parseInt(verMatch[1] || "0", 10) * 10000 +
        parseInt(verMatch[2] || "0", 10) * 100 +
        parseInt(verMatch[3] || "0", 10);
      if (score >= bestScore) {
        bestScore = score;
        bestIdx = idx;
      }
    }
  });
  return bestIdx;
}

function getCompactVersionLabel(name: string, productTitle: string): string {
  const cleaned = name.trim();
  const titleWords = productTitle
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 2);
  let short = cleaned;
  for (const word of titleWords) {
    const re = new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "ig");
    short = short.replace(re, "");
  }
  short = short.replace(/\s+/g, " ").trim();
  return short.length >= 2 && short.length <= 20 ? short : cleaned;
}

export const ProductDrawer: React.FC<ProductDrawerProps> = ({
  isOpen,
  item,
  collectionName,
  onClose,
  currency,
  onDownload,
  onShowSubItems,
}) => {
  const { userProfile } = useAuth();
  const isCreatorProduct =
    item?.isFlatCreatorProduct || (item?.ownerUid && item?.ownerUid !== "platform");
  const [copied, setCopied] = useState(false);
  const [descOpen, setDescOpen] = useState(true);
  const [selectedVersionIndex, setSelectedVersionIndex] = useState(0);
  const [ratingSummary, setRatingSummary] = useState<{
    average?: number;
    count?: number;
    versions?: Record<string, { average: number; count: number }>;
  } | null>(null);

  const versions = useMemo(
    () => (item?.Versions ? Object.values(item.Versions) : []),
    [item?.Versions]
  );
  const recommendedIndex = useMemo(() => getRecommendedIndex(versions), [versions]);

  useEffect(() => {
    setSelectedVersionIndex(recommendedIndex);
  }, [item?.id, recommendedIndex]);

  useEffect(() => {
    if (!item) return;

    const ratingsCol = collection(firestore, "ratings");
    const q = query(ratingsCol, where("resourceId", "==", item.id));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      if (!snapshot.empty) {
        let total = 0;
        const count = snapshot.size;
        const versionsMap: Record<string, { total: number; count: number }> = {};

        snapshot.forEach((docSnap) => {
          const ratingData = docSnap.data();
          const stars = Number(ratingData.stars || ratingData.rating || 5);
          total += stars;

          const rawVersion = ratingData.version || "Direct Download";
          const safeVName = rawVersion.replace(/[.#$\[\]]/g, "_");
          if (!versionsMap[safeVName]) {
            versionsMap[safeVName] = { total: 0, count: 0 };
          }
          versionsMap[safeVName].total += stars;
          versionsMap[safeVName].count += 1;
        });

        const versionsResult: Record<string, { average: number; count: number }> = {};
        for (const key in versionsMap) {
          versionsResult[key] = {
            average: versionsMap[key].total / versionsMap[key].count,
            count: versionsMap[key].count,
          };
        }

        setRatingSummary({
          average: total / count,
          count: count,
          versions: versionsResult,
        });
      } else {
        setRatingSummary(null);
      }
    });

    return () => {
      unsubscribe();
    };
  }, [item]);

  if (!item || !isOpen) return null;

  const categoryMap: Record<string, string> = {
    adobeSoftware: "Adobe Software",
    plugins: "Plugins",
    scripts: "Scripts & Extensions",
    assets: "VFX Assets",
    courses: "Courses",
    utilities: "Utilities",
  };

  const displayCategory = collectionName
    ? categoryMap[collectionName] || collectionName
    : "Resource";

  const priceVal = parseFloat(item.price as string) || 0;
  const priceUSDVal = parseFloat(item.priceUSD as string) || 0;
  const activePrice = currency === "INR" ? priceVal : priceUSDVal;

  const handleCopyLink = () => {
    const url = new URL(window.location.origin + window.location.pathname);
    url.searchParams.set("item", item.id);
    url.searchParams.set("col", collectionName || "");

    navigator.clipboard
      .writeText(url.toString())
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch((err) => {
        console.error("Could not copy link:", err);
      });
  };

  const selectedVersion = versions[selectedVersionIndex] || versions[0] || null;
  const selectedSafeName = selectedVersion
    ? selectedVersion.Name.replace(/[.#$\[\]]/g, "_")
    : "";
  const selectedVerRating = selectedSafeName
    ? ratingSummary?.versions?.[selectedSafeName]
    : undefined;
  const isSelectedRec = versions.length > 1 && selectedVersionIndex === recommendedIndex;

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 bg-black/75 z-[19999]"
            onClick={onClose}
          />
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-[20000] bg-[#141415] flex flex-col overflow-y-auto"
          >
            {/* Header bar */}
            <div className="h-14 px-5 border-b border-white/[0.08] flex justify-between items-center bg-[#0f0f10]/90 backdrop-blur-md sticky top-0 z-50 shrink-0">
              <button
                onClick={onClose}
                className="text-[#a1a1a6] hover:text-[#ededed] transition-colors inline-flex items-center gap-2 text-xs font-medium"
              >
                <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
                <span>Back to catalog</span>
              </button>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-[#4f8df5]">
                  {displayCategory}
                </span>
                <span className="font-mono text-xs text-[#85858b] bg-[#19191b] border border-white/[0.08] px-2 py-0.5 rounded">
                  {item.isPro ? "Pro" : "Free"}
                </span>
              </div>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 p-6 md:p-10">
              <div className="max-w-6xl mx-auto w-full">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 mb-12 items-start">
                  {/* Left Side: Images + All Releases */}
                  <div className="lg:col-span-7 flex flex-col gap-5">
                    <div className="bg-[#19191b] border border-white/[0.08] rounded-2xl p-2">
                      <div className="aspect-video w-full rounded-lg overflow-hidden bg-[#111113]">
                        <img
                          src={item.ImageURL || "assets/SM.png"}
                          className="w-full h-full object-cover"
                          alt={item.Title}
                        />
                      </div>
                    </div>
                    {item.extraImages && item.extraImages.length > 0 && (
                      <div className="flex gap-3 overflow-x-auto pb-2">
                        {item.extraImages.map((imgUrl, idx) => (
                          <div
                            key={idx}
                            className="w-24 aspect-video rounded-lg overflow-hidden border border-white/[0.08] shrink-0 bg-[#19191b]"
                          >
                            <img src={imgUrl} className="w-full h-full object-cover" alt="" />
                          </div>
                        ))}
                      </div>
                    )}

                    {versions.length > 1 && (
                      <div className="bg-[#19191b] border border-white/[0.08] rounded-2xl overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
                          <span className="text-sm font-medium text-[#ededed]">
                            All available versions
                          </span>
                          <span className="font-mono text-xs text-[#85858b] tabular-nums">
                            {versions.length} releases
                          </span>
                        </div>
                        <div className="divide-y divide-white/[0.06]">
                          {versions.map((v, idx) => {
                            const isSelected = idx === selectedVersionIndex;
                            const isRec = idx === recommendedIndex;
                            return (
                              <div
                                key={idx}
                                onClick={() => setSelectedVersionIndex(idx)}
                                className={`px-5 py-3 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                                  isSelected ? "bg-[#232325]" : "hover:bg-white/[0.02]"
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono text-[11px] text-[#85858b] tabular-nums">
                                      Rev {idx + 1}
                                    </span>
                                    <span className="text-[13px] font-medium text-[#ededed] truncate">
                                      {v.Name}
                                    </span>
                                    {isRec && (
                                      <span className="font-mono text-[10px] text-[#4cc38a] bg-[#4cc38a]/10 border border-[#4cc38a]/25 px-1.5 py-0.5 rounded">
                                        Recommended
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-[#85858b] mt-0.5 truncate">
                                    {v.Description || "Direct cloud mirror"}
                                  </p>
                                </div>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedVersionIndex(idx);
                                    onDownload(v);
                                  }}
                                  className="h-8 px-3 rounded-lg bg-[#141415] hover:bg-[#ededed] text-[#ededed] hover:text-[#141415] border border-white/[0.08] text-xs font-medium transition-colors shrink-0 inline-flex items-center gap-1.5"
                                >
                                  <Download className="w-3.5 h-3.5" strokeWidth={1.5} />
                                  <span>Download</span>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right Side: Details & Compact Version Picker */}
                  <div className="lg:col-span-5 flex flex-col bg-[#19191b] p-6 rounded-2xl border border-white/[0.08] h-max space-y-5 lg:sticky lg:top-20">
                    <div>
                      <h2 className="text-2xl md:text-3xl font-medium text-[#ededed] mb-2 leading-tight tracking-[-0.02em]">
                        {item.Title}
                      </h2>

                      <div className="flex items-center justify-between gap-3">
                        {ratingSummary?.average ? (
                          <div className="flex items-center gap-2 text-xs">
                            <div className="flex text-[#e5a93c] gap-0.5">
                              {Array(5)
                                .fill(0)
                                .map((_, i) => (
                                  <Star
                                    key={i}
                                    className="w-3.5 h-3.5"
                                    strokeWidth={1.5}
                                    fill={
                                      i < Math.round(ratingSummary.average || 0)
                                        ? "currentColor"
                                        : "none"
                                    }
                                  />
                                ))}
                            </div>
                            <span className="font-mono text-[#ededed] tabular-nums">
                              {Number(ratingSummary.average).toFixed(1)}
                            </span>
                            <span className="text-[#85858b] tabular-nums">
                              ({ratingSummary.count} reviews)
                            </span>
                          </div>
                        ) : (
                          <span className="font-mono text-xs text-[#85858b]">
                            No reviews yet
                          </span>
                        )}

                        {isCreatorProduct && activePrice > 0 && (
                          <span className="font-mono text-lg font-medium text-[#ededed] tabular-nums">
                            {currency === "USD"
                              ? `$${activePrice.toFixed(2)}`
                              : `₹${activePrice}`}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Description */}
                    <div className="border-t border-white/[0.08] pt-4">
                      <button
                        type="button"
                        onClick={() => setDescOpen((prev) => !prev)}
                        className="w-full flex items-center justify-between text-xs font-medium text-[#a1a1a6] hover:text-[#ededed] transition-colors"
                      >
                        <span>Description</span>
                        <ChevronDown
                          className={`w-4 h-4 transition-transform duration-200 ${
                            descOpen ? "rotate-180" : ""
                          }`}
                          strokeWidth={1.5}
                        />
                      </button>
                      {descOpen && (
                        <p className="text-sm text-[#a1a1a6] leading-relaxed mt-2 whitespace-pre-wrap">
                          {item.Description ||
                            "Pre-configured creative resource for editing workflows."}
                        </p>
                      )}
                    </div>

                    {/* Preset List */}
                    {item.presets && item.presets.length > 0 && (
                      <div className="border-t border-white/[0.08] pt-4">
                        <h4 className="text-xs font-medium text-[#a1a1a6] mb-3">
                          Included items
                        </h4>
                        <ul className="space-y-2 text-sm text-[#a1a1a6] list-disc pl-4">
                          {item.presets.map((preset, idx) => (
                            <li key={idx}>{preset}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Compact Version Picker + Single Action Card */}
                    <div className="border-t border-white/[0.08] pt-4 space-y-3">
                      {versions.length > 0 ? (
                        <>
                          {versions.length > 1 && (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-medium text-[#a1a1a6]">
                                  Select version
                                </span>
                                <span className="font-mono text-xs text-[#85858b] tabular-nums">
                                  {versions.length} available
                                </span>
                              </div>
                              <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto custom-scrollbar">
                                {versions.map((v, idx) => {
                                  const isSelected = idx === selectedVersionIndex;
                                  const isRec = idx === recommendedIndex;
                                  return (
                                    <button
                                      key={idx}
                                      type="button"
                                      onClick={() => setSelectedVersionIndex(idx)}
                                      className={`px-2.5 py-1.5 rounded-lg text-xs font-mono transition-colors inline-flex items-center gap-1.5 ${
                                        isSelected
                                          ? "bg-[#232325] border border-[#4f8df5]/60 text-[#ededed]"
                                          : "bg-[#141415] border border-white/[0.06] text-[#a1a1a6] hover:text-[#ededed]"
                                      }`}
                                    >
                                      {isRec && (
                                        <span className="w-1.5 h-1.5 rounded-full bg-[#4cc38a]" />
                                      )}
                                      <span>{getCompactVersionLabel(v.Name, item.Title)}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {selectedVersion && (
                            <div className="p-4 rounded-xl bg-[#141415] border border-white/[0.08] space-y-3">
                              <div className="flex justify-between items-start gap-2">
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono text-[11px] text-[#85858b] bg-[#19191b] border border-white/[0.08] px-1.5 py-0.5 rounded">
                                      Rev {selectedVersionIndex + 1}
                                    </span>
                                    {isSelectedRec && (
                                      <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#4cc38a] bg-[#4cc38a]/10 border border-[#4cc38a]/25 px-1.5 py-0.5 rounded">
                                        <Sparkles className="w-2.5 h-2.5" strokeWidth={1.5} />
                                        Recommended
                                      </span>
                                    )}
                                  </div>
                                  <h5 className="text-[#ededed] font-mono font-medium text-sm mt-2">
                                    {selectedVersion.Name}
                                  </h5>
                                  <p className="text-[#85858b] text-xs mt-1">
                                    {selectedVersion.Description ||
                                      (isSelectedRec
                                        ? "Latest recommended build · Direct cloud mirror"
                                        : "Direct cloud mirror")}
                                  </p>
                                </div>

                                {selectedVerRating?.average && (
                                  <span className="inline-flex items-center gap-1 font-mono text-xs text-[#85858b] tabular-nums">
                                    <Star
                                      className="w-3 h-3 text-[#e5a93c]"
                                      strokeWidth={1.5}
                                      fill="currentColor"
                                    />
                                    {selectedVerRating.average.toFixed(1)}
                                  </span>
                                )}
                              </div>

                              <motion.button
                                whileTap={{ scale: 0.98 }}
                                onClick={() => onDownload(selectedVersion)}
                                className="w-full h-10 bg-[#ededed] hover:bg-white text-[#141415] rounded-lg font-medium text-xs transition-colors flex items-center justify-center gap-2"
                              >
                                <Download className="w-3.5 h-3.5" strokeWidth={1.5} />
                                <span>
                                  {(!selectedVersion.price && !item?.price) ||
                                  Number(selectedVersion.price || item?.price || 0) === 0
                                    ? `Download ${getCompactVersionLabel(selectedVersion.Name, item.Title)}`
                                    : userProfile?.isPaid ||
                                      !!userProfile?.purchased?.["PRO_BUNDLE"] ||
                                      (item?.id && userProfile?.purchased?.[item.id]) ||
                                      userProfile?.role === "admin" ||
                                      userProfile?.role === "creator"
                                    ? "Download"
                                    : "Buy now"}
                                </span>
                              </motion.button>
                            </div>
                          )}
                        </>
                      ) : (
                        <motion.button
                          whileTap={{ scale: 0.98 }}
                          onClick={() => onDownload(null)}
                          className="w-full h-11 bg-[#ededed] hover:bg-white text-[#141415] font-medium rounded-lg flex justify-center items-center gap-2 transition-colors text-sm"
                        >
                          <Download className="w-4 h-4" strokeWidth={1.5} />
                          <span>
                            {!item?.price || Number(item?.price) === 0
                              ? "Download"
                              : userProfile?.isPaid ||
                                !!userProfile?.purchased?.["PRO_BUNDLE"] ||
                                (item?.id && userProfile?.purchased?.[item.id]) ||
                                userProfile?.role === "admin" ||
                                userProfile?.role === "creator"
                              ? "Download"
                              : "Buy now"}
                          </span>
                        </motion.button>
                      )}
                    </div>

                    {/* Secondary Actions */}
                    <div className="space-y-2 pt-2">
                      {item.hasSubItems && (
                        <button
                          onClick={onShowSubItems}
                          className="w-full h-10 bg-[#232325] hover:bg-[#2c2c30] border border-white/[0.08] text-[#ededed] font-medium rounded-lg flex justify-center items-center gap-2 transition-colors text-xs"
                        >
                          <ListChecks className="w-4 h-4" strokeWidth={1.5} />
                          <span>{item.subItemsButtonText || "View included resources"}</span>
                        </button>
                      )}

                      <button
                        onClick={handleCopyLink}
                        className="w-full h-9 bg-[#141415] border border-white/[0.08] hover:border-white/[0.16] text-[#a1a1a6] hover:text-[#ededed] font-medium rounded-lg flex justify-center items-center gap-2 transition-colors text-xs"
                      >
                        {copied ? (
                          <Check className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.5} />
                        ) : (
                          <Link2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                        )}
                        <span>{copied ? "Link copied" : "Copy link"}</span>
                      </button>
                    </div>

                    {/* Highlights Footer */}
                    <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/[0.08] text-center">
                      <div>
                        <Zap className="w-4 h-4 text-[#85858b] mx-auto mb-1.5" strokeWidth={1.5} />
                        <div className="text-xs font-medium text-[#ededed]">Instant access</div>
                        <div className="text-[11px] text-[#85858b] mt-0.5">Direct link</div>
                      </div>
                      <div>
                        <ShieldCheck className="w-4 h-4 text-[#85858b] mx-auto mb-1.5" strokeWidth={1.5} />
                        <div className="text-xs font-medium text-[#ededed]">Encrypted</div>
                        <div className="text-[11px] text-[#85858b] mt-0.5">Verified mirror</div>
                      </div>
                      <div>
                        <CheckCircle2 className="w-4 h-4 text-[#85858b] mx-auto mb-1.5" strokeWidth={1.5} />
                        <div className="text-xs font-medium text-[#ededed]">Tested</div>
                        <div className="text-[11px] text-[#85858b] mt-0.5">Clean package</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Features Zig-Zag Layout */}
                {item.features && item.features.length > 0 && (
                  <div className="pt-12 pb-8 w-full border-t border-white/[0.08] space-y-16">
                    {item.features.map((feature, idx) => {
                      const isEven = idx % 2 === 0;
                      return (
                        <div
                          key={idx}
                          className={`grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12 items-center ${
                            isEven ? "" : "md:[direction:rtl]"
                          }`}
                        >
                          <div className="bg-[#19191b] border border-white/[0.08] rounded-2xl p-2 md:[direction:ltr]">
                            <div className="relative aspect-video rounded-lg overflow-hidden bg-[#111113]">
                              {feature.imageUrl ? (
                                <img
                                  src={feature.imageUrl}
                                  alt={feature.title}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-xs text-[#85858b]">
                                  No preview
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-col gap-3 md:[direction:ltr]">
                            <h2 className="text-2xl lg:text-3xl font-medium tracking-[-0.01em] text-[#ededed] leading-tight">
                              {feature.title}
                            </h2>
                            <p className="text-sm lg:text-base text-[#a1a1a6] leading-relaxed">
                              {feature.description}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

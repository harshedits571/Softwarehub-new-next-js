"use client";

import React, { useState, useMemo } from "react";
import { CatalogCard, ResourceItem } from "./CatalogCard";
import { motion, AnimatePresence } from "framer-motion";
import { SearchX } from "lucide-react";

interface CatalogGridProps {
  data: {
    adobeSoftware: ResourceItem[];
    plugins: ResourceItem[];
    scripts: ResourceItem[];
    assets: ResourceItem[];
    utilities: ResourceItem[];
    courses: ResourceItem[];
    creator_product?: ResourceItem[];
  };
  sectionNames?: Record<string, string>;
  searchQuery: string;
  currency: "INR" | "USD";
  favorites: Record<string, boolean>;
  onToggleFavorite: (itemId: string, itemData: any, type: string) => void;
  onItemClick: (collectionName: string, itemId: string) => void;
  activeTab?: string;
  onClearSearch?: () => void;
  isLoadingSearch?: boolean;
}

const DEFAULT_SECTION_NAMES: Record<string, string> = {
  adobeSoftware: "Adobe Software",
  plugins: "Plugins",
  scripts: "Scripts & Extensions",
  assets: "VFX Assets",
  utilities: "Utilities",
  courses: "Courses",
  creator_product: "Community Creations",
};

type PriceFilter = "all" | "free" | "paid";

export const CatalogGrid: React.FC<CatalogGridProps> = ({
  data,
  sectionNames = {},
  searchQuery,
  currency,
  favorites,
  onToggleFavorite,
  onItemClick,
  activeTab,
  onClearSearch,
  isLoadingSearch = false,
}) => {
  const [priceFilter, setPriceFilter] = useState<PriceFilter>("all");

  const getSectionTitle = (key: string) => {
    const custom = sectionNames[key]?.trim();
    if (!custom || custom.toLowerCase() === key.toLowerCase()) {
      return DEFAULT_SECTION_NAMES[key] || key;
    }
    return custom;
  };

  const sections = useMemo(
    () =>
      [
        { id: "software", key: "adobeSoftware", sub: "Pre-configured design tools ready for production" },
        { id: "plugins", key: "plugins", sub: "Third-party plug-in integrations for visual effects" },
        { id: "scripts", key: "scripts", sub: "Custom automation scripts and panel extensions" },
        { id: "assets", key: "assets", sub: "Sound packs, transition elements, and textures" },
        { id: "utilities", key: "utilities", sub: "System tools, codecs, and configuration utilities" },
        { id: "courses", key: "courses", sub: "Step-by-step editing and motion design courses" },
        { id: "community", key: "creator_product", sub: "Assets, tools, and courses built by community creators" },
      ] as const,
    []
  );

  const trimmedQuery = searchQuery.trim().toLowerCase();

  const filterItems = (items: ResourceItem[], sectionTitle: string) => {
    return items.filter((item) => {
      if (trimmedQuery) {
        const versionText = Array.isArray((item as any).Versions)
          ? (item as any).Versions.map((v: any) => v.Name || v.name || "").join(" ").toLowerCase()
          : "";
        const compatText = Array.isArray((item as any).compatibleWith)
          ? (item as any).compatibleWith.join(" ").toLowerCase()
          : "";
        const matchesQuery =
          item.Title?.toLowerCase().includes(trimmedQuery) ||
          item.Description?.toLowerCase().includes(trimmedQuery) ||
          (item as any).Category?.toLowerCase().includes(trimmedQuery) ||
          sectionTitle.toLowerCase().includes(trimmedQuery) ||
          versionText.includes(trimmedQuery) ||
          compatText.includes(trimmedQuery);
        if (!matchesQuery) return false;
      }

      if (priceFilter !== "all") {
        const priceINR = parseFloat(item.price as string) || 0;
        const priceUSD = parseFloat(item.priceUSD as string) || 0;
        const isPaid = priceINR > 0 || priceUSD > 0;
        if (priceFilter === "free" && isPaid) return false;
        if (priceFilter === "paid" && !isPaid) return false;
      }

      return true;
    });
  };

  const totalSearchMatches = useMemo(() => {
    if (!trimmedQuery) return 0;
    return sections.reduce((sum, sec) => {
      const rawItems = data[sec.key] || [];
      return sum + filterItems(rawItems, getSectionTitle(sec.key)).length;
    }, 0);
  }, [trimmedQuery, data, priceFilter, sections, sectionNames]);

  const filterOptions: { id: PriceFilter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "free", label: "Free" },
    { id: "paid", label: "Paid" },
  ];

  return (
    <div className="space-y-12">
      {trimmedQuery && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
          <div>
            <h2 className="text-xl sm:text-2xl font-medium text-[#ededed] tracking-[-0.01em]">
              Search results for &ldquo;{searchQuery.trim()}&rdquo;
            </h2>
            <p className="text-xs sm:text-sm text-[#85858b] mt-0.5 tabular-nums">
              {totalSearchMatches} {totalSearchMatches === 1 ? "item" : "items"} found across all categories
            </p>
          </div>
          {onClearSearch && (
            <button
              type="button"
              onClick={onClearSearch}
              className="self-start sm:self-auto px-3 py-1.5 rounded-lg bg-[#19191b] hover:bg-[#232325] border border-white/[0.08] text-xs font-medium text-[#a1a1a6] hover:text-[#ededed] transition-colors"
            >
              Clear search
            </button>
          )}
        </div>
      )}

      {trimmedQuery && isLoadingSearch && totalSearchMatches === 0 && (
        <div className="rounded-2xl border border-white/[0.08] bg-[#19191b] py-14 px-6 text-center">
          <div className="w-6 h-6 border-2 border-white/[0.1] border-t-[#4f8df5] rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs text-[#85858b]">Searching across all categories...</p>
        </div>
      )}

      {trimmedQuery && !isLoadingSearch && totalSearchMatches === 0 && (
        <div className="rounded-2xl border border-white/[0.08] bg-[#19191b] py-14 px-6 text-center">
          <SearchX className="w-6 h-6 text-[#85858b] mx-auto mb-2.5" strokeWidth={1.5} />
          <p className="text-sm text-[#ededed] font-medium">
            No matching tools or assets found
          </p>
          <p className="text-xs text-[#85858b] mt-1">
            Try searching a different keyword across Software, Plugins, Scripts, Assets, Utilities, or Courses.
          </p>
          {onClearSearch && (
            <button
              type="button"
              onClick={onClearSearch}
              className="mt-4 px-4 py-2 rounded-lg bg-[#ededed] hover:bg-white text-[#141415] text-xs font-medium transition-colors"
            >
              Reset search
            </button>
          )}
        </div>
      )}

      {sections.map((section) => {
        const sectionTitle = getSectionTitle(section.key);
        const rawItems = data[section.key] || [];
        const filteredItems = filterItems(rawItems, sectionTitle);

        if (trimmedQuery && filteredItems.length === 0) return null;
        if (!trimmedQuery && activeTab && section.id !== activeTab) return null;

        return (
          <section key={section.id} id={section.id} className="scroll-mt-24">
            <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-4">
              <div>
                <h2 className="text-2xl font-medium text-[#ededed] tracking-[-0.01em]">
                  {sectionTitle}
                </h2>
                <p className="text-sm text-[#a1a1a6] mt-1">{section.sub}</p>
              </div>

              <div className="flex items-center gap-3 self-start sm:self-auto">
                {/* Interactive Segmented Price Filter */}
                <div className="inline-flex items-center p-1 rounded-lg bg-[#19191b] border border-white/[0.08]">
                  {filterOptions.map((opt) => {
                    const selected = priceFilter === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPriceFilter(opt.id)}
                        className={`relative px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                          selected ? "text-[#ededed]" : "text-[#85858b] hover:text-[#a1a1a6]"
                        }`}
                      >
                        {selected && (
                          <motion.span
                            layoutId={`catalog-filter-${section.id}`}
                            transition={{ type: "spring", stiffness: 420, damping: 34 }}
                            className="absolute inset-0 bg-[#232325] border border-white/[0.08] rounded-md -z-0"
                          />
                        )}
                        <span className="relative z-10">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>

                <span className="font-mono text-xs text-[#85858b] tabular-nums shrink-0">
                  {filteredItems.length} {filteredItems.length === 1 ? "item" : "items"}
                </span>
              </div>
            </div>

            {filteredItems.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-[#19191b] py-12 px-6 text-center">
                <SearchX className="w-5 h-5 text-[#85858b] mx-auto mb-2" strokeWidth={1.5} />
                <p className="text-sm text-[#a1a1a6]">
                  {rawItems.length === 0
                    ? `No items in ${sectionTitle} yet.`
                    : `No ${priceFilter} items in ${sectionTitle}.`}
                </p>
              </div>
            ) : (
              <motion.div
                layout
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
              >
                <AnimatePresence mode="popLayout">
                  {filteredItems.map((item, idx) => (
                    <CatalogCard
                      key={item.id}
                      item={item}
                      index={idx}
                      collectionName={section.key}
                      currency={currency}
                      isFavorite={!!favorites[item.id]}
                      onToggleFavorite={() =>
                        onToggleFavorite(item.id, item, section.key)
                      }
                      onClick={() => onItemClick(section.key, item.id)}
                    />
                  ))}
                </AnimatePresence>
              </motion.div>
            )}
          </section>
        );
      })}
    </div>
  );
};

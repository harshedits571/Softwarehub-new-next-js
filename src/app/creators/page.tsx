"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { collection, query, where, getDocs } from "firebase/firestore";
import { firestore } from "../../utils/firebase";
import { LegalLayout } from "../../components/LegalLayout";
import { motion } from "framer-motion";
import { ArrowRight, Store } from "lucide-react";

interface Creator {
  uid: string;
  name?: string;
  email?: string;
  creatorDetails?: {
    bio?: string;
    displayName?: string;
    avatarUrl?: string;
    bannerUrl?: string;
    supportEmail?: string;
  };
}

export default function CreatorsDirectory() {
  const [creators, setCreators] = useState<Creator[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCreators = async () => {
      try {
        const q = query(
          collection(firestore, "users"),
          where("role", "==", "creator"),
          where("isCreatorApproved", "==", true)
        );
        const snap = await getDocs(q);
        const list: Creator[] = [];
        snap.forEach((docSnap) => {
          list.push({
            uid: docSnap.id,
            ...docSnap.data(),
          });
        });
        setCreators(list);
      } catch (err) {
        console.error("Failed to load creators:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchCreators();
  }, []);

  return (
    <LegalLayout
      title="Creator storefronts"
      subtitle="Browse tools, presets, and packs built by verified community editors."
    >
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-6 space-y-4"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-[#232325] skeleton-shimmer" />
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-1/3 rounded bg-[#232325] skeleton-shimmer" />
                  <div className="h-3 w-1/4 rounded bg-[#232325] skeleton-shimmer" />
                </div>
              </div>
              <div className="h-3 w-full rounded bg-[#232325] skeleton-shimmer" />
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          {creators.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {creators.map((creator, index) => {
                const details = creator.creatorDetails || {};
                const displayName =
                  details.displayName || creator.name || "Creator";
                const bio =
                  details.bio ||
                  "Verified marketplace creator building editing assets.";
                const avatar = details.avatarUrl || "";

                return (
                  <motion.div
                    key={creator.uid}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.3,
                      delay: Math.min(index * 0.05, 0.25),
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    whileHover={{ y: -2 }}
                    className="studio-card rounded-2xl p-6 flex flex-col justify-between"
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-14 h-14 rounded-full bg-[#232325] border border-white/[0.08] flex items-center justify-center font-medium text-[#ededed] overflow-hidden shrink-0">
                        {avatar ? (
                          <img
                            src={avatar}
                            alt={displayName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-base">
                            {displayName[0].toUpperCase()}
                          </span>
                        )}
                      </div>

                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-medium text-[#ededed] truncate">
                            {displayName}
                          </h3>
                          <span className="font-mono text-[11px] text-[#4cc38a] shrink-0">
                            Verified
                          </span>
                        </div>
                        <p className="text-xs text-[#a1a1a6] line-clamp-3 leading-relaxed">
                          {bio}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 pt-4 border-t border-white/[0.06] flex justify-end">
                      <Link
                        href={`/creator/${creator.uid}`}
                        className="h-9 px-4 bg-[#232325] hover:bg-[#ededed] text-[#ededed] hover:text-[#141415] rounded-lg text-xs font-medium transition-colors border border-white/[0.08] inline-flex items-center gap-1.5 group"
                      >
                        <span>Visit storefront</span>
                        <ArrowRight
                          className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                          strokeWidth={1.5}
                        />
                      </Link>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-16 bg-[#19191b] border border-white/[0.08] rounded-2xl">
              <div className="w-12 h-12 rounded-xl bg-[#232325] border border-white/[0.08] flex items-center justify-center mx-auto mb-4 text-[#85858b]">
                <Store className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <h3 className="text-base font-medium text-[#ededed] mb-1">
                No creators active yet
              </h3>
              <p className="text-xs text-[#85858b] max-w-sm mx-auto leading-relaxed">
                Creator storefronts will appear here once approved.
              </p>
            </div>
          )}
        </div>
      )}
    </LegalLayout>
  );
}

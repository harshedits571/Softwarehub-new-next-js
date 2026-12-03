"use client";

import React, { useState, useEffect } from "react";
import { doc, getDoc, setDoc, Timestamp } from "firebase/firestore";
import { firestore } from "../../../../utils/firebase";
import { motion, AnimatePresence } from "framer-motion";
import { useAdminDialog } from "../AdminDialogContext";
import { Tags, Check, Save, Eye, X, CheckCircle2 } from "lucide-react";

interface PlanConfig {
  id: string;
  name: string;
  tagline: string;
  badge?: string;
  price: number;
  originalPrice: number;
  usdPrice: number;
  maxMachines: number;
  features: string[];
  enabled: boolean;
  popular?: boolean;
}

interface PlanFeatureFlags {
  fileAccess: boolean;
  quickDrop: boolean;
  screenMirror: boolean;
  liveAudio: boolean;
  powerControls: boolean;
  systemMonitor: boolean;
  publicSharing: boolean;
  familySharing: boolean;
}

const FEATURE_CATALOG: { key: keyof PlanFeatureFlags; label: string; desc: string }[] = [
  { key: "fileAccess", label: "File Access & Explorer", desc: "Browse drives, download, upload, search, thumbnails, recycle bin" },
  { key: "quickDrop", label: "QuickDrop & P2P Stream", desc: "Device radar, instant file drop, text beam, live P2P streaming" },
  { key: "screenMirror", label: "Screen Mirror & Remote Input", desc: "Live 60 FPS screen view, screenshots, mouse & keyboard control" },
  { key: "liveAudio", label: "Live Mic & Speaker Audio", desc: "Real-time audio streaming from the host PC" },
  { key: "powerControls", label: "Remote Power & Timers", desc: "Shutdown, restart, sleep, lock PC, monitor off & sleep timers" },
  { key: "systemMonitor", label: "Task Manager & Volume Mixer", desc: "Live CPU/RAM stats, process killer, per-app volume & media keys" },
  { key: "publicSharing", label: "Public Share Links", desc: "Create password-protected or one-time public download links" },
  { key: "familySharing", label: "Multi-User Family Sharing", desc: "Create scoped family accounts with independent PINs" },
];

const DEFAULT_FEATURE_MATRIX: Record<string, PlanFeatureFlags> = {
  trial: {
    fileAccess: true,
    quickDrop: true,
    screenMirror: true,
    liveAudio: true,
    powerControls: true,
    systemMonitor: true,
    publicSharing: true,
    familySharing: true,
  },
  starter: {
    fileAccess: true,
    quickDrop: true,
    screenMirror: false,
    liveAudio: false,
    powerControls: false,
    systemMonitor: false,
    publicSharing: true,
    familySharing: true,
  },
  pro: {
    fileAccess: true,
    quickDrop: true,
    screenMirror: true,
    liveAudio: true,
    powerControls: true,
    systemMonitor: true,
    publicSharing: true,
    familySharing: true,
  },
  family: {
    fileAccess: true,
    quickDrop: true,
    screenMirror: true,
    liveAudio: true,
    powerControls: true,
    systemMonitor: true,
    publicSharing: true,
    familySharing: true,
  },
};

const DEFAULT_PRICING: Record<string, PlanConfig> = {
  starter: {
    id: "starter",
    name: "Starter Edition",
    tagline: "Essential private cloud for everyday phone-to-PC access",
    price: 499,
    originalPrice: 999,
    usdPrice: 9.99,
    maxMachines: 1,
    features: [
      "1 Windows PC License",
      "Unlimited Personal Storage",
      "Native Desktop File Explorer",
      "QuickDrop P2P File Sharing",
      "4-Digit Master PIN Lock",
      "Lifetime Free Updates",
    ],
    enabled: true,
  },
  pro: {
    id: "pro",
    name: "Pro Security Edition",
    tagline: "Powerhouse private cloud with remote screen control & 4K media",
    badge: "MOST POPULAR",
    popular: true,
    price: 999,
    originalPrice: 1999,
    usdPrice: 19.99,
    maxMachines: 2,
    features: [
      "2 Windows PC Licenses (Work + Home)",
      "4K Hardware-Accelerated Video Transcoder",
      "60 FPS Low-Latency Screen Mirroring",
      "Native Windows Audio Mixer (Per-App)",
      "Automated Cloudflare SSL Zero-Config Tunnel",
      "Telegram & Discord Security Bot Alerts",
      "Secret Emergency Word Access",
      "Priority VIP Customer Support",
    ],
    enabled: true,
  },
  family: {
    id: "family",
    name: "Family & Power Bundle",
    tagline: "Total private cloud freedom across multiple family computers",
    badge: "BEST VALUE",
    price: 1499,
    originalPrice: 2999,
    usdPrice: 29.99,
    maxMachines: 5,
    features: [
      "Up to 5 Windows PC Licenses",
      "Independent PIN & Access Folders for Each Member",
      "Full 4K Video Streaming & Screen Mirroring",
      "All Pro Features Included on All 5 PCs",
      "Priority Remote Setup Assistance",
      "Commercial Lifetime License",
    ],
    enabled: true,
  },
};

export default function PricingTab() {
  const { alertDialog } = useAdminDialog();
  const [plans, setPlans] = useState<Record<string, PlanConfig>>(DEFAULT_PRICING);
  const [featureMatrix, setFeatureMatrix] = useState<Record<string, PlanFeatureFlags>>(DEFAULT_FEATURE_MATRIX);
  const [matrixPlanKey, setMatrixPlanKey] = useState<string>("starter");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activePlanKey, setActivePlanKey] = useState<string>("pro");
  const [newFeatureText, setNewFeatureText] = useState("");
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    loadPricing();
  }, []);

  const loadPricing = async () => {
    setLoading(true);
    try {
      const docRef = doc(firestore, "config", "personal_cloud_pricing");
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        const data = snap.data();
        if (data && data.plans) {
          setPlans(data.plans);
        }
        if (data && data.featureMatrix) {
          setFeatureMatrix({
            trial: { ...DEFAULT_FEATURE_MATRIX.trial, ...(data.featureMatrix.trial || {}) },
            starter: { ...DEFAULT_FEATURE_MATRIX.starter, ...(data.featureMatrix.starter || {}) },
            pro: { ...DEFAULT_FEATURE_MATRIX.pro, ...(data.featureMatrix.pro || {}) },
            family: { ...DEFAULT_FEATURE_MATRIX.family, ...(data.featureMatrix.family || {}) },
          });
        }
      }
    } catch (err) {
      console.warn("Could not load pricing config, using defaults:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setSavedSuccess(false);
    try {
      const docRef = doc(firestore, "config", "personal_cloud_pricing");
      await setDoc(docRef, {
        plans,
        featureMatrix,
        updatedAt: Timestamp.now(),
      }, { merge: true });
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) {
      await alertDialog({ title: "Save failed", message: "Failed to save pricing: " + err.message, variant: "error" });
    } finally {
      setSaving(false);
    }
  };

  const updatePlanField = (key: string, field: keyof PlanConfig, value: any) => {
    setPlans((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        [field]: value,
      },
    }));
  };

  const addFeature = (key: string) => {
    if (!newFeatureText.trim()) return;
    const currentList = plans[key]?.features || [];
    updatePlanField(key, "features", [...currentList, newFeatureText.trim()]);
    setNewFeatureText("");
  };

  const removeFeature = (key: string, idx: number) => {
    const currentList = plans[key]?.features || [];
    updatePlanField(key, "features", currentList.filter((_, i) => i !== idx));
  };

  const currentPlan = plans[activePlanKey] || plans["pro"];

  return (
    <div className="space-y-6 text-[#ededed]">
      {/* Top Banner & Save Action */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#19191b] border border-white/[0.08] p-5 rounded-xl">
        <div>
          <h2 className="text-[16px] font-medium text-[#ededed] flex items-center gap-2">
            <Tags className="w-4 h-4 text-[#4f8df5]" strokeWidth={1.5} />
            Personal Cloud Pricing Management
          </h2>
          <p className="text-[12px] text-[#85858b] mt-0.5">
            Modify Starter, Pro, and Family tiers live. Changes reflect immediately on the storefront.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <AnimatePresence>
            {savedSuccess && (
              <motion.span
                initial={{ opacity: 0, x: 6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                className="text-[12px] text-[#4cc38a] font-medium inline-flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                Changes saved live
              </motion.span>
            )}
          </AnimatePresence>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 bg-[#4f8df5] hover:bg-[#3d7ce4] text-white font-medium text-[12px] rounded-lg transition-colors inline-flex items-center gap-2 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>{saving ? "Publishing to Firestore..." : "Publish pricing changes"}</span>
          </button>
        </div>
      </div>

      {/* Plan Selector Tabs */}
      <div className="flex items-center gap-1.5 border-b border-white/[0.06] pb-3 overflow-x-auto scrollbar-none flex-nowrap">
        {Object.keys(plans).map((key) => {
          const p = plans[key];
          const isSelected = activePlanKey === key;
          return (
            <button
              key={key}
              onClick={() => setActivePlanKey(key)}
              className={`relative px-3.5 py-2 rounded-lg text-[12px] font-medium transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${
                isSelected ? "text-[#ededed]" : "text-[#85858b] hover:text-[#ededed]"
              }`}
            >
              {isSelected && (
                <motion.span
                  layoutId="pricing-plan-pill"
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute inset-0 bg-[#232325] border border-white/[0.08] rounded-lg"
                />
              )}
              <span className="relative z-10">{p.name}</span>
              <span
                className={`relative z-10 text-[11px] px-1.5 py-0.5 rounded font-mono tabular-nums ${
                  isSelected
                    ? "bg-[#4f8df5]/15 text-[#4f8df5] border border-[#4f8df5]/25"
                    : "bg-[#141415] border border-white/[0.06] text-[#85858b]"
                }`}
              >
                ₹{p.price}
              </span>
              {!p.enabled && (
                <span className="relative z-10 text-[10px] bg-[#e5484d]/10 border border-[#e5484d]/25 text-[#e5484d] px-1.5 py-0.5 rounded">
                  Hidden
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Editor & Live Preview Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Editor Form (7 cols) */}
        <div className="lg:col-span-7 bg-[#19191b] border border-white/[0.08] rounded-xl p-5 space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
            <h3 className="text-[14px] font-medium text-[#ededed]">
              Editing: <span className="text-[#4f8df5]">{currentPlan.name}</span>
            </h3>

            {/* Visibility Toggle */}
            <label className="flex items-center gap-2 cursor-pointer">
              <span className="text-[12px] text-[#a1a1a6]">Live on storefront</span>
              <input
                type="checkbox"
                checked={currentPlan.enabled}
                onChange={(e) => updatePlanField(activePlanKey, "enabled", e.target.checked)}
                className="w-4 h-4 accent-[#4f8df5] cursor-pointer"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[12px] text-[#a1a1a6] block mb-1.5">Plan title</label>
              <input
                type="text"
                value={currentPlan.name}
                onChange={(e) => updatePlanField(activePlanKey, "name", e.target.value)}
                className="w-full !px-3 !py-2 !bg-[#141415] !border !border-white/[0.08] !rounded-lg text-[12px] text-[#ededed] focus:outline-none focus:!border-[#4f8df5]/50"
              />
            </div>
            <div>
              <label className="text-[12px] text-[#a1a1a6] block mb-1.5">Badge label</label>
              <input
                type="text"
                placeholder="e.g. Most Popular"
                value={currentPlan.badge || ""}
                onChange={(e) => updatePlanField(activePlanKey, "badge", e.target.value)}
                className="w-full !px-3 !py-2 !bg-[#141415] !border !border-white/[0.08] !rounded-lg text-[12px] text-[#ededed] focus:outline-none focus:!border-[#4f8df5]/50"
              />
            </div>
          </div>

          <div>
            <label className="text-[12px] text-[#a1a1a6] block mb-1.5">Tagline</label>
            <input
              type="text"
              value={currentPlan.tagline}
              onChange={(e) => updatePlanField(activePlanKey, "tagline", e.target.value)}
              className="w-full !px-3 !py-2 !bg-[#141415] !border !border-white/[0.08] !rounded-lg text-[12px] text-[#ededed] focus:outline-none focus:!border-[#4f8df5]/50"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-[12px] text-[#a1a1a6] block mb-1.5">Selling price (₹ INR)</label>
              <input
                type="number"
                value={currentPlan.price}
                onChange={(e) => updatePlanField(activePlanKey, "price", Number(e.target.value))}
                className="w-full !px-3 !py-2 !bg-[#141415] !border !border-white/[0.08] !rounded-lg text-[12px] text-[#ededed] font-medium tabular-nums focus:outline-none focus:!border-[#4f8df5]/50"
              />
            </div>
            <div>
              <label className="text-[12px] text-[#a1a1a6] block mb-1.5">Strike price (₹ INR)</label>
              <input
                type="number"
                value={currentPlan.originalPrice}
                onChange={(e) => updatePlanField(activePlanKey, "originalPrice", Number(e.target.value))}
                className="w-full !px-3 !py-2 !bg-[#141415] !border !border-white/[0.08] !rounded-lg text-[12px] text-[#a1a1a6] tabular-nums focus:outline-none focus:!border-[#4f8df5]/50"
              />
            </div>
            <div>
              <label className="text-[12px] text-[#a1a1a6] block mb-1.5">USD price ($ USD)</label>
              <input
                type="number"
                step="0.01"
                value={currentPlan.usdPrice || 9.99}
                onChange={(e) => updatePlanField(activePlanKey, "usdPrice", Number(e.target.value))}
                className="w-full !px-3 !py-2 !bg-[#141415] !border !border-white/[0.08] !rounded-lg text-[12px] text-[#4cc38a] font-medium tabular-nums focus:outline-none focus:!border-[#4f8df5]/50"
              />
            </div>
            <div>
              <label className="text-[12px] text-[#a1a1a6] block mb-1.5">Allowed PC slots</label>
              <input
                type="number"
                value={currentPlan.maxMachines}
                onChange={(e) => updatePlanField(activePlanKey, "maxMachines", Number(e.target.value))}
                className="w-full !px-3 !py-2 !bg-[#141415] !border !border-white/[0.08] !rounded-lg text-[12px] text-[#4f8df5] font-medium tabular-nums focus:outline-none focus:!border-[#4f8df5]/50"
              />
            </div>
          </div>

          {/* Features Editor */}
          <div>
            <label className="text-[12px] text-[#a1a1a6] block mb-2">
              Feature checklist ({currentPlan.features?.length || 0})
            </label>

            <div className="flex gap-2 mb-3">
              <input
                type="text"
                placeholder="Add new feature item..."
                value={newFeatureText}
                onChange={(e) => setNewFeatureText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addFeature(activePlanKey))}
                className="flex-1 !px-3 !py-2 !bg-[#141415] !border !border-white/[0.08] !rounded-lg text-[12px] text-[#ededed] placeholder:text-[#85858b] focus:outline-none focus:!border-[#4f8df5]/50"
              />
              <button
                type="button"
                onClick={() => addFeature(activePlanKey)}
                className="px-4 py-2 bg-[#232325] hover:bg-white/[0.12] border border-white/[0.08] text-[#ededed] font-medium text-[12px] rounded-lg transition-colors"
              >
                Add
              </button>
            </div>

            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {(currentPlan.features || []).map((feat, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#141415] border border-white/[0.06] text-[12px] text-[#a1a1a6]"
                >
                  <span className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#4cc38a] shrink-0" strokeWidth={1.75} />
                    <span>{feat}</span>
                  </span>
                  <button
                    onClick={() => removeFeature(activePlanKey, idx)}
                    className="text-[#85858b] hover:text-[#e5484d] p-1 transition-colors"
                    aria-label="Remove feature"
                  >
                    <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Live Storefront Preview (5 cols) */}
        <div className="lg:col-span-5 flex flex-col">
          <div className="text-[12px] font-medium text-[#85858b] mb-2.5 flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-[#4f8df5]" strokeWidth={1.5} />
            Live storefront card preview
          </div>

          <div
            className={`flex-1 rounded-xl p-6 flex flex-col justify-between border relative overflow-hidden transition-colors ${
              currentPlan.popular
                ? "bg-[#19191b] border-[#4f8df5]/40"
                : "bg-[#19191b] border-white/[0.08]"
            }`}
          >
            {currentPlan.badge && (
              <div className="absolute top-4 right-4 bg-[#4f8df5]/15 border border-[#4f8df5]/30 text-[#4f8df5] text-[10px] font-medium px-2.5 py-0.5 rounded-full">
                {currentPlan.badge}
              </div>
            )}

            <div>
              <h4 className="text-[17px] font-medium text-[#ededed] pr-24">{currentPlan.name}</h4>
              <p className="text-[12px] text-[#85858b] mt-1 leading-relaxed">{currentPlan.tagline}</p>

              <div className="mt-5 mb-5 flex items-baseline gap-2.5">
                <span className="text-[28px] font-medium tabular-nums text-[#ededed]">
                  ₹{currentPlan.price}
                </span>
                {currentPlan.originalPrice > currentPlan.price && (
                  <span className="text-[13px] text-[#85858b] line-through tabular-nums">
                    ₹{currentPlan.originalPrice}
                  </span>
                )}
                {currentPlan.originalPrice > 0 && currentPlan.originalPrice > currentPlan.price && (
                  <span className="text-[12px] text-[#4cc38a] font-medium tabular-nums">
                    {Math.round(((currentPlan.originalPrice - currentPlan.price) / currentPlan.originalPrice) * 100)}%
                    off
                  </span>
                )}
                <span className="text-[11px] text-[#85858b] ml-auto font-mono tabular-nums">
                  {currentPlan.maxMachines} PC slot{currentPlan.maxMachines > 1 ? "s" : ""}
                </span>
              </div>

              <div className="space-y-2 border-t border-white/[0.06] pt-4">
                {(currentPlan.features || []).map((feat, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-[12px] text-[#a1a1a6]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#4f8df5] mt-0.5 shrink-0" strokeWidth={1.5} />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-8 pt-4 border-t border-white/[0.06]">
              <button
                type="button"
                className="w-full py-2.5 rounded-lg bg-[#ededed] text-[#141415] font-medium text-[13px] tabular-nums"
              >
                Proceed to checkout · ₹{currentPlan.price}
              </button>
              <p className="text-[11px] text-center text-[#85858b] mt-2">
                Lifetime license · Instant automated hardware key
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Live Remote Feature Matrix (Controls all Desktop Apps in Real Time) */}
      <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.06] pb-4">
          <div>
            <h3 className="text-[15px] font-medium text-[#ededed]">
              Live App Feature Matrix (Remote Control)
            </h3>
            <p className="text-[12px] text-[#85858b] mt-0.5">
              Enable or disable any desktop/web feature per plan. Changes sync to all active user apps in real time without rebuilding or updating the .exe.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 bg-[#141415] p-1 rounded-lg border border-white/[0.08]">
            {(["trial", "starter", "pro", "family"] as const).map((tierKey) => (
              <button
                key={tierKey}
                type="button"
                onClick={() => setMatrixPlanKey(tierKey)}
                className={`px-3 py-1.5 rounded-md text-[12px] font-medium capitalize transition-colors ${
                  matrixPlanKey === tierKey
                    ? "bg-[#232325] text-[#ededed] border border-white/[0.08]"
                    : "text-[#85858b] hover:text-[#ededed]"
                }`}
              >
                {tierKey === "starter" ? "Starter / Standard" : tierKey === "trial" ? "30-Day Trial" : tierKey}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {FEATURE_CATALOG.map((feat) => {
            const tierFlags = featureMatrix[matrixPlanKey] || DEFAULT_FEATURE_MATRIX[matrixPlanKey];
            const isEnabled = Boolean(tierFlags[feat.key]);
            return (
              <div
                key={feat.key}
                className="flex items-center justify-between gap-4 p-3.5 rounded-lg bg-[#141415] border border-white/[0.06]"
              >
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-[#ededed]">{feat.label}</div>
                  <div className="text-[11px] text-[#85858b] mt-0.5">{feat.desc}</div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setFeatureMatrix((prev) => ({
                      ...prev,
                      [matrixPlanKey]: {
                        ...(prev[matrixPlanKey] || DEFAULT_FEATURE_MATRIX[matrixPlanKey]),
                        [feat.key]: !isEnabled,
                      },
                    }))
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors ${
                    isEnabled
                      ? "bg-[#4f8df5] border-[#4f8df5]"
                      : "bg-[#232325] border-white/[0.12]"
                  }`}
                  aria-label={`Toggle ${feat.label}`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white transition-transform mt-0.5 ${
                      isEnabled ? "translate-x-5 ml-0.5" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signOut } from "firebase/auth";
import { auth as firebaseAuth } from "../../utils/firebase";
import { useAuth } from "../../context/AuthContext";
import { motion, AnimatePresence } from "framer-motion";
import { Lock, Menu, ArrowUpRight } from "lucide-react";

// Components
import CreatorSidebar from "./components/CreatorSidebar";
import CreatorOverview from "./components/CreatorOverview";
import CreatorProductManager from "./components/CreatorProductManager";
import CreatorProfile from "./components/CreatorProfile";
import CreatorPayouts from "./components/CreatorPayouts";

export default function CreatorDashboardCoordinator() {
  const { currentUser, userProfile, loading } = useAuth();
  const router = useRouter();

  const [authorized, setAuthorized] = useState(false);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [refreshCount, setRefreshCount] = useState(0);

  useEffect(() => {
    if (loading) return;

    if (!currentUser) {
      router.push("/auth?redirect=/creator");
      return;
    }

    const isCreator = userProfile?.role === "creator" || userProfile?.role === "admin";
    const isApproved = userProfile?.isCreatorApproved === true || userProfile?.role === "admin";

    if (!isCreator || !isApproved) {
      setAuthorized(false);
    } else {
      setAuthorized(true);
    }
  }, [currentUser, userProfile, loading, router]);

  // Spotlight mouse tracking effect for premium UI
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const card = target?.closest(".glass-card, .sidebar-link") as HTMLElement | null;
      if (card) {
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        card.style.setProperty("--mouse-x", `${x}px`);
        card.style.setProperty("--mouse-y", `${y}px`);
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  const handleLogout = async () => {
    try {
      await signOut(firebaseAuth);
      router.push("/auth");
    } catch (err) {
      console.error("Signout failed:", err);
    }
  };

  const handleRefresh = () => {
    setRefreshCount((prev) => prev + 1);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#141415] text-[#ededed]">
        <div className="w-7 h-7 border-2 border-white/[0.1] border-t-[#4f8df5] rounded-full animate-spin mb-3" />
        <p className="text-[12px] text-[#85858b]">Verifying credentials...</p>
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#141415] text-[#ededed] p-6 text-center">
        <div className="w-12 h-12 rounded-xl bg-[#e5484d]/10 border border-[#e5484d]/25 flex items-center justify-center text-[#e5484d] mb-5">
          <Lock className="w-5 h-5" strokeWidth={1.5} />
        </div>
        <h2 className="text-[20px] font-medium mb-2 tracking-tight">Creator access locked</h2>
        <p className="text-[#85858b] text-[13px] max-w-sm leading-relaxed mb-6">
          Your profile must have an approved creator role to access this workspace. If you recently applied, check back soon or contact support.
        </p>
        <button
          onClick={() => router.push("/")}
          className="bg-[#19191b] hover:bg-[#232325] text-[#ededed] font-medium text-[13px] px-5 py-2 rounded-lg border border-white/[0.08] transition-colors"
        >
          Return to catalog
        </button>
      </div>
    );
  }

  const renderContent = () => {
    switch (activeTab) {
      case "dashboard":
        return <CreatorOverview currentUser={currentUser} setActiveTab={setActiveTab} />;
      case "listings":
        return <CreatorProductManager currentUser={currentUser} />;
      case "profile":
        return <CreatorProfile currentUser={currentUser} userProfile={userProfile} onRefresh={handleRefresh} />;
      case "sales":
        return <CreatorPayouts currentUser={currentUser} />;
      default:
        return (
          <div className="py-20 text-center text-[#85858b]">
            <h3 className="text-[14px] font-medium">Under construction</h3>
          </div>
        );
    }
  };

  const TAB_TITLES: Record<string, string> = {
    dashboard: "Storefront Overview",
    listings: "Asset Submissions",
    profile: "Storefront Branding",
    sales: "Earnings & Payouts",
  };

  return (
    <div className="flex bg-[#141415] min-h-screen text-[#ededed]">
      <CreatorSidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        currentUser={currentUser}
        userProfile={userProfile}
        onLogout={handleLogout}
        isMobileMenuOpen={isMobileMenuOpen}
        setIsMobileMenuOpen={setIsMobileMenuOpen}
      />

      <main className="flex-1 flex flex-col min-w-0 bg-[#141415] overflow-hidden max-h-screen">
        <header className="h-14 bg-[#0f0f10] border-b border-white/[0.06] px-6 z-20 shrink-0 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              className="text-[#85858b] hover:text-[#ededed] lg:hidden p-1.5 rounded-lg hover:bg-[#232325] transition-colors"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" strokeWidth={1.5} />
            </button>
            <h2 className="text-[16px] font-medium text-[#ededed] tracking-tight truncate">
              {TAB_TITLES[activeTab] || activeTab}
            </h2>
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#19191b] hover:bg-[#232325] border border-white/[0.08] text-[12px] text-[#a1a1a6] hover:text-[#ededed] transition-colors shrink-0"
          >
            <span>Storefront</span>
            <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.5} />
          </Link>
        </header>

        <div className="flex-1 p-6 md:p-8 overflow-y-auto custom-scrollbar">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeTab}-${refreshCount}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-7xl mx-auto"
            >
              {renderContent()}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import { Sidebar } from "../../components/Sidebar";
import { PersonalCloudView } from "../../components/PersonalCloudView";
import { CheckoutModal } from "../../components/CheckoutModal";
import { TrialModal } from "../../components/TrialModal";
import { useAuth } from "../../context/AuthContext";
import { useCurrency } from "../../hooks/useCurrency";
import { useRouter } from "next/navigation";
import { Crown, Menu, CheckCircle2, XCircle, Info } from "lucide-react";

interface Toast {
  id: string;
  msg: string;
  type: "success" | "error" | "info";
}

export default function PersonalCloudPage() {
  const { currentUser, userProfile } = useAuth();
  const pricing = useCurrency();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState("personal-cloud");
  const [searchQuery, setSearchQuery] = useState("");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  // Checkout Modal State
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [checkoutItem, setCheckoutItem] = useState<{ id: string | null; title: string | null; amount: number } | null>(null);
  const [isTrialOpen, setIsTrialOpen] = useState(false);

  const showToast = (msg: string, type: "success" | "error" | "info" = "info") => {
    const id = Math.random().toString(36).substr(2, 9);
    setToasts((prev) => [...prev, { id, msg, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const handleTabChange = (tab: string) => {
    if (tab === "personal-cloud") {
      setActiveTab(tab);
    } else {
      router.push("/#" + tab);
    }
  };

  return (
    <div className="app-layout">
      {/* Left Sidebar */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={handleTabChange}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onOpenProfile={() => router.push("/#profile")}
        isMobileMenuOpen={isMobileMenuOpen}
        setIsMobileMenuOpen={setIsMobileMenuOpen}
      />

      {/* Main Content Area */}
      <div className="main-viewport pt-4 lg:pt-8">
        {/* Top Controls Bar */}
        <div className="sticky top-0 lg:relative z-30 flex items-center justify-between gap-4 mb-8 lg:mb-10 py-3.5 lg:py-0 bg-[#141415]/90 lg:bg-transparent backdrop-blur-md lg:backdrop-blur-none border-b border-white/[0.06] lg:border-none -mx-6 px-6 lg:mx-0 lg:px-0">
          <div className="flex items-center gap-2.5 lg:hidden">
            <button
              className="text-[#a1a1a6] hover:text-[#ededed] p-2 rounded-lg hover:bg-white/[0.06] transition-colors"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" strokeWidth={1.5} />
            </button>
            <span className="text-[15px] font-medium text-[#ededed] tracking-tight select-none inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#4f8df5]" />
              HarshEdits
            </span>
          </div>

          <button
            onClick={() => {
              const el = document.getElementById("pricing-section");
              if (el) {
                el.scrollIntoView({ behavior: "smooth" });
              }
            }}
            className="h-9 px-4 bg-[#ededed] hover:bg-white text-[#141415] font-medium rounded-lg transition-colors text-xs ml-auto cursor-pointer inline-flex items-center gap-1.5"
          >
            <Crown className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>View plans &amp; pricing</span>
          </button>
        </div>

        {/* Personal Cloud Component View */}
        <PersonalCloudView
          currency={pricing.currency}
          onOpenTrial={() => {
            if (!currentUser) {
              showToast("Please log in or sign up first to start your 30-day free trial.", "info");
              router.push("/auth?redirect=/personal-cloud");
              return;
            }
            setIsTrialOpen(true);
          }}
          onBuyPro={(item) => {
            if (!currentUser) {
              showToast("Please log in or sign up first to purchase a Personal Cloud license.", "info");
              router.push("/auth?redirect=/personal-cloud");
              return;
            }
            setCheckoutItem({
              id: item.id,
              title: item.title,
              amount: item.amount,
            });
            setIsCheckoutOpen(true);
          }}
          onToast={showToast}
        />
      </div>

      {/* Razorpay Checkout Modal */}
      {isCheckoutOpen && checkoutItem && (
        <CheckoutModal
          isOpen={isCheckoutOpen}
          onClose={() => {
            setIsCheckoutOpen(false);
            setCheckoutItem(null);
          }}
          itemId={checkoutItem.id}
          itemTitle={checkoutItem.title}
          amount={checkoutItem.amount}
          currency={pricing.currency}
          rzpKey={pricing.rzpKey}
          onSuccess={(paymentId) => {
            showToast("Payment Successful! Personal Cloud Pro Unlocked.", "success");
          }}
          onAlert={(msg, title, type) => {
            showToast(msg, type === "error" ? "error" : "info");
          }}
        />
      )}

      {/* 30-Day Free Trial Modal */}
      <TrialModal
        isOpen={isTrialOpen}
        onClose={() => setIsTrialOpen(false)}
        onOpenUpgrade={() => {
          setIsTrialOpen(false);
          setCheckoutItem({
            id: "pro",
            title: "Personal Cloud Pro - Lifetime License",
            amount: pricing.currency === "INR" ? 999 : 19.99,
          });
          setIsCheckoutOpen(true);
        }}
        onAlert={(msg, title, type) => {
          showToast(msg, type === "error" ? "error" : "info");
        }}
      />

      {/* Toast Notifications */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-3 rounded-xl border text-xs font-medium shadow-2xl backdrop-blur-md flex items-center gap-2.5 ${
              t.type === "success"
                ? "bg-[#19191b]/95 border-[#4cc38a]/30 text-[#4cc38a]"
                : t.type === "error"
                ? "bg-[#19191b]/95 border-[#e5484d]/30 text-[#e5484d]"
                : "bg-[#19191b]/95 border-white/[0.1] text-[#ededed]"
            }`}
          >
            {t.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.5} />
            ) : t.type === "error" ? (
              <XCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
            ) : (
              <Info className="w-4 h-4 text-[#4f8df5] shrink-0" strokeWidth={1.5} />
            )}
            <span>{t.msg}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

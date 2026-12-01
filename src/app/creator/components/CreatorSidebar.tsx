"use client";

import React from "react";
import Link from "next/link";
import { LayoutDashboard, Package, Store, Receipt, X, Home, LogOut } from "lucide-react";

interface CreatorSidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  currentUser: any;
  userProfile: any;
  onLogout: () => void;
  isMobileMenuOpen?: boolean;
  setIsMobileMenuOpen?: (open: boolean) => void;
}

export default function CreatorSidebar({
  activeTab,
  setActiveTab,
  currentUser,
  userProfile,
  onLogout,
  isMobileMenuOpen = false,
  setIsMobileMenuOpen,
}: CreatorSidebarProps) {
  const details = userProfile?.creatorDetails || {};
  const displayName = details.displayName || userProfile?.username || "Creator";
  const avatar = details.avatarUrl || "";

  const menuItems = [
    { id: "dashboard", label: "Overview stats", icon: LayoutDashboard },
    { id: "listings", label: "My asset listings", icon: Package },
    { id: "profile", label: "Store settings", icon: Store },
    { id: "sales", label: "Sales & payouts", icon: Receipt },
  ];

  return (
    <>
      {/* Mobile Overlay */}
      {isMobileMenuOpen && setIsMobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/75 z-40 lg:hidden backdrop-blur-sm"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-[#0f0f10] border-r border-white/[0.06] flex flex-col justify-between transform transition-transform duration-200 lg:translate-x-0 lg:static lg:shrink-0 p-5 ${
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="space-y-8 relative">
          {/* Mobile close button */}
          <button
            type="button"
            className="absolute top-0 right-0 text-[#85858b] hover:text-[#ededed] lg:hidden p-1.5 rounded-lg hover:bg-white/[0.06]"
            onClick={() => setIsMobileMenuOpen && setIsMobileMenuOpen(false)}
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>

          {/* Brand/Logo */}
          <div>
            <Link
              href="/"
              className="font-medium tracking-tight text-[#ededed] text-lg inline-flex items-center gap-2 hover:opacity-90 transition-opacity"
            >
              <span className="w-2 h-2 rounded-full bg-[#4f8df5]" />
              <span>HarshEdits</span>
            </Link>
            <div className="mt-1.5 flex items-center gap-2">
              <span className="text-[11px] font-medium text-[#a1a1a6] bg-[#19191b] px-2 py-0.5 rounded border border-white/[0.08]">
                Creator studio
              </span>
            </div>
          </div>

          {/* Navigation Menu */}
          <nav className="space-y-1">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    if (setIsMobileMenuOpen) setIsMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-colors ${
                    isActive
                      ? "bg-[#232325] text-[#ededed] border border-white/[0.1]"
                      : "text-[#a1a1a6] hover:text-[#ededed] hover:bg-white/[0.04] border border-transparent"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 ${isActive ? "text-[#4f8df5]" : "text-[#85858b]"}`}
                    strokeWidth={1.5}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Footer Profile Box */}
        <div className="pt-5 border-t border-white/[0.06] space-y-3.5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#232325] flex items-center justify-center font-medium text-[#ededed] overflow-hidden shrink-0 border border-white/[0.08] text-xs">
              {avatar ? (
                <img src={avatar} alt={displayName} className="w-full h-full object-cover" />
              ) : (
                <span>{displayName[0].toUpperCase()}</span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-[#ededed] truncate">{displayName}</p>
              <p className="text-[11px] text-[#85858b] truncate">{currentUser?.email || "Creator Account"}</p>
            </div>
          </div>

          <div className="flex gap-2">
            <Link
              href="/"
              className="flex-1 bg-[#19191b] hover:bg-[#232325] text-[#ededed] font-medium text-xs py-2 rounded-lg border border-white/[0.08] transition-colors text-center flex items-center justify-center gap-1.5"
            >
              <Home className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.5} />
              <span>View site</span>
            </Link>
            <button
              onClick={onLogout}
              className="flex-1 bg-[#e5484d]/10 hover:bg-[#e5484d]/20 text-[#e5484d] rounded-lg text-xs font-medium py-2 transition-colors flex items-center justify-center gap-1.5 border border-[#e5484d]/25"
            >
              <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>Log out</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

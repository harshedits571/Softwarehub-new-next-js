"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "../context/AuthContext";
import { motion, AnimatePresence } from "framer-motion";
import {
  Home,
  Cloud,
  Layers,
  Puzzle,
  Terminal,
  Image as ImageIcon,
  GraduationCap,
  SlidersHorizontal,
  Users,
  Send,
  Sparkles,
  Store,
  ShoppingBag,
  Heart,
  LogOut,
  Search,
  X,
} from "lucide-react";

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  onOpenProfile: () => void;
  allProducts?: any[];
  isMobileMenuOpen?: boolean;
  setIsMobileMenuOpen?: (open: boolean) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  searchQuery,
  setSearchQuery,
  onOpenProfile,
  allProducts = [],
  isMobileMenuOpen,
  setIsMobileMenuOpen,
}) => {
  const { currentUser, userProfile, logout } = useAuth();
  const router = useRouter();
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Keyboard shortcut: "/" focuses search, "Escape" clears/blurs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;

      if (e.key === "/" && !isTyping) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "Escape" && document.activeElement === searchInputRef.current) {
        setSearchQuery("");
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setSearchQuery]);

  const handleProductClick = (id: string) => {
    setSearchQuery("");
    setIsMobileMenuOpen?.(false);
    router.push("/products/" + id);
  };

  const trimmedSearch = searchQuery.trim().toLowerCase();
  const searchResults =
    trimmedSearch === ""
      ? []
      : allProducts
          .filter((p) => {
            const title = (p.Title || p.title || "").toLowerCase();
            const desc = (p.Description || p.description || "").toLowerCase();
            const cat = (p._sectionLabel || p.Category || p.category || "").toLowerCase();
            const compat = Array.isArray(p.compatibleWith) ? p.compatibleWith.join(" ").toLowerCase() : "";
            return (
              title.includes(trimmedSearch) ||
              desc.includes(trimmedSearch) ||
              cat.includes(trimmedSearch) ||
              compat.includes(trimmedSearch)
            );
          })
          .slice(0, 10);

  const handleTabClick = (tab: string, e: React.MouseEvent) => {
    e.preventDefault();
    setActiveTab(tab);
    setSearchQuery("");
    setIsMobileMenuOpen?.(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const menuItems = [
    { id: "home", label: "Home", icon: Home },
    { id: "personal-cloud", label: "Personal Cloud", icon: Cloud, tag: "New" },
    { id: "software", label: "Software", icon: Layers },
    { id: "plugins", label: "Plugins", icon: Puzzle },
    { id: "scripts", label: "Scripts", icon: Terminal },
    { id: "assets", label: "Assets", icon: ImageIcon },
    { id: "courses", label: "Courses", icon: GraduationCap },
    { id: "utilities", label: "Utilities", icon: SlidersHorizontal },
    { id: "community", label: "Community", icon: Users },
    { id: "request-resource", label: "Request file", icon: Send },
  ];

  return (
    <>
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 bg-black/65 backdrop-blur-[2px] z-[45] lg:hidden"
            onClick={() => setIsMobileMenuOpen?.(false)}
          />
        )}
      </AnimatePresence>

      <aside className={`sidebar custom-scrollbar ${isMobileMenuOpen ? "active" : ""} z-50`}>
        {/* Brand Wordmark */}
        <div className="mb-5 px-1">
          <button
            type="button"
            onClick={() => {
              setActiveTab("home");
              setSearchQuery("");
              setIsMobileMenuOpen?.(false);
            }}
            className="flex items-center gap-2.5 text-left cursor-pointer select-none group"
          >
            <span className="w-2 h-2 rounded-full bg-[#4f8df5] shrink-0 transition-transform duration-200 group-hover:scale-125" />
            <span className="text-[17px] font-medium tracking-[-0.01em] text-[#ededed]">
              HarshEdits
            </span>
          </button>
          <p className="text-xs text-[#85858b] mt-1 pl-[18px]">
            Resource catalog
          </p>
        </div>

        {/* Search Box (mobile drawer only; desktop uses top bar universal search) */}
        <div className="relative w-full mb-5 lg:hidden">
          <Search
            className="w-4 h-4 text-[#85858b] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none z-30"
            strokeWidth={1.5}
          />
          <input
            ref={searchInputRef}
            id="search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search"
            className="w-full !pl-9 !pr-8 !py-2 text-[13px] !rounded-lg !bg-[#19191b] !border !border-white/[0.08] text-[#ededed] placeholder-[#85858b] focus:!border-[#4f8df5]"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="text-[#85858b] hover:text-[#ededed] absolute right-2.5 top-1/2 -translate-y-1/2 z-30 transition-colors"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-mono text-[#85858b] bg-[#232325] border border-white/[0.08] rounded absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none z-30">
              /
            </kbd>
          )}

          {/* Suggestions Dropdown */}
          <AnimatePresence>
            {searchResults.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="absolute top-full left-0 right-0 mt-1.5 bg-[#19191b] border border-white/[0.1] rounded-lg shadow-[0_12px_32px_rgba(0,0,0,0.55)] z-50 max-h-64 overflow-y-auto custom-scrollbar"
              >
                {searchResults.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => handleProductClick(p.id)}
                    className="flex items-center gap-3 px-3 py-2 hover:bg-[#232325] cursor-pointer transition-colors border-b border-white/[0.06] last:border-0"
                  >
                    <div className="w-8 h-8 rounded-md shrink-0 bg-[#232325] overflow-hidden flex items-center justify-center text-[10px] font-mono text-[#85858b]">
                      {p.ThumbnailUrl || p.ImageURL || p.image ? (
                        <img
                          src={p.ThumbnailUrl || p.ImageURL || p.image}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        (p.Title || p.title || "R").slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-[#ededed] font-medium truncate">
                        {p.Title || p.title || "Resource"}
                      </p>
                      <p className="text-[11px] font-mono text-[#85858b] truncate">
                        {p._sectionLabel || p.Category || p.category || "Resource"}
                      </p>
                    </div>
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 flex flex-col gap-0.5">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => handleTabClick(item.id, e)}
                className={`sidebar-link ${isActive ? "active" : ""}`}
              >
                {isActive && (
                  <motion.div
                    layoutId="sidebar-active-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 36 }}
                    className="absolute inset-0 rounded-lg bg-[#232325] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] -z-10"
                  >
                    <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 bg-[#4f8df5] rounded-r-full" />
                  </motion.div>
                )}
                <Icon className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                <span className="nav-label">{item.label}</span>
                {item.tag && (
                  <span className="font-mono text-[10px] text-[#6fa3f7] bg-[#4f8df5]/10 px-1.5 py-0.5 rounded shrink-0">
                    {item.tag}
                  </span>
                )}
              </a>
            );
          })}

          <div className="mt-6 mb-2 px-2.5">
            <span className="text-xs text-[#85858b]">Account</span>
          </div>

          {userProfile?.role === "creator" && (
            <Link href="/creator" className="sidebar-link">
              <Sparkles className="w-4 h-4 shrink-0" strokeWidth={1.5} />
              <span className="nav-label">Creator dashboard</span>
            </Link>
          )}
          <Link href="/creators" className="sidebar-link">
            <Store className="w-4 h-4 shrink-0" strokeWidth={1.5} />
            <span className="nav-label">Creators marketplace</span>
          </Link>
          <Link href="/dashboard" className="sidebar-link">
            <ShoppingBag className="w-4 h-4 shrink-0" strokeWidth={1.5} />
            <span className="nav-label">My purchases</span>
          </Link>
          <a
            href="#favorites"
            onClick={(e) => handleTabClick("favorites", e)}
            className={`sidebar-link ${activeTab === "favorites" ? "active" : ""}`}
          >
            {activeTab === "favorites" && (
              <motion.div
                layoutId="sidebar-active-pill"
                transition={{ type: "spring", stiffness: 420, damping: 36 }}
                className="absolute inset-0 rounded-lg bg-[#232325] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] -z-10"
              >
                <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 bg-[#4f8df5] rounded-r-full" />
              </motion.div>
            )}
            <Heart className="w-4 h-4 shrink-0" strokeWidth={1.5} />
            <span className="nav-label">My favorites</span>
          </a>
        </nav>

        {/* User profile summary Footer */}
        <div className="mt-auto pt-4 border-t border-white/[0.08]">
          {currentUser ? (
            <div className="space-y-2">
              <button
                onClick={onOpenProfile}
                className="flex items-center gap-3 hover:bg-[#19191b] rounded-lg p-2 w-full transition-colors border border-transparent hover:border-white/[0.08]"
                title="My Profile"
              >
                <div className="w-8 h-8 rounded-full bg-[#232325] border border-white/[0.08] flex items-center justify-center font-medium text-xs text-[#ededed] overflow-hidden shrink-0">
                  {userProfile?.avatarUrl ? (
                    <img
                      src={userProfile.avatarUrl}
                      alt="User Avatar"
                      className="w-full h-full object-cover"
                    />
                  ) : currentUser?.photoURL ? (
                    <img
                      src={currentUser.photoURL}
                      alt="User Avatar"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>
                      {(currentUser?.displayName || userProfile?.username || "U")[0].toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="text-left min-w-0 flex-1">
                  <p className="text-[13px] font-medium text-[#ededed] truncate">
                    {currentUser?.displayName || userProfile?.username || "User"}
                  </p>
                  <p className="text-xs text-[#85858b]">Profile</p>
                </div>
              </button>
              <button
                onClick={logout}
                className="w-full h-9 flex items-center justify-center gap-2 rounded-lg bg-[#19191b] border border-white/[0.08] hover:bg-[#232325] text-[#a1a1a6] hover:text-[#ededed] text-xs font-medium transition-colors active:scale-[0.98]"
              >
                <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>Log out</span>
              </button>
            </div>
          ) : (
            <Link
              href="/auth"
              className="flex items-center justify-center w-full h-9 rounded-lg bg-[#232325] border border-white/[0.08] hover:border-white/[0.16] text-[#ededed] text-xs font-medium transition-colors active:scale-[0.98]"
            >
              Log in
            </Link>
          )}
        </div>
      </aside>
    </>
  );
};

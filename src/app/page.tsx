"use client";

import React, { useEffect, useState } from "react";
import { doc, collection, onSnapshot, getDoc, getDocs, updateDoc, setDoc, addDoc, query, where, Timestamp, limit } from "firebase/firestore";
import { firestore } from "../utils/firebase";
import { useAuth } from "../context/AuthContext";
import { useCurrency } from "../hooks/useCurrency";
import { Sidebar } from "../components/Sidebar";
import { PersonalCloudView } from "../components/PersonalCloudView";
import { Hero } from "../components/Hero";
import { BannerCarousel } from "../components/BannerCarousel";
import { CatalogGrid } from "../components/CatalogGrid";
import { CatalogCard } from "../components/CatalogCard";
import { ProductDrawer, ResourceItem } from "../components/ProductDrawer";
import { CheckoutModal } from "../components/CheckoutModal";
import { TrialModal } from "../components/TrialModal";
import DownloadLimitModal from "../components/DownloadLimitModal";
import { RatingModal } from "../components/RatingModal";
import { BrokenLinkModal } from "../components/BrokenLinkModal";
import Link from "next/link";
import ScrollReveal from "../components/ScrollReveal";
import { Marquee } from "../components/AnimatedElements";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence, useScroll, useSpring } from "framer-motion";
import {
  Menu,
  ArrowRight,
  CheckCheck,
  Gauge,
  Download,
  HeartCrack,
  X,
  LogOut,
  CheckCircle2,
  XCircle,
  Info,
  Search,
} from "lucide-react";

const PIPELINE_STEPS = [
  {
    id: "quality",
    title: "Curated quality",
    desc: "Every preset, plugin, and script is tested before being listed in the catalog.",
    icon: CheckCheck,
    badge: "SHA-256 OK",
    badgeTone: "text-[#4cc38a]",
    rows: [
      { label: "Target host", value: "After Effects / Premiere Pro", tone: "text-[#ededed]" },
      { label: "Build check", value: "Clean render verified", tone: "text-[#4cc38a]" },
      { label: "Dependencies", value: "Zero external bloat", tone: "text-[#a1a1a6]" },
      { label: "Release channel", value: "Production stable", tone: "text-[#ededed]" },
    ],
  },
  {
    id: "speed",
    title: "Workflow speed",
    desc: "Automation scripts and ready-to-drop assets remove repetitive timeline work.",
    icon: Gauge,
    badge: "CEP 12 / JSX",
    badgeTone: "text-[#4f8df5]",
    rows: [
      { label: "Execution", value: "Single-click panel action", tone: "text-[#ededed]" },
      { label: "Keyframe preset", value: "Bezier & expression ready", tone: "text-[#a1a1a6]" },
      { label: "Asset format", value: "ProRes 4444 + Alpha", tone: "text-[#4f8df5]" },
      { label: "Timeline overhead", value: "GPU accelerated", tone: "text-[#ededed]" },
    ],
  },
  {
    id: "install",
    title: "Direct installation",
    desc: "Download pre-configured packages directly into your editing environment.",
    icon: Download,
    badge: "WIN / MAC",
    badgeTone: "text-[#ededed]",
    rows: [
      { label: "Install path", value: "/Plug-ins/HarshEdits", tone: "text-[#a1a1a6]" },
      { label: "License check", value: "Instant activation", tone: "text-[#4f8df5]" },
      { label: "Cloud sync", value: "Personal Cloud ready", tone: "text-[#ededed]" },
      { label: "Updates", value: "Versioned builds included", tone: "text-[#4cc38a]" },
    ],
  },
];

interface Toast {
  id: string;
  msg: string;
  type: "success" | "error" | "info";
}

export default function Dashboard() {
  const { currentUser, userProfile, logout } = useAuth();
  const pricing = useCurrency();
  const router = useRouter();

  const [activeTab, setActiveTabState] = useState("home");

  const setActiveTab = (tab: string) => {
    setActiveTabState(tab);
    if (typeof window !== "undefined") {
      const targetUrl = tab === "home" ? window.location.pathname : `#${tab}`;
      if (tab === "home") {
        if (window.location.hash) {
          window.history.pushState(null, "", window.location.pathname + window.location.search);
        }
      } else if (window.location.hash !== targetUrl) {
        window.history.pushState(null, "", targetUrl);
      }
    }
  };

  // Sync activeTab with URL hash on initial load and browser Back/Forward navigation
  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash.replace(/^#/, "");
      const validTabs = new Set([
        "home",
        "personal-cloud",
        "software",
        "plugins",
        "scripts",
        "assets",
        "courses",
        "utilities",
        "community",
        "favorites",
        "request-resource",
      ]);
      if (hash && validTabs.has(hash)) {
        setActiveTabState(hash);
      } else if (!hash) {
        setActiveTabState("home");
      }
    };

    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    window.addEventListener("popstate", syncFromHash);
    return () => {
      window.removeEventListener("hashchange", syncFromHash);
      window.removeEventListener("popstate", syncFromHash);
    };
  }, []);
  const [searchQuery, setSearchQuery] = useState("");
  const [topSearchFocused, setTopSearchFocused] = useState(false);
  const [allCatalogLoaded, setAllCatalogLoaded] = useState(false);
  const [loadingSearchCatalog, setLoadingSearchCatalog] = useState(false);
  const [favorites, setFavorites] = useState<Record<string, any>>({});
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [showPreloader, setShowPreloader] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activePipelineStep, setActivePipelineStep] = useState(0);

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 32,
    restDelta: 0.001,
  });

  // Modal / Drawer States
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ResourceItem | null>(null);
  const [selectedCollection, setSelectedCollection] = useState<string | null>(null);
  const [isLimitModalOpen, setIsLimitModalOpen] = useState(false);

  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [checkoutItem, setCheckoutItem] = useState<{ id: string | null; title: string | null; amount: number } | null>(null);
  const [isTrialOpen, setIsTrialOpen] = useState(false);

  const [isRatingOpen, setIsRatingOpen] = useState(false);
  const [ratingItem, setRatingItem] = useState<{ id: string; title: string; version: string } | null>(null);

  const [isBrokenLinkOpen, setIsBrokenLinkOpen] = useState(false);
  const [brokenLinkItem, setBrokenLinkItem] = useState<{ name: string; category: string } | null>(null);

  // App Data
  const [appData, setAppData] = useState<any>({
    adobeSoftware: [],
    plugins: [],
    scripts: [],
    assets: [],
    utilities: [],
    courses: [],
    banners: [],
    carouselSettings: { autoSlide: true, slideSpeed: 5 },
    sectionNames: {},
    siteText: {},
  });

  // Preloader fade out
  useEffect(() => {
    const timer = setTimeout(() => {
      setShowPreloader(false);
    }, 450);
    return () => clearTimeout(timer);
  }, []);

  // Fetch App Data from Firestore
  useEffect(() => {
    // We now fetch products based on the activeTab to save reads!
    // This is handled in a separate useEffect below.

    // 2. Listen to banners
    const unsubscribeBanners = onSnapshot(collection(firestore, "banners"), (snapshot) => {
      const bannersList: any[] = [];
      snapshot.forEach((docSnap) => {
        bannersList.push({ id: docSnap.id, ...docSnap.data() });
      });
      setAppData((prev: any) => ({ ...prev, banners: bannersList }));
    });

    // 3. Listen to global configuration settings
    const configDocRef = doc(firestore, "settings", "globalConfig");
    const unsubscribeConfig = onSnapshot(configDocRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        setAppData((prev: any) => ({
          ...prev,
          carouselSettings: data?.carousel || { autoSlide: true, slideSpeed: 5 },
          sectionNames: data?.sectionNames || {},
          siteText: data?.siteText || {},
        }));
      }
    });

    return () => {
      unsubscribeBanners();
      unsubscribeConfig();
    };
  }, []);

  // Fetch Trending Items for Home Page
  useEffect(() => {
    if (activeTab === "home") {
      const fetchTrending = async () => {
        try {
          const q = query(
            collection(firestore, "products"),
            where("status", "==", "approved"),
            limit(20) // Fetch up to 20 to shuffle from
          );
          const snap = await getDocs(q);
          const items: any[] = [];
          snap.forEach((doc) => items.push({ id: doc.id, ...doc.data() }));
          
          // Shuffle and pick 3
          const shuffled = items.sort(() => 0.5 - Math.random());
          setAppData((prev: any) => ({ ...prev, trending: shuffled.slice(0, 3) }));
        } catch (err) {
          console.error("Failed to load trending items", err);
        }
      };
      if (!appData.trending || appData.trending.length === 0) {
        fetchTrending();
      }

      const fetchCreators = async () => {
        try {
          const q = query(
            collection(firestore, "users"),
            where("role", "==", "creator"),
            where("isCreatorApproved", "==", true),
            limit(15) // Fetch up to 15 to shuffle
          );
          const snap = await getDocs(q);
          const items: any[] = [];
          snap.forEach((doc) => items.push({ id: doc.id, ...doc.data() }));
          
          // Shuffle and pick 3
          const shuffled = items.sort(() => 0.5 - Math.random());
          setAppData((prev: any) => ({ ...prev, featuredCreators: shuffled.slice(0, 3) }));
        } catch (err) {
          console.error("Failed to load featured creators", err);
        }
      };
      if (!appData.featuredCreators || appData.featuredCreators.length === 0) {
        fetchCreators();
      }
    }
  }, [activeTab]);

  // Load all approved categories once when user searches so search is 100% universal
  const ensureAllCatalogLoaded = async () => {
    if (allCatalogLoaded || loadingSearchCatalog) return;
    setLoadingSearchCatalog(true);
    try {
      const q = query(
        collection(firestore, "products"),
        where("status", "==", "approved")
      );
      const snap = await getDocs(q);
      const grouped: Record<string, any[]> = {
        adobeSoftware: [],
        plugins: [],
        scripts: [],
        assets: [],
        utilities: [],
        courses: [],
        creator_product: [],
      };
      snap.forEach((docSnap) => {
        const data = docSnap.data();
        const cat = data.Category || "";
        const item = { id: docSnap.id, ...data };
        if (grouped[cat]) {
          grouped[cat].push(item);
        } else if (data.ownerUid || data.creatorId) {
          grouped.creator_product.push(item);
        }
      });
      setAppData((prev: any) => ({
        ...prev,
        adobeSoftware: grouped.adobeSoftware,
        plugins: grouped.plugins,
        scripts: grouped.scripts,
        assets: grouped.assets,
        utilities: grouped.utilities,
        courses: grouped.courses,
        creator_product: grouped.creator_product,
      }));
      setAllCatalogLoaded(true);
    } catch (err) {
      console.error("Failed to load full catalog for universal search:", err);
    } finally {
      setLoadingSearchCatalog(false);
    }
  };

  useEffect(() => {
    if (searchQuery.trim() !== "" && !allCatalogLoaded) {
      ensureAllCatalogLoaded();
    }
  }, [searchQuery, allCatalogLoaded]);

  // Fetch Category Data Based on Active Tab
  useEffect(() => {
    const tabToCategoryMap: Record<string, string> = {
      software: "adobeSoftware",
      plugins: "plugins",
      scripts: "scripts",
      assets: "assets",
      utilities: "utilities",
      courses: "courses",
      community: "creator_product"
    };

    const categoryKey = tabToCategoryMap[activeTab];
    if (!categoryKey) return;

    // Use onSnapshot for live updates, but ONLY for the currently viewed category!
    const q = query(
      collection(firestore, "products"),
      where("status", "==", "approved"),
      where("Category", "==", categoryKey)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items: any[] = [];
      snapshot.forEach(doc => items.push({ id: doc.id, ...doc.data() }));
      
      setAppData((prev: any) => ({
        ...prev,
        [categoryKey]: items
      }));
    });

    return () => unsubscribe();
  }, [activeTab]);

  // Fetch Favorites if logged in (now reads from userProfile state)
  useEffect(() => {
    if (!currentUser || !userProfile) {
      setFavorites({});
      return;
    }
    setFavorites(userProfile.favorites || {});
  }, [currentUser, userProfile]);

  const showToast = (msg: string, type: "success" | "error" | "info" = "info") => {
    const id = Math.random().toString(36).substr(2, 9);
    setToasts((prev) => [...prev, { id, msg, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const handleToggleFavorite = async (itemId: string, itemData: any, colName: string) => {
    if (!currentUser) {
      showToast("Please sign in to save favorites.", "info");
      return;
    }

    const userDocRef = doc(firestore, "users", currentUser.uid);
    const updatedFavorites = { ...favorites };
    if (favorites[itemId]) {
      delete updatedFavorites[itemId];
      await updateDoc(userDocRef, { favorites: updatedFavorites });
      showToast("Removed from Favorites", "info");
    } else {
      updatedFavorites[itemId] = {
        id: itemId,
        title: itemData.Title || itemData.title || "Unknown",
        image: itemData.ImageURL || itemData.image || "",
        downloadLink: itemData.DownloadLink || itemData.downloadLink || "#",
        type: colName,
        savedAt: Date.now(),
      };
      await updateDoc(userDocRef, { favorites: updatedFavorites });
      showToast("Added to Favorites", "success");
    }
  };

  const handleItemClick = (collectionName: string, itemId: string) => {
    // Navigate to the dedicated product details page
    router.push(`/products/${itemId}`);
  };

  const handleDownload = async (version: any | null) => {
    if (!currentUser) {
      showToast("Please log in to download resources.", "info");
      return;
    }

    if (userProfile?.isBanned) {
      showToast("Your account is currently banned.", "error");
      return;
    }

    showToast("Generating secure download link...", "info");
    
    try {
      const priceVal = parseFloat(selectedItem?.price as string) || 0;
      const priceUSDVal = parseFloat(selectedItem?.priceUSD as string) || 0;
      const actualPrice = pricing.currency === "INR" ? priceVal : priceUSDVal;

      const isAdmin = userProfile?.role === "admin" || userProfile?.role === "sub-admin" || userProfile?.role === "creator";
      const isPaid = userProfile?.isPaid || !!userProfile?.purchased?.["PRO_BUNDLE"] || isAdmin;

      const freeDownloads = userProfile?.freeDownloads || {};
      const downloadCount = Object.keys(freeDownloads).length;
      const isNewFreeDownload = actualPrice === 0 && selectedItem && !freeDownloads[selectedItem.id];
      
      if (isNewFreeDownload && !isAdmin && !isPaid && downloadCount >= 2) {
        setIsLimitModalOpen(true);
        return;
      }

      const idToken = await currentUser.getIdToken();
      const title = selectedItem?.Title || "Resource";
      const versionName = version?.Name || "Direct Download";
      
      const res = await fetch("/api/download", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${idToken}`
        },
        body: JSON.stringify({
          itemId: selectedItem?.id,
          versionName: versionName,
          resourceTitle: title,
        })
      });

      const data = await res.json();
      
      if (!res.ok) {
        showToast(data.error || "Download failed. Please try again.", "error");
        return;
      }
      
      if (data.warning) {
        showToast(data.warning, "info");
      }
      
      const rawLink = data.url;
      const win = window.open(rawLink, "_blank");
      if (win) {
        win.focus();
      } else {
        showToast("Popup blocked! Please allow popups to download.", "error");
        window.location.href = rawLink; // Fallback
      }

      // Background local checks (transactions & ratings)
      (async () => {
        try {
          const userDocRef = doc(firestore, "users", currentUser.uid);

        // Trigger rating modal check
        setTimeout(async () => {
          if (currentUser && selectedItem) {
            const ratingsQuery = query(
              collection(firestore, "ratings"),
              where("uid", "==", currentUser.uid),
              where("resourceId", "==", selectedItem.id),
              where("version", "==", versionName)
            );
            const rSnap = await getDocs(ratingsQuery);
            if (rSnap.empty) {
              setRatingItem({
                id: selectedItem.id,
                title: title,
                version: versionName,
              });
              setIsRatingOpen(true);
            }
          }
        }, 1500);

        // Log a ₹0 order for free products so it appears in Creator Sales & CRM
        if (actualPrice === 0 && selectedItem) {
          const q = query(
            collection(firestore, "transactions"),
            where("uid", "==", currentUser.uid),
            where("productId", "==", selectedItem.id)
          );
          const snap = await getDocs(q);
          if (snap.empty) {
            await addDoc(collection(firestore, "transactions"), {
              uid: currentUser.uid,
              email: currentUser.email || "N/A",
              userName: currentUser.displayName || "N/A",
              amount: 0,
              currency: pricing.currency,
              itemId: selectedItem.id,
              productId: selectedItem.id,
              itemTitle: selectedItem.Title,
              paymentId: "FREE_" + Date.now() + "_" + Math.random().toString(36).substr(2, 6),
              type: "individual",
              vendorId: selectedItem.ownerUid || (selectedItem as any).vendorId || "platform",
              payoutAccountId: "",
              platformCommission: 0,
              creatorPayout: 0,
              timestamp: Timestamp.now(),
            });
          }
        }

        // Update free download count
        if (isNewFreeDownload && !isAdmin && !isPaid) {
          await updateDoc(userDocRef, {
            [`freeDownloads.${selectedItem.id}`]: Timestamp.now()
          });
        }
      } catch (err) {
        console.error("Background logging failed:", err);
      }
    })();
    } catch (err) {
      console.error(err);
      showToast("Download failed due to an error.", "error");
    }
  };

  const handleCloseDetail = () => {
    setDrawerOpen(false);
    setSelectedItem(null);
    setSelectedCollection(null);
  };

  const universalProducts = [
    ...(appData.adobeSoftware || []).map((i: any) => ({ ...i, _sectionLabel: "Software" })),
    ...(appData.plugins || []).map((i: any) => ({ ...i, _sectionLabel: "Plugins" })),
    ...(appData.scripts || []).map((i: any) => ({ ...i, _sectionLabel: "Scripts" })),
    ...(appData.assets || []).map((i: any) => ({ ...i, _sectionLabel: "Assets" })),
    ...(appData.utilities || []).map((i: any) => ({ ...i, _sectionLabel: "Utilities" })),
    ...(appData.courses || []).map((i: any) => ({ ...i, _sectionLabel: "Courses" })),
    ...(appData.creator_product || []).map((i: any) => ({ ...i, _sectionLabel: "Community" })),
  ];

  const trimmedTopSearch = searchQuery.trim().toLowerCase();
  const topSearchMatches =
    trimmedTopSearch === ""
      ? []
      : universalProducts
          .filter((p: any) => {
            const title = (p.Title || p.title || "").toLowerCase();
            const desc = (p.Description || p.description || "").toLowerCase();
            const cat = (p._sectionLabel || p.Category || "").toLowerCase();
            const compat = Array.isArray(p.compatibleWith) ? p.compatibleWith.join(" ").toLowerCase() : "";
            return (
              title.includes(trimmedTopSearch) ||
              desc.includes(trimmedTopSearch) ||
              cat.includes(trimmedTopSearch) ||
              compat.includes(trimmedTopSearch)
            );
          })
          .slice(0, 8);

  const activeViewKey = searchQuery.trim()
    ? "search"
    : activeTab;

  const currentPipeline = PIPELINE_STEPS[activePipelineStep] || PIPELINE_STEPS[0];

  return (
    <>
      {/* Top Scroll Progress Bar */}
      <motion.div
        style={{ scaleX: smoothProgress }}
        className="fixed top-0 left-0 right-0 h-[2px] bg-[#4f8df5] origin-left z-[9999] pointer-events-none"
      />

      {/* Preloader */}
      <AnimatePresence>
        {showPreloader && (
          <motion.div
            id="preloader"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.25, ease: [0.22, 1, 0.36, 1] } }}
          >
            <div className="flex items-center gap-2.5 mb-4">
              <span className="w-2 h-2 rounded-full bg-[#4f8df5]" />
              <span className="text-xl font-medium tracking-[-0.01em] text-[#ededed]">
                HarshEdits
              </span>
            </div>
            <div className="w-36 h-[2px] bg-white/[0.08] rounded-full overflow-hidden">
              <motion.div
                initial={{ x: "-100%" }}
                animate={{ x: "0%" }}
                transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                className="w-full h-full bg-[#4f8df5]"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Layout */}
      <div className="app-layout">
        <Sidebar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onOpenProfile={() => setIsProfileOpen(true)}
          isMobileMenuOpen={isMobileMenuOpen}
          setIsMobileMenuOpen={setIsMobileMenuOpen}
          allProducts={universalProducts}
        />

        {/* Main Panel */}
        <div className="main-viewport">
          {/* Top Controls bar (Sticky on Mobile) */}
          <div className="sticky top-0 lg:relative z-30 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 mb-6 lg:mb-8 py-3 lg:py-0 bg-[#141415]/95 lg:bg-transparent backdrop-blur-md lg:backdrop-blur-none border-b border-white/[0.08] lg:border-none -mx-4 px-4 lg:mx-0 lg:px-0">
            <div className="flex items-center gap-2.5 lg:hidden shrink-0">
              <button
                className="text-[#a1a1a6] hover:text-[#ededed] p-2 rounded-lg hover:bg-[#232325] transition-colors active:scale-95"
                onClick={() => setIsMobileMenuOpen(true)}
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" strokeWidth={1.5} />
              </button>
              <span className="text-[15px] font-medium text-[#ededed] select-none">
                HarshEdits
              </span>
            </div>

            {/* Universal Cross-Tab Search Bar */}
            <div className="relative order-3 sm:order-2 w-full sm:flex-1 sm:max-w-md">
              <Search
                className="w-3.5 h-3.5 text-[#85858b] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none z-20"
                strokeWidth={1.5}
              />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => {
                  setTopSearchFocused(true);
                  ensureAllCatalogLoaded();
                }}
                onBlur={() => setTimeout(() => setTopSearchFocused(false), 160)}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setSearchQuery("");
                    setTopSearchFocused(false);
                  } else if (e.key === "Enter" && topSearchMatches.length > 0 && topSearchFocused) {
                    setTopSearchFocused(false);
                    const first = topSearchMatches[0];
                    setSearchQuery("");
                    router.push(`/products/${first.id}`);
                  }
                }}
                placeholder="Search across Software, Plugins, Scripts, Assets..."
                className="w-full h-9 !bg-[#19191b] !border !border-white/[0.08] focus:!border-[#4f8df5] !rounded-lg !pl-8 !pr-8 text-xs text-[#ededed] placeholder:text-[#85858b] transition-colors outline-none"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#85858b] hover:text-[#ededed] p-0.5 z-20"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              ) : null}

              {/* Universal Quick-Jump Results Dropdown */}
              <AnimatePresence>
                {topSearchFocused && topSearchMatches.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute top-full left-0 right-0 mt-1.5 bg-[#19191b] border border-white/[0.1] rounded-xl shadow-[0_16px_40px_rgba(0,0,0,0.65)] z-50 max-h-80 overflow-y-auto custom-scrollbar"
                  >
                    {topSearchMatches.map((item: any) => (
                      <button
                        key={item.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setTopSearchFocused(false);
                          setSearchQuery("");
                          router.push(`/products/${item.id}`);
                        }}
                        className="w-full text-left flex items-center gap-3 px-3.5 py-2.5 hover:bg-[#232325] transition-colors border-b border-white/[0.06] last:border-0"
                      >
                        <div className="w-8 h-8 rounded-md shrink-0 bg-[#141415] border border-white/[0.06] overflow-hidden flex items-center justify-center text-[10px] font-mono text-[#85858b]">
                          {item.ThumbnailUrl || item.ImageURL || item.image ? (
                            <img
                              src={item.ThumbnailUrl || item.ImageURL || item.image}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            (item.Title || item.title || "R").slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-[#ededed] font-medium truncate">
                            {item.Title || item.title || "Resource"}
                          </p>
                          <p className="text-[11px] font-mono text-[#85858b] truncate">
                            {item._sectionLabel || item.Category || "Catalog"}
                          </p>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-[#85858b] shrink-0" strokeWidth={1.5} />
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="order-2 sm:order-3 shrink-0 ml-auto sm:ml-0">
              {!userProfile?.isPaid && !userProfile?.purchased?.["PRO_BUNDLE"] && userProfile?.role !== "admin" && userProfile?.role !== "sub-admin" && userProfile?.role !== "creator" ? (
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    if (!currentUser) {
                      showToast("Please log in or sign up first to get Pro Access.", "info");
                      router.push("/auth?redirect=/");
                      return;
                    }
                    setCheckoutItem({
                      id: null,
                      title: "Pro Membership",
                      amount: pricing.activePrice,
                    });
                    setIsCheckoutOpen(true);
                  }}
                  className="h-9 px-3.5 sm:px-4 rounded-lg bg-[#ededed] hover:bg-white text-[#141415] text-xs font-medium transition-colors"
                >
                  Pro membership
                </motion.button>
              ) : (
                <span className="h-9 px-3 rounded-lg bg-[#19191b] border border-white/[0.08] text-[#ededed] font-mono text-xs inline-flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#4cc38a]" />
                  Pro member
                </span>
              )}
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeViewKey}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              {/* Home / Landing Page Section */}
              {activeTab === "home" && !searchQuery.trim() && (
                <div className="flex flex-col gap-16 lg:gap-20 pb-20">
                  {/* Hero */}
                  <Hero
                    onExploreClick={() => document.getElementById("search-input")?.focus()}
                    onSelectCategory={(tab) => setActiveTab(tab)}
                    onPremiumClick={() => {
                      setCheckoutItem({
                        id: null,
                        title: "Pro Membership",
                        amount: pricing.activePrice,
                      });
                      setIsCheckoutOpen(true);
                    }}
                  />

                  {/* Compatibility Strip */}
                  <ScrollReveal delay={0.05}>
                    <Marquee />
                  </ScrollReveal>

                  {/* Trending Resources */}
                  <ScrollReveal className="max-w-6xl mx-auto w-full">
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-6 gap-4 border-b border-white/[0.08] pb-4">
                      <div>
                        <h2 className="text-2xl sm:text-3xl font-medium text-[#ededed] tracking-[-0.01em] mb-1">
                          Trending this week
                        </h2>
                        <p className="text-sm text-[#a1a1a6]">
                          Most downloaded tools and presets
                        </p>
                      </div>
                      <button
                        onClick={() => setActiveTab("software")}
                        className="text-[#a1a1a6] hover:text-[#ededed] text-sm font-medium inline-flex items-center gap-1.5 transition-colors shrink-0 group"
                      >
                        <span>View catalog</span>
                        <ArrowRight
                          className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5"
                          strokeWidth={1.5}
                        />
                      </button>
                    </div>

                    {appData.trending && appData.trending.length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {appData.trending.map((rawItem: any, idx: number) => {
                          const category = rawItem.Category || "assets";
                          const normalized: ResourceItem = {
                            ...rawItem,
                            id: rawItem.id,
                            Title: rawItem.Title || rawItem.title || "Resource",
                            Description: rawItem.Description || rawItem.description,
                            ImageURL: rawItem.ImageURL || rawItem.image || rawItem.imageUrls?.[0],
                          };
                          return (
                            <CatalogCard
                              key={rawItem.id}
                              item={normalized}
                              index={idx}
                              collectionName={category}
                              currency={pricing.currency}
                              isFavorite={!!favorites[rawItem.id]}
                              onToggleFavorite={() =>
                                handleToggleFavorite(rawItem.id, normalized, category)
                              }
                              onClick={() => handleItemClick(category, rawItem.id)}
                            />
                          );
                        })}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {[0, 1, 2].map((skeleton) => (
                          <div
                            key={skeleton}
                            className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-4 space-y-3"
                          >
                            <div className="aspect-video rounded-lg bg-[#232325] skeleton-shimmer" />
                            <div className="h-4 w-2/3 rounded bg-[#232325] skeleton-shimmer" />
                            <div className="h-3 w-full rounded bg-[#232325] skeleton-shimmer" />
                          </div>
                        ))}
                      </div>
                    )}
                  </ScrollReveal>

                  {/* Banners & Featured Content */}
                  <ScrollReveal>
                    <BannerCarousel
                      banners={appData.banners}
                      settings={appData.carouselSettings}
                    />
                  </ScrollReveal>

                  {/* Creator Spotlight */}
                  <ScrollReveal className="w-full border-y border-white/[0.08] bg-[#0f0f10] py-16 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-8 lg:rounded-2xl lg:border">
                    <div className="max-w-6xl mx-auto">
                      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                        <div>
                          <p className="font-mono text-xs text-[#85858b] mb-2">Community</p>
                          <h2 className="text-2xl sm:text-3xl font-medium text-[#ededed] tracking-[-0.01em] mb-1">
                            Verified creators
                          </h2>
                          <p className="text-sm text-[#a1a1a6] max-w-xl">
                            Storefronts from editors building plugins, presets, and project packs.
                          </p>
                        </div>
                        <Link
                          href="/creators"
                          className="h-10 px-4 rounded-lg bg-[#232325] hover:bg-[#2c2c30] border border-white/[0.08] text-[#ededed] text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors shrink-0 group"
                        >
                          <span>Explore storefronts</span>
                          <ArrowRight
                            className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                            strokeWidth={1.5}
                          />
                        </Link>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {(appData.featuredCreators || []).map((creator: any, idx: number) => {
                          const details = creator.creatorDetails || {};
                          const displayName = details.displayName || creator.name || "Creator";
                          const bio = details.bio || "Verified marketplace creator";
                          const avatar = details.avatarUrl || "";
                          const initials = displayName.substring(0, 2).toUpperCase();

                          return (
                            <motion.div
                              key={creator.id}
                              initial={{ opacity: 0, y: 10 }}
                              whileInView={{ opacity: 1, y: 0 }}
                              viewport={{ once: true }}
                              transition={{
                                duration: 0.3,
                                delay: idx * 0.05,
                                ease: [0.22, 1, 0.36, 1],
                              }}
                              whileHover={{ y: -2 }}
                            >
                              <Link
                                href={`/creator/${creator.id}`}
                                className="studio-card rounded-2xl p-5 flex items-start gap-4 h-full block"
                              >
                                <div className="w-12 h-12 rounded-full bg-[#232325] border border-white/[0.08] flex items-center justify-center font-medium text-sm text-[#ededed] overflow-hidden shrink-0">
                                  {avatar ? (
                                    <img
                                      src={avatar}
                                      alt={displayName}
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <span>{initials}</span>
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <h3 className="text-[15px] font-medium text-[#ededed] mb-1 truncate">
                                    {displayName}
                                  </h3>
                                  <p className="text-[13px] text-[#a1a1a6] line-clamp-2 leading-relaxed">
                                    {bio}
                                  </p>
                                </div>
                              </Link>
                            </motion.div>
                          );
                        })}

                        {(!appData.featuredCreators || appData.featuredCreators.length === 0) && (
                          <div className="col-span-3 text-center py-8 text-sm text-[#85858b]">
                            Loading featured creators
                          </div>
                        )}
                      </div>
                    </div>
                  </ScrollReveal>

                  {/* Interactive Production Pipeline Section */}
                  <ScrollReveal className="max-w-6xl mx-auto w-full">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                      <div className="lg:col-span-6">
                        <h2 className="text-2xl sm:text-3xl font-medium text-[#ededed] mb-6 leading-tight tracking-[-0.01em]">
                          Built for production timelines
                        </h2>

                        <div className="space-y-2">
                          {PIPELINE_STEPS.map((step, idx) => {
                            const Icon = step.icon;
                            const isActive = idx === activePipelineStep;
                            return (
                              <button
                                key={step.id}
                                type="button"
                                onClick={() => setActivePipelineStep(idx)}
                                onMouseEnter={() => setActivePipelineStep(idx)}
                                className={`relative w-full text-left flex gap-4 p-3.5 rounded-xl transition-colors ${
                                  isActive
                                    ? "text-[#ededed]"
                                    : "text-[#a1a1a6] hover:bg-white/[0.02]"
                                }`}
                              >
                                {isActive && (
                                  <motion.div
                                    layoutId="pipeline-step-bg"
                                    transition={{ type: "spring", stiffness: 400, damping: 34 }}
                                    className="absolute inset-0 rounded-xl bg-[#19191b] border border-white/[0.08] -z-0"
                                  />
                                )}
                                <div
                                  className={`relative z-10 w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                                    isActive
                                      ? "bg-[#232325] border-white/[0.12] text-[#4f8df5]"
                                      : "bg-[#19191b] border-white/[0.08] text-[#85858b]"
                                  }`}
                                >
                                  <Icon className="w-4 h-4" strokeWidth={1.5} />
                                </div>
                                <div className="relative z-10">
                                  <h4 className="text-[15px] font-medium text-[#ededed] mb-1">
                                    {step.title}
                                  </h4>
                                  <p className="text-[#a1a1a6] text-sm leading-relaxed">
                                    {step.desc}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Real Release Verification Preview */}
                      <div className="lg:col-span-6">
                        <div className="bg-[#19191b] border border-white/[0.08] rounded-2xl p-5">
                          <div className="flex items-center justify-between pb-3 mb-4 border-b border-white/[0.08]">
                            <span className="text-xs font-medium text-[#ededed]">
                              Package verification
                            </span>
                            <AnimatePresence mode="wait">
                              <motion.span
                                key={currentPipeline.badge}
                                initial={{ opacity: 0, y: 3 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -3 }}
                                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                                className={`font-mono text-xs tabular-nums ${currentPipeline.badgeTone}`}
                              >
                                {currentPipeline.badge}
                              </motion.span>
                            </AnimatePresence>
                          </div>
                          <AnimatePresence mode="wait">
                            <motion.div
                              key={currentPipeline.id}
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -6 }}
                              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                              className="space-y-2 font-mono text-xs"
                            >
                              {currentPipeline.rows.map((row) => (
                                <div
                                  key={row.label}
                                  className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-[#141415] border border-white/[0.06]"
                                >
                                  <span className="text-[#85858b]">{row.label}</span>
                                  <span className={row.tone}>{row.value}</span>
                                </div>
                              ))}
                            </motion.div>
                          </AnimatePresence>
                        </div>
                      </div>
                    </div>
                  </ScrollReveal>

                  {/* Pro Membership Banner */}
                  <ScrollReveal className="max-w-6xl mx-auto w-full">
                    {userProfile?.isPaid || userProfile?.purchased?.["PRO_BUNDLE"] || userProfile?.role === "admin" || userProfile?.role === "sub-admin" || userProfile?.role === "creator" ? (
                      <div className="bg-[#19191b] border border-white/[0.08] rounded-2xl p-8 md:p-12 flex flex-col md:flex-row md:items-center justify-between gap-8">
                        <div className="max-w-xl">
                          <p className="font-mono text-xs text-[#4cc38a] mb-2">Pro status active</p>
                          <h2 className="text-2xl sm:text-3xl font-medium text-[#ededed] mb-3 tracking-[-0.01em]">
                            Pro pipeline unlocked
                          </h2>
                          <p className="text-[#a1a1a6] text-sm md:text-base leading-relaxed">
                            You have access to every plugin, script, and asset pack in the marketplace.
                          </p>
                        </div>
                        <motion.button
                          whileTap={{ scale: 0.98 }}
                          onClick={() => setActiveTab("plugins")}
                          className="h-11 px-5 rounded-lg bg-[#ededed] hover:bg-white text-[#141415] text-sm font-medium transition-colors inline-flex items-center justify-center gap-2 shrink-0 group"
                        >
                          <span>Browse plugins</span>
                          <ArrowRight
                            className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5"
                            strokeWidth={1.5}
                          />
                        </motion.button>
                      </div>
                    ) : (
                      <div className="bg-[#19191b] border border-white/[0.08] rounded-2xl p-8 md:p-12 flex flex-col md:flex-row md:items-center justify-between gap-8">
                        <div className="max-w-xl">
                          <p className="font-mono text-xs text-[#85858b] mb-2">One-time payment</p>
                          <h2 className="text-2xl sm:text-3xl font-medium text-[#ededed] mb-3 tracking-[-0.01em]">
                            Full access with Pro membership
                          </h2>
                          <p className="text-[#a1a1a6] text-sm md:text-base leading-relaxed">
                            Get lifetime access to the entire library of plugins, scripts, and VFX tools in a single membership.
                          </p>
                        </div>
                        <motion.button
                          whileTap={{ scale: 0.98 }}
                          onClick={() => {
                            if (!currentUser) {
                              showToast("Please log in or sign up first to get Pro Access.", "info");
                              router.push("/auth?redirect=/");
                              return;
                            }
                            setCheckoutItem({
                              id: null,
                              title: "Pro Membership",
                              amount: pricing.activePrice,
                            });
                            setIsCheckoutOpen(true);
                          }}
                          className="h-11 px-5 rounded-lg bg-[#ededed] hover:bg-white text-[#141415] text-sm font-medium transition-colors inline-flex items-center justify-center gap-2 shrink-0 group"
                        >
                          <span>Get Pro access</span>
                          <ArrowRight
                            className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5"
                            strokeWidth={1.5}
                          />
                        </motion.button>
                      </div>
                    )}
                  </ScrollReveal>
                </div>
              )}

              {/* Personal Cloud Section */}
              {activeTab === "personal-cloud" && !searchQuery.trim() && (
                <PersonalCloudView
                  currency={pricing.currency}
                  onOpenTrial={() => {
                    if (!currentUser) {
                      showToast("Please log in or sign up first to start your 30-day free trial.", "info");
                      router.push("/auth?redirect=/");
                      return;
                    }
                    setIsTrialOpen(true);
                  }}
                  onBuyPro={(item) => {
                    if (!currentUser) {
                      showToast("Please log in or sign up first to purchase a Personal Cloud license.", "info");
                      router.push("/auth?redirect=/");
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
              )}

              {/* Favorites view */}
              {activeTab === "favorites" && !searchQuery.trim() && (
                <div>
                  <div className="mb-6 flex items-baseline justify-between border-b border-white/[0.08] pb-4">
                    <h2 className="text-2xl font-medium tracking-[-0.01em] text-[#ededed]">
                      My favorites
                    </h2>
                    <span className="font-mono text-xs text-[#85858b] tabular-nums">
                      {Object.keys(favorites).length} items
                    </span>
                  </div>
                  {Object.keys(favorites).length === 0 ? (
                    <div className="text-center py-16 bg-[#19191b] border border-white/[0.08] rounded-2xl">
                      <div className="w-12 h-12 bg-[#232325] rounded-lg flex items-center justify-center mx-auto mb-4 border border-white/[0.08] text-[#85858b]">
                        <HeartCrack className="w-5 h-5" strokeWidth={1.5} />
                      </div>
                      <h3 className="text-base font-medium text-[#ededed] mb-1">No favorites yet</h3>
                      <p className="text-xs text-[#85858b] mb-6">
                        Save items from the catalog to access them here.
                      </p>
                      <button
                        onClick={() => setActiveTab("software")}
                        className="h-9 px-4 rounded-lg bg-[#ededed] hover:bg-white text-[#141415] text-xs font-medium transition-colors"
                      >
                        Browse catalog
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                      <AnimatePresence mode="popLayout">
                        {Object.values(favorites).map((fav: any, idx: number) => {
                          const itemData: ResourceItem = {
                            id: fav.id,
                            Title: fav.title,
                            ImageURL: fav.image,
                          };
                          return (
                            <CatalogCard
                              key={fav.id}
                              item={itemData}
                              index={idx}
                              collectionName={fav.type || "assets"}
                              currency={pricing.currency}
                              isFavorite={true}
                              onToggleFavorite={() =>
                                handleToggleFavorite(fav.id, itemData, fav.type)
                              }
                              onClick={() => handleItemClick(fav.type, fav.id)}
                            />
                          );
                        })}
                      </AnimatePresence>
                    </div>
                  )}
                </div>
              )}

              {/* Request File tab */}
              {activeTab === "request-resource" && !searchQuery.trim() && (
                <section className="scroll-mt-24 max-w-xl mx-auto">
                  <div className="bg-[#19191b] border border-white/[0.08] rounded-2xl p-6 md:p-8">
                    <h3 className="text-xl font-medium mb-1 text-[#ededed]">Request a resource</h3>
                    <p className="text-sm text-[#a1a1a6] mb-6">
                      Tell us which plugin, script, or package you need.
                    </p>

                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const form = e.target as any;
                        const userName = form["user-name"].value;
                        const request = form["user-request"].value;

                        try {
                          await addDoc(collection(firestore, "userMessages"), {
                            name: userName,
                            message: request,
                            email: currentUser?.email || "Anonymous",
                            type: "Request",
                            timestamp: Timestamp.now(),
                            status: "pending"
                          });
                          showToast("Request submitted", "success");
                          form.reset();
                        } catch (err) {
                          showToast("Failed to submit request", "error");
                        }
                      }}
                      className="space-y-4"
                    >
                      <div>
                        <label className="block text-xs font-medium text-[#a1a1a6] mb-1.5">Your name</label>
                        <input
                          type="text"
                          name="user-name"
                          required
                          className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg py-2.5 px-3 text-sm text-[#ededed] focus:!border-[#4f8df5] placeholder-[#85858b]"
                          placeholder="Name"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#a1a1a6] mb-1.5">
                          Resource details
                        </label>
                        <textarea
                          name="user-request"
                          rows={3}
                          required
                          className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg py-2.5 px-3 text-sm text-[#ededed] focus:!border-[#4f8df5] placeholder-[#85858b] resize-none"
                          placeholder="Plugin or extension name and version"
                        />
                      </div>
                      <motion.button
                        whileTap={{ scale: 0.98 }}
                        type="submit"
                        className="w-full h-10 rounded-lg bg-[#ededed] hover:bg-white text-[#141415] text-xs font-medium transition-colors"
                      >
                        Submit request
                      </motion.button>
                    </form>
                  </div>
                </section>
              )}

              {/* Grids catalog listing */}
              {((activeTab !== "home" &&
                activeTab !== "personal-cloud" &&
                activeTab !== "favorites" &&
                activeTab !== "request-resource") ||
                searchQuery.trim() !== "") && (
                <CatalogGrid
                  data={{
                    adobeSoftware: appData.adobeSoftware,
                    plugins: appData.plugins,
                    scripts: appData.scripts,
                    assets: appData.assets,
                    utilities: appData.utilities,
                    courses: appData.courses,
                    creator_product: appData.creator_product,
                  }}
                  sectionNames={appData.sectionNames}
                  searchQuery={searchQuery}
                  currency={pricing.currency}
                  favorites={favorites}
                  onToggleFavorite={handleToggleFavorite}
                  onItemClick={handleItemClick}
                  activeTab={activeTab}
                  onClearSearch={() => setSearchQuery("")}
                  isLoadingSearch={loadingSearchCatalog}
                />
              )}
            </motion.div>
          </AnimatePresence>

          {/* Footer */}
          <footer className="border-t border-white/[0.08] pt-12 pb-6 mt-16 text-xs text-[#85858b]">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-8 text-left">
              <div>
                <h4 className="text-sm font-medium text-[#ededed] mb-3">
                  HarshEdits
                </h4>
                <p className="leading-relaxed max-w-xs text-[#a1a1a6]">
                  Tested creative assets and extensions for Adobe Premiere Pro and After Effects workflows.
                </p>
              </div>
              <div>
                <h5 className="text-[#ededed] font-medium mb-3">Links</h5>
                <ul className="space-y-2 text-[#a1a1a6]">
                  <li><Link href="/faq" className="hover:text-[#ededed] transition-colors">Help & FAQ</Link></li>
                  <li><Link href="/about" className="hover:text-[#ededed] transition-colors">About us</Link></li>
                  <li><Link href="/contact" className="hover:text-[#ededed] transition-colors">Report problems</Link></li>
                </ul>
              </div>
              <div>
                <h5 className="text-[#ededed] font-medium mb-3">Legal</h5>
                <ul className="space-y-2 text-[#a1a1a6]">
                  <li><Link href="/terms" className="hover:text-[#ededed] transition-colors">Terms of service</Link></li>
                  <li><Link href="/privacy" className="hover:text-[#ededed] transition-colors">Privacy policy</Link></li>
                </ul>
              </div>
            </div>
            <div className="border-t border-white/[0.08] pt-6 flex flex-col sm:flex-row justify-between items-center gap-3">
              <p>&copy; {new Date().getFullYear()} Harsh Edits. All rights reserved.</p>
              <p>SoftwareHubs.in</p>
            </div>
          </footer>
        </div>
      </div>

      {/* Profile Modal */}
      <AnimatePresence>
        {isProfileOpen && currentUser && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-[30000] flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
            onClick={() => setIsProfileOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="relative text-center bg-[#19191b] border border-white/[0.08] rounded-2xl p-8 w-full max-w-[420px] shadow-[0_24px_48px_rgba(0,0,0,0.6)]"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setIsProfileOpen(false)}
                className="absolute top-4 right-4 text-[#85858b] hover:text-[#ededed] transition-colors"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
              <div className="flex flex-col items-center">
                <div className="w-16 h-16 rounded-full bg-[#232325] border border-white/[0.08] flex items-center justify-center overflow-hidden mb-3">
                  {userProfile?.avatarUrl ? (
                    <img src={userProfile.avatarUrl} alt="" className="w-full h-full object-cover" />
                  ) : currentUser?.photoURL ? (
                    <img src={currentUser.photoURL} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-lg font-medium text-[#ededed]">
                      {(currentUser?.displayName || userProfile?.username || "U")[0].toUpperCase()}
                    </span>
                  )}
                </div>

                <h3 className="text-base font-medium text-[#ededed] mb-1">
                  {currentUser?.displayName || userProfile?.username || "User"}
                </h3>
                <p className="text-[#85858b] text-xs mb-6">{currentUser.email}</p>

                <div className="w-full space-y-2 mb-6">
                  <div className="bg-[#141415] border border-white/[0.06] rounded-lg p-3 flex items-center justify-between text-xs">
                    <span className="text-[#85858b]">Member since</span>
                    <span className="font-mono text-[#ededed] tabular-nums">
                      {userProfile?.joinedAt ||
                        (currentUser?.metadata?.creationTime
                          ? new Date(currentUser.metadata.creationTime).toLocaleDateString(
                              undefined,
                              { year: "numeric", month: "short", day: "numeric" }
                            )
                          : "N/A")}
                    </span>
                  </div>

                  <div className="bg-[#141415] border border-white/[0.06] rounded-lg p-3 flex items-center justify-between text-xs">
                    <span className="text-[#85858b]">Status</span>
                    <span className="font-mono text-xs text-[#ededed]">
                      {userProfile?.isPaid ||
                      !!userProfile?.purchased?.["PRO_BUNDLE"] ||
                      userProfile?.role === "admin"
                        ? "Pro"
                        : "Free"}
                    </span>
                  </div>
                </div>

                <motion.button
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    logout();
                    setIsProfileOpen(false);
                  }}
                  className="w-full h-10 bg-[#232325] hover:bg-[#2c2c30] border border-white/[0.08] text-[#ededed] font-medium rounded-lg transition-colors flex items-center justify-center gap-2 text-xs"
                >
                  <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Log out</span>
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Detail Drawer */}
      <ProductDrawer
        isOpen={drawerOpen}
        item={selectedItem}
        collectionName={selectedCollection}
        onClose={handleCloseDetail}
        currency={pricing.currency}
        onDownload={handleDownload}
        onShowSubItems={() => {
          if (selectedItem?.hasSubItems) {
            // Trigger routing or sub-view
            showToast("Sub-items viewing is loaded", "info");
          }
        }}
        onToast={showToast}
      />

      {/* Checkout Modal */}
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
            showToast("Payment Successful! Access Unlocked.", "success");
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

      {/* Download Limit Modal */}
      <DownloadLimitModal
        isOpen={isLimitModalOpen}
        onClose={() => setIsLimitModalOpen(false)}
        onUpgrade={() => {
          if (!currentUser) {
            showToast("Please log in or sign up first to upgrade to Pro.", "info");
            router.push("/auth?redirect=/");
            return;
          }
          setCheckoutItem({
            id: null,
            title: "Pro Membership",
            amount: pricing.activePrice,
          });
          setIsCheckoutOpen(true);
        }}
      />

      {/* Rating Modal */}
      {isRatingOpen && ratingItem && (
        <RatingModal
          isOpen={isRatingOpen}
          onClose={() => {
            setIsRatingOpen(false);
            setRatingItem(null);
          }}
          itemId={ratingItem.id}
          itemTitle={ratingItem.title}
          versionName={ratingItem.version}
          onToast={showToast}
        />
      )}

      {/* Broken Link Modal */}
      {isBrokenLinkOpen && brokenLinkItem && (
        <BrokenLinkModal
          isOpen={isBrokenLinkOpen}
          onClose={() => {
            setIsBrokenLinkOpen(false);
            setBrokenLinkItem(null);
          }}
          resourceName={brokenLinkItem.name}
          category={brokenLinkItem.category}
          onToast={showToast}
        />
      )}

      {/* Toast Notifications Container */}
      <div id="toast-container">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, x: 20, scale: 0.97 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 20, scale: 0.97 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="toast !bg-[#19191b] !border !border-white/[0.08]"
            >
              {toast.type === "success" && <CheckCircle2 className="w-4 h-4 text-[#4cc38a] shrink-0" strokeWidth={1.5} />}
              {toast.type === "error" && <XCircle className="w-4 h-4 text-[#e5484d] shrink-0" strokeWidth={1.5} />}
              {toast.type === "info" && <Info className="w-4 h-4 text-[#4f8df5] shrink-0" strokeWidth={1.5} />}
              <span className="text-[#ededed] text-xs">{toast.msg}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </>
  );
}

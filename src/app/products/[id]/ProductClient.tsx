"use client";

import React, { useEffect, useState, use, useMemo } from "react";
import {
  doc,
  collection,
  query,
  where,
  getDocs,
  onSnapshot,
  updateDoc,
  addDoc,
  Timestamp,
} from "firebase/firestore";
import { firestore } from "../../../utils/firebase";
import { useAuth } from "../../../context/AuthContext";
import { useCurrency } from "../../../hooks/useCurrency";
import { CheckoutModal } from "../../../components/CheckoutModal";
import DownloadLimitModal from "../../../components/DownloadLimitModal";
import { RatingModal } from "../../../components/RatingModal";
import { BrokenLinkModal } from "../../../components/BrokenLinkModal";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence, useScroll, useSpring } from "framer-motion";
import {
  ArrowLeft,
  ChevronRight,
  ChevronDown,
  Download,
  Heart,
  Flag,
  Star,
  Check,
  Link2,
  Package,
  CheckCircle2,
  XCircle,
  Info,
  Search,
  Sparkles,
  FileText,
} from "lucide-react";

interface Version {
  id?: string;
  Name: string;
  Link: string;
  price?: number;
  priceUSD?: number;
  salePrice?: number;
  inrPrice?: number;
  inrSalePrice?: number;
  stockStatus?: string;
  Description?: string;
}

interface Feature {
  title: string;
  description: string;
  imageUrl: string;
}

interface ResourceItem {
  id: string;
  Title: string;
  Description?: string;
  DownloadDescription?: string;
  ImageURL?: string;
  DownloadLink?: string;
  isPro?: boolean;
  price?: number;
  priceUSD?: number;
  compatibleWith?: string[];
  videoUrl?: string;
  presetList?: string[];
  extraImages?: string[];
  Versions?: Version[];
  features?: Feature[];
  ownerUid?: string;
  vendorId?: string;
  Category?: string;
  isFlatCreatorProduct?: boolean;
}

const COMP_APP_NAMES: Record<string, { short: string; full: string }> = {
  afterEffects: { short: "Ae", full: "After Effects" },
  premierePro: { short: "Pr", full: "Premiere Pro" },
  photoshop: { short: "Ps", full: "Photoshop" },
  illustrator: { short: "Ai", full: "Illustrator" },
  davinciResolve: { short: "Dr", full: "DaVinci Resolve" },
  all: { short: "All", full: "All Creative Apps" },
};

function getInitials(title: string) {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return title.slice(0, 2).toUpperCase() || "HE";
}

/** Extract a sortable numeric score (year or semver) so newest version is recommended by default. */
function getRecommendedVersionIndex(versions: Version[]): number {
  if (versions.length <= 1) return 0;

  let bestIndex = versions.length - 1;
  let bestScore = -1;

  versions.forEach((v, idx) => {
    const name = v?.Name || "";
    const yearMatch = name.match(/\b(20\d{2})\b/);
    if (yearMatch) {
      const yr = parseInt(yearMatch[1], 10) * 10000;
      if (yr >= bestScore) {
        bestScore = yr;
        bestIndex = idx;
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
        bestIndex = idx;
      }
    }
  });

  return bestIndex;
}

/** Produce a compact chip label when a product has many versions (e.g. "Premiere Pro 2024" -> "2024"). */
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

export default function ProductDetailsClient({
  params,
  initialProduct = null,
}: {
  params: Promise<{ id: string }>;
  initialProduct?: ResourceItem | null;
}) {
  const resolvedParams = use(params);
  const id = resolvedParams.id;

  const router = useRouter();
  const { currentUser, userProfile } = useAuth();
  const pricing = useCurrency();

  const [product, setProduct] = useState<ResourceItem | null>(initialProduct);
  const [loading, setLoading] = useState(!initialProduct);

  // Image Slideshow
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [images, setImages] = useState<string[]>(() =>
    initialProduct
      ? [initialProduct.ImageURL, ...(initialProduct.extraImages || [])].filter(
          (u): u is string => Boolean(u)
        )
      : []
  );
  const [imgError, setImgError] = useState(false);
  const [isSquareMedia, setIsSquareMedia] = useState(false);

  // UI Interactive States
  const [selectedVersionIndex, setSelectedVersionIndex] = useState(0);
  const [hasUserPickedVersion, setHasUserPickedVersion] = useState(false);
  const [versionSearch, setVersionSearch] = useState("");
  const [descOpen, setDescOpen] = useState(true);
  const [copiedLink, setCopiedLink] = useState(false);

  // Ratings
  const [ratingSummary, setRatingSummary] = useState<{
    average?: number;
    count?: number;
    versions?: Record<string, { average: number; count: number }>;
  } | null>(null);

  // Favorites & Toasts
  const [favorites, setFavorites] = useState<Record<string, any>>({});
  const [toasts, setToasts] = useState<
    { id: string; msg: string; type: "success" | "error" | "info" }[]
  >([]);

  // Payment/Review Modal States
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [checkoutItem, setCheckoutItem] = useState<{
    id: string | null;
    title: string | null;
    amount: number;
  } | null>(null);

  const [isRatingOpen, setIsRatingOpen] = useState(false);
  const [ratingItem, setRatingItem] = useState<{
    id: string;
    title: string;
    version: string;
  } | null>(null);

  const [isBrokenLinkOpen, setIsBrokenLinkOpen] = useState(false);
  const [brokenLinkItem, setBrokenLinkItem] = useState<{
    name: string;
    category: string;
  } | null>(null);

  const [isLimitModalOpen, setIsLimitModalOpen] = useState(false);

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 32,
    restDelta: 0.001,
  });

  const showToast = (
    msg: string,
    type: "success" | "error" | "info" = "info"
  ) => {
    const toastId = Math.random().toString(36).substr(2, 9);
    setToasts((prev) => [...prev, { id: toastId, msg, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== toastId));
    }, 4000);
  };

  useEffect(() => {
    setImgError(false);
    setIsSquareMedia(false);
  }, [activeImageIndex, images]);

  useEffect(() => {
    if (userProfile) {
      setFavorites(userProfile.favorites || {});
    } else {
      setFavorites({});
    }
  }, [userProfile]);

  useEffect(() => {
    if (!id) return;

    const docRef = doc(firestore, "products", id);
    const unsubscribeProduct = onSnapshot(docRef, (snapshot) => {
      if (snapshot.exists()) {
        const { id: _id, ...data } = snapshot.data() as ResourceItem;
        setProduct({ ...data, id: snapshot.id });

        const list: string[] = [];
        if (data.ImageURL) list.push(data.ImageURL);
        if (data.extraImages && Array.isArray(data.extraImages)) {
          list.push(...data.extraImages);
        }
        setImages(list);
      } else {
        setProduct(null);
      }
      setLoading(false);
    });

    const ratingsCol = collection(firestore, "ratings");
    const qRatings = query(ratingsCol, where("resourceId", "==", id));
    const unsubscribeRatings = onSnapshot(qRatings, (snapshot) => {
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

        const versionsResult: Record<
          string,
          { average: number; count: number }
        > = {};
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
      unsubscribeProduct();
      unsubscribeRatings();
    };
  }, [id]);

  const versionsList = useMemo(
    () => (product?.Versions ? Object.values(product.Versions) : []),
    [product?.Versions]
  );

  const recommendedIndex = useMemo(
    () => getRecommendedVersionIndex(versionsList),
    [versionsList]
  );

  // Default to the recommended (latest) version for new users until they manually choose another
  useEffect(() => {
    if (!hasUserPickedVersion && versionsList.length > 0) {
      setSelectedVersionIndex(recommendedIndex);
    }
  }, [recommendedIndex, versionsList.length, hasUserPickedVersion]);

  const filteredVersions = useMemo(() => {
    const q = versionSearch.trim().toLowerCase();
    return versionsList
      .map((v, originalIndex) => ({ version: v, originalIndex }))
      .filter(
        ({ version }) =>
          !q ||
          version.Name?.toLowerCase().includes(q) ||
          version.Description?.toLowerCase().includes(q)
      );
  }, [versionsList, versionSearch]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#141415] flex flex-col items-center justify-center text-[#ededed] gap-3">
        <div className="w-6 h-6 border-2 border-white/[0.12] border-t-[#4f8df5] rounded-full animate-spin" />
        <p className="font-mono text-xs text-[#85858b]">Loading package</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-[#141415] flex flex-col items-center justify-center text-[#ededed] text-center p-6">
        <div className="w-12 h-12 rounded-xl bg-[#19191b] border border-white/[0.08] flex items-center justify-center mb-4 text-[#85858b]">
          <Package className="w-5 h-5" strokeWidth={1.5} />
        </div>
        <h2 className="text-xl font-medium mb-2">Resource not found</h2>
        <p className="text-sm text-[#a1a1a6] max-w-sm mb-6 leading-relaxed">
          The requested package could not be retrieved. It may have been unlisted or removed.
        </p>
        <Link
          href="/"
          className="h-10 px-5 rounded-lg bg-[#ededed] hover:bg-white text-[#141415] text-xs font-medium inline-flex items-center justify-center transition-colors"
        >
          Back to catalog
        </Link>
      </div>
    );
  }

  const categoryMap: Record<string, string> = {
    adobeSoftware: "Adobe Software",
    plugins: "Plugins",
    scripts: "Scripts & Extensions",
    assets: "VFX Assets",
    courses: "Courses",
    utilities: "Utilities",
    creator_product: "Community Creations",
  };

  const categoryToTabMap: Record<string, string> = {
    adobeSoftware: "software",
    plugins: "plugins",
    scripts: "scripts",
    assets: "assets",
    courses: "courses",
    utilities: "utilities",
    creator_product: "community",
  };

  const displayCategory = product.Category
    ? categoryMap[product.Category] || product.Category
    : "Resource";
  const categoryTab = product.Category ? categoryToTabMap[product.Category] || "" : "";
  const categoryHref = categoryTab ? `/#${categoryTab}` : "/";

  const handleBackToCatalog = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      try {
        const ref = document.referrer ? new URL(document.referrer) : null;
        if (ref && ref.origin === window.location.origin) {
          router.back();
          return;
        }
      } catch {}
    }
    router.push(categoryHref);
  };

  const priceVal = parseFloat(product.price as any) || 0;
  const priceUSDVal = parseFloat(product.priceUSD as any) || 0;
  const activePrice = pricing.currency === "INR" ? priceVal : priceUSDVal;
  const isCreatorProduct =
    product?.isFlatCreatorProduct ||
    (product?.ownerUid && product?.ownerUid !== "platform");
  const isFavorite = !!favorites[product.id];

  const selectedVersion =
    versionsList[selectedVersionIndex] || versionsList[0] || null;
  const selectedSafeName = selectedVersion
    ? selectedVersion.Name.replace(/[.#$\[\]]/g, "_")
    : "";
  const selectedVerRating = selectedSafeName
    ? ratingSummary?.versions?.[selectedSafeName]
    : undefined;
  const isSelectedRecommended =
    versionsList.length > 1 && selectedVersionIndex === recommendedIndex;

  const getVersionButtonLabel = (version: Version | null) => {
    if (!isCreatorProduct) {
      return version ? `Download ${getCompactVersionLabel(version.Name, product.Title)}` : "Unlock & download";
    }
    if (!version?.price && !product?.price) return "Download";
    if (Number(version?.price || product?.price || 0) === 0) return "Download";
    if (
      (product?.id && userProfile?.purchased?.[product.id]) ||
      userProfile?.role === "admin" ||
      userProfile?.role === "creator"
    ) {
      return "Download";
    }
    return "Buy now";
  };

  const handleCopyLink = () => {
    navigator.clipboard
      .writeText(window.location.href)
      .then(() => {
        setCopiedLink(true);
        showToast("Link copied", "success");
        setTimeout(() => setCopiedLink(false), 2000);
      })
      .catch(() => {
        showToast("Could not copy link", "error");
      });
  };

  const handleToggleFavorite = async () => {
    if (!currentUser) {
      showToast("Please sign in to save favorites", "info");
      return;
    }

    const updatedFavs = { ...favorites };
    if (updatedFavs[product.id]) {
      delete updatedFavs[product.id];
      showToast("Removed from favorites", "info");
    } else {
      updatedFavs[product.id] = {
        id: product.id,
        title: product.Title || "Untitled",
        type: product.Category || "plugins",
        image: product.ImageURL || "",
      };
      showToast("Added to favorites", "success");
    }

    setFavorites(updatedFavs);
    try {
      await updateDoc(doc(firestore, "users", currentUser.uid), {
        favorites: updatedFavs,
      });
    } catch (e) {
      console.error("Failed to sync favorites:", e);
    }
  };

  const handleDownload = async (version: any = null) => {
    if (!currentUser) {
      showToast("Sign in required to download packages", "info");
      router.push(`/auth?redirect=/products/${product.id}`);
      return;
    }

    const targetVariant = version || selectedVersion || (product.Versions && product.Versions[0]);
    const versionName = targetVariant?.Name || "Latest";
    const rawLink = targetVariant?.Link || product.DownloadLink || "#";

    const executeDownloadLink = async () => {
      const win = window.open(rawLink, "_blank");
      if (win) win.focus();

      await addDoc(collection(firestore, "downloadLogs"), {
        uid: currentUser.uid,
        email: currentUser.email || "Anonymous",
        resourceId: product.id,
        resourceTitle: product.Title,
        versionName: versionName,
        timestamp: Timestamp.now(),
        ownerUid: product.ownerUid || product.vendorId || "platform",
      });

      const userDocRef = doc(firestore, "users", currentUser.uid);
      await updateDoc(userDocRef, {
        lastDownload: {
          resourceTitle: product.Title,
          versionName: versionName,
          timestamp: Timestamp.now(),
        },
      });
    };

    const logFreeOrder = async () => {
      try {
        await addDoc(collection(firestore, "transactions"), {
          uid: currentUser.uid,
          email: currentUser.email || "N/A",
          userName: currentUser.displayName || "N/A",
          amount: 0,
          currency: "INR",
          itemId: product.id,
          productId: product.id,
          itemTitle: product.Title,
          paymentId:
            "FREE_" + Date.now() + "_" + Math.random().toString(36).substr(2, 6),
          type: "individual",
          vendorId: product.vendorId || product.ownerUid || "platform",
          payoutAccountId: "",
          platformCommission: 0,
          creatorPayout: 0,
          timestamp: Timestamp.now(),
        });

        const userDocRef = doc(firestore, "users", currentUser.uid);
        await updateDoc(userDocRef, {
          [`freeDownloads.${product.id}`]: Timestamp.now(),
        });
      } catch (err: any) {
        console.error("Failed to log free order:", err);
      }
    };

    const isAdmin =
      userProfile?.role === "admin" ||
      userProfile?.role === "sub-admin" ||
      userProfile?.role === "creator";
    const isPaid =
      userProfile?.isPaid || !!userProfile?.purchased?.["PRO_BUNDLE"] || isAdmin;
    const alreadyPurchased = !!userProfile?.purchased?.[product.id];

    if (activePrice > 0) {
      if (!alreadyPurchased && !isAdmin) {
        setCheckoutItem({
          id: product.id,
          title: product.Title,
          amount: activePrice,
        });
        setIsCheckoutOpen(true);
        return;
      }
      await executeDownloadLink();
      return;
    }

    try {
      const q = query(
        collection(firestore, "transactions"),
        where("uid", "==", currentUser.uid),
        where("productId", "==", product.id)
      );
      const snap = await getDocs(q);
      if (snap.empty) {
        await logFreeOrder();
      }
    } catch (err) {
      console.error("Failed to check existing free transaction:", err);
    }

    if (isAdmin || isPaid) {
      await executeDownloadLink();
      return;
    }

    const freeDownloads = userProfile?.freeDownloads || {};
    const downloadCount = Object.keys(freeDownloads).length;

    if (downloadCount <= 2) {
      await executeDownloadLink();
    } else {
      setIsLimitModalOpen(true);
    }
  };

  const currentImage = images[activeImageIndex];
  const hasValidPreview =
    Boolean(currentImage) && currentImage !== "assets/SM.png" && !imgError;

  return (
    <div className="min-h-screen bg-[#141415] text-[#ededed] flex flex-col justify-between">
      {/* Top Scroll Progress */}
      <motion.div
        style={{ scaleX: smoothProgress }}
        className="fixed top-0 left-0 right-0 h-[2px] bg-[#4f8df5] origin-left z-[9999] pointer-events-none"
      />

      {/* Toast Container */}
      <div id="toast-container">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, x: 20, scale: 0.97 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 20, scale: 0.97 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="toast !bg-[#19191b] !border !border-white/[0.08]"
            >
              {t.type === "success" && (
                <CheckCircle2
                  className="w-4 h-4 text-[#4cc38a] shrink-0"
                  strokeWidth={1.5}
                />
              )}
              {t.type === "error" && (
                <XCircle
                  className="w-4 h-4 text-[#e5484d] shrink-0"
                  strokeWidth={1.5}
                />
              )}
              {t.type === "info" && (
                <Info
                  className="w-4 h-4 text-[#4f8df5] shrink-0"
                  strokeWidth={1.5}
                />
              )}
              <span className="text-[#ededed] text-xs">{t.msg}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Quiet Top Bar */}
      <header className="sticky top-0 z-50 h-14 bg-[#0f0f10]/90 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="flex items-center gap-2.5 text-[#ededed] select-none group"
            >
              <span className="w-2 h-2 rounded-full bg-[#4f8df5] transition-transform duration-200 group-hover:scale-125" />
              <span className="text-[16px] font-medium tracking-[-0.01em]">
                HarshEdits
              </span>
            </Link>
            <nav className="hidden md:flex items-center gap-5 text-[13px] text-[#a1a1a6]">
              <Link href="/" className="hover:text-[#ededed] transition-colors">
                Catalog
              </Link>
              <Link href="/creators" className="hover:text-[#ededed] transition-colors">
                Creators
              </Link>
              <Link href="/faq" className="hover:text-[#ededed] transition-colors">
                FAQ
              </Link>
              <Link href="/contact" className="hover:text-[#ededed] transition-colors">
                Contact
              </Link>
            </nav>
          </div>

          <button
            type="button"
            onClick={handleBackToCatalog}
            className="h-8 px-3 rounded-lg bg-[#232325] hover:bg-[#2c2c30] border border-white/[0.08] text-[#ededed] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Back to {displayCategory}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="py-8 md:py-12 px-4 sm:px-6 max-w-6xl mx-auto w-full flex-1 space-y-12">
        {/* Breadcrumb */}
        <motion.nav
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="flex items-center gap-2 text-xs text-[#85858b]"
          aria-label="Breadcrumb"
        >
          <Link href="/" className="hover:text-[#ededed] transition-colors">
            Catalog
          </Link>
          <ChevronRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
          <Link href={categoryHref} className="text-[#a1a1a6] hover:text-[#ededed] transition-colors truncate">
            {displayCategory}
          </Link>
          <ChevronRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
          <span className="text-[#ededed] truncate font-medium">
            {product.Title}
          </span>
        </motion.nav>

        {/* Product Two-Column Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* LEFT: Preview, Package Details & Full Versions Directory */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-7 space-y-6"
          >
            {/* Main Visual Frame */}
            <div className="bg-[#19191b] border border-white/[0.08] rounded-2xl p-2">
              <div className="aspect-video w-full rounded-lg overflow-hidden bg-[#111113] border border-white/[0.06] relative flex items-center justify-center">
                <AnimatePresence mode="wait">
                  {hasValidPreview ? (
                    isSquareMedia ? (
                      <motion.div
                        key={`sq-${activeImageIndex}`}
                        initial={{ opacity: 0, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="w-full h-full flex items-center justify-center bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.04)_0%,transparent_70%)]"
                      >
                        <img
                          src={currentImage}
                          alt={product.Title}
                          onError={() => setImgError(true)}
                          className="w-28 h-28 sm:w-36 sm:h-36 rounded-2xl object-contain shadow-[0_12px_32px_rgba(0,0,0,0.65)]"
                        />
                      </motion.div>
                    ) : (
                      <motion.img
                        key={`wide-${activeImageIndex}`}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        src={currentImage}
                        alt={product.Title}
                        onLoad={(e) => {
                          const { naturalWidth, naturalHeight } = e.currentTarget;
                          if (
                            naturalWidth > 0 &&
                            naturalHeight > 0 &&
                            naturalWidth / naturalHeight < 1.25
                          ) {
                            setIsSquareMedia(true);
                          }
                        }}
                        onError={() => setImgError(true)}
                        className="w-full h-full object-cover"
                      />
                    )
                  ) : (
                    <motion.div
                      key="fallback"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="w-full h-full flex flex-col items-center justify-center gap-3 bg-[radial-gradient(circle_at_top,rgba(79,141,245,0.07),transparent_65%)]"
                    >
                      <div className="w-16 h-16 rounded-2xl bg-[#19191b] border border-white/[0.1] flex items-center justify-center text-lg font-mono font-medium text-[#ededed]">
                        {getInitials(product.Title)}
                      </div>
                      <span className="font-mono text-xs text-[#85858b]">
                        {displayCategory}
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Thumbnail Selector */}
            {images.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-1 select-none">
                {images.map((img, idx) => {
                  const isActive = activeImageIndex === idx;
                  return (
                    <button
                      key={idx}
                      onClick={() => setActiveImageIndex(idx)}
                      className={`relative w-24 aspect-video rounded-lg overflow-hidden border shrink-0 transition-opacity bg-[#19191b] ${
                        isActive
                          ? "border-[#4f8df5] opacity-100"
                          : "border-white/[0.08] opacity-60 hover:opacity-100"
                      }`}
                    >
                      <img src={img} alt="" className="w-full h-full object-cover" />
                    </button>
                  );
                })}
              </div>
            )}

            {/* Package Details & Installation Guide for New Users */}
            <div className="bg-[#19191b] border border-white/[0.08] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#85858b]" strokeWidth={1.5} />
                  <h3 className="text-sm font-medium text-[#ededed]">
                    Package details & setup
                  </h3>
                </div>
                <span className="font-mono text-xs text-[#85858b]">
                  {versionsList.length > 0
                    ? `${versionsList.length} ${versionsList.length === 1 ? "release" : "releases"}`
                    : "Direct package"}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="bg-[#141415] border border-white/[0.06] rounded-lg p-3">
                  <span className="block text-[#85858b] mb-1">Category</span>
                  <span className="text-[#ededed] font-medium">{displayCategory}</span>
                </div>
                <div className="bg-[#141415] border border-white/[0.06] rounded-lg p-3">
                  <span className="block text-[#85858b] mb-1">Compatibility</span>
                  <span className="text-[#ededed] font-medium">
                    {product.compatibleWith && product.compatibleWith.length > 0
                      ? product.compatibleWith
                          .map((c) => COMP_APP_NAMES[c]?.full || c)
                          .join(", ")
                      : displayCategory === "Adobe Software"
                      ? "Windows / macOS"
                      : "Adobe Creative Suite"}
                  </span>
                </div>
              </div>

              {product.DownloadDescription ? (
                <div className="bg-[#141415] border border-white/[0.06] rounded-lg p-3.5">
                  <span className="block text-xs font-medium text-[#ededed] mb-1">
                    Installation notes
                  </span>
                  <p className="text-xs text-[#a1a1a6] leading-relaxed whitespace-pre-wrap">
                    {product.DownloadDescription}
                  </p>
                </div>
              ) : (
                <div className="bg-[#141415] border border-white/[0.06] rounded-lg p-3.5">
                  <span className="block text-xs font-medium text-[#ededed] mb-1">
                    Getting started
                  </span>
                  <p className="text-xs text-[#a1a1a6] leading-relaxed">
                    {versionsList.length > 1
                      ? "New to this package? The latest release is pre-selected on the right for you. Pick an older year or build only if your project requires a specific legacy version."
                      : "Download the package using the button on the right and follow the included setup instructions inside the archive."}
                  </p>
                </div>
              )}
            </div>

            {/* All Versions Directory (shown cleanly on the left when multiple versions exist) */}
            {versionsList.length > 1 && (
              <div className="bg-[#19191b] border border-white/[0.08] rounded-2xl overflow-hidden">
                <div className="p-5 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-medium text-[#ededed]">
                      All available versions
                    </h3>
                    <p className="text-xs text-[#85858b] mt-0.5">
                      Select any release to inspect details or download directly
                    </p>
                  </div>

                  {versionsList.length >= 4 && (
                    <div className="relative w-full sm:w-52">
                      <Search
                        className="w-3.5 h-3.5 text-[#85858b] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none z-20"
                        strokeWidth={1.5}
                      />
                      <input
                        type="text"
                        value={versionSearch}
                        onChange={(e) => setVersionSearch(e.target.value)}
                        placeholder="Filter versions"
                        className="w-full !pl-8 !pr-3 !py-1.5 text-xs !rounded-lg !bg-[#141415] !border !border-white/[0.08] text-[#ededed] placeholder-[#85858b]"
                      />
                    </div>
                  )}
                </div>

                <div className="divide-y divide-white/[0.06]">
                  {filteredVersions.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[#85858b]">
                      No versions match &ldquo;{versionSearch}&rdquo;
                    </div>
                  ) : (
                    filteredVersions.map(({ version, originalIndex }) => {
                      const isSelected = originalIndex === selectedVersionIndex;
                      const isRec = originalIndex === recommendedIndex;
                      const safeVName = version.Name.replace(/[.#$\[\]]/g, "_");
                      const verRating = ratingSummary?.versions?.[safeVName];
                      const verPrice =
                        pricing.currency === "USD"
                          ? version.priceUSD || version.price || priceUSDVal
                          : version.inrPrice || version.price || priceVal;

                      return (
                        <div
                          key={originalIndex}
                          onClick={() => {
                            setHasUserPickedVersion(true);
                            setSelectedVersionIndex(originalIndex);
                          }}
                          className={`px-5 py-3.5 flex items-center justify-between gap-4 cursor-pointer transition-colors ${
                            isSelected
                              ? "bg-[#232325]"
                              : "hover:bg-white/[0.02]"
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-[11px] text-[#85858b] tabular-nums w-10 shrink-0">
                                Rev {originalIndex + 1}
                              </span>
                              <span className="text-[13px] font-medium text-[#ededed] truncate">
                                {version.Name}
                              </span>
                              {isRec && (
                                <span className="font-mono text-[10px] text-[#4cc38a] bg-[#4cc38a]/10 border border-[#4cc38a]/25 px-1.5 py-0.5 rounded">
                                  Recommended
                                </span>
                              )}
                              {isSelected && (
                                <span className="font-mono text-[10px] text-[#4f8df5]">
                                  Selected
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#85858b] mt-1 pl-12 truncate">
                              {version.Description ||
                                (isRec
                                  ? "Latest release · Direct cloud mirror"
                                  : "Legacy compatibility build · Direct cloud mirror")}
                            </p>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            {verRating?.average && (
                              <span className="hidden sm:inline-flex items-center gap-1 font-mono text-xs text-[#a1a1a6] tabular-nums">
                                <Star
                                  className="w-3 h-3 text-[#e5a93c]"
                                  strokeWidth={1.5}
                                  fill="currentColor"
                                />
                                {verRating.average.toFixed(1)}
                              </span>
                            )}
                            {isCreatorProduct && Number(verPrice) > 0 && (
                              <span className="font-mono text-xs text-[#ededed] tabular-nums">
                                {pricing.currency === "USD"
                                  ? `$${Number(verPrice).toFixed(2)}`
                                  : `₹${verPrice}`}
                              </span>
                            )}
                            <motion.button
                              whileTap={{ scale: 0.94 }}
                              onClick={(e) => {
                                e.stopPropagation();
                                setHasUserPickedVersion(true);
                                setSelectedVersionIndex(originalIndex);
                                handleDownload(version);
                              }}
                              aria-label={`Download ${version.Name}`}
                              className={`h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                                isSelected
                                  ? "bg-[#ededed] hover:bg-white text-[#141415]"
                                  : "bg-[#141415] hover:bg-[#2c2c30] border border-white/[0.08] text-[#ededed]"
                              }`}
                            >
                              <Download className="w-3.5 h-3.5" strokeWidth={1.5} />
                              <span className="hidden sm:inline">Download</span>
                            </motion.button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* Showcase Video Embed */}
            {product.videoUrl && (
              <div className="pt-2 space-y-3">
                <h4 className="text-xs font-mono text-[#85858b]">Video preview</h4>
                <div className="bg-[#19191b] border border-white/[0.08] rounded-2xl p-2">
                  <div className="aspect-video w-full rounded-lg overflow-hidden bg-black">
                    <iframe
                      src={product.videoUrl.replace("watch?v=", "embed/")}
                      title="Product Preview"
                      className="w-full h-full border-none"
                      allowFullScreen
                    />
                  </div>
                </div>
              </div>
            )}
          </motion.div>

          {/* RIGHT: Sticky Inspector & Single Focused Download Card */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-5 lg:sticky lg:top-20 bg-[#19191b] border border-white/[0.08] rounded-2xl p-6 space-y-5"
          >
            {/* Category + Title + Meta */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <span className="font-mono text-xs text-[#4f8df5]">
                  {displayCategory}
                </span>
                {product.compatibleWith && product.compatibleWith.length > 0 && (
                  <div className="flex items-center gap-1">
                    {product.compatibleWith.slice(0, 4).map((c) => (
                      <span
                        key={c}
                        className="font-mono text-[10px] text-[#85858b] bg-[#141415] border border-white/[0.06] px-1.5 py-0.5 rounded"
                      >
                        {COMP_APP_NAMES[c]?.short || c}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-medium text-[#ededed] tracking-[-0.02em] leading-tight">
                {product.Title}
              </h1>

              {/* Rating & Price Row */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                {ratingSummary?.average ? (
                  <div className="inline-flex items-center gap-2 text-xs">
                    <div className="flex items-center gap-0.5 text-[#e5a93c]">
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
                      {ratingSummary.average.toFixed(1)}
                    </span>
                    <span className="text-[#85858b] tabular-nums">
                      ({ratingSummary.count}{" "}
                      {ratingSummary.count === 1 ? "review" : "reviews"})
                    </span>
                  </div>
                ) : (
                  <span className="font-mono text-xs text-[#85858b]">
                    No reviews yet
                  </span>
                )}

                {isCreatorProduct && activePrice > 0 ? (
                  <span className="font-mono text-lg font-medium text-[#ededed] tabular-nums">
                    {pricing.currency === "USD"
                      ? `$${activePrice.toFixed(2)}`
                      : `₹${activePrice}`}
                  </span>
                ) : (
                  <span className="font-mono text-xs text-[#a1a1a6]">
                    {product.isPro ? "Pro" : "Free"}
                  </span>
                )}
              </div>
            </div>

            {/* Interactive Description Accordion */}
            <div className="border-t border-white/[0.08] pt-4">
              <button
                type="button"
                onClick={() => setDescOpen((prev) => !prev)}
                className="w-full flex items-center justify-between text-left py-0.5 text-xs font-medium text-[#a1a1a6] hover:text-[#ededed] transition-colors"
              >
                <span>Description</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${
                    descOpen ? "rotate-180" : ""
                  }`}
                  strokeWidth={1.5}
                />
              </button>
              <AnimatePresence initial={false}>
                {descOpen && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <p className="text-sm text-[#a1a1a6] leading-relaxed pt-2 whitespace-pre-wrap">
                      {product.Description ||
                        "Pre-configured creative package for editing workflows."}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Compact Version Selector + Single Focused Build Card */}
            <div className="border-t border-white/[0.08] pt-5 space-y-4">
              {versionsList.length > 0 ? (
                <>
                  {versionsList.length > 1 && (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-[#a1a1a6]">
                          Select version
                        </span>
                        <span className="font-mono text-xs text-[#85858b] tabular-nums">
                          {versionsList.length} available
                        </span>
                      </div>

                      {/* Compact Version Chips (scales neatly for 2 to 20+ versions) */}
                      <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1 custom-scrollbar">
                        {versionsList.map((version, index) => {
                          const isSelected = index === selectedVersionIndex;
                          const isRec = index === recommendedIndex;
                          const chipLabel = getCompactVersionLabel(
                            version.Name,
                            product.Title
                          );

                          return (
                            <button
                              key={index}
                              type="button"
                              onClick={() => {
                                setHasUserPickedVersion(true);
                                setSelectedVersionIndex(index);
                              }}
                              className={`relative px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors inline-flex items-center gap-1.5 ${
                                isSelected
                                  ? "text-[#ededed]"
                                  : "bg-[#141415] border border-white/[0.06] text-[#a1a1a6] hover:text-[#ededed] hover:border-white/[0.14]"
                              }`}
                            >
                              {isSelected && (
                                <motion.span
                                  layoutId="product-version-chip"
                                  transition={{
                                    type: "spring",
                                    stiffness: 420,
                                    damping: 34,
                                  }}
                                  className="absolute inset-0 rounded-lg bg-[#232325] border border-[#4f8df5]/60 -z-0"
                                />
                              )}
                              {isRec && (
                                <span
                                  className="relative z-10 w-1.5 h-1.5 rounded-full bg-[#4cc38a] shrink-0"
                                  title="Recommended for new users"
                                />
                              )}
                              <span className="relative z-10 font-mono tabular-nums">
                                {chipLabel}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Selected Version Details Card (Always 1 focused card) */}
                  {selectedVersion && (
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={selectedVersionIndex}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                        className="rounded-xl p-4 bg-[#141415] border border-white/[0.1] space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-[11px] text-[#85858b] bg-[#19191b] border border-white/[0.08] px-1.5 py-0.5 rounded tabular-nums">
                                Rev {selectedVersionIndex + 1}
                              </span>
                              {isSelectedRecommended && (
                                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#4cc38a] bg-[#4cc38a]/10 border border-[#4cc38a]/25 px-1.5 py-0.5 rounded">
                                  <Sparkles className="w-2.5 h-2.5" strokeWidth={1.5} />
                                  Recommended
                                </span>
                              )}
                            </div>
                            <h5 className="text-base font-medium font-mono text-[#ededed] mt-2 tabular-nums">
                              {selectedVersion.Name}
                            </h5>
                            <p className="text-xs text-[#a1a1a6] mt-1 leading-relaxed">
                              {selectedVersion.Description ||
                                (isSelectedRecommended
                                  ? "Latest tested release recommended for most editors. Direct cloud mirror."
                                  : "Direct cloud mirror for this specific release.")}
                            </p>
                          </div>

                          {selectedVerRating?.average && (
                            <span className="inline-flex items-center gap-1 font-mono text-xs text-[#ededed] tabular-nums shrink-0">
                              <Star
                                className="w-3.5 h-3.5 text-[#e5a93c]"
                                strokeWidth={1.5}
                                fill="currentColor"
                              />
                              {selectedVerRating.average.toFixed(1)}
                            </span>
                          )}
                        </div>

                        <motion.button
                          whileTap={{ scale: 0.98 }}
                          onClick={() => handleDownload(selectedVersion)}
                          className="w-full h-11 rounded-lg bg-[#ededed] hover:bg-white text-[#141415] text-xs font-medium transition-colors flex items-center justify-center gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
                        >
                          <Download className="w-4 h-4" strokeWidth={1.5} />
                          <span>{getVersionButtonLabel(selectedVersion)}</span>
                        </motion.button>
                      </motion.div>
                    </AnimatePresence>
                  )}
                </>
              ) : (
                <motion.button
                  whileTap={{ scale: 0.98 }}
                  onClick={() => handleDownload()}
                  className="w-full h-11 rounded-lg bg-[#ededed] hover:bg-white text-[#141415] text-sm font-medium transition-colors flex items-center justify-center gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
                >
                  <Download className="w-4 h-4" strokeWidth={1.5} />
                  <span>{getVersionButtonLabel(null)}</span>
                </motion.button>
              )}
            </div>

            {/* Footer Action Buttons */}
            <div className="pt-1 grid grid-cols-3 gap-2">
              <motion.button
                whileTap={{ scale: 0.96 }}
                onClick={handleToggleFavorite}
                className={`h-9 rounded-lg border text-xs font-medium flex justify-center items-center gap-1.5 transition-colors ${
                  isFavorite
                    ? "bg-[#141415] border-white/[0.14] text-[#e5484d]"
                    : "bg-[#141415] border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed] hover:border-white/[0.16]"
                }`}
              >
                <Heart
                  className="w-3.5 h-3.5"
                  strokeWidth={1.5}
                  fill={isFavorite ? "currentColor" : "none"}
                />
                <span>{isFavorite ? "Saved" : "Favorite"}</span>
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.96 }}
                onClick={handleCopyLink}
                className="h-9 bg-[#141415] border border-white/[0.08] hover:border-white/[0.16] text-[#a1a1a6] hover:text-[#ededed] rounded-lg text-xs font-medium flex justify-center items-center gap-1.5 transition-colors"
              >
                {copiedLink ? (
                  <Check className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.5} />
                ) : (
                  <Link2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                )}
                <span>{copiedLink ? "Copied" : "Copy link"}</span>
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  setBrokenLinkItem({
                    name: product.Title,
                    category: displayCategory,
                  });
                  setIsBrokenLinkOpen(true);
                }}
                className="h-9 bg-[#141415] border border-white/[0.08] hover:border-white/[0.16] text-[#a1a1a6] hover:text-[#ededed] rounded-lg text-xs font-medium flex justify-center items-center gap-1.5 transition-colors"
              >
                <Flag className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>Report</span>
              </motion.button>
            </div>
          </motion.div>
        </div>

        {/* Included presets list */}
        {product.presetList && product.presetList.length > 0 && (
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="pt-8 border-t border-white/[0.08]"
          >
            <div className="bg-[#19191b] border border-white/[0.08] p-6 md:p-8 rounded-2xl">
              <h4 className="text-sm font-medium text-[#ededed] border-b border-white/[0.08] pb-3 mb-4">
                Included in this package
              </h4>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-[#a1a1a6]">
                {product.presetList.map((preset, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 bg-[#141415] p-3 rounded-lg border border-white/[0.06]"
                  >
                    <Check
                      className="w-4 h-4 text-[#4cc38a] shrink-0 mt-0.5"
                      strokeWidth={1.5}
                    />
                    <span>{preset}</span>
                  </li>
                ))}
              </ul>
            </div>
          </motion.section>
        )}

        {/* Features Zig-Zag Layout */}
        {product.features && product.features.length > 0 && (
          <section className="pt-12 border-t border-white/[0.08] space-y-16">
            {product.features.map((feature, idx) => {
              const isEven = idx % 2 === 0;
              return (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-60px" }}
                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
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
                </motion.div>
              );
            })}
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-white/[0.08] py-8 text-center text-xs text-[#85858b] w-full">
        <p>&copy; {new Date().getFullYear()} Harsh Edits. All rights reserved.</p>
      </footer>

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
          onSuccess={() => {
            showToast("Payment Successful! Access Unlocked.", "success");
          }}
          onAlert={(msg, title, type) => {
            showToast(msg, type === "error" ? "error" : "info");
          }}
        />
      )}

      {/* Download Limit Modal */}
      <DownloadLimitModal
        isOpen={isLimitModalOpen}
        onClose={() => setIsLimitModalOpen(false)}
        onUpgrade={() => {
          setCheckoutItem({
            id: null,
            title: "Pro Membership",
            amount: pricing.activePrice,
          });
          setIsCheckoutOpen(true);
        }}
      />

      {ratingItem && (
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

      {brokenLinkItem && (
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
    </div>
  );
}

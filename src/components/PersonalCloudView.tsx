"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { doc, onSnapshot } from "firebase/firestore";
import { onAuthStateChanged, User } from "firebase/auth";
import { firestore, auth } from "../utils/firebase";
import ScrollReveal from "./ScrollReveal";
import {
  HardDrive,
  Film,
  Monitor,
  SlidersHorizontal,
  Zap,
  ShieldCheck,
  Network,
  KeyRound,
  Cpu,
  Lock,
  Send,
  Download,
  ArrowRight,
  Crown,
  Play,
  Check,
  CheckCircle2,
  Globe,
  Wifi,
  BatteryFull,
  CloudUpload,
  FolderOpen,
  Plus,
  Camera,
  Briefcase,
  Gamepad2,
} from "lucide-react";

function renderCloudIcon(iconName: string, className = "w-5 h-5") {
  switch (iconName) {
    case "fa-hard-drive":
      return <HardDrive className={className} strokeWidth={1.5} />;
    case "fa-film":
      return <Film className={className} strokeWidth={1.5} />;
    case "fa-desktop":
      return <Monitor className={className} strokeWidth={1.5} />;
    case "fa-sliders":
      return <SlidersHorizontal className={className} strokeWidth={1.5} />;
    case "fa-bolt":
      return <Zap className={className} strokeWidth={1.5} />;
    case "fa-network-wired":
      return <Network className={className} strokeWidth={1.5} />;
    case "fa-key":
      return <KeyRound className={className} strokeWidth={1.5} />;
    case "fa-microchip":
      return <Cpu className={className} strokeWidth={1.5} />;
    case "fa-shield-virus":
      return <Lock className={className} strokeWidth={1.5} />;
    case "fa-paper-plane":
      return <Send className={className} strokeWidth={1.5} />;
    case "fa-shield-halved":
    default:
      return <ShieldCheck className={className} strokeWidth={1.5} />;
  }
}

interface PersonalCloudViewProps {
  currency: "INR" | "USD";
  onBuyPro: (item: { id: string; title: string; amount: number }) => void;
  onOpenTrial?: () => void;
  onToast: (msg: string, type: "success" | "error" | "info") => void;
}

export interface StorefrontPlan {
  id: string;
  name: string;
  badge?: string;
  price: number;
  originalPrice: number;
  popular?: boolean;
  isTrial?: boolean;
  enabled?: boolean;
  description: string;
  features: string[];
  cta: string;
}

export const PersonalCloudView: React.FC<PersonalCloudViewProps> = ({
  currency,
  onBuyPro,
  onOpenTrial,
  onToast,
}) => {
  // Demo State
  const [activeTab, setActiveTab] = useState<"files" | "screen" | "system" | "quickdrop" | "security">("files");
  const [volumeDiscord, setVolumeDiscord] = useState(85);
  const [volumeSpotify, setVolumeSpotify] = useState(100);
  const [volumeGame, setVolumeGame] = useState(60);
  const [videoProgress, setVideoProgress] = useState(42);
  const [activeDrive, setActiveDrive] = useState("D:");
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [pricingConfig, setPricingConfig] = useState<Record<string, any> | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [downloadConfig, setDownloadConfig] = useState<{ downloadUrl: string; fileName: string }>({
    downloadUrl: "/downloads/PersonalCloud-Pro-Setup.exe",
    fileName: "PersonalCloud-Pro-Setup.exe",
  });

  // Real-time auth & user profile sync
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      if (user) {
        const unsubDoc = onSnapshot(doc(firestore, "users", user.uid), (docSnap) => {
          if (docSnap.exists()) {
            setUserProfile(docSnap.data());
          } else {
            setUserProfile(null);
          }
        });
        return () => unsubDoc();
      } else {
        setUserProfile(null);
      }
    });
    return () => unsubAuth();
  }, []);

  // Live real-time sync with Admin Pricing Management
  useEffect(() => {
    const unsub = onSnapshot(
      doc(firestore, "config", "personal_cloud_pricing"),
      (snap) => {
        if (snap.exists() && snap.data()?.plans) {
          setPricingConfig(snap.data().plans);
        }
      },
      (err) => {
        console.warn("Could not fetch real-time pricing config:", err);
      }
    );
    return () => unsub();
  }, []);

  // Live real-time sync with Admin Direct Download URL Management
  useEffect(() => {
    const unsub = onSnapshot(
      doc(firestore, "config", "personal_cloud_updates"),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (data?.downloadUrl) {
            setDownloadConfig({
              downloadUrl: data.downloadUrl,
              fileName: data.fileName || "PersonalCloud-Pro-Setup.exe",
            });
          }
        }
      },
      (err) => {
        console.warn("Could not fetch real-time software update config:", err);
      }
    );
    return () => unsub();
  }, []);

  const pCloud = userProfile?.personalCloud;
  const isTrialClaimed = Boolean(userProfile?.trialClaimed || pCloud?.trialClaimed || pCloud?.isTrial || pCloud?.plan === "trial");
  const hasLifetimePro = Boolean(pCloud?.plan && pCloud?.plan !== "trial" && pCloud?.activated);

  const rawStarter = pricingConfig?.starter || {
    id: "starter",
    name: "Starter Edition",
    badge: "ENTRY LEVEL",
    tagline: "Ideal for accessing photos, documents, and files remotely from your phone.",
    price: 499,
    originalPrice: 1499,
    usdPrice: 9.99,
    popular: false,
    enabled: true,
    features: [
      "1 Windows PC License (Lifetime)",
      "Unlimited Personal Storage",
      "Native Desktop File Explorer",
      "QuickDrop P2P File Sharing",
      "4-Digit Master PIN Lock",
      "Lifetime Free Updates",
    ],
  };

  const rawPro = pricingConfig?.pro || {
    id: "pro",
    name: "Pro Security Edition",
    badge: "MOST POPULAR • BEST VALUE",
    tagline: "The complete powerhouse: 4K streaming, screen mirror, volume mixer & dual-secret security.",
    price: 999,
    originalPrice: 2999,
    usdPrice: 19.99,
    popular: true,
    enabled: true,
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
  };

  const proCurrentPrice = currency === "INR" ? (rawPro.price ?? 999) : (rawPro.usdPrice ?? 19.99);
  const proOriginalPrice = currency === "INR" ? (rawPro.originalPrice ?? 2999) : (rawPro.usdPrice ? rawPro.usdPrice * 3 : 59.99);

  const rawFamily = pricingConfig?.family || {
    id: "family",
    name: "Family & Power Bundle",
    badge: "3 LICENSES",
    tagline: "For power users with multiple PCs or families wanting their own private clouds.",
    price: 1499,
    originalPrice: 4499,
    usdPrice: 29.99,
    popular: false,
    enabled: true,
    features: [
      "Up to 5 Windows PC Licenses",
      "Independent PIN & Access Folders for Each Member",
      "Full 4K Video Streaming & Screen Mirroring",
      "All Pro Features Included on All 5 PCs",
      "Priority Remote Setup Assistance",
      "Commercial Lifetime License",
    ],
  };

  const allPlans: StorefrontPlan[] = [
    {
      id: "trial",
      name: "30-Day Free Trial",
      price: 0,
      originalPrice: currency === "INR" ? 499 : 9.99,
      popular: false,
      isTrial: true,
      enabled: true,
      badge: isTrialClaimed ? "TRIAL ACTIVE" : undefined,
      description: isTrialClaimed
        ? "Your 30-day trial is active. Download the Windows setup installer or upgrade to Lifetime."
        : "Full-featured access on 1 PC. Zero commitment, no payment details required.",
      features: [
        "Full 30-Day Unlimited Access",
        "1 PC Server Node",
        "High-Speed Remote File Access",
        "4K Movie & Media Streaming",
        "End-to-End Encrypted Tunnel",
        "Upgrade to Lifetime anytime"
      ],
      cta: isTrialClaimed ? "Download Setup (.exe)" : "Start 30-Day Free Trial",
    },
    {
      id: "starter",
      name: rawStarter.name || "Starter Edition",
      badge: rawStarter.badge || "ENTRY LEVEL",
      price: currency === "INR" ? (rawStarter.price ?? 499) : (rawStarter.usdPrice ?? 9.99),
      originalPrice: currency === "INR" ? (rawStarter.originalPrice ?? 1499) : (rawStarter.usdPrice ? rawStarter.usdPrice * 3 : 29.99),
      description: rawStarter.tagline || rawStarter.description || "Ideal for accessing photos, documents, and files remotely from your phone.",
      features: rawStarter.features || [],
      popular: Boolean(rawStarter.popular),
      enabled: rawStarter.enabled !== false,
      cta: currency === "INR" ? `Get Starter (₹${rawStarter.price ?? 499})` : `Get Starter ($${rawStarter.usdPrice ?? 9.99})`,
    },
    {
      id: "pro",
      name: rawPro.name || "Pro Security Edition",
      badge: rawPro.badge || "MOST POPULAR • BEST VALUE",
      price: currency === "INR" ? (rawPro.price ?? 999) : (rawPro.usdPrice ?? 19.99),
      originalPrice: currency === "INR" ? (rawPro.originalPrice ?? 2999) : (rawPro.usdPrice ? rawPro.usdPrice * 3 : 59.99),
      description: rawPro.tagline || rawPro.description || "The complete powerhouse: 4K streaming, screen mirror, volume mixer & dual-secret security.",
      features: rawPro.features || [],
      popular: rawPro.popular !== undefined ? Boolean(rawPro.popular) : true,
      enabled: rawPro.enabled !== false,
      cta: isTrialClaimed
        ? (currency === "INR" ? `Upgrade to Pro (₹${rawPro.price ?? 999})` : `Upgrade to Pro ($${rawPro.usdPrice ?? 19.99})`)
        : (currency === "INR" ? `Get Pro License (₹${rawPro.price ?? 999})` : `Get Pro License ($${rawPro.usdPrice ?? 19.99})`),
    },
    {
      id: "family",
      name: rawFamily.name || "Family & Power Bundle",
      badge: rawFamily.badge || "BEST VALUE",
      price: currency === "INR" ? (rawFamily.price ?? 1499) : (rawFamily.usdPrice ?? 29.99),
      originalPrice: currency === "INR" ? (rawFamily.originalPrice ?? 4499) : (rawFamily.usdPrice ? rawFamily.usdPrice * 3 : 89.99),
      description: rawFamily.tagline || rawFamily.description || "Total private cloud freedom across multiple family computers.",
      features: rawFamily.features || [],
      popular: Boolean(rawFamily.popular),
      enabled: rawFamily.enabled !== false,
      cta: currency === "INR" ? `Get Bundle (₹${rawFamily.price ?? 1499})` : `Get Bundle ($${rawFamily.usdPrice ?? 29.99})`,
    },
  ];

  // ONLY show enabled/live plans (hidden plans in admin dashboard are excluded)
  const plans = allPlans.filter((p) => p.enabled !== false);

  // Features exactly from website/src/components/FeatureGrid.js
  const features = [
    {
      icon: "fa-hard-drive",
      tag: "STORAGE",
      title: "Full PC Hard Drive Access",
      description: "Turn your 2TB, 4TB, or 16TB hard drives into your personal cloud. Access C:, D:, E:, Downloads, and Desktop folders directly from your phone with zero monthly fees.",
    },
    {
      icon: "fa-film",
      tag: "STREAMING",
      title: "Instant 4K Video Transcoder",
      description: "Stream massive 50GB+ 4K MKV, MP4, and HEVC video files with zero stutter. Built-in subtitle track switcher, audio channel selector, and 0.04-second instant seeking.",
    },
    {
      icon: "fa-desktop",
      tag: "MIRRORING",
      title: "60 FPS Desktop Screen Mirror",
      description: "Control your PC desktop in real time from mobile Safari or Chrome. Full multi-monitor support, virtual mouse trackpad, physical keyboard inputs, and PC power controls.",
    },
    {
      icon: "fa-sliders",
      tag: "AUDIO MIXER",
      title: "Per-App Volume Controller",
      description: "Control individual app volumes (Discord, Chrome, Games, Spotify) remotely from your phone. View live CPU/RAM metrics and terminate frozen PC programs in one tap.",
    },
    {
      icon: "fa-bolt",
      tag: "TRANSFERS",
      title: "QuickDrop Wire-Speed Sharing",
      description: "Transfer huge video folders, documents, and photos between phone and PC at wire-speed over local Wi-Fi or encrypted over the internet without file compression.",
    },
    {
      icon: "fa-shield-halved",
      tag: "SECURITY",
      title: "Zero-Knowledge Privacy Architecture",
      description: "Protected by Master PIN, Emergency Secret Word for logins on friend's laptops, auto-discarding memory sessions, and rate-limited brute-force lockout.",
    },
  ];

  // Security Deep Dive cards exactly from website/src/components/SecurityDeepDive.js
  const securityCards = [
    {
      icon: "fa-network-wired",
      title: "Direct Encrypted P2P Streaming",
      description: "All video streaming, file downloads, and screen feeds flow directly between your host computer and phone over end-to-end encrypted TLS tunnels. Zero middleman servers.",
    },
    {
      icon: "fa-key",
      title: "Dual-Secret Authentication",
      description: "Use your Master PIN for daily mobile logins. Need emergency access from a friend's computer or internet cafe when your phone is dead? Log in with your Secret Emergency Word without needing phone OTPs.",
    },
    {
      icon: "fa-microchip",
      title: "Ephemeral Memory Sessions",
      description: "Check the Public / Friend's PC box on login, and your session tokens live strictly in temporary memory (sessionStorage). Closing the browser tab instantly deletes all session data.",
    },
    {
      icon: "fa-shield-virus",
      title: "Brute-Force Rate Limiting",
      description: "Active server rate limiting guards against brute-force attacks. Repeated failed PIN or emergency word attempts trigger automatic IP lockouts.",
    },
    {
      icon: "fa-shield-halved",
      title: "Zero Open Router Ports",
      description: "Never risk open port forwarding on your home router. Personal Cloud Pro utilizes Cloudflare's encrypted quick tunnels to bypass CGNAT and dynamic IPs with full HTTPS encryption.",
    },
    {
      icon: "fa-paper-plane",
      title: "Telegram Bot Auto-Alerts",
      description: "Whenever your PC boots or restarts, your server generates a fresh SSL link and automatically sends it straight to your personal Telegram Bot or Discord channel, keeping you connected 24/7.",
    },
  ];

  // Comparison Rows exactly from website/src/components/Comparison.js
  const comparisonRows = [
    { feature: "Pricing Model", us: currency === "INR" ? `₹${rawPro.price ?? 999} One-Time (Lifetime)` : `$${rawPro.usdPrice ?? 19.99} One-Time`, gdrive: "₹1,500 – ₹7,500 / year (Every year)", teamviewer: "₹24,000+ / year" },
    { feature: "Storage Capacity", us: "Unlimited (Full PC Hard Drives)", gdrive: "100 GB – 2 TB Cap", teamviewer: "0 GB (No file cloud)" },
    { feature: "Data Privacy", us: "100% Zero-Knowledge on Your PC", gdrive: "Scanned for ads & AI models", teamviewer: "Proprietary server relays" },
    { feature: "4K Movie Streaming", us: "Instant Transcoder & Subtitles", gdrive: "Must download first", teamviewer: "Laggy screen stream" },
    { feature: "Live Screen Mirroring", us: "60 FPS Ultra-Low Latency", gdrive: "No", teamviewer: "Yes (Expensive license)" },
    { feature: "Per-App Volume Mixer", us: "Yes (Hardware Windows Mixer)", gdrive: "No", teamviewer: "No" },
    { feature: "Mobile App Required", us: "None (Works in Safari/Chrome)", gdrive: "Requires Google App", teamviewer: "Requires heavy app" },
    { feature: "Boot on Windows Lock Screen", us: "Yes (Starts before login)", gdrive: "No", teamviewer: "Limited" },
  ];

  // FAQ items exactly from website/src/components/FAQ.js
  const faqs = [
    {
      q: "Does it work when my PC is sitting on the Windows Lock Screen?",
      a: "Yes! Personal Cloud Pro installs a native Windows Boot Task that launches automatically as soon as your computer powers on. You can access your files and stream media from your phone even while your PC is sitting on the lock screen before anyone logs in.",
    },
    {
      q: "Do I need a static IP, public IP, or router port-forwarding?",
      a: "No, zero router configuration is required. Personal Cloud Pro leverages Cloudflare's encrypted quick tunnels, which automatically punch through CGNAT, hotel Wi-Fi, and firewalls with full HTTPS encryption.",
    },
    {
      q: "Do I need to install a mobile app from Google Play or App Store?",
      a: "No app download is required! Personal Cloud Pro is a full-featured web client that runs in any browser (Safari, Chrome, Firefox, Edge). You can tap 'Add to Home Screen' to use it just like a native app.",
    },
    {
      q: "What if I need to access my files from a friend's computer without my phone?",
      a: "We built a dedicated Emergency Login system for this! Log in with your Secret Emergency Word without needing your phone for OTPs. Check the 'Public/Friend's PC' box, and your session tokens will only live in temporary memory and disappear the moment you close the tab.",
    },
    {
      q: "How does it handle massive 50GB+ 4K MKV movies?",
      a: "Personal Cloud Pro features an instant media streamer with hardware-accelerated video transcoding, subtitle rendering, and multi-track audio selection. You can seek through a 50GB file in 0.04 seconds without downloading the whole file first.",
    },
    {
      q: "What happens after I purchase a lifetime license?",
      a: "You will receive immediate access to download PersonalCloud-Pro-Setup.exe and your lifetime activation key. Setup takes under 60 seconds with our built-in First-Run Onboarding Wizard.",
    },
  ];

  const calculateTime = (pct: number) => {
    const totalSec = 10143; // 2h 49m 03s
    const currentSec = Math.floor((pct / 100) * totalSec);
    const h = Math.floor(currentSec / 3600);
    const m = Math.floor((currentSec % 3600) / 60);
    const s = currentSec % 60;
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const handleDownload = () => {
    onToast(`Starting direct download for ${downloadConfig.fileName || "PersonalCloud-Pro-Setup.exe"}...`, "info");
    const a = document.createElement("a");
    a.href = downloadConfig.downloadUrl || "/downloads/PersonalCloud-Pro-Setup.exe";
    a.download = downloadConfig.fileName || "PersonalCloud-Pro-Setup.exe";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="flex flex-col gap-16 lg:gap-20 pb-20 text-[#ededed]">

      {/* ========================================================
          1. HERO SECTION
         ======================================================== */}
      <section className="relative pt-4 md:pt-8 text-center">
        <div className="container mx-auto px-4 sm:px-6 max-w-6xl relative z-10">

          {/* Top Product Pill */}
          <div className="inline-flex mb-5">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-[#19191b] border border-white/[0.08] text-[#a1a1a6] text-xs font-medium tracking-wide">
              <span className="w-1.5 h-1.5 rounded-full bg-[#4f8df5]" />
              Personal Cloud Pro Edition
            </span>
          </div>

          {/* Main Headline */}
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-medium text-[#ededed] tracking-[-0.025em] leading-[1.1] mb-5 max-w-4xl mx-auto">
            Your entire PC hard drive,{" "}
            <span className="text-[#4f8df5]">anywhere in the world.</span>
          </h1>

          {/* Subtitle */}
          <p className="text-sm sm:text-base md:text-lg text-[#a1a1a6] max-w-2xl mx-auto leading-relaxed mb-8">
            Stream 4K movies with zero stutter, browse 10TB+ across all drives, and remote-control your Windows desktop from any phone browser —{" "}
            <span className="text-[#ededed] font-medium">zero monthly cloud fees</span> and 100% private ownership.
          </p>

          {/* Dual CTA Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-8">
            {isTrialClaimed ? (
              <button
                onClick={() => {
                  const a = document.createElement("a");
                  a.href = downloadConfig.downloadUrl || "/downloads/PersonalCloud-Pro-Setup.exe";
                  a.download = downloadConfig.fileName || "PersonalCloud-Pro-Setup.exe";
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  onToast(`Starting direct download for ${downloadConfig.fileName || "PersonalCloud-Pro-Setup.exe"}...`, "success");
                }}
                className="w-full sm:w-auto h-11 px-6 bg-[#ededed] hover:bg-white text-[#141415] font-medium rounded-lg transition-colors flex items-center justify-center gap-2.5 text-sm cursor-pointer"
              >
                <Download className="w-4 h-4" strokeWidth={1.5} />
                <span>Download Setup (.exe)</span>
                <span className="text-[11px] bg-[#4cc38a]/15 text-[#4cc38a] px-2 py-0.5 rounded font-medium">
                  Trial active
                </span>
              </button>
            ) : (
              <button
                onClick={() => onOpenTrial && onOpenTrial()}
                className="w-full sm:w-auto h-11 px-6 bg-[#ededed] hover:bg-white text-[#141415] font-medium rounded-lg transition-colors flex items-center justify-center gap-2 text-sm cursor-pointer"
              >
                <Zap className="w-4 h-4" strokeWidth={1.5} />
                <span>Start 30-day free trial (₹0)</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
              </button>
            )}

            <button
              onClick={() => onBuyPro({ id: "personal-cloud-pro", title: `Personal Cloud - ${rawPro.name || "Pro Security Edition"}`, amount: proCurrentPrice })}
              className="w-full sm:w-auto h-11 px-6 bg-[#19191b] hover:bg-[#232325] text-[#ededed] font-medium rounded-lg transition-colors border border-white/[0.1] flex items-center justify-center gap-2 text-sm cursor-pointer"
            >
              <Crown className="w-4 h-4 text-[#e5a93c]" strokeWidth={1.5} />
              <span>
                {isTrialClaimed
                  ? `Upgrade to Pro — ${currency === "INR" ? `₹${proCurrentPrice}` : `$${proCurrentPrice}`}`
                  : `Get lifetime access — ${currency === "INR" ? `₹${proCurrentPrice}` : `$${proCurrentPrice}`}`}
              </span>
            </button>

            <a
              href="#demo"
              className="w-full sm:w-auto h-11 px-4 text-[#a1a1a6] hover:text-[#ededed] font-medium rounded-lg transition-colors text-xs flex items-center justify-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5 text-[#4f8df5]" strokeWidth={1.5} />
              <span>Interactive demo</span>
            </a>
          </div>

          {/* Real-world Feature Pills */}
          <div className="flex justify-center items-center gap-5 sm:gap-8 flex-wrap text-xs text-[#a1a1a6] mb-10">
            <div className="flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.5} />
              <span>No monthly subscriptions</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.5} />
              <span>60 FPS desktop screen mirror</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.5} />
              <span>Works on 4G / 5G &amp; Wi-Fi</span>
            </div>
          </div>

          {/* Device Preview Canvas */}
          <div className="max-w-5xl mx-auto bg-[#19191b] border border-white/[0.08] rounded-2xl p-2.5 shadow-[0_24px_64px_rgba(0,0,0,0.45)]">
            {/* Titlebar */}
            <div className="bg-[#141415] border-b border-white/[0.06] px-4 py-2.5 rounded-xl flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex gap-1.5 shrink-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-white/15"></span>
                  <span className="w-2.5 h-2.5 rounded-full bg-white/15"></span>
                  <span className="w-2.5 h-2.5 rounded-full bg-white/15"></span>
                </div>
                <div className="text-xs text-[#a1a1a6] font-mono flex items-center gap-1.5 truncate">
                  <Lock className="w-3 h-3 text-[#4cc38a] shrink-0" strokeWidth={1.5} />
                  <span className="truncate">https://my-pc.trycloudflare.com</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#4cc38a]/10 border border-[#4cc38a]/25 text-[#4cc38a] text-[11px] font-medium shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-[#4cc38a]"></span>
                <span>TLS 1.3 Direct P2P</span>
              </div>
            </div>

            {/* Dashboard Preview Grid */}
            <div className="bg-[#141415] rounded-b-xl p-4 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-4 text-left mt-2">
              {/* Tile 1 */}
              <div className="bg-[#19191b] border border-white/[0.06] rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Film className="w-4 h-4 text-[#4f8df5]" strokeWidth={1.5} />
                    <span className="font-medium text-[13px] text-[#ededed]">4K Hardware Transcoding</span>
                  </div>
                  <span className="text-[11px] text-[#4cc38a] font-mono tabular-nums">0.04s</span>
                </div>
                <div className="bg-[#141415] rounded-lg p-3 border border-white/[0.06]">
                  <div className="text-xs text-[#ededed] font-medium truncate mb-1">D:\Movies\Interstellar.2160p.HDR.mkv</div>
                  <div className="text-[11px] text-[#85858b] mb-2.5">HEVC 10-bit • 72.4 GB • Dolby Atmos</div>
                  <div className="h-1 bg-white/[0.08] rounded-full overflow-hidden">
                    <div className="w-[58%] h-full bg-[#4f8df5] rounded-full"></div>
                  </div>
                </div>
              </div>

              {/* Tile 2 */}
              <div className="bg-[#19191b] border border-white/[0.06] rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="w-4 h-4 text-[#4cc38a]" strokeWidth={1.5} />
                    <span className="font-medium text-[13px] text-[#ededed]">CoreAudio Volume Mixer</span>
                  </div>
                  <span className="text-[11px] text-[#4f8df5] font-mono tabular-nums">60 FPS</span>
                </div>
                <div className="bg-[#141415] rounded-lg p-3 border border-white/[0.06] flex flex-col gap-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#a1a1a6]">Discord Voice</span>
                    <span className="text-[#ededed] font-mono tabular-nums">85%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#a1a1a6]">Spotify Music</span>
                    <span className="text-[#4cc38a] font-mono tabular-nums">100%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#a1a1a6]">Game / Steam</span>
                    <span className="text-[#e5a93c] font-mono tabular-nums">60%</span>
                  </div>
                </div>
              </div>

              {/* Tile 3 */}
              <div className="bg-[#19191b] border border-white/[0.06] rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-[#e5a93c]" strokeWidth={1.5} />
                    <span className="font-medium text-[13px] text-[#ededed]">QuickDrop Transfer</span>
                  </div>
                  <span className="text-[11px] text-[#4f8df5] font-mono tabular-nums">112 MB/s</span>
                </div>
                <div className="bg-[#141415] rounded-lg p-3 border border-white/[0.06]">
                  <div className="text-xs text-[#ededed] font-medium truncate mb-1">Wedding_Photos_Raw.zip</div>
                  <div className="text-[11px] text-[#85858b] mb-2">14.8 GB • Direct Wi-Fi P2P</div>
                  <div className="flex items-center gap-1.5 text-xs text-[#4cc38a] font-medium">
                    <Check className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>Transferred in 2m 14s</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* ========================================================
          1.5 HOW IT WORKS IN 3 SIMPLE STEPS
         ======================================================== */}
      <ScrollReveal className="container mx-auto px-4 sm:px-6 max-w-6xl text-center">
        <div className="bg-[#19191b] border border-white/[0.08] rounded-2xl p-6 sm:p-10">
          <span className="text-xs font-medium text-[#4f8df5] uppercase tracking-wider block mb-2">Simple 60-second setup</span>
          <h2 className="text-2xl sm:text-4xl font-medium tracking-[-0.02em] text-[#ededed] mb-3">
            How it works in 3 easy steps
          </h2>
          <p className="text-[#a1a1a6] text-sm sm:text-base max-w-2xl mx-auto mb-10">
            No technical knowledge or complicated network settings required. Get your private cloud running in under a minute.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-left">
            {/* Step 1 */}
            <div className="bg-[#141415] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between">
              <div className="w-9 h-9 rounded-lg bg-[#4f8df5]/10 border border-[#4f8df5]/25 text-[#4f8df5] font-medium text-sm flex items-center justify-center mb-4 tabular-nums">
                1
              </div>
              <div>
                <h3 className="text-base font-medium text-[#ededed] mb-1.5">Install on Windows PC</h3>
                <p className="text-[#a1a1a6] text-xs sm:text-sm leading-relaxed mb-4">
                  Run the lightweight setup on your Windows PC. It turns your existing hard drives into your personal server automatically.
                </p>
              </div>
              <div className="text-[11px] font-mono text-[#a1a1a6] bg-[#19191b] border border-white/[0.08] px-3 py-1.5 rounded-lg flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.5} />
                <span>One-click installer</span>
              </div>
            </div>

            {/* Step 2 */}
            <div className="bg-[#141415] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between">
              <div className="w-9 h-9 rounded-lg bg-[#4f8df5]/10 border border-[#4f8df5]/25 text-[#4f8df5] font-medium text-sm flex items-center justify-center mb-4 tabular-nums">
                2
              </div>
              <div>
                <h3 className="text-base font-medium text-[#ededed] mb-1.5">Connect from any phone</h3>
                <p className="text-[#a1a1a6] text-xs sm:text-sm leading-relaxed mb-4">
                  Open your private encrypted link in Safari, Chrome, or any browser. Enter your Master PIN to unlock full access.
                </p>
              </div>
              <div className="text-[11px] font-mono text-[#a1a1a6] bg-[#19191b] border border-white/[0.08] px-3 py-1.5 rounded-lg flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.5} />
                <span>No phone app required</span>
              </div>
            </div>

            {/* Step 3 */}
            <div className="bg-[#141415] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between">
              <div className="w-9 h-9 rounded-lg bg-[#4f8df5]/10 border border-[#4f8df5]/25 text-[#4f8df5] font-medium text-sm flex items-center justify-center mb-4 tabular-nums">
                3
              </div>
              <div>
                <h3 className="text-base font-medium text-[#ededed] mb-1.5">Stream &amp; manage anywhere</h3>
                <p className="text-[#a1a1a6] text-xs sm:text-sm leading-relaxed mb-4">
                  Stream 4K movies, download work documents, upload photos, or control your desktop from anywhere in the world on 4G/5G/Wi-Fi.
                </p>
              </div>
              <div className="text-[11px] font-mono text-[#a1a1a6] bg-[#19191b] border border-white/[0.08] px-3 py-1.5 rounded-lg flex items-center gap-2">
                <Globe className="w-3.5 h-3.5 text-[#4f8df5]" strokeWidth={1.5} />
                <span>Global remote access</span>
              </div>
            </div>
          </div>
        </div>
      </ScrollReveal>

      {/* ========================================================
          1.8 REAL-WORLD USE CASES
         ======================================================== */}
      <ScrollReveal className="container mx-auto px-4 sm:px-6 max-w-6xl text-center">
        <span className="text-xs font-medium text-[#4f8df5] block mb-2">Real-world applications</span>
        <h2 className="text-2xl sm:text-4xl font-medium tracking-[-0.02em] text-[#ededed] mb-3">
          How people use it in daily life
        </h2>
        <p className="text-[#a1a1a6] text-sm sm:text-base max-w-2xl mx-auto mb-10">
          From streaming entertainment to business work, see how Personal Cloud Pro simplifies your digital workflow.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-left">
          {/* Case 1 */}
          <div className="bg-[#19191b] border border-white/[0.08] hover:border-white/[0.14] rounded-2xl p-5 transition-colors flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-[#232325] border border-white/[0.08] flex items-center justify-center text-[#ededed] mb-4">
                <Film className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <h3 className="text-[15px] font-medium text-[#ededed] mb-1.5">Movie &amp; media streaming</h3>
              <p className="text-[#a1a1a6] text-xs sm:text-sm leading-relaxed mb-4">
                Keep all your movies, series, and music on your PC at home. Stream them on your phone or tablet in high definition without occupying phone storage.
              </p>
            </div>
            <span className="text-[11px] font-medium text-[#a1a1a6] bg-[#232325] border border-white/[0.06] px-2.5 py-0.5 rounded inline-block self-start">
              Media libraries
            </span>
          </div>

          {/* Case 2 */}
          <div className="bg-[#19191b] border border-white/[0.08] hover:border-white/[0.14] rounded-2xl p-5 transition-colors flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-[#232325] border border-white/[0.08] flex items-center justify-center text-[#ededed] mb-4">
                <Camera className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <h3 className="text-[15px] font-medium text-[#ededed] mb-1.5">Creators &amp; photographers</h3>
              <p className="text-[#a1a1a6] text-xs sm:text-sm leading-relaxed mb-4">
                Instantly transfer massive RAW photo folders and 4K footage from your phone directly to your computer without compression or cloud caps.
              </p>
            </div>
            <span className="text-[11px] font-medium text-[#a1a1a6] bg-[#232325] border border-white/[0.06] px-2.5 py-0.5 rounded inline-block self-start">
              Video &amp; photo
            </span>
          </div>

          {/* Case 3 */}
          <div className="bg-[#19191b] border border-white/[0.08] hover:border-white/[0.14] rounded-2xl p-5 transition-colors flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-[#232325] border border-white/[0.08] flex items-center justify-center text-[#ededed] mb-4">
                <Briefcase className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <h3 className="text-[15px] font-medium text-[#ededed] mb-1.5">Office &amp; remote work</h3>
              <p className="text-[#a1a1a6] text-xs sm:text-sm leading-relaxed mb-4">
                Forgot an important presentation, bill, or code file on your home desktop? Grab it from your phone in 5 seconds while at the office or travelling.
              </p>
            </div>
            <span className="text-[11px] font-medium text-[#a1a1a6] bg-[#232325] border border-white/[0.06] px-2.5 py-0.5 rounded inline-block self-start">
              Remote work
            </span>
          </div>

          {/* Case 4 */}
          <div className="bg-[#19191b] border border-white/[0.08] hover:border-white/[0.14] rounded-2xl p-5 transition-colors flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-[#232325] border border-white/[0.08] flex items-center justify-center text-[#ededed] mb-4">
                <Gamepad2 className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <h3 className="text-[15px] font-medium text-[#ededed] mb-1.5">Gamers &amp; power users</h3>
              <p className="text-[#a1a1a6] text-xs sm:text-sm leading-relaxed mb-4">
                Adjust Discord and game volumes from your phone without alt-tabbing. Mirror your PC screen to check downloads or shut down your PC from bed.
              </p>
            </div>
            <span className="text-[11px] font-medium text-[#a1a1a6] bg-[#232325] border border-white/[0.06] px-2.5 py-0.5 rounded inline-block self-start">
              Gaming &amp; desktop
            </span>
          </div>
        </div>
      </ScrollReveal>

      {/* ========================================================
          2. FEATURE GRID
         ======================================================== */}
      <ScrollReveal className="container mx-auto px-4 sm:px-6 max-w-6xl text-center">
        <span className="text-xs font-medium text-[#4f8df5] block mb-2">Built for power users</span>
        <h2 className="text-2xl sm:text-4xl font-medium tracking-[-0.02em] text-[#ededed] mb-3">
          Everything you need to turn your PC into a private powerhouse
        </h2>
        <p className="text-[#a1a1a6] text-sm sm:text-base max-w-2xl mx-auto mb-10">
          No third-party cloud servers ever touch your files. Your computer does the heavy lifting, streaming, and encryption.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-left">
          {features.map((item, idx) => (
            <div
              key={idx}
              className="bg-[#19191b] border border-white/[0.08] hover:border-white/[0.16] rounded-2xl p-5 flex flex-col justify-between transition-colors"
            >
              <div>
                <div className="flex justify-between items-center mb-4">
                  <div className="w-10 h-10 rounded-lg bg-[#232325] border border-white/[0.08] flex items-center justify-center text-[#4f8df5]">
                    {renderCloudIcon(item.icon, "w-5 h-5")}
                  </div>
                  <span className="font-mono text-[11px] font-medium text-[#a1a1a6] bg-[#141415] border border-white/[0.08] px-2.5 py-0.5 rounded">
                    {item.tag}
                  </span>
                </div>
                <h3 className="text-base font-medium text-[#ededed] mb-1.5">{item.title}</h3>
                <p className="text-[#a1a1a6] text-xs sm:text-sm leading-relaxed">{item.description}</p>
              </div>

              <div className="mt-5 pt-3.5 border-t border-white/[0.06] flex items-center justify-between text-xs text-[#4cc38a] font-medium">
                <span>Included in Pro Edition</span>
                <Check className="w-3.5 h-3.5" strokeWidth={1.5} />
              </div>
            </div>
          ))}
        </div>
      </ScrollReveal>


      {/* ========================================================
          3. INTERACTIVE LIVE DEMO
         ======================================================== */}
      <ScrollReveal className="container mx-auto px-4 sm:px-6 max-w-6xl text-center">
        <div id="demo">
          <span className="text-xs font-medium text-[#4f8df5] uppercase tracking-wider block mb-2">Live interactive showcase</span>
          <h2 className="text-2xl sm:text-4xl font-medium tracking-[-0.02em] text-[#ededed] mb-3">
            Test the mobile web interface
          </h2>
          <p className="text-[#a1a1a6] text-sm sm:text-base max-w-2xl mx-auto mb-8">
            Interact with the live preview below to experience the responsive performance, 4K streaming, and audio mixer.
          </p>

          {/* Tab Navigation */}
          <div className="flex flex-wrap justify-center gap-2 mb-6">
            {[
              { id: "files", label: "File Explorer & 4K", Icon: FolderOpen },
              { id: "screen", label: "Screen Mirror", Icon: Monitor },
              { id: "system", label: "Volume Mixer", Icon: SlidersHorizontal },
              { id: "quickdrop", label: "QuickDrop Share", Icon: Zap },
              { id: "security", label: "Security & PIN", Icon: Lock },
            ].map((tab) => {
              const TabIcon = tab.Icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors inline-flex items-center gap-1.5 border ${
                    activeTab === tab.id
                      ? "bg-[#232325] text-[#ededed] border-white/[0.15]"
                      : "bg-[#19191b] text-[#a1a1a6] hover:text-[#ededed] border-white/[0.06]"
                  }`}
                >
                  <TabIcon className="w-3.5 h-3.5 text-[#4f8df5]" strokeWidth={1.5} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Interactive Phone Shell */}
          <div className="max-w-2xl mx-auto bg-[#141415] border border-white/[0.1] rounded-2xl p-5 sm:p-6 shadow-[0_24px_64px_rgba(0,0,0,0.45)] text-left relative overflow-hidden">
            {/* Phone Top Notch Bar */}
            <div className="flex justify-between items-center text-xs text-[#85858b] border-b border-white/[0.06] pb-3 mb-4 font-mono">
              <span className="text-[#ededed] font-medium tabular-nums">11:58 PM</span>
              <div className="flex items-center gap-2.5">
                <span className="text-[#4cc38a] text-[11px] font-medium">5G Direct</span>
                <Wifi className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.5} />
                <BatteryFull className="w-3.5 h-3.5 text-[#ededed]" strokeWidth={1.5} />
              </div>
            </div>

            {/* TAB 1: FILES & 4K */}
            {activeTab === "files" && (
              <div>
                <div className="flex justify-between items-center mb-4">
                  <div className="flex gap-2">
                    {["C:", "D:", "E:"].map((d) => (
                      <button
                        key={d}
                        onClick={() => { setActiveDrive(d); onToast(`Browsing drive ${d}\\`, "info"); }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${activeDrive === d ? "bg-[#4f8df5] text-white" : "bg-[#19191b] text-[#a1a1a6] hover:text-[#ededed] border border-white/[0.06]"
                          }`}
                      >
                        {d} Drive
                      </button>
                    ))}
                  </div>
                  <span className="text-[10px] text-gray-400 font-mono" suppressHydrationWarning>{`${activeDrive}:\\Movies\\`}</span>
                </div>

                {/* Simulated Video Player */}
                <div className="bg-[#141415] border border-white/[0.08] rounded-xl p-4 mb-4">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-xs font-bold text-white truncate">Interstellar.2160p.HDR.mkv</span>
                    <span className="text-[10px] text-emerald-400 font-mono font-bold bg-emerald-500/10 px-2 py-0.5 rounded">HEVC 10-Bit • 72.4 GB</span>
                  </div>

                  <div className="w-full aspect-video rounded-xl bg-[#0f0f10] flex items-center justify-center relative overflow-hidden border border-white/[0.06] mb-3">
                    <div className="text-center">
                      <div className="w-11 h-11 rounded-full bg-[#4f8df5] text-white flex items-center justify-center mx-auto mb-2">
                        <Play className="w-5 h-5 ml-0.5" strokeWidth={1.5} />
                      </div>
                      <span className="text-[11px] text-[#a1a1a6]">4K direct streaming (Dolby Atmos 7.1)</span>
                    </div>
                  </div>

                  <div className="flex justify-between text-[10px] text-gray-400 font-mono mb-1">
                    <span>{calculateTime(videoProgress)}</span>
                    <span>02:49:03</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={videoProgress}
                    onChange={(e) => setVideoProgress(Number(e.target.value))}
                    className="w-full accent-blue-500 cursor-pointer h-1.5 bg-white/10 rounded-lg mb-3"
                  />

                  <div className="flex gap-2">
                    <button onClick={() => setVideoProgress(Math.max(0, videoProgress - 5))} className="flex-1 bg-white/5 hover:bg-white/10 text-white text-xs py-1.5 rounded-lg">
                      -10s
                    </button>
                    <button onClick={() => setVideoProgress(Math.min(100, videoProgress + 5))} className="flex-1 bg-white/5 hover:bg-white/10 text-white text-xs py-1.5 rounded-lg">
                      +10s
                    </button>
                    <button onClick={() => onToast("Subtitles toggled: English (SDH)", "success")} className="flex-1 bg-white/5 hover:bg-white/10 text-white text-xs py-1.5 rounded-lg">
                      English (SDH)
                    </button>
                  </div>
                </div>

                {/* File list */}
                <div className="space-y-2 text-xs">
                  <div className="bg-white/5 p-2.5 rounded-xl border border-white/5 flex justify-between">
                    <span className="text-white font-semibold">📁 Photos_2026</span>
                    <span className="text-gray-400">3,400 Items • 182 GB</span>
                  </div>
                  <div className="bg-white/5 p-2.5 rounded-xl border border-white/5 flex justify-between">
                    <span className="text-white font-semibold">📁 Work_Projects</span>
                    <span className="text-gray-400">1,420 Items • 420 GB</span>
                  </div>
                  <div className="bg-white/5 p-2.5 rounded-xl border border-white/5 flex justify-between">
                    <span className="text-white font-semibold">📁 Downloads</span>
                    <span className="text-gray-400">84 Items • 85 GB</span>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: SCREEN MIRROR */}
            {activeTab === "screen" && (
              <div>
                <div className="flex justify-between items-center mb-3">
                  <div className="text-sm font-bold text-white">Desktop Screen Mirror (60 FPS Ultra-Low Latency)</div>
                  <span className="text-[10px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-md font-mono font-bold">
                    Latency: 12ms
                  </span>
                </div>
                <div className="bg-[#19191b] rounded-xl h-44 border border-white/[0.08] flex flex-col items-center justify-center gap-2 text-center p-4">
                  <Monitor className="w-9 h-9 text-[#4f8df5] mb-1" strokeWidth={1.5} />
                  <div className="text-xs text-[#ededed] font-medium">Windows 11 Desktop (2560 x 1440)</div>
                  <div className="text-[11px] text-[#85858b]">Tap to click • Double tap to drag • Pinch to zoom</div>
                </div>
                <div className="grid grid-cols-3 gap-2 mt-4">
                  <button onClick={() => onToast("PC Screen Locked", "info")} className="bg-[#19191b] hover:bg-[#232325] text-[#ededed] text-xs py-2 rounded-lg border border-white/[0.08] font-medium">
                    Lock PC
                  </button>
                  <button onClick={() => onToast("PC Sleep Timer Started (30m)", "info")} className="bg-[#19191b] hover:bg-[#232325] text-[#ededed] text-xs py-2 rounded-lg border border-white/[0.08] font-medium">
                    Sleep timer
                  </button>
                  <button onClick={() => onToast("Virtual Keyboard Toggled", "info")} className="bg-[#19191b] hover:bg-[#232325] text-[#ededed] text-xs py-2 rounded-lg border border-white/[0.08] font-medium">
                    Virtual keyboard
                  </button>
                </div>
              </div>
            )}

            {/* TAB 3: VOLUME MIXER */}
            {activeTab === "system" && (
              <div>
                <div className="text-sm font-medium text-[#ededed] mb-4">Windows CoreAudio Hardware Session Mixer</div>
                <div className="space-y-3">
                  <div className="bg-[#19191b] p-3 rounded-xl border border-white/[0.06]">
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-[#ededed] font-medium">Discord (Voice Call)</span>
                      <span className="text-[#4f8df5] font-mono tabular-nums">{volumeDiscord}%</span>
                    </div>
                    <input type="range" min="0" max="100" value={volumeDiscord} onChange={e => setVolumeDiscord(Number(e.target.value))} className="w-full accent-[#4f8df5] cursor-pointer h-1.5 bg-white/10 rounded-lg" />
                  </div>

                  <div className="bg-[#19191b] p-3 rounded-xl border border-white/[0.06]">
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-[#ededed] font-medium">Spotify Music</span>
                      <span className="text-[#4cc38a] font-mono tabular-nums">{volumeSpotify}%</span>
                    </div>
                    <input type="range" min="0" max="100" value={volumeSpotify} onChange={e => setVolumeSpotify(Number(e.target.value))} className="w-full accent-[#4cc38a] cursor-pointer h-1.5 bg-white/10 rounded-lg" />
                  </div>

                  <div className="bg-[#19191b] p-3 rounded-xl border border-white/[0.06]">
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-[#ededed] font-medium">Game Audio / Steam</span>
                      <span className="text-[#e5a93c] font-mono tabular-nums">{volumeGame}%</span>
                    </div>
                    <input type="range" min="0" max="100" value={volumeGame} onChange={e => setVolumeGame(Number(e.target.value))} className="w-full accent-[#e5a93c] cursor-pointer h-1.5 bg-white/10 rounded-lg" />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: QUICKDROP */}
            {activeTab === "quickdrop" && (
              <div>
                <div className="text-sm font-medium text-[#ededed] mb-1">QuickDrop Wire-Speed P2P Transfer</div>
                <div className="text-xs text-[#a1a1a6] mb-4">Send gigabytes of files from your phone to PC without cables.</div>
                <div className="border border-dashed border-[#4f8df5]/40 rounded-xl p-7 text-center bg-[#19191b]">
                  <CloudUpload className="w-8 h-8 text-[#4f8df5] mx-auto mb-2" strokeWidth={1.5} />
                  <strong className="text-[#ededed] block text-sm font-medium mb-1">Tap or drag files to transfer to PC</strong>
                  <span className="text-[11px] text-[#85858b]">Auto-saves to PC Downloads • Wire-speed local network transfer</span>
                  <div className="mt-4">
                    <button onClick={() => onToast("Transferred 4K_Video.mov (4.2 GB) in 3.1s over P2P Wi-Fi", "success")} className="bg-[#ededed] hover:bg-white text-[#141415] text-xs font-medium px-4 py-2 rounded-lg transition-colors">
                      Simulate upload
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: SECURITY */}
            {activeTab === "security" && (
              <div>
                <div className="text-sm font-medium text-[#ededed] mb-2">Zero-Knowledge &amp; Emergency Word Login</div>
                <div className="bg-[#4cc38a]/10 border border-[#4cc38a]/25 rounded-xl p-3 mb-4 text-xs">
                  <div className="font-medium text-[#4cc38a] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
                    <span>100% direct encrypted P2P</span>
                  </div>
                  <div className="text-[#a1a1a6] mt-1">Zero central servers or telemetry. Keys reside strictly on your local computer.</div>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="bg-[#19191b] p-3 rounded-xl border border-white/[0.06]">
                    <div className="text-[#85858b] text-[11px]">Daily phone login</div>
                    <div className="text-[#ededed] font-medium text-sm mt-0.5">4–8 digit Master PIN</div>
                  </div>
                  <div className="bg-[#19191b] p-3 rounded-xl border border-white/[0.06]">
                    <div className="text-[#85858b] text-[11px]">Friend&apos;s PC / no phone</div>
                    <div className="text-[#ededed] font-medium text-sm mt-0.5">Secret emergency word</div>
                  </div>
                </div>
              </div>
            )}

          </div>
        </div>
      </ScrollReveal>


      {/* ========================================================
          4. SECURITY DEEP DIVE & DATA PRIVACY GUARANTEE
         ======================================================== */}
      <ScrollReveal className="container mx-auto px-4 sm:px-6 max-w-6xl">
        {/* Security Highlight Banner */}
        <div className="bg-[#19191b] border border-white/[0.08] rounded-2xl p-6 sm:p-8 mb-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#4cc38a]/10 border border-[#4cc38a]/25 text-[#4cc38a] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" strokeWidth={1.5} />
            </div>
            <div>
              <span className="text-[11px] font-medium text-[#4cc38a] uppercase tracking-wider bg-[#4cc38a]/10 px-2.5 py-0.5 rounded inline-block mb-1.5">
                100% Zero-Leak Guarantee
              </span>
              <h3 className="text-lg sm:text-xl font-medium text-[#ededed]">Can anyone else see or leak my files?</h3>
              <p className="text-[#a1a1a6] text-xs sm:text-sm mt-1 leading-relaxed max-w-2xl">
                <span className="text-[#4cc38a] font-medium">No, never.</span> Your files are never uploaded to our servers, Google, or any cloud company. Everything stays physically on your PC with end-to-end TLS 1.3 encryption.
              </p>
            </div>
          </div>
          <div className="shrink-0 flex items-center gap-2 text-xs font-medium text-[#4cc38a] bg-[#4cc38a]/10 border border-[#4cc38a]/25 px-4 py-2.5 rounded-lg">
            <Lock className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Zero third-party storage</span>
          </div>
        </div>

        <div className="text-center mb-10">
          <span className="text-xs font-medium text-[#4f8df5] uppercase tracking-wider block mb-2">Security architecture</span>
          <h2 className="text-2xl sm:text-4xl font-medium tracking-[-0.02em] text-[#ededed] mb-3">
            How your data is protected &amp; encrypted
          </h2>
          <p className="text-[#a1a1a6] text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
            Standard cloud services scan your photos and documents. Personal Cloud Pro operates with true zero-knowledge privacy where you hold the only master keys.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {securityCards.map((card, idx) => (
            <div key={idx} className="bg-[#19191b] border border-white/[0.08] hover:border-white/[0.14] rounded-2xl p-5 transition-colors">
              <div className="w-10 h-10 rounded-lg bg-[#232325] border border-white/[0.08] flex items-center justify-center text-[#4cc38a] mb-4">
                {renderCloudIcon(card.icon, "w-5 h-5")}
              </div>
              <h3 className="text-base font-medium text-[#ededed] mb-1.5">{card.title}</h3>
              <p className="text-[#a1a1a6] text-xs sm:text-sm leading-relaxed">{card.description}</p>
            </div>
          ))}
        </div>
      </ScrollReveal>


      {/* ========================================================
          5. COMPARISON TABLE
         ======================================================== */}
      <ScrollReveal className="container mx-auto px-4 sm:px-6 max-w-6xl text-center">
        <span className="text-xs font-medium text-[#4f8df5] uppercase tracking-wider block mb-2">Why pay endless subscriptions?</span>
        <h2 className="text-2xl sm:text-4xl font-medium tracking-[-0.02em] text-[#ededed] mb-3">
          How Personal Cloud Pro compares
        </h2>
        <p className="text-[#a1a1a6] text-sm sm:text-base max-w-2xl mx-auto mb-8">
          Compare the cost, privacy, and feature set of Personal Cloud Pro against standard cloud drives and remote desktop tools.
        </p>

        <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#19191b]">
          <table className="w-full text-left text-xs sm:text-sm min-w-[680px]">
            <thead>
              <tr className="bg-[#141415] border-b border-white/[0.06] text-[#85858b] font-medium text-xs">
                <th className="py-3.5 px-5">Feature</th>
                <th className="py-3.5 px-5 text-[#4f8df5] font-medium bg-[#4f8df5]/[0.06]">Personal Cloud Pro</th>
                <th className="py-3.5 px-5">Google Drive / Dropbox</th>
                <th className="py-3.5 px-5">TeamViewer / AnyDesk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {comparisonRows.map((row, idx) => (
                <tr key={idx} className="hover:bg-[#232325]/50 transition-colors">
                  <td className="py-3.5 px-5 font-medium text-[#ededed]">{row.feature}</td>
                  <td className="py-3.5 px-5 font-medium text-[#4cc38a] bg-[#4f8df5]/[0.03]">
                    <span className="inline-flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-[#4cc38a] shrink-0" strokeWidth={1.5} />
                      <span>{row.us}</span>
                    </span>
                  </td>
                  <td className="py-3.5 px-5 text-[#a1a1a6]">{row.gdrive}</td>
                  <td className="py-3.5 px-5 text-[#a1a1a6]">{row.teamviewer}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ScrollReveal>


      {/* ========================================================
          6. PRICING SECTION
         ======================================================== */}
      <div id="pricing-section" className="scroll-mt-24">
        <ScrollReveal className="container mx-auto px-4 sm:px-6 max-w-6xl text-center">
          <span className="text-xs font-medium text-[#4f8df5] uppercase tracking-wider block mb-2">Transparent one-time pricing</span>
          <h2 className="text-2xl sm:text-4xl font-medium tracking-[-0.02em] text-[#ededed] mb-3">
            Pay once. Own your cloud forever.
          </h2>
          <p className="text-[#a1a1a6] text-sm sm:text-base max-w-2xl mx-auto mb-10">
            Zero subscriptions. Zero hidden fees. 30-day money-back guarantee.
          </p>

          <div className={`grid grid-cols-1 ${plans.length === 2 ? "md:grid-cols-2 max-w-3xl mx-auto" : plans.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2 lg:grid-cols-4"} gap-5 text-left items-stretch`}>
            {plans.map((plan) => {
              const discountPercent = plan.originalPrice > plan.price && plan.price > 0
                ? Math.round(((plan.originalPrice - plan.price) / plan.originalPrice) * 100)
                : 0;

              return (
                <div
                  key={plan.id}
                  className={`rounded-2xl p-6 flex flex-col justify-between transition-colors ${plan.popular
                    ? "bg-[#19191b] border-2 border-[#4f8df5]/60"
                    : "bg-[#19191b] border border-white/[0.08]"
                    }`}
                >
                  <div>
                    <div className="flex justify-between items-center mb-3">
                      <span className={`font-mono text-[11px] font-medium tracking-wider ${plan.popular ? "text-[#4f8df5]" : "text-[#85858b]"}`}>
                        {plan.badge}
                      </span>
                      {discountPercent > 0 && (
                        <span className="text-[11px] bg-[#4cc38a]/10 text-[#4cc38a] border border-[#4cc38a]/25 px-2 py-0.5 rounded font-medium tabular-nums">
                          Save {discountPercent}%
                        </span>
                      )}
                    </div>

                    <h3 className="text-lg sm:text-xl font-medium text-[#ededed] mb-1.5">{plan.name}</h3>
                    <p className="text-[#a1a1a6] text-xs sm:text-sm min-h-[40px] leading-relaxed mb-5">{plan.description}</p>

                    <div className="flex items-baseline gap-2 mb-5">
                      <span className="text-3xl sm:text-4xl font-medium text-[#ededed] tabular-nums">
                        {currency === "INR" ? "₹" : "$"}{plan.price}
                      </span>
                      <span className="text-sm text-[#85858b] line-through tabular-nums">
                        {currency === "INR" ? "₹" : "$"}{plan.originalPrice}
                      </span>
                      <span className="text-xs text-[#4cc38a] font-medium ml-1">One-time</span>
                    </div>

                    <div className="pt-4 border-t border-white/[0.06] mb-6">
                      <div className="text-[11px] font-medium text-[#85858b] uppercase tracking-wider mb-3">
                        Included features
                      </div>
                      <ul className="space-y-2 text-xs text-[#a1a1a6]">
                        {plan.features.map((feat: string, i: number) => (
                          <li key={i} className="flex items-start gap-2">
                            <Check className="w-3.5 h-3.5 text-[#4cc38a] shrink-0 mt-0.5" strokeWidth={1.5} />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      if ((plan as any).isTrial) {
                        if (isTrialClaimed) {
                          const a = document.createElement("a");
                          a.href = downloadConfig.downloadUrl || "/downloads/PersonalCloud-Pro-Setup.exe";
                          a.download = downloadConfig.fileName || "PersonalCloud-Pro-Setup.exe";
                          document.body.appendChild(a);
                          a.click();
                          document.body.removeChild(a);
                          onToast(`Starting direct download for ${downloadConfig.fileName || "PersonalCloud-Pro-Setup.exe"}...`, "success");
                        } else if (onOpenTrial) {
                          onOpenTrial();
                        }
                      } else {
                        onBuyPro({ id: `personal-cloud-${plan.id}`, title: `Personal Cloud - ${plan.name}`, amount: plan.price });
                      }
                    }}
                    className={`w-full h-10 rounded-lg font-medium text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer ${plan.popular
                      ? "bg-[#ededed] hover:bg-white text-[#141415]"
                      : "bg-[#232325] hover:bg-white/[0.1] text-[#ededed] border border-white/[0.08]"
                      }`}
                  >
                    <span>{plan.cta}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </ScrollReveal>
      </div>

      {/* ========================================================
          7. FAQ SECTION
         ======================================================== */}
      <ScrollReveal className="container mx-auto px-4 sm:px-6 max-w-4xl text-center">
        <span className="text-xs font-medium text-[#4f8df5] uppercase tracking-wider block mb-2">Frequently asked questions</span>
        <h2 className="text-2xl sm:text-4xl font-medium tracking-[-0.02em] text-[#ededed] mb-3">
          Got questions? We have answers.
        </h2>
        <p className="text-[#a1a1a6] text-sm sm:text-base max-w-2xl mx-auto mb-8">
          Everything you need to know about the product, licensing, and security.
        </p>

        <div className="space-y-3 text-left">
          {faqs.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={idx}
                className={`p-5 rounded-xl border transition-colors cursor-pointer ${isOpen ? "bg-[#19191b] border-[#4f8df5]/50" : "bg-[#19191b] border-white/[0.08] hover:border-white/[0.15]"
                  }`}
                onClick={() => setOpenFaq(isOpen ? null : idx)}
              >
                <div className="flex justify-between items-center gap-4">
                  <h3 className="text-sm sm:text-base font-medium text-[#ededed]">{faq.q}</h3>
                  <Plus className={`w-4 h-4 text-[#4f8df5] shrink-0 transition-transform ${isOpen ? "rotate-45" : ""}`} strokeWidth={1.5} />
                </div>
                <AnimatePresence>
                  {isOpen && (
                    <motion.p
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="text-xs sm:text-sm text-[#a1a1a6] mt-3 pt-3 border-t border-white/[0.06] leading-relaxed"
                    >
                      {faq.a}
                    </motion.p>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </ScrollReveal>

    </div>
  );
};

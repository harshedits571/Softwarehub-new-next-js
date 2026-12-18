"use client";

import React, { useState, useEffect } from "react";
import { collection, query, where, doc, updateDoc, setDoc, onSnapshot, getDoc } from "firebase/firestore";
import { firestore } from "../../utils/firebase";
import { useAuth } from "../../context/AuthContext";
import { useCurrency } from "../../hooks/useCurrency";
import { RatingModal } from "../../components/RatingModal";
import { CheckoutModal } from "../../components/CheckoutModal";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Cloud,
  Package,
  KeyRound,
  Check,
  Copy,
  Download,
  Globe,
  Crown,
  CheckCircle2,
  ArrowRight,
  LogOut,
  Monitor,
  Trash2,
} from "lucide-react";

interface Transaction {
  id: string;
  itemId: string;
  itemTitle: string;
  amount: number;
  currency: string;
  paymentId: string;
  type: string;
  timestamp: any;
}

interface PurchasedItem {
  id: string;
  Title: string;
  Category?: string;
  ImageURL?: string;
  DownloadLink?: string;
  Versions?: any[];
  ownerUid?: string;
  vendorId?: string;
}

export default function CustomerDashboard() {
  const { currentUser, userProfile, loading: authLoading, logout } = useAuth();
  const pricing = useCurrency();
  const router = useRouter();

  const [customerInfo, setCustomerInfo] = useState<any>(null);
  const [orders, setOrders] = useState<Transaction[]>([]);
  const [purchasedProducts, setPurchasedProducts] = useState<PurchasedItem[]>([]);
  const [creatorMap, setCreatorMap] = useState<Record<string, string>>({});
  const [personalCloudLicense, setPersonalCloudLicense] = useState<any>(null);
  const [cloudPricingConfig, setCloudPricingConfig] = useState<any>(null);
  const [softwareUpdate, setSoftwareUpdate] = useState<any>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [unbindingMachineId, setUnbindingMachineId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Checkout modal for upgrades
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [checkoutItem, setCheckoutItem] = useState<{ id: string | null; title: string | null; amount: number } | null>(null);

  // Profile Form States
  const [isEditing, setIsEditing] = useState(false);
  const [editAddress, setEditAddress] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // Tabs navigation
  const [activeTab, setActiveTab] = useState<"library" | "cloud" | "orders" | "settings">("library");

  // Ratings overlay
  const [ratingItem, setRatingItem] = useState<{ id: string; title: string; version: string; ownerUid?: string } | null>(null);
  const [isRatingOpen, setIsRatingOpen] = useState(false);

  const [toasts, setToasts] = useState<{ id: string; msg: string; type: "success" | "error" | "info" }[]>([]);
  const [pendingUnbindMachineId, setPendingUnbindMachineId] = useState<string | null>(null);

  const handleUnbindDevice = (machineId: string) => {
    if (!currentUser || !personalCloudLicense) return;
    const licenseId = personalCloudLicense.id || personalCloudLicense.key || personalCloudLicense.licenseKey;
    if (!licenseId || !machineId) return;
    setPendingUnbindMachineId(machineId);
  };

  const confirmUnbindDevice = async () => {
    const machineId = pendingUnbindMachineId;
    if (!currentUser || !personalCloudLicense || !machineId) return;
    const licenseId = personalCloudLicense.id || personalCloudLicense.key || personalCloudLicense.licenseKey;
    if (!licenseId) return;

    setUnbindingMachineId(machineId);
    try {
      const idToken = await currentUser.getIdToken();
      const res = await fetch("/api/license/unbind-device", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ licenseId, machineId }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to unbind device.");
      }
      setPersonalCloudLicense((prev: any) =>
        prev
          ? {
              ...prev,
              devices: data.devices,
              boundMachines: data.devices,
              activatedMachines: data.activatedMachines,
            }
          : prev
      );
      showToast("Device unbound. Slot is now free for your new PC.", "success");
      setPendingUnbindMachineId(null);
    } catch (err: any) {
      showToast(err.message || "Could not unbind device.", "error");
    } finally {
      setUnbindingMachineId(null);
    }
  };

  const showToast = (msg: string, type: "success" | "error" | "info" = "info") => {
    const toastId = Math.random().toString(36).substr(2, 9);
    setToasts((prev) => [...prev, { id: toastId, msg, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== toastId));
    }, 4000);
  };

  useEffect(() => {
    if (authLoading) return;

    if (!currentUser) {
      router.push("/auth?redirect=/dashboard");
      return;
    }

    setLoading(true);

    // 1. Fetch customer billing settings config
    const unsubCust = onSnapshot(doc(firestore, "customers", currentUser.email || ""), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setCustomerInfo(data);
        setEditAddress(data.address || "");
        setEditPhone(data.phone || "");
      }
    });

    // 2. Fetch order transactions list
    const qOrders = query(collection(firestore, "transactions"), where("uid", "==", currentUser.uid));
    const unsubOrders = onSnapshot(qOrders, (snap) => {
      const list: Transaction[] = [];
      snap.forEach((docSnap) => {
        const { id: _id, ...rest } = docSnap.data() as Transaction;
        const amt = Number(rest.amount) || 0;
        const pid = String(rest.paymentId || "");
        if (amt > 0 && !pid.startsWith("FREE_")) {
          list.push({ ...rest, id: docSnap.id });
        }
      });
      // Sort orders by timestamp descending
      list.sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0));
      setOrders(list);
    });

    // 3. Fetch purchased products items details
    const unsubProducts = onSnapshot(collection(firestore, "products"), async (snap) => {
      const allProds: PurchasedItem[] = [];
      const ownerUids = new Set<string>();
      
      snap.forEach((docSnap) => {
        const data = docSnap.data() as PurchasedItem;
        allProds.push({ ...data, id: docSnap.id });
        if (data.ownerUid) ownerUids.add(data.ownerUid);
      });

      // Filter products based on purchases record
      const purchasedKeys = userProfile?.purchased || {};
      const filtered = allProds.filter((p) => purchasedKeys[p.id] || userProfile?.role === "admin" || userProfile?.role === "sub-admin");
      
      // Fetch creator names
      if (ownerUids.size > 0) {
        try {
          const { query: fq, collection: fcol, where: fwhere, getDocs: fgetDocs } = require("firebase/firestore");
          const qCreators = fq(fcol(firestore, "users"), fwhere("__name__", "in", Array.from(ownerUids)));
          const creatorsSnap = await fgetDocs(qCreators);
          const cMap: Record<string, string> = {};
          creatorsSnap.forEach((cDoc: any) => {
            const data = cDoc.data();
            cMap[cDoc.id] = data.creatorDetails?.displayName || data.displayName || data.name || "Creator";
          });
          setCreatorMap(cMap);
        } catch (e) {
          console.warn("Failed to fetch creator names", e);
        }
      }

      setPurchasedProducts(filtered);
      setLoading(false);
    });

    // 4. Fetch Personal Cloud license
    const cleanUserEmail = (currentUser.email || "").trim().toLowerCase();
    const qLic = query(collection(firestore, "licenses"), where("customerEmail", "==", cleanUserEmail));
    const unsubLic = onSnapshot(qLic, (snap) => {
      if (!snap.empty) {
        const licDoc = snap.docs[0];
        setPersonalCloudLicense({ id: licDoc.id, ...licDoc.data() });
      } else if (userProfile && (userProfile as any).personalCloud) {
        setPersonalCloudLicense((userProfile as any).personalCloud);
      } else {
        setPersonalCloudLicense(null);
      }
    });

    // 5. Fetch software update info
    fetch("/api/config/software_updates")
      .then((r) => r.json())
      .then((data) => {
        if (data && data.success) {
          setSoftwareUpdate(data);
        }
      })
      .catch((err) => console.warn("Could not fetch software updates:", err));

    // 6. Fetch live Personal Cloud pricing config
    const unsubCloudPricing = onSnapshot(
      doc(firestore, "config", "personal_cloud_pricing"),
      (snap) => {
        if (snap.exists() && snap.data()?.plans) {
          setCloudPricingConfig(snap.data().plans);
        }
      },
      (err) => console.warn("Could not fetch cloud pricing config:", err)
    );

    return () => {
      unsubCust();
      unsubOrders();
      unsubProducts();
      unsubLic();
      unsubCloudPricing();
    };
  }, [authLoading, currentUser, userProfile, router]);

  const rawProPlan = cloudPricingConfig?.pro;
  const dynamicProPrice = pricing.currency === "INR"
    ? (Number(rawProPlan?.price) || 999)
    : (Number(rawProPlan?.usdPrice) || 19.99);

  const handleSaveProfile = async () => {
    if (!currentUser?.email) return;
    setSavingProfile(true);
    try {
      // Save details to Firestore customer document
      await setDoc(doc(firestore, "customers", currentUser.email), {
        address: editAddress,
        phone: editPhone
      }, { merge: true });

      // Save to main user document
      await updateDoc(doc(firestore, "users", currentUser.uid), {
        phone: editPhone,
        address: editAddress
      });

      showToast("Profile settings saved!", "success");
      setIsEditing(false);
    } catch (err) {
      console.error(err);
      showToast("Failed to save billing settings.", "error");
    } finally {
      setSavingProfile(false);
    }
  };

  const executeDownload = (prod: PurchasedItem) => {
    const link = prod.DownloadLink || "#";
    const win = window.open(link, "_blank");
    if (win) win.focus();
    showToast("Opening download package...", "success");
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-[#141415] flex flex-col items-center justify-center text-[#ededed]">
        <div className="w-7 h-7 border-2 border-white/[0.1] border-t-[#4f8df5] rounded-full animate-spin mb-3" />
        <p className="text-[12px] text-[#85858b]">Loading purchases dashboard...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#141415] text-[#a1a1a6] flex flex-col justify-between">
      {/* Toast Notifier */}
      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            {t.msg}
          </div>
        ))}
      </div>

      {/* Header */}
      <header className="sticky top-0 z-50 bg-[#0f0f10]/90 backdrop-blur-md border-b border-white/[0.06]">
        <div className="px-6 max-w-[1200px] mx-auto h-14 flex justify-between items-center w-full">
          <Link href="/" className="flex items-center gap-2 text-[#ededed] hover:opacity-80 transition-opacity">
            <span className="w-2 h-2 rounded-full bg-[#4f8df5]" />
            <span className="text-[14px] font-medium tracking-tight">HarshEdits</span>
          </Link>
          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="px-3 py-1.5 rounded-lg bg-[#19191b] hover:bg-[#232325] border border-white/[0.08] text-[12px] text-[#a1a1a6] hover:text-[#ededed] transition-colors"
            >
              Catalog
            </Link>
            <button
              onClick={() => logout()}
              className="inline-flex items-center gap-1.5 bg-[#e5484d]/10 hover:bg-[#e5484d]/20 text-[#e5484d] border border-[#e5484d]/25 font-medium text-[12px] px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Content Viewport */}
      <main className="py-10 px-6 max-w-[1200px] mx-auto w-full flex-1 space-y-8">
        {/* User Card */}
        <div className="flex flex-col md:flex-row items-center gap-6 justify-between bg-[#19191b] border border-white/[0.08] p-6 rounded-2xl">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#141415] border border-white/[0.08] flex items-center justify-center text-[#ededed] text-[18px] font-medium shrink-0">
              {currentUser?.displayName ? currentUser.displayName.charAt(0).toUpperCase() : currentUser?.email?.charAt(0).toUpperCase() || "U"}
            </div>
            <div>
              <h2 className="text-[18px] font-medium text-[#ededed] tracking-tight">
                {currentUser?.displayName || "Creator Partner"}
              </h2>
              <p className="text-[12px] text-[#85858b]">{currentUser?.email}</p>
            </div>
          </div>
          <div className="flex gap-8 border-t border-white/[0.06] md:border-t-0 pt-4 md:pt-0 w-full md:w-auto justify-around">
            <div className="text-center md:text-right">
              <span className="text-[11px] text-[#85858b] block">Total orders</span>
              <span className="text-[18px] font-medium text-[#ededed] tabular-nums">{orders.length}</span>
            </div>
            <div className="text-center md:text-right">
              <span className="text-[11px] text-[#85858b] block">Total spent</span>
              <span className="text-[18px] font-medium text-[#4cc38a] tabular-nums">
                {(() => {
                  const calculatedSpent = orders.reduce((sum, order) => sum + (Number(order.amount) || 0), 0);
                  const displaySpent = customerInfo?.totalSpent || calculatedSpent;
                  return pricing.currency === "INR" ? `₹${displaySpent}` : `$${displaySpent.toFixed(2)}`;
                })()}
              </span>
            </div>
          </div>
        </div>

        {/* Tab Selection */}
        <div className="flex flex-wrap border-b border-white/[0.06] gap-2">
          <button
            onClick={() => setActiveTab("library")}
            className={`relative px-3.5 pb-3 text-[13px] font-medium transition-colors ${
              activeTab === "library" ? "text-[#ededed]" : "text-[#85858b] hover:text-[#ededed]"
            }`}
          >
            My Download Library ({purchasedProducts.length})
            {activeTab === "library" && (
              <motion.span
                layoutId="dash-tab-underline"
                className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#4f8df5] rounded-full"
              />
            )}
          </button>
          <button
            onClick={() => setActiveTab("cloud")}
            className={`relative px-3.5 pb-3 text-[13px] font-medium transition-colors inline-flex items-center gap-2 ${
              activeTab === "cloud" ? "text-[#ededed]" : "text-[#85858b] hover:text-[#ededed]"
            }`}
          >
            <Cloud className="w-3.5 h-3.5 text-[#4f8df5]" strokeWidth={1.5} />
            <span>Personal Cloud Storage</span>
            {personalCloudLicense ? (
              <span className="text-[10px] bg-[#4f8df5]/10 text-[#4f8df5] border border-[#4f8df5]/25 px-1.5 py-0.5 rounded font-mono capitalize">
                {personalCloudLicense.plan || "Pro"}
              </span>
            ) : null}
            {activeTab === "cloud" && (
              <motion.span
                layoutId="dash-tab-underline"
                className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#4f8df5] rounded-full"
              />
            )}
          </button>
          <button
            onClick={() => setActiveTab("orders")}
            className={`relative px-3.5 pb-3 text-[13px] font-medium transition-colors ${
              activeTab === "orders" ? "text-[#ededed]" : "text-[#85858b] hover:text-[#ededed]"
            }`}
          >
            Order History ({orders.length})
            {activeTab === "orders" && (
              <motion.span
                layoutId="dash-tab-underline"
                className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#4f8df5] rounded-full"
              />
            )}
          </button>
          <button
            onClick={() => setActiveTab("settings")}
            className={`relative px-3.5 pb-3 text-[13px] font-medium transition-colors ${
              activeTab === "settings" ? "text-[#ededed]" : "text-[#85858b] hover:text-[#ededed]"
            }`}
          >
            Billing Settings
            {activeTab === "settings" && (
              <motion.span
                layoutId="dash-tab-underline"
                className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#4f8df5] rounded-full"
              />
            )}
          </button>
        </div>

        {/* Tab contents */}
        {activeTab === "library" && (
          <div className="space-y-4">
            {purchasedProducts.length === 0 ? (
              <div className="text-center py-16 bg-[#19191b] border border-white/[0.08] rounded-2xl">
                <Package className="w-7 h-7 mx-auto mb-3 text-[#85858b]" strokeWidth={1.5} />
                <p className="text-[13px] text-[#85858b]">You haven&apos;t unlocked any asset packs yet.</p>
                <Link href="/" className="text-[13px] text-[#4f8df5] font-medium hover:underline mt-2 inline-block">
                  Browse store catalog
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {purchasedProducts.map((prod) => (
                  <div
                    key={prod.id}
                    className="flex gap-4 p-4 bg-[#19191b] border border-white/[0.08] rounded-xl items-center justify-between"
                  >
                    <div className="flex gap-3.5 items-center min-w-0">
                      <div className="w-14 h-14 rounded-lg overflow-hidden border border-white/[0.06] bg-[#141415] shrink-0">
                        {prod.ImageURL ? (
                          <img src={prod.ImageURL} alt={prod.Title || ""} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[14px] font-medium text-[#85858b]">
                            {(prod.Title || "A")[0].toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-[14px] font-medium text-[#ededed] leading-snug truncate">{prod.Title}</h4>
                        {prod.ownerUid ? (
                          <span className="text-[11px] text-[#85858b] block mt-0.5">
                            By <span className="text-[#4f8df5]">{creatorMap[prod.ownerUid] || "Creator"}</span>
                          </span>
                        ) : null}
                        <span className="text-[11px] text-[#85858b]">{prod.Category}</span>
                      </div>
                    </div>

                    <div className="flex gap-2 shrink-0">
                      <button
                        onClick={() => executeDownload(prod)}
                        className="bg-[#ededed] hover:bg-white text-[#141415] font-medium text-[12px] px-3.5 py-2 rounded-lg transition-colors cursor-pointer"
                      >
                        Download
                      </button>
                      <button
                        onClick={() => {
                          setRatingItem({ id: prod.id, title: prod.Title, version: "Latest", ownerUid: prod.ownerUid });
                          setIsRatingOpen(true);
                        }}
                        className="bg-[#141415] hover:bg-[#232325] text-[#ededed] border border-white/[0.08] font-medium text-[12px] px-3 py-2 rounded-lg transition-colors cursor-pointer"
                      >
                        Rate
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* PERSONAL CLOUD TAB */}
        {activeTab === "cloud" && (
          <div className="space-y-6">
            {personalCloudLicense ? (
              <div className="bg-[#19191b] border border-white/[0.08] rounded-2xl p-6 sm:p-7 space-y-6">
                {/* Header Info */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/[0.06]">
                  <div>
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="text-[11px] bg-[#4f8df5]/10 text-[#4f8df5] border border-[#4f8df5]/25 px-2.5 py-0.5 rounded-full font-medium capitalize">
                        {personalCloudLicense.plan || "Pro"} edition
                      </span>
                      <span className="text-[11px] bg-[#4cc38a]/10 text-[#4cc38a] border border-[#4cc38a]/25 px-2.5 py-0.5 rounded-full font-medium capitalize">
                        {personalCloudLicense.status || "Active"}
                      </span>
                    </div>
                    <h3 className="text-[20px] font-medium text-[#ededed]">
                      Personal Cloud Storage System
                    </h3>
                    <p className="text-[12px] text-[#85858b] mt-1">
                      Private, self-hosted Windows storage with remote 4K streaming &amp; desktop control.
                    </p>
                  </div>

                  {/* Quota & Expiry badge */}
                  <div className="flex gap-6 sm:text-right">
                    <div>
                      <span className="text-[11px] text-[#85858b] block">License expiry</span>
                      <span className="text-[14px] font-medium text-[#4cc38a] tabular-nums">
                        {personalCloudLicense.expiryDate === "Lifetime" || !personalCloudLicense.expiryDate
                          ? "Lifetime access"
                          : new Date(personalCloudLicense.expiryDate).toLocaleDateString()}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-[#85858b] block">PC machine slots</span>
                      <span className="text-[14px] font-medium text-[#4f8df5] tabular-nums">
                        {personalCloudLicense.devices?.length || personalCloudLicense.activatedMachines || 0} /{" "}
                        {personalCloudLicense.maxMachines || 3} PCs
                      </span>
                    </div>
                  </div>
                </div>

                {/* License Key Box */}
                <div className="bg-[#141415] border border-white/[0.06] rounded-xl p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-medium text-[#a1a1a6] flex items-center gap-2">
                      <KeyRound className="w-3.5 h-3.5 text-[#4f8df5]" strokeWidth={1.5} />
                      Your standalone license key
                    </span>
                    <button
                      onClick={() => {
                        const key = personalCloudLicense.key || personalCloudLicense.licenseKey || personalCloudLicense.id;
                        navigator.clipboard.writeText(key);
                        setCopiedKey(true);
                        showToast("License Key copied to clipboard!", "success");
                        setTimeout(() => setCopiedKey(false), 2500);
                      }}
                      className="px-3 py-1 rounded-lg bg-[#19191b] hover:bg-[#232325] text-[#ededed] text-[12px] font-medium border border-white/[0.08] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedKey ? (
                        <Check className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.75} />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.5} />
                      )}
                      <span>{copiedKey ? "Copied" : "Copy key"}</span>
                    </button>
                  </div>

                  <div className="font-mono text-[14px] sm:text-[15px] font-medium text-[#4f8df5] bg-[#19191b] px-4 py-3 rounded-lg border border-white/[0.08] break-all select-all">
                    {personalCloudLicense.key || personalCloudLicense.licenseKey || personalCloudLicense.id}
                  </div>
                  <p className="text-[12px] text-[#85858b]">
                    Use this license key or your SoftwareHubs email and password to activate the Windows PC desktop app.
                  </p>
                </div>

                {/* Registered Devices / Self-Service Unbind */}
                <div className="bg-[#141415] border border-white/[0.06] rounded-xl p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-medium text-[#a1a1a6] flex items-center gap-2">
                      <Monitor className="w-3.5 h-3.5 text-[#4f8df5]" strokeWidth={1.5} />
                      Registered PCs ({(personalCloudLicense.devices || personalCloudLicense.boundMachines || []).length} / {personalCloudLicense.maxMachines || 3})
                    </span>
                    <span className="text-[11px] text-[#85858b]">
                      Reinstalling or switching PC? Unbind an old slot below.
                    </span>
                  </div>

                  {(!personalCloudLicense.devices || personalCloudLicense.devices.length === 0) &&
                  (!personalCloudLicense.boundMachines || personalCloudLicense.boundMachines.length === 0) ? (
                    <div className="p-4 rounded-lg bg-[#19191b] border border-dashed border-white/[0.08] text-center text-[12px] text-[#85858b]">
                      No PCs currently bound. Sign in inside the Personal Cloud Pro desktop app to activate this slot.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {(personalCloudLicense.devices || personalCloudLicense.boundMachines || []).map((d: any, idx: number) => {
                        const mId = d.machineId || d.machineGuid || d.id || "";
                        return (
                          <div
                            key={mId || idx}
                            className="p-3 rounded-lg bg-[#19191b] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="text-[13px] font-medium text-[#ededed] flex items-center gap-2">
                                <Monitor className="w-3.5 h-3.5 text-[#4f8df5] shrink-0" strokeWidth={1.5} />
                                <span className="truncate">{d.machineName || d.name || `Windows PC #${idx + 1}`}</span>
                              </div>
                              <div className="text-[11px] font-mono text-[#85858b] mt-0.5 truncate">
                                ID: {mId || "N/A"} {d.osVersion ? `• ${d.osVersion}` : ""}
                              </div>
                              {d.activatedAt && (
                                <div className="text-[11px] text-[#85858b] mt-0.5 tabular-nums">
                                  Activated: {new Date(d.activatedAt).toLocaleString()}
                                </div>
                              )}
                            </div>
                            <button
                              type="button"
                              disabled={unbindingMachineId === mId}
                              onClick={() => handleUnbindDevice(mId)}
                              className="px-3 py-1.5 rounded-lg bg-[#e5484d]/10 hover:bg-[#e5484d]/20 text-[#e5484d] border border-[#e5484d]/25 text-[12px] font-medium transition-colors inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                              <span>{unbindingMachineId === mId ? "Unbinding..." : "Unbind Device"}</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Software Version & Actions */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                  {/* Download Desktop App */}
                  <a
                    href={softwareUpdate?.downloadUrl || "/downloads/PersonalCloud-Pro-Setup.exe"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-4 rounded-xl bg-[#4f8df5] hover:bg-[#3d7ce4] text-white font-medium text-[12px] flex flex-col justify-between gap-3 transition-colors group"
                  >
                    <div className="flex items-center justify-between">
                      <Download className="w-4 h-4" strokeWidth={1.5} />
                      <span className="text-[11px] bg-white/20 px-2 py-0.5 rounded font-mono tabular-nums">
                        v{softwareUpdate?.currentVersion || "1.0.4"}
                      </span>
                    </div>
                    <div>
                      <div className="font-medium text-[14px] group-hover:translate-x-0.5 transition-transform">
                        Download Windows PC App
                      </div>
                      <span className="text-[11px] text-white/80 font-normal tabular-nums">
                        Installer .exe ({softwareUpdate?.fileSizeMB || 48.5} MB)
                      </span>
                    </div>
                  </a>

                  {/* Open Web Gateway */}
                  <Link
                    href="/cloud"
                    className="p-4 rounded-xl bg-[#141415] hover:bg-[#232325] border border-white/[0.08] text-[#ededed] font-medium text-[12px] flex flex-col justify-between gap-3 transition-colors group"
                  >
                    <div className="flex items-center justify-between">
                      <Globe className="w-4 h-4 text-[#4cc38a]" strokeWidth={1.5} />
                      <span className="text-[11px] text-[#4cc38a] font-mono">P2P Live</span>
                    </div>
                    <div>
                      <div className="font-medium text-[14px] group-hover:translate-x-0.5 transition-transform">
                        Open Cloud Web Gateway
                      </div>
                      <span className="text-[11px] text-[#85858b] font-normal">
                        Access PC files, 4K player &amp; screen mirror
                      </span>
                    </div>
                  </Link>

                  {/* Upgrade to Pro (if trial or starter) */}
                  {personalCloudLicense.plan === "starter" ||
                  personalCloudLicense.plan === "trial" ||
                  personalCloudLicense.isTrial ? (
                    <button
                      onClick={() => {
                        setCheckoutItem({
                          id: "personal-cloud-pro",
                          title: `Personal Cloud - ${rawProPlan?.name || "Pro Security Edition"} Upgrade`,
                          amount: dynamicProPrice,
                        });
                        setIsCheckoutOpen(true);
                      }}
                      className="p-4 rounded-xl bg-[#e5a93c]/10 hover:bg-[#e5a93c]/15 border border-[#e5a93c]/25 text-[#e5a93c] font-medium text-[12px] flex flex-col justify-between gap-3 transition-colors text-left cursor-pointer"
                    >
                      <div className="flex items-center justify-between">
                        <Crown className="w-4 h-4 text-[#e5a93c]" strokeWidth={1.5} />
                        <span className="text-[11px] bg-[#e5a93c]/15 px-2 py-0.5 rounded font-medium">Upgrade</span>
                      </div>
                      <div>
                        <div className="font-medium text-[14px] text-[#ededed] flex items-center justify-between">
                          <span>Upgrade to Lifetime Pro</span>
                          <span className="text-[#e5a93c] font-mono text-[12px] tabular-nums">
                            {pricing.currency === "INR" ? `₹${dynamicProPrice}` : `$${dynamicProPrice}`}
                          </span>
                        </div>
                        <span className="text-[11px] text-[#a1a1a6] font-normal">
                          Unlock 3 PCs, 4K streaming &amp; screen mirror
                        </span>
                      </div>
                    </button>
                  ) : (
                    <div className="p-4 rounded-xl bg-[#141415] border border-white/[0.06] text-[#a1a1a6] text-[12px] flex flex-col justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[#4cc38a] font-medium text-[12px]">
                        <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
                        <span>Highest tier active</span>
                      </div>
                      <p className="text-[11px] text-[#85858b]">
                        You have full lifetime access with multi-machine sync and free updates.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* No License Yet */
              <div className="bg-[#19191b] border border-white/[0.08] rounded-2xl p-8 sm:p-10 text-center space-y-5 max-w-2xl mx-auto">
                <div className="w-12 h-12 rounded-xl bg-[#141415] text-[#4f8df5] border border-white/[0.08] flex items-center justify-center mx-auto">
                  <Cloud className="w-6 h-6" strokeWidth={1.5} />
                </div>

                <div>
                  <h3 className="text-[20px] font-medium text-[#ededed]">Turn your PC into private cloud storage</h3>
                  <p className="text-[13px] text-[#85858b] max-w-md mx-auto mt-2 leading-relaxed">
                    Zero monthly cloud storage fees. Stream 4K video, mirror your desktop screen, and access storage from your phone.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                  <button
                    onClick={() => {
                      setCheckoutItem({
                        id: "personal-cloud-starter",
                        title: "Personal Cloud Starter - Lifetime License",
                        amount: pricing.currency === "INR" ? 499 : 9.99,
                      });
                      setIsCheckoutOpen(true);
                    }}
                    className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#ededed] hover:bg-white text-[#141415] font-medium text-[13px] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Get lifetime license</span>
                    <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>

                  <Link
                    href="/personal-cloud"
                    className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#141415] hover:bg-[#232325] text-[#ededed] font-medium text-[13px] border border-white/[0.08] transition-colors inline-flex items-center justify-center gap-2"
                  >
                    <span>Explore features &amp; free trial</span>
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === "orders" && (
          <div className="space-y-4">
            {orders.length === 0 ? (
              <div className="text-center py-16 bg-[#19191b] border border-white/[0.08] rounded-2xl">
                <p className="text-[13px] text-[#85858b]">No payment transaction logs found.</p>
              </div>
            ) : (
              <div className="bg-[#19191b] border border-white/[0.08] rounded-xl overflow-hidden">
                <table className="w-full text-left text-[12px] border-collapse">
                  <thead>
                    <tr className="border-b border-white/[0.06] bg-[#141415] text-[#85858b] font-medium">
                      <th className="p-4">Item details</th>
                      <th className="p-4">Payment ID</th>
                      <th className="p-4">Amount paid</th>
                      <th className="p-4">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {orders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-[#232325]/50 transition-colors">
                        <td className="p-4 font-medium text-[#ededed]">{ord.itemTitle}</td>
                        <td className="p-4 font-mono text-[#85858b] text-[11px]">{ord.paymentId}</td>
                        <td className="p-4 font-medium text-[#4cc38a] tabular-nums">
                          {ord.currency === "INR" ? `₹${ord.amount}` : `$${ord.amount.toFixed(2)}`}
                        </td>
                        <td className="p-4 text-[#85858b] tabular-nums">
                          {ord.timestamp ? new Date(ord.timestamp.seconds * 1000).toLocaleDateString() : "Recently"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === "settings" && (
          <div className="bg-[#19191b] border border-white/[0.08] p-6 rounded-2xl max-w-xl">
            <h3 className="text-[15px] font-medium text-[#ededed] border-b border-white/[0.06] pb-3 mb-5">
              Billing &amp; account details
            </h3>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[12px] text-[#a1a1a6] font-medium block">Contact phone</label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="e.g. +91 9876543210"
                  className={`w-full !bg-[#141415] !border !rounded-lg !px-3.5 !py-2.5 text-[13px] outline-none text-[#ededed] ${
                    isEditing ? "!border-white/[0.08] focus:!border-[#4f8df5]/50" : "!border-white/[0.04] cursor-not-allowed opacity-60"
                  }`}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[12px] text-[#a1a1a6] font-medium block">Billing / physical address</label>
                <textarea
                  rows={3}
                  disabled={!isEditing}
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  placeholder="Street details, Country, State, Postal code..."
                  className={`w-full !bg-[#141415] !border !rounded-lg !px-3.5 !py-2.5 text-[13px] outline-none text-[#ededed] resize-none ${
                    isEditing ? "!border-white/[0.08] focus:!border-[#4f8df5]/50" : "!border-white/[0.04] cursor-not-allowed opacity-60"
                  }`}
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-white/[0.06]">
                {isEditing ? (
                  <>
                    <button
                      onClick={() => setIsEditing(false)}
                      className="bg-[#141415] hover:bg-[#232325] text-[#ededed] font-medium text-[12px] px-4 py-2 rounded-lg border border-white/[0.08] transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleSaveProfile}
                      disabled={savingProfile}
                      className="bg-[#4f8df5] hover:bg-[#3d7ce4] text-white font-medium text-[12px] px-4 py-2 rounded-lg transition-colors cursor-pointer"
                    >
                      {savingProfile ? "Saving..." : "Save details"}
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => setIsEditing(true)}
                    className="bg-[#ededed] hover:bg-white text-[#141415] font-medium text-[12px] px-5 py-2 rounded-lg transition-colors cursor-pointer"
                  >
                    Edit details
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-white/[0.06] py-6 text-center text-[12px] text-[#85858b] w-full">
        <p>&copy; {new Date().getFullYear()} HarshEdits. All rights reserved.</p>
      </footer>

      {/* Ratings Modal */}
      {ratingItem && (
        <RatingModal
          isOpen={isRatingOpen}
          onClose={() => {
            setIsRatingOpen(false);
            setRatingItem(null);
          }}
          itemId={ratingItem?.id || ""}
          itemTitle={ratingItem?.title || ""}
          versionName={ratingItem?.version || ""}
          ownerUid={ratingItem?.ownerUid || undefined}
          onToast={showToast}
        />
      )}

      {/* Checkout Modal for Upgrades */}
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
            showToast("Upgrade Successful! Personal Cloud Pro Unlocked.", "success");
          }}
          onAlert={(msg, title, type) => {
            showToast(msg, type === "error" ? "error" : "info");
          }}
        />
      )}
      {/* Unbind Device Confirmation Modal */}
      {pendingUnbindMachineId && (
        <div
          onClick={() => !unbindingMachineId && setPendingUnbindMachineId(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#19191b] border border-white/[0.1] rounded-2xl p-6 shadow-[0_24px_64px_rgba(0,0,0,0.65)] text-[#ededed]"
          >
            <div className="w-10 h-10 rounded-xl bg-[#e5484d]/10 border border-[#e5484d]/25 text-[#e5484d] flex items-center justify-center mb-4">
              <Monitor className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <h4 className="text-base font-medium text-[#ededed] mb-1.5">Unbind PC device</h4>
            <p className="text-xs text-[#a1a1a6] leading-relaxed mb-5">
              Unbind this PC from your Personal Cloud license? You can immediately activate another PC in this slot.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                disabled={Boolean(unbindingMachineId)}
                onClick={() => setPendingUnbindMachineId(null)}
                className="h-9 px-4 rounded-lg bg-[#232325] hover:bg-white/[0.1] text-[#ededed] text-xs font-medium border border-white/[0.08] transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(unbindingMachineId)}
                onClick={confirmUnbindDevice}
                className="h-9 px-4 rounded-lg bg-[#e5484d] hover:bg-[#d63e43] text-white text-xs font-medium transition-colors disabled:opacity-50"
              >
                {unbindingMachineId ? "Unbinding..." : "Unbind device"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

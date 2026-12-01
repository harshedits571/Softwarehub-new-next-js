"use client";

import React, { useState, useEffect } from "react";
import { firestore as db } from "@/utils/firebase";
import {
  collection,
  onSnapshot,
  query,
  orderBy,
} from "firebase/firestore";
import { motion } from "framer-motion";
import {
  Server,
  ArrowUpRight,
  AlertTriangle,
  X,
  PieChart,
  Users,
  Tags,
  Link2,
  CreditCard,
  KeyRound,
  CloudDownload,
} from "lucide-react";

import dynamic from "next/dynamic";

// Type imports only
import type { LeadRecord } from "./LeadsTab";
import type { CustomLinkRecord } from "./CustomLinksTab";
import type { PaymentRecord } from "./PaymentsTab";
import type { LicenseRecord } from "./LicensingTab";

const SubTabLoading = () => (
  <div className="flex items-center justify-center py-20">
    <div className="w-6 h-6 border-2 border-white/[0.1] border-t-[#4f8df5] rounded-full animate-spin" />
  </div>
);

// Dynamically imported sub-tabs (client-only lazy loading)
const OverviewTab = dynamic(() => import("./OverviewTab"), { ssr: false, loading: SubTabLoading });
const LeadsTab = dynamic(() => import("./LeadsTab"), { ssr: false, loading: SubTabLoading });
const PricingTab = dynamic(() => import("./PricingTab"), { ssr: false, loading: SubTabLoading });
const CustomLinksTab = dynamic(() => import("./CustomLinksTab"), { ssr: false, loading: SubTabLoading });
const PaymentsTab = dynamic(() => import("./PaymentsTab"), { ssr: false, loading: SubTabLoading });
const LicensingTab = dynamic(() => import("./LicensingTab"), { ssr: false, loading: SubTabLoading });
const SoftwareUpdatesTab = dynamic(() => import("./SoftwareUpdatesTab"), { ssr: false, loading: SubTabLoading });

export type PSTabType =
  | "overview"
  | "leads"
  | "pricing"
  | "customlinks"
  | "payments"
  | "licensing"
  | "updates";

export default function PersonalStorageDashboard() {
  const [activeTab, setActiveTab] = useState<PSTabType>("overview");
  const [loading, setLoading] = useState(true);
  const [permissionError, setPermissionError] = useState<string | null>(null);

  // Live state
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [licenses, setLicenses] = useState<LicenseRecord[]>([]);
  const [customLinks, setCustomLinks] = useState<CustomLinkRecord[]>([]);

  // Real-time Firestore Listeners
  useEffect(() => {
    setLoading(true);

    // 1. Leads
    const leadsUnsub = onSnapshot(
      collection(db, "leads"),
      (snapshot) => {
        const items: LeadRecord[] = [];
        snapshot.forEach((doc) => {
          const data = doc.data();
          // Include if product is personal_cloud or untyped
          const hasKey = Boolean(data.licenseKey || data.key);
          const isPaid = data.paymentStatus === "Paid" || data.status === "Paid" || data.leadStatus === "Verified" || Boolean(data.paymentId);
          const derivedLeadStatus = data.leadStatus || (hasKey ? "Verified" : isPaid ? "Paid" : data.status || "Interested");
          const derivedPaymentStatus = data.paymentStatus || (isPaid || hasKey ? "Paid" : "Pending");

          items.push({
            id: doc.id,
            name: data.name || data.customerName || "Customer",
            email: data.email || data.customerEmail || "",
            phone: data.phone || data.customerPhone || "",
            plan: data.plan || data.planId || "starter",
            leadStatus: derivedLeadStatus,
            paymentStatus: derivedPaymentStatus,
            amountPaid: data.amountPaid || data.amount || 0,
            licenseKey: data.licenseKey || "",
            registrationDate: data.registrationDate || data.createdAt,
            purchaseDate: data.purchaseDate || null,
            activityHistory: data.activityHistory || [],
            source: data.source || "Website",
            referralCode: data.referralCode || data.couponCode || "",
          });
        });
        // Sort newest first
        items.sort((a, b) => {
          const dateA = a.registrationDate?.seconds || new Date(a.registrationDate || 0).getTime();
          const dateB = b.registrationDate?.seconds || new Date(b.registrationDate || 0).getTime();
          return dateB - dateA;
        });
        setLeads(items);
        setLoading(false);
      },
      (error: any) => {
        if (error.code === "permission-denied") {
          setPermissionError("Firestore Security Rules: Access denied to collection 'leads'. Please paste the updated firestore.rules in Firebase Console.");
        } else {
          console.warn("Firestore leads notice:", error.message || error);
        }
        setLoading(false);
      }
    );

    // 2. Payments
    const paymentsUnsub = onSnapshot(
      collection(db, "payments"),
      (snapshot) => {
        const items: PaymentRecord[] = [];
        snapshot.forEach((doc) => {
          const data = doc.data();
          items.push({
            id: doc.id,
            paymentId: data.paymentId || data.id || doc.id,
            orderId: data.orderId || "",
            customerName: data.customerName || data.name || "Customer",
            customerEmail: data.customerEmail || data.email || "",
            customerPhone: data.customerPhone || data.phone || "",
            planId: data.planId || data.plan || "starter",
            planName: data.planName || "",
            amount: Number(data.amount || data.amountPaid || 0),
            currency: data.currency || "INR",
            gateway: data.gateway || "razorpay",
            gatewayStatus: data.gatewayStatus || data.status || "captured",
            transactionDate: data.transactionDate || data.createdAt,
            invoiceNumber: data.invoiceNumber || "",
            refundStatus: data.refundStatus || "none",
            licenseKey: data.licenseKey || "",
            referralCode: data.referralCode || "",
            notes: data.notes || "",
          });
        });
        // Sort newest first
        items.sort((a, b) => {
          const dateA = a.transactionDate?.seconds || new Date(a.transactionDate || 0).getTime();
          const dateB = b.transactionDate?.seconds || new Date(b.transactionDate || 0).getTime();
          return dateB - dateA;
        });
        setPayments(items);
      },
      (error: any) => {
        if (error.code === "permission-denied") {
          setPermissionError("Firestore Security Rules: Access denied to collection 'payments'. Please paste the updated firestore.rules in Firebase Console.");
        }
      }
    );

    // 3. Licenses
    const licensesUnsub = onSnapshot(
      collection(db, "licenses"),
      (snapshot) => {
        const items: LicenseRecord[] = [];
        snapshot.forEach((doc) => {
          const data = doc.data();
          items.push({
            id: doc.id,
            key: data.key || data.licenseKey || doc.id,
            customerName: data.customerName || data.name || "Customer",
            customerEmail: data.customerEmail || data.email || "",
            plan: data.plan || data.planId || (data.isTrial ? "trial" : "starter"),
            status: data.status || "active",
            claimStatus: data.claimStatus || (data.isGift && !data.claimed ? "unclaimed" : "claimed"),
            isGift: Boolean(data.isGift),
            isTrial: Boolean(data.isTrial || data.plan === "trial"),
            claimed: Boolean(data.claimed),
            giftNote: data.giftNote || "",
            issueDate: data.issueDate || data.createdAt,
            createdAt: data.createdAt || data.issueDate,
            trialStartDate: data.trialStartDate || data.createdAt,
            trialEndDate: data.trialEndDate || data.expiryDate,
            expiryDate: data.expiryDate || (data.isTrial ? data.trialEndDate : "Lifetime"),
            maxMachines: data.maxMachines || (data.plan === "pro" ? 3 : data.plan === "family" ? 5 : 1),
            activatedMachines: data.activatedMachines || data.devices?.length || 0,
            devices: data.devices || [],
            notes: data.notes || "",
            lastActiveAt: data.lastActiveAt || null,
          });
        });
        // Sort newest first
        items.sort((a, b) => {
          const dateA = a.createdAt?.seconds || new Date(a.createdAt || a.issueDate || 0).getTime();
          const dateB = b.createdAt?.seconds || new Date(b.createdAt || b.issueDate || 0).getTime();
          return dateB - dateA;
        });
        setLicenses(items);
      },
      (error: any) => {
        if (error.code === "permission-denied") {
          setPermissionError("Firestore Security Rules: Access denied to collection 'licenses'. Please paste the updated firestore.rules in Firebase Console.");
        }
      }
    );

    // 4. Custom Links
    const linksUnsub = onSnapshot(
      collection(db, "custom_links"),
      (snapshot) => {
        const items: CustomLinkRecord[] = [];
        snapshot.forEach((doc) => {
          const data = doc.data();
          items.push({
            id: doc.id,
            code: data.code || doc.id,
            assignedPlan: data.assignedPlan || data.plan || "starter",
            customPriceINR: Number(data.customPriceINR || data.customPrice || 999),
            originalPriceINR: Number(data.originalPriceINR || data.originalPrice || 1499),
            discountPercentage: Number(data.discountPercentage || 0),
            assignedTo: data.assignedTo || data.influencerName || "",
            notes: data.notes || "",
            clicks: Number(data.clicks || 0),
            successfulPurchases: Number(data.successfulPurchases || data.currentRedemptions || 0),
            revenueGenerated: Number(data.revenueGenerated || data.totalSalesINR || 0),
            maxRedemptions: Number(data.maxRedemptions || 0),
            currentRedemptions: Number(data.currentRedemptions || data.successfulPurchases || 0),
            active: data.active !== false,
            createdAt: data.createdAt,
            expiresAt: data.expiresAt || null,
          });
        });
        setCustomLinks(items);
      },
      (error: any) => {
        if (error.code === "permission-denied") {
          setPermissionError("Firestore Security Rules: Access denied to collection 'custom_links'. Please paste the updated firestore.rules in Firebase Console.");
        }
      }
    );

    return () => {
      leadsUnsub();
      paymentsUnsub();
      licensesUnsub();
      linksUnsub();
    };
  }, []);

  // Tabs metadata
  const TABS: { id: PSTabType; label: string; Icon: React.ComponentType<any>; badge?: number }[] = [
    { id: "overview", label: "Overview", Icon: PieChart },
    { id: "leads", label: "Leads & Customers", Icon: Users, badge: leads.length },
    { id: "pricing", label: "Pricing Management", Icon: Tags },
    { id: "customlinks", label: "Custom Links", Icon: Link2, badge: customLinks.length },
    { id: "payments", label: "Payments", Icon: CreditCard, badge: payments.length },
    { id: "licensing", label: "Licensing", Icon: KeyRound, badge: licenses.length },
    { id: "updates", label: "Software Updates", Icon: CloudDownload },
  ];
  // Overview Stats
  const totalRevenue = payments
    .filter((p) => p.refundStatus !== "refunded" && p.gatewayStatus !== "failed")
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const totalSales = payments.filter((p) => p.refundStatus !== "refunded").length;
  const totalLeads = leads.length;
  const activeLicenses = licenses.filter((l) => l.status === "active").length;
  const conversionRate = totalLeads > 0 ? Number(((totalSales / totalLeads) * 100).toFixed(1)) : 0;
  const avgOrderValue = totalSales > 0 ? Math.round(totalRevenue / totalSales) : 0;
  const interestedCount = leads.filter((l) => l.leadStatus === "Interested").length;
  const verifiedCount = leads.filter((l) => l.leadStatus === "Verified" || l.leadStatus === "Converted").length;
  const cancelledCount = leads.filter((l) => l.leadStatus === "Cancelled").length;

  const overviewStats = {
    totalRevenue,
    totalSales,
    totalLeads,
    activeLicenses,
    conversionRate,
    avgOrderValue,
    interestedCount,
    verifiedCount,
    cancelledCount,
  };

  return (
    <div className="space-y-6 text-[#ededed]">
      {/* Top Banner & Title Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#19191b] p-5 rounded-xl border border-white/[0.08]">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#141415] border border-white/[0.08] flex items-center justify-center text-[#4f8df5] shrink-0">
            <Server className="w-5 h-5" strokeWidth={1.5} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[18px] font-medium text-[#ededed] tracking-tight leading-tight">
                Personal Cloud Dashboard
              </h1>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#4cc38a]/10 text-[#4cc38a] border border-[#4cc38a]/25 whitespace-nowrap shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-[#4cc38a]" />
                Live sync
              </span>
            </div>
            <p className="text-[12px] text-[#85858b] mt-1 leading-relaxed">
              Manage Personal Cloud customers, pricing, licenses, and software distribution
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto pt-2 sm:pt-0 border-t border-white/[0.06] sm:border-0">
          <a
            href="/personal-cloud"
            target="_blank"
            rel="noreferrer"
            className="w-full sm:w-auto justify-center inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#141415] hover:bg-[#232325] text-[#ededed] text-[12px] font-medium border border-white/[0.08] transition-colors"
          >
            <span>Live storefront</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.5} />
          </a>
        </div>
      </div>

      {permissionError && (
        <div className="bg-[#e5a93c]/10 border border-[#e5a93c]/25 rounded-xl p-4 flex items-start justify-between gap-3 text-[12px] text-[#ededed]">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#e5a93c] shrink-0 mt-0.5" strokeWidth={1.5} />
            <div>
              <strong className="font-medium text-[#e5a93c] block mb-0.5">Cloud Firestore Security Notice</strong>
              <span className="text-[#a1a1a6]">
                Your Firestore security rules need to be updated in Firebase Console to allow reading Personal Cloud collections. Copy the rules from{" "}
                <code className="bg-[#141415] border border-white/[0.08] px-1.5 py-0.5 rounded text-[#e5a93c] font-mono text-[11px]">
                  firestore.rules
                </code>{" "}
                into Firebase Console &gt; Firestore Database &gt; Rules.
              </span>
            </div>
          </div>
          <button
            onClick={() => setPermissionError(null)}
            className="text-[#85858b] hover:text-[#ededed] p-1 rounded-md hover:bg-[#232325] transition-colors"
            aria-label="Dismiss notice"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>
      )}

      {/* Top Navigation Tabs */}
      <div className="bg-[#19191b] p-1.5 rounded-xl border border-white/[0.08] flex items-center gap-1 overflow-x-auto scrollbar-none touch-pan-x">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          const IconComponent = tab.Icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`relative flex items-center gap-2 px-3.5 py-2 rounded-lg text-[12px] font-medium whitespace-nowrap transition-colors shrink-0 ${
                isActive ? "text-[#ededed]" : "text-[#85858b] hover:text-[#ededed]"
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="ps-tab-pill"
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute inset-0 bg-[#232325] border border-white/[0.08] rounded-lg"
                />
              )}
              <IconComponent
                className={`relative z-10 w-3.5 h-3.5 ${isActive ? "text-[#4f8df5]" : "text-[#85858b]"}`}
                strokeWidth={1.5}
              />
              <span className="relative z-10">{tab.label}</span>
              {typeof tab.badge === "number" && tab.badge > 0 && (
                <span
                  className={`relative z-10 text-[11px] px-1.5 py-0.5 rounded-md font-medium tabular-nums ${
                    isActive
                      ? "bg-[#4f8df5] text-white"
                      : "bg-[#141415] border border-white/[0.06] text-[#85858b]"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content Display */}
      {loading ? (
        <div className="bg-[#19191b] p-16 rounded-xl border border-white/[0.08] text-center">
          <div className="w-7 h-7 border-2 border-white/[0.1] border-t-[#4f8df5] rounded-full animate-spin mx-auto mb-3" />
          <p className="text-[#85858b] text-[12px]">Syncing Personal Cloud collections from Firestore...</p>
        </div>
      ) : (
        <div>
          {activeTab === "overview" && (
            <OverviewTab
              stats={overviewStats}
              recentPayments={payments.slice(0, 5)}
              recentLeads={leads.slice(0, 5)}
              onNavigateTab={(tab) => setActiveTab(tab as PSTabType)}
            />
          )}

          {activeTab === "leads" && <LeadsTab leads={leads} />}

          {activeTab === "pricing" && <PricingTab />}

          {activeTab === "customlinks" && <CustomLinksTab links={customLinks} />}

          {activeTab === "payments" && <PaymentsTab payments={payments} />}

          {activeTab === "licensing" && <LicensingTab licenses={licenses} />}

          {activeTab === "updates" && <SoftwareUpdatesTab />}
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useState } from "react";
import { firestore as db } from "@/utils/firebase";
import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  query,
  where,
  getDocs,
  serverTimestamp,
} from "firebase/firestore";
import { motion, AnimatePresence } from "framer-motion";
import { useAdminDialog } from "../AdminDialogContext";
import {
  Search,
  Download,
  Clock,
  KeyRound,
  Shield,
  Check,
  Copy,
  Laptop,
  ArrowUpRight,
  Pencil,
  Ban,
  Trash2,
  X,
  Plus,
  Sparkles,
  RotateCw,
  Gift,
  Monitor,
  Zap,
  FileText,
} from "lucide-react";

export interface DeviceInfo {
  machineGuid: string;
  machineName?: string;
  osVersion?: string;
  activatedAt?: any;
}

export interface LicenseRecord {
  id: string;
  key: string;
  customerName: string;
  customerEmail: string;
  plan: "trial" | "starter" | "pro" | "family" | "enterprise" | string;
  status: "active" | "inactive" | "suspended" | "expired" | "unclaimed";
  claimStatus?: "unclaimed" | "claimed";
  isGift?: boolean;
  isTrial?: boolean;
  claimed?: boolean;
  giftNote?: string;
  issueDate?: any;
  createdAt?: any;
  trialStartDate?: any;
  trialEndDate?: any;
  expiryDate?: any;
  maxMachines: number;
  activatedMachines: number;
  devices?: DeviceInfo[];
  notes?: string;
  lastActiveAt?: any;
}

interface LicensingTabProps {
  licenses: LicenseRecord[];
  onRefresh?: () => void;
}

export default function LicensingTab({ licenses, onRefresh }: LicensingTabProps) {
  const { confirmDialog, alertDialog } = useAdminDialog();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [planFilter, setPlanFilter] = useState("all");
  const [pageSize, setPageSize] = useState<number>(25);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Modals
  const [showGenModal, setShowGenModal] = useState(false);
  const [showBulkExtendModal, setShowBulkExtendModal] = useState(false);
  const [viewingDevices, setViewingDevices] = useState<LicenseRecord | null>(null);
  const [editingLicense, setEditingLicense] = useState<LicenseRecord | null>(null);
  const [renewingLicense, setRenewingLicense] = useState<LicenseRecord | null>(null);
  const [generating, setGenerating] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [bulkExtending, setBulkExtending] = useState(false);

  // Bulk Extend Form
  const [bulkDays, setBulkDays] = useState(30);
  const [bulkScope, setBulkScope] = useState<"all_trials" | "active_only" | "expired_only">("all_trials");

  // Generator form
  const [genName, setGenName] = useState("");
  const [genEmail, setGenEmail] = useState("");
  const [genPlan, setGenPlan] = useState<string>("pro");
  const [genMaxMachines, setGenMaxMachines] = useState(3);
  const [genExpiry, setGenExpiry] = useState("lifetime");
  const [genTrialDays, setGenTrialDays] = useState(30);
  const [genCustomDate, setGenCustomDate] = useState("");
  const [genIsGift, setGenIsGift] = useState(false);
  const [genNote, setGenNote] = useState("");

  // Edit / Upgrade Modal state
  const [editPlan, setEditPlan] = useState<string>("pro");
  const [editStatus, setEditStatus] = useState<string>("active");
  const [editMaxMachines, setEditMaxMachines] = useState(3);
  const [editExpiry, setEditExpiry] = useState("lifetime");
  const [editCustomDate, setEditCustomDate] = useState("");
  const [editNote, setEditNote] = useState("");

  // Helpers
  const parseDate = (val: any): Date | null => {
    if (!val) return null;
    if (val instanceof Date) return val;
    if (val.toDate) return val.toDate();
    if (val.seconds) return new Date(val.seconds * 1000);
    try {
      const d = new Date(val);
      return isNaN(d.getTime()) ? null : d;
    } catch {
      return null;
    }
  };

  const formatDate = (val: any) => {
    if (!val) return "—";
    if (val === "lifetime" || val === "Lifetime") return "Lifetime (No Expiry)";
    const d = parseDate(val);
    if (!d) return String(val);
    return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
  };

  const getMemberDuration = (lic: LicenseRecord) => {
    const rawDate = lic.createdAt || lic.issueDate || lic.trialStartDate;
    const start = parseDate(rawDate);
    if (!start) return "Member";
    const diffMs = Date.now() - start.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays <= 0) return "Joined today";
    if (diffDays === 1) return "Joined 1 day ago";
    if (diffDays < 30) return `Member for ${diffDays} days`;
    const months = Math.floor(diffDays / 30);
    if (months === 1) return "Member for 1 month";
    if (months < 12) return `Member for ${months} months`;
    const years = (diffDays / 365).toFixed(1);
    return `Member for ${years} years`;
  };

  const getExpiryDetails = (lic: LicenseRecord) => {
    const isTrial = Boolean(lic.isTrial || lic.plan?.toLowerCase() === "trial");
    const rawExpiry = lic.trialEndDate || lic.expiryDate;

    if (!rawExpiry || rawExpiry === "lifetime" || rawExpiry === "Lifetime") {
      return {
        isTrial: false,
        isLifetime: true,
        isExpired: false,
        daysLeft: 9999,
        badgeText: "Lifetime Access",
        colorClass: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
      };
    }

    const expDate = parseDate(rawExpiry);
    if (!expDate) {
      return {
        isTrial,
        isLifetime: false,
        isExpired: false,
        daysLeft: 0,
        badgeText: String(rawExpiry),
        colorClass: "bg-slate-500/10 text-slate-400 border-slate-500/20",
      };
    }

    const diffMs = expDate.getTime() - Date.now();
    const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

    if (daysLeft < 0) {
      return {
        isTrial,
        isLifetime: false,
        isExpired: true,
        daysLeft,
        badgeText: isTrial ? `Trial Expired (${Math.abs(daysLeft)}d ago)` : `Expired (${Math.abs(daysLeft)}d ago)`,
        colorClass: "bg-rose-500/10 text-rose-400 border-rose-500/30",
      };
    }

    if (daysLeft === 0) {
      return {
        isTrial,
        isLifetime: false,
        isExpired: false,
        daysLeft: 0,
        badgeText: isTrial ? "Trial Ends Today" : "Expires Today",
        colorClass: "bg-amber-500/10 text-amber-400 border-amber-500/30",
      };
    }

    if (isTrial) {
      return {
        isTrial: true,
        isLifetime: false,
        isExpired: false,
        daysLeft,
        badgeText: `Free Trial (${daysLeft}d left)`,
        colorClass: daysLeft <= 3 ? "bg-amber-500/20 text-amber-300 border-amber-500/40" : "bg-cyan-500/10 text-cyan-300 border-cyan-500/30",
      };
    }

    return {
      isTrial: false,
      isLifetime: false,
      isExpired: false,
      daysLeft,
      badgeText: daysLeft <= 7 ? `Expires in ${daysLeft} days` : `${daysLeft} days remaining`,
      colorClass: daysLeft <= 7 ? "bg-amber-500/10 text-amber-400 border-amber-500/30" : "bg-blue-500/10 text-blue-400 border-blue-500/20",
    };
  };

  const copyKey = (key: string) => {
    navigator.clipboard.writeText(key);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const generateKeyString = (plan = "pro") => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const segment = (len = 4) => {
      let s = "";
      for (let i = 0; i < len; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
      return s;
    };
    const prefix = plan === "trial" ? "TRIAL" : "PCLOUD";
    return `${prefix}-${segment(4)}-${segment(4)}-${segment(4)}-${segment(4)}`;
  };

  // Filter licenses
  const filteredLicenses = licenses.filter((l) => {
    const exp = getExpiryDetails(l);
    const planName = (l.plan || "starter").toLowerCase();

    // Plan Filter
    if (planFilter === "trial") {
      if (!l.isTrial && planName !== "trial") return false;
    } else if (planFilter === "pro") {
      if (planName !== "pro") return false;
    } else if (planFilter === "starter") {
      if (planName !== "starter" && planName !== "basic") return false;
    } else if (planFilter === "family") {
      if (planName !== "family") return false;
    }

    // Status Filter
    if (statusFilter === "active" && l.status !== "active") return false;
    if (statusFilter === "suspended" && l.status !== "suspended") return false;
    if (statusFilter === "trial_active") {
      if (!exp.isTrial || exp.isExpired) return false;
    }
    if (statusFilter === "expiring_soon") {
      if (exp.isLifetime || exp.isExpired || exp.daysLeft > 7) return false;
    }
    if (statusFilter === "expired") {
      if (!exp.isExpired && l.status !== "expired") return false;
    }
    if (statusFilter === "unclaimed" && l.claimStatus !== "unclaimed") return false;

    // Search
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchKey = l.key?.toLowerCase().includes(q);
      const matchName = l.customerName?.toLowerCase().includes(q);
      const matchEmail = l.customerEmail?.toLowerCase().includes(q);
      const matchDevice = l.devices?.some((d: any) => 
        d.machineGuid?.toLowerCase().includes(q) || 
        d.machineId?.toLowerCase().includes(q) || 
        d.id?.toLowerCase().includes(q) || 
        d.machineName?.toLowerCase().includes(q) ||
        d.name?.toLowerCase().includes(q)
      );
      if (!matchKey && !matchName && !matchEmail && !matchDevice) return false;
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredLicenses.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginatedLicenses = filteredLicenses.slice(startIndex, startIndex + pageSize);

  const getVisiblePages = () => {
    if (totalPages <= 5) return Array.from({ length: totalPages }, (_, i) => i + 1);
    const pages: (number | string)[] = [1];
    if (safePage > 3) pages.push("...");
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    if (safePage < totalPages - 2) pages.push("...");
    pages.push(totalPages);
    return pages;
  };

  // KPIs
  const totalCount = licenses.length;
  const proCount = licenses.filter((l) => (l.plan || "").toLowerCase() === "pro" || (l.plan || "").toLowerCase() === "family").length;
  const trialCount = licenses.filter((l) => l.isTrial || (l.plan || "").toLowerCase() === "trial").length;
  const expiringSoonCount = licenses.filter((l) => {
    const exp = getExpiryDetails(l);
    return !exp.isLifetime && !exp.isExpired && exp.daysLeft <= 7;
  }).length;
  const suspendedCount = licenses.filter((l) => l.status === "suspended").length;

  // Manual generation
  const handleGenerateLicense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!genName.trim() || !genEmail.trim()) {
      await alertDialog({ title: "Missing fields", message: "Name and email are required.", variant: "warning" });
      return;
    }
    setGenerating(true);
    try {
      const isTrial = genPlan === "trial";
      const keyStr = generateKeyString(genPlan);
      const isGift = Boolean(genIsGift);

      let computedExpiry = "Lifetime";
      if (isTrial) {
        const endDate = new Date(Date.now() + genTrialDays * 24 * 60 * 60 * 1000).toISOString();
        computedExpiry = endDate;
      } else if (genExpiry === "custom" && genCustomDate) {
        computedExpiry = new Date(genCustomDate).toISOString();
      }

      const payload: LicenseRecord = {
        id: keyStr,
        key: keyStr,
        customerName: genName.trim(),
        customerEmail: genEmail.trim().toLowerCase(),
        plan: genPlan,
        status: isGift ? "unclaimed" : "active",
        claimStatus: isGift ? "unclaimed" : "claimed",
        isGift: isGift,
        isTrial: isTrial,
        claimed: !isGift,
        giftNote: genNote.trim() || (isTrial ? `${genTrialDays}-Day Free Trial Grant` : isGift ? "Complimentary Free Gift Grant" : "Direct Admin Generation"),
        maxMachines: Number(genMaxMachines),
        activatedMachines: 0,
        devices: [],
        issueDate: serverTimestamp(),
        createdAt: new Date().toISOString(),
        trialStartDate: isTrial ? new Date().toISOString() : null,
        trialEndDate: isTrial ? computedExpiry : null,
        expiryDate: computedExpiry,
      };

      await setDoc(doc(db, "licenses", keyStr), payload);
      setShowGenModal(false);
      setGenName("");
      setGenEmail("");
      setGenNote("");
      if (onRefresh) onRefresh();

      if (isTrial) {
        await alertDialog({
          title: "Free trial license generated",
          message: `Customer: ${genName.trim()}\nEmail: ${genEmail.trim().toLowerCase()}\nDuration: ${genTrialDays} days\nKey: ${keyStr}`,
          variant: "success",
        });
      } else if (isGift) {
        await alertDialog({
          title: "Free gift license created",
          message: `Customer: ${genName.trim()}\nEmail: ${genEmail.trim().toLowerCase()}\nPlan: ${genPlan.toUpperCase()}\nKey: ${keyStr}`,
          variant: "success",
        });
      } else {
        await alertDialog({
          title: "License generated",
          message: `License key: ${keyStr}`,
          variant: "success",
        });
      }
    } catch (err: any) {
      await alertDialog({ title: "Generation failed", message: "Error generating license: " + err.message, variant: "error" });
    } finally {
      setGenerating(false);
    }
  };

  // Instant 1-Click Promote to Pro
  const handleQuickPromoteToPro = async (license: LicenseRecord) => {
    const ok = await confirmDialog({
      title: "Upgrade to Lifetime Pro",
      message: `Upgrade ${license.customerEmail} to Lifetime Pro? This removes trial restrictions, sets 3 PC machine slots, and grants permanent Pro access.`,
      confirmLabel: "Upgrade to Pro",
    });
    if (!ok) return;

    try {
      await updateDoc(doc(db, "licenses", license.id), {
        plan: "pro",
        isTrial: false,
        maxMachines: Math.max(license.maxMachines || 1, 3),
        status: "active",
        expiryDate: "Lifetime",
        trialEndDate: null,
        promotedAt: new Date().toISOString(),
        notes: (license.notes ? license.notes + " | " : "") + "Promoted to Lifetime Pro by Admin",
      });

      if (onRefresh) onRefresh();
      await alertDialog({
        title: "Upgraded to Lifetime Pro",
        message: `Successfully upgraded ${license.customerName || license.customerEmail} to Lifetime Pro.`,
        variant: "success",
      });
    } catch (err: any) {
      await alertDialog({ title: "Upgrade failed", message: "Error upgrading to Pro: " + err.message, variant: "error" });
    }
  };

  // Extend / Renew Expiry
  const handleExtendExpiry = async (license: LicenseRecord, daysToAdd: number | "lifetime") => {
    try {
      let newExpiry = "Lifetime";
      if (daysToAdd !== "lifetime") {
        const currentExp = parseDate(license.expiryDate || license.trialEndDate);
        const baseTime = (currentExp && currentExp.getTime() > Date.now()) ? currentExp.getTime() : Date.now();
        newExpiry = new Date(baseTime + daysToAdd * 24 * 60 * 60 * 1000).toISOString();
      }

      const updates: any = {
        expiryDate: newExpiry,
        status: "active",
      };

      if (license.isTrial || license.plan === "trial") {
        updates.trialEndDate = newExpiry;
      }

      await updateDoc(doc(db, "licenses", license.id), updates);
      if (onRefresh) onRefresh();
      setRenewingLicense(null);
      await alertDialog({
        title: "License expiry updated",
        message: `Updated for ${license.customerEmail}.\nNew expiry: ${formatDate(newExpiry)}`,
        variant: "success",
      });
    } catch (err: any) {
      await alertDialog({ title: "Extension failed", message: "Error extending license: " + err.message, variant: "error" });
    }
  };

  // Open Edit Modal
  const openEditModal = (lic: LicenseRecord) => {
    setEditingLicense(lic);
    setEditPlan(lic.plan || "pro");
    setEditStatus(lic.status || "active");
    setEditMaxMachines(lic.maxMachines || 3);
    setEditNote(lic.notes || "");

    const exp = lic.expiryDate || lic.trialEndDate;
    if (!exp || exp === "lifetime" || exp === "Lifetime") {
      setEditExpiry("lifetime");
      setEditCustomDate("");
    } else {
      setEditExpiry("custom");
      const d = parseDate(exp);
      setEditCustomDate(d ? d.toISOString().slice(0, 10) : "");
    }
  };

  // Save Edit Modal
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLicense) return;

    setUpdating(true);
    try {
      const isTrial = editPlan === "trial";
      let newExpiry = "Lifetime";
      if (editExpiry === "custom" && editCustomDate) {
        newExpiry = new Date(editCustomDate).toISOString();
      }

      const updates: any = {
        plan: editPlan,
        status: editStatus,
        maxMachines: Number(editMaxMachines),
        isTrial: isTrial,
        expiryDate: newExpiry,
        notes: editNote.trim(),
      };

      if (isTrial) {
        updates.trialEndDate = newExpiry;
      } else {
        updates.trialEndDate = null;
      }

      await updateDoc(doc(db, "licenses", editingLicense.id), updates);
      setEditingLicense(null);
      if (onRefresh) onRefresh();
      await alertDialog({ title: "License updated", message: "License updated successfully.", variant: "success" });
    } catch (err: any) {
      await alertDialog({ title: "Update failed", message: "Error updating license: " + err.message, variant: "error" });
    } finally {
      setUpdating(false);
    }
  };

  // Update status
  const handleStatusChange = async (license: LicenseRecord, newStatus: "active" | "suspended" | "inactive" | "expired") => {
    try {
      await updateDoc(doc(db, "licenses", license.id), { status: newStatus });
      if (onRefresh) onRefresh();
    } catch (err: any) {
      await alertDialog({ title: "Status update failed", message: "Error updating status: " + err.message, variant: "error" });
    }
  };

  // Unbind / Reset all devices
  const handleResetDevices = async (license: LicenseRecord) => {
    const ok = await confirmDialog({
      title: "Unbind all devices",
      message: `Unbind and clear all registered hardware devices for ${license.customerEmail}? This lets the customer bind a new PC.`,
      confirmLabel: "Unbind devices",
      variant: "warning",
    });
    if (!ok) return;

    try {
      await updateDoc(doc(db, "licenses", license.id), {
        devices: [],
        boundMachines: [],
        activatedMachines: 0,
        machineId: null,
        machineName: null,
      });
      if (viewingDevices?.id === license.id) {
        setViewingDevices({ ...license, devices: [], activatedMachines: 0 });
      }
      if (onRefresh) onRefresh();
      await alertDialog({ title: "Devices reset", message: "All device slots reset successfully.", variant: "success" });
    } catch (err: any) {
      await alertDialog({ title: "Reset failed", message: "Error resetting devices: " + err.message, variant: "error" });
    }
  };

  // Delete license completely from database and user profile
  const handleDeleteLicense = async (license: LicenseRecord) => {
    const ok = await confirmDialog({
      title: "Delete license permanently",
      message: `Permanently delete license ${license.key} for ${license.customerEmail || "customer"}? This will revoke access, remove it from their dashboard, and reset their trial state.`,
      confirmLabel: "Delete license",
      variant: "danger",
    });
    if (!ok) return;
    try {
      // 1. Call server-side cleanup endpoint
      try {
        const { auth } = await import("@/utils/firebase");
        const token = await auth.currentUser?.getIdToken().catch(() => null);
        await fetch("/api/license/delete", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            licenseId: license.id,
            licenseKey: license.key,
            customerEmail: license.customerEmail,
          }),
        });
      } catch (e) {
        console.warn("API delete route error, falling back to direct client deletion:", e);
      }

      // 2. Direct client-side Firestore fallback & instant cleanup
      if (license.id) {
        await deleteDoc(doc(db, "licenses", license.id)).catch(() => {});
      }

      const cleanKey = (license.key || "").trim().toUpperCase();
      const cleanEmail = (license.customerEmail || "").trim().toLowerCase();

      if (cleanKey) {
        const qKey = query(collection(db, "licenses"), where("key", "==", cleanKey));
        const snap = await getDocs(qKey);
        for (const d of snap.docs) {
          await deleteDoc(d.ref).catch(() => {});
        }
      }

      if (cleanEmail) {
        // Delete all license docs for this email
        const qEmail = query(collection(db, "licenses"), where("customerEmail", "==", cleanEmail));
        const snap = await getDocs(qEmail);
        for (const d of snap.docs) {
          await deleteDoc(d.ref).catch(() => {});
        }

        // Wipe personalCloud & trialClaimed from users collection
        const qUsers = query(collection(db, "users"), where("email", "==", cleanEmail));
        const snapUsers = await getDocs(qUsers);
        for (const u of snapUsers.docs) {
          await updateDoc(u.ref, {
            personalCloud: deleteField(),
            trialClaimed: deleteField(),
            trialStartDate: deleteField(),
            trialEndDate: deleteField(),
            licenseKey: deleteField(),
          }).catch(() => {});
        }
      }

      if (onRefresh) onRefresh();
      await alertDialog({
        title: "License deleted",
        message: `License ${license.key} was deleted and the user record was cleared.`,
        variant: "success",
      });
    } catch (err: any) {
      await alertDialog({ title: "Delete failed", message: "Error deleting license: " + err.message, variant: "error" });
    }
  };

  // Export CSV
  const exportCSV = () => {
    if (filteredLicenses.length === 0) {
      void alertDialog({ title: "Nothing to export", message: "No licenses match the current filters.", variant: "info" });
      return;
    }
    const headers = [
      "License Key",
      "Customer Name",
      "Email",
      "Plan",
      "Status",
      "Member Duration",
      "Slots Used",
      "Max Slots",
      "Issue Date",
      "Expiry Date",
      "Devices Bound",
    ];
    const rows = filteredLicenses.map((l) => [
      `"${l.key}"`,
      `"${l.customerName}"`,
      `"${l.customerEmail}"`,
      `"${l.plan}"`,
      `"${l.status}"`,
      `"${getMemberDuration(l)}"`,
      l.devices?.length || l.activatedMachines || 0,
      l.maxMachines || 1,
      `"${formatDate(l.issueDate || l.createdAt)}"`,
      `"${formatDate(l.expiryDate || l.trialEndDate)}"`,
      `"${(l.devices || []).map((d) => d.machineGuid || d.machineName).join("; ")}"`,
    ]);
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `personal_cloud_licenses_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Bulk Extend All Trials Handler
  const trialLicenses = licenses.filter((l) => l.isTrial || l.plan?.toLowerCase() === "trial");
  const activeTrialCount = trialLicenses.filter((l) => {
    const exp = getExpiryDetails(l);
    return !exp.isExpired;
  }).length;
  const expiredTrialCount = trialLicenses.length - activeTrialCount;

  const handleBulkExtendTrials = async () => {
    if (trialLicenses.length === 0) {
      await alertDialog({ title: "No trials found", message: "No trial licenses found in the database to extend.", variant: "info" });
      return;
    }

    const scopeText = bulkScope === "active_only" ? "Active Trials only" : bulkScope === "expired_only" ? "Expired Trials only" : "ALL Free Trials (Active & Expired)";
    const ok = await confirmDialog({
      title: "Bulk extend free trials",
      message: `Extend ${scopeText} by +${bulkDays} days across the database?`,
      confirmLabel: `Extend +${bulkDays}d`,
      variant: "warning",
    });
    if (!ok) return;

    setBulkExtending(true);
    try {
      const now = Date.now();
      const msToAdd = bulkDays * 24 * 60 * 60 * 1000;
      let count = 0;

      for (const lic of trialLicenses) {
        let currentEnd = 0;
        if (lic.trialEndDate) {
          if (lic.trialEndDate.toDate) currentEnd = lic.trialEndDate.toDate().getTime();
          else if (lic.trialEndDate.seconds) currentEnd = lic.trialEndDate.seconds * 1000;
          else currentEnd = new Date(lic.trialEndDate).getTime();
        }

        const isCurrentlyExpired = Boolean(!currentEnd || isNaN(currentEnd) || currentEnd < now);

        if (bulkScope === "active_only" && isCurrentlyExpired) continue;
        if (bulkScope === "expired_only" && !isCurrentlyExpired) continue;

        const baseTime = (!isCurrentlyExpired && currentEnd > now) ? currentEnd : now;
        const newTrialEnd = new Date(baseTime + msToAdd).toISOString();

        // 1. Update license document in licenses collection
        await updateDoc(doc(db, "licenses", lic.id), {
          trialEndDate: newTrialEnd,
          isTrial: true,
          plan: "trial",
          status: "active",
          updatedAt: new Date().toISOString(),
        }).catch((e) => console.warn("License update note:", lic.id, e));

        // 2. Update user profile in users collection
        const email = (lic.customerEmail || "").trim().toLowerCase();
        if (email) {
          try {
            const qUsers = query(collection(db, "users"), where("email", "==", email));
            const snapUsers = await getDocs(qUsers);
            for (const u of snapUsers.docs) {
              const uData = u.data();
              await updateDoc(u.ref, {
                trialClaimed: true,
                trialEndDate: newTrialEnd,
                personalCloud: {
                  ...(uData.personalCloud || {}),
                  trialEndDate: newTrialEnd,
                  isTrial: true,
                  plan: "trial",
                  status: "active",
                  activated: true,
                },
              });
            }
          } catch (userErr) {
            console.warn("User profile update note:", email, userErr);
          }
        }

        count++;
      }

      await alertDialog({
        title: "Trials extended",
        message: `Extended ${count} trial user(s) by +${bulkDays} days.`,
        variant: "success",
      });
      setShowBulkExtendModal(false);
      if (onRefresh) onRefresh();
    } catch (err: any) {
      await alertDialog({ title: "Bulk extend failed", message: "Error extending trials: " + err.message, variant: "error" });
    } finally {
      setBulkExtending(false);
    }
  };

  return (
    <div className="space-y-6 text-[#ededed]">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4">
          <span className="text-[12px] font-medium text-[#85858b] block mb-1">Total licenses</span>
          <div className="text-[22px] font-medium text-[#ededed] tabular-nums">{totalCount}</div>
          <span className="text-[11px] text-[#85858b] mt-1 block">Registered users</span>
        </div>

        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4">
          <span className="text-[12px] font-medium text-[#85858b] block mb-1">Pro members</span>
          <div className="text-[22px] font-medium text-[#4f8df5] tabular-nums">{proCount}</div>
          <span className="text-[11px] text-[#85858b] mt-1 block">Pro &amp; Family tiers</span>
        </div>

        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4">
          <span className="text-[12px] font-medium text-[#85858b] block mb-1">Free trials</span>
          <div className="text-[22px] font-medium text-[#e5a93c] tabular-nums">{trialCount}</div>
          <span className="text-[11px] text-[#85858b] mt-1 block">Active &amp; trial users</span>
        </div>

        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4">
          <span className="text-[12px] font-medium text-[#85858b] block mb-1">Expiring (&lt;7d)</span>
          <div className="text-[22px] font-medium text-[#e5484d] tabular-nums">{expiringSoonCount}</div>
          <span className="text-[11px] text-[#85858b] mt-1 block">Needs renewal</span>
        </div>

        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4">
          <span className="text-[12px] font-medium text-[#85858b] block mb-1">Suspended</span>
          <div className="text-[22px] font-medium text-[#a1a1a6] tabular-nums">{suspendedCount}</div>
          <span className="text-[11px] text-[#85858b] mt-1 block">Blocked / revoked</span>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-[#19191b] p-4 rounded-xl border border-white/[0.08]">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          {/* Search */}
          <div className="relative min-w-[240px] flex-1 max-w-md">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#85858b] pointer-events-none" strokeWidth={1.5} />
            <input
              type="text"
              placeholder="Search key, customer email, name, or machine GUID..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full !bg-[#141415] text-[#ededed] !pl-8 !pr-3 !py-2 !rounded-lg text-[12px] !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50 placeholder:text-[#85858b]"
            />
          </div>

          {/* Plan Filter */}
          <select
            value={planFilter}
            onChange={(e) => {
              setPlanFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="!bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg text-[12px] !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50 cursor-pointer"
          >
            <option value="all">All plans</option>
            <option value="trial">Free trials only</option>
            <option value="pro">Pro (3 PCs)</option>
            <option value="starter">Starter / Basic (1 PC)</option>
            <option value="family">Family (5 PCs)</option>
          </select>

          {/* Status & Expiry Filter */}
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="!bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg text-[12px] !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50 cursor-pointer"
          >
            <option value="all">All statuses</option>
            <option value="active">Active only</option>
            <option value="trial_active">Active free trials</option>
            <option value="expiring_soon">Expiring soon (&lt; 7 days)</option>
            <option value="expired">Expired / ended</option>
            <option value="suspended">Suspended</option>
            <option value="unclaimed">Unclaimed gifts</option>
          </select>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 bg-[#141415] border border-white/[0.08] rounded-lg p-1 text-xs">
            <span className="text-[#85858b] px-2">Show</span>
            {[25, 50, 100].map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => {
                  setPageSize(size);
                  setCurrentPage(1);
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-medium tabular-nums transition-colors ${
                  pageSize === size
                    ? "bg-[#232325] text-[#ededed] border border-white/[0.12]"
                    : "text-[#85858b] hover:text-[#ededed] border border-transparent"
                }`}
              >
                {size}
              </button>
            ))}
          </div>
          <button
            onClick={exportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#141415] hover:bg-[#232325] text-[#ededed] text-[12px] border border-white/[0.08] transition-colors font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.5} />
            <span>Export CSV</span>
          </button>
          <button
            onClick={() => setShowBulkExtendModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#e5a93c]/10 hover:bg-[#e5a93c]/20 text-[#e5a93c] border border-[#e5a93c]/25 text-[12px] font-medium transition-colors whitespace-nowrap cursor-pointer"
            title="Bulk extend trial days for all users"
          >
            <Clock className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Bulk extend trials</span>
          </button>
          <button
            onClick={() => setShowGenModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#4f8df5] hover:bg-[#3d7ce4] text-white font-medium text-[12px] transition-colors whitespace-nowrap cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Generate key / trial</span>
          </button>
        </div>
      </div>

      {/* License Inventory Table */}
      <div className="bg-[#19191b] rounded-xl border border-white/[0.08] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12px] border-collapse">
            <thead>
              <tr className="border-b border-white/[0.06] bg-[#141415] text-[#85858b] font-medium">
                <th className="py-3 px-4">License key</th>
                <th className="py-3 px-4">Customer &amp; duration</th>
                <th className="py-3 px-4">Plan &amp; device slots</th>
                <th className="py-3 px-4">Expiry / renewal status</th>
                <th className="py-3 px-4">Access status</th>
                <th className="py-3 px-4 text-right">Actions &amp; upgrade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {paginatedLicenses.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#85858b]">
                    <Shield className="w-6 h-6 mx-auto mb-2.5 text-[#85858b]" strokeWidth={1.5} />
                    <span>No licenses found matching your filter criteria.</span>
                  </td>
                </tr>
              ) : (
                paginatedLicenses.map((lic) => {
                  const used = lic.devices?.length || lic.activatedMachines || 0;
                  const max = lic.maxMachines || 1;
                  const isFull = used >= max;
                  const exp = getExpiryDetails(lic);
                  const memberDuration = getMemberDuration(lic);
                  const isTrial = Boolean(lic.isTrial || lic.plan?.toLowerCase() === "trial");
                  const isStarter = lic.plan?.toLowerCase() === "starter" || lic.plan?.toLowerCase() === "basic";

                  return (
                    <tr key={lic.id} className="hover:bg-[#232325]/50 transition-colors">
                      {/* Key */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-medium text-[#ededed] bg-[#141415] px-2.5 py-1 rounded-md border border-white/[0.08] text-[11px]">
                            {lic.key}
                          </span>
                          <button
                            onClick={() => copyKey(lic.key)}
                            title="Copy license key"
                            className={`p-1.5 rounded-md border transition-colors ${
                              copiedKey === lic.key
                                ? "bg-[#4cc38a]/15 border-[#4cc38a]/25 text-[#4cc38a]"
                                : "border-transparent text-[#85858b] hover:text-[#ededed] hover:bg-[#232325]"
                            }`}
                          >
                            {copiedKey === lic.key ? (
                              <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                            ) : (
                              <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                            )}
                          </button>
                        </div>
                        {lic.giftNote && (
                          <div
                            className="text-[11px] text-[#85858b] mt-1 max-w-[200px] truncate flex items-center gap-1"
                            title={lic.giftNote}
                          >
                            <FileText className="w-3 h-3 shrink-0" strokeWidth={1.5} />
                            <span className="truncate">{lic.giftNote}</span>
                          </div>
                        )}
                      </td>

                      {/* Customer & Duration */}
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#ededed]">{lic.customerName || "Customer"}</div>
                        <div className="text-[11px] text-[#4f8df5]">{lic.customerEmail}</div>
                        <div className="text-[11px] text-[#85858b] mt-0.5 flex items-center gap-1 tabular-nums">
                          <Clock className="w-3 h-3 shrink-0" strokeWidth={1.5} />
                          <span>{memberDuration}</span>
                        </div>
                      </td>

                      {/* Plan & Machine Slots */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2 mb-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-medium border capitalize ${
                              isTrial
                                ? "bg-[#e5a93c]/10 text-[#e5a93c] border-[#e5a93c]/25"
                                : lic.plan?.toLowerCase() === "pro"
                                ? "bg-[#4f8df5]/10 text-[#4f8df5] border-[#4f8df5]/25"
                                : lic.plan?.toLowerCase() === "family"
                                ? "bg-[#4cc38a]/10 text-[#4cc38a] border-[#4cc38a]/25"
                                : "bg-[#141415] text-[#ededed] border-white/[0.08]"
                            }`}
                          >
                            {isTrial ? "Free Trial" : lic.plan?.toLowerCase() === "pro" ? "Pro Edition" : lic.plan}
                          </span>
                          <button
                            onClick={() => setViewingDevices(lic)}
                            className="text-[11px] text-[#4f8df5] hover:underline inline-flex items-center gap-1 font-medium tabular-nums"
                          >
                            <Laptop className="w-3 h-3" strokeWidth={1.5} />
                            <span>
                              {used} / {max} PCs
                            </span>
                          </button>
                        </div>
                        {/* Progress Bar */}
                        <div className="w-24 bg-[#141415] border border-white/[0.06] h-1.5 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${isFull ? "bg-[#e5a93c]" : "bg-[#4f8df5]"}`}
                            style={{ width: `${Math.min(100, (used / max) * 100)}%` }}
                          />
                        </div>
                      </td>

                      {/* Expiry & Renewal */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 mb-1">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${exp.colorClass}`}>
                            {exp.badgeText}
                          </span>
                        </div>
                        <div className="text-[#85858b] text-[11px] tabular-nums">
                          Expiry: {formatDate(lic.expiryDate || lic.trialEndDate)}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4">
                        {lic.claimStatus === "unclaimed" ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#e5a93c]/10 text-[#e5a93c] border border-[#e5a93c]/25">
                            <Gift className="w-3 h-3" strokeWidth={1.5} />
                            <span>Unclaimed</span>
                          </span>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium capitalize border ${
                              lic.status === "active"
                                ? "bg-[#4cc38a]/10 text-[#4cc38a] border-[#4cc38a]/25"
                                : lic.status === "suspended"
                                ? "bg-[#e5484d]/10 text-[#e5484d] border-[#e5484d]/25"
                                : "bg-[#141415] text-[#85858b] border-white/[0.08]"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                lic.status === "active"
                                  ? "bg-[#4cc38a]"
                                  : lic.status === "suspended"
                                  ? "bg-[#e5484d]"
                                  : "bg-[#85858b]"
                              }`}
                            />
                            {lic.status}
                          </span>
                        )}
                      </td>

                      {/* Actions & Upgrade */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {/* Quick 1-Click Promote to Pro for Trial or Starter */}
                          {(isTrial || isStarter) && (
                            <button
                              onClick={() => handleQuickPromoteToPro(lic)}
                              title="Upgrade user to lifetime Pro"
                              className="px-2.5 py-1 rounded-md bg-[#e5a93c]/10 hover:bg-[#e5a93c]/20 text-[#e5a93c] border border-[#e5a93c]/25 text-[11px] font-medium transition-colors inline-flex items-center gap-1"
                            >
                              <ArrowUpRight className="w-3 h-3" strokeWidth={1.75} />
                              <span>Upgrade Pro</span>
                            </button>
                          )}

                          {/* Renew / Extend Button */}
                          <button
                            onClick={() => setRenewingLicense(lic)}
                            title="Extend / renew license duration"
                            className="p-1.5 rounded-md text-[#4cc38a] hover:bg-[#4cc38a]/10 transition-colors"
                          >
                            <Clock className="w-3.5 h-3.5" strokeWidth={1.5} />
                          </button>

                          {/* Edit Details */}
                          <button
                            onClick={() => openEditModal(lic)}
                            title="Edit plan, status & slots"
                            className="p-1.5 rounded-md text-[#4f8df5] hover:bg-[#4f8df5]/10 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" strokeWidth={1.5} />
                          </button>

                          {/* View Devices */}
                          <button
                            onClick={() => setViewingDevices(lic)}
                            title="View registered hardware / unbind"
                            className="p-1.5 rounded-md text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] transition-colors"
                          >
                            <Monitor className="w-3.5 h-3.5" strokeWidth={1.5} />
                          </button>

                          {/* Suspend / Activate */}
                          {lic.status === "active" ? (
                            <button
                              onClick={() => handleStatusChange(lic, "suspended")}
                              title="Suspend license access"
                              className="p-1.5 rounded-md text-[#85858b] hover:text-[#e5a93c] hover:bg-[#e5a93c]/10 transition-colors"
                            >
                              <Ban className="w-3.5 h-3.5" strokeWidth={1.5} />
                            </button>
                          ) : (
                            <button
                              onClick={() => handleStatusChange(lic, "active")}
                              title="Activate license"
                              className="p-1.5 rounded-md text-[#4cc38a] hover:bg-[#4cc38a]/10 transition-colors"
                            >
                              <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </button>
                          )}

                          {/* Delete */}
                          <button
                            onClick={() => handleDeleteLicense(lic)}
                            title="Delete license"
                            className="p-1.5 rounded-md text-[#85858b] hover:text-[#e5484d] hover:bg-[#e5484d]/10 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {filteredLicenses.length > 0 && (
          <div className="px-4 py-3 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#85858b]">
            <span className="tabular-nums">
              Showing {startIndex + 1}–{Math.min(startIndex + pageSize, filteredLicenses.length)} of {filteredLicenses.length} licenses
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage === 1}
                  className="px-2.5 py-1 rounded-md border border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#232325] disabled:opacity-40 disabled:pointer-events-none transition-colors"
                >
                  Prev
                </button>
                {getVisiblePages().map((page, idx) =>
                  page === "..." ? (
                    <span key={`ellipsis-${idx}`} className="px-1.5 text-[#85858b]">
                      …
                    </span>
                  ) : (
                    <button
                      key={page}
                      type="button"
                      onClick={() => setCurrentPage(page as number)}
                      className={`min-w-[28px] px-2 py-1 rounded-md tabular-nums transition-colors ${
                        safePage === page
                          ? "bg-[#232325] text-[#ededed] border border-white/[0.12] font-medium"
                          : "text-[#85858b] hover:text-[#ededed] hover:bg-[#232325]/60 border border-transparent"
                      }`}
                    >
                      {page}
                    </button>
                  )
                )}
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage === totalPages}
                  className="px-2.5 py-1 rounded-md border border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#232325] disabled:opacity-40 disabled:pointer-events-none transition-colors"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Renew / Extend Expiry Modal */}
      <AnimatePresence>
        {renewingLicense && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setRenewingLicense(null)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.99 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#19191b] border border-white/[0.1] rounded-2xl max-w-md w-full overflow-hidden shadow-2xl"
            >
              <div className="p-5 border-b border-white/[0.08] flex items-center justify-between">
                <div>
                  <h3 className="text-[15px] font-medium text-[#ededed] flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#4cc38a]" strokeWidth={1.5} />
                    Extend / Renew License Expiry
                  </h3>
                  <p className="text-[12px] text-[#85858b] mt-0.5">
                    User: <span className="font-medium text-[#ededed]">{renewingLicense.customerEmail}</span>
                  </p>
                </div>
                <button
                  onClick={() => setRenewingLicense(null)}
                  className="text-[#85858b] hover:text-[#ededed] p-1.5 rounded-lg hover:bg-[#232325] transition-colors"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>

              <div className="p-5 space-y-4 text-[12px]">
                <div className="bg-[#141415] p-3.5 rounded-xl border border-white/[0.06]">
                  <div className="text-[#85858b] text-[11px]">Current expiry</div>
                  <div className="text-[14px] font-medium text-[#ededed] mt-0.5 tabular-nums">
                    {formatDate(renewingLicense.expiryDate || renewingLicense.trialEndDate)}
                  </div>
                </div>

                <div>
                  <label className="block text-[#a1a1a6] font-medium mb-2">Quick renewal presets</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleExtendExpiry(renewingLicense, 7)}
                      className="p-2.5 rounded-lg bg-[#141415] border border-white/[0.08] hover:border-[#4cc38a]/40 text-[#ededed] hover:text-[#4cc38a] transition-colors text-left font-medium inline-flex items-center gap-2"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.75} />
                      <span>+7 days trial</span>
                    </button>
                    <button
                      onClick={() => handleExtendExpiry(renewingLicense, 30)}
                      className="p-2.5 rounded-lg bg-[#141415] border border-white/[0.08] hover:border-[#4cc38a]/40 text-[#ededed] hover:text-[#4cc38a] transition-colors text-left font-medium inline-flex items-center gap-2"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.75} />
                      <span>+30 days</span>
                    </button>
                    <button
                      onClick={() => handleExtendExpiry(renewingLicense, 90)}
                      className="p-2.5 rounded-lg bg-[#141415] border border-white/[0.08] hover:border-[#4cc38a]/40 text-[#ededed] hover:text-[#4cc38a] transition-colors text-left font-medium inline-flex items-center gap-2"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.75} />
                      <span>+90 days (3 mo)</span>
                    </button>
                    <button
                      onClick={() => handleExtendExpiry(renewingLicense, 365)}
                      className="p-2.5 rounded-lg bg-[#141415] border border-white/[0.08] hover:border-[#4cc38a]/40 text-[#ededed] hover:text-[#4cc38a] transition-colors text-left font-medium inline-flex items-center gap-2"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.75} />
                      <span>+1 year (365d)</span>
                    </button>
                  </div>
                </div>

                <div className="pt-1">
                  <button
                    onClick={() => handleExtendExpiry(renewingLicense, "lifetime")}
                    className="w-full py-2.5 rounded-lg bg-[#4cc38a]/10 hover:bg-[#4cc38a]/20 text-[#4cc38a] border border-[#4cc38a]/25 font-medium transition-colors inline-flex items-center justify-center gap-2"
                  >
                    <Sparkles className="w-4 h-4" strokeWidth={1.5} />
                    <span>Make expiry permanent (lifetime access)</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit Plan & Status Modal */}
      <AnimatePresence>
        {editingLicense && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setEditingLicense(null)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.99 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#19191b] border border-white/[0.1] rounded-2xl max-w-md w-full overflow-hidden shadow-2xl"
            >
              <div className="p-5 border-b border-white/[0.08] flex items-center justify-between">
                <div>
                  <h3 className="text-[15px] font-medium text-[#ededed] flex items-center gap-2">
                    <Pencil className="w-4 h-4 text-[#4f8df5]" strokeWidth={1.5} />
                    Edit License &amp; Plan Status
                  </h3>
                  <p className="text-[12px] text-[#85858b] mt-0.5">
                    Key: <span className="font-mono text-[#4f8df5] font-medium">{editingLicense.key}</span>
                  </p>
                </div>
                <button
                  onClick={() => setEditingLicense(null)}
                  className="text-[#85858b] hover:text-[#ededed] p-1.5 rounded-lg hover:bg-[#232325] transition-colors"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>

              <form onSubmit={handleSaveEdit} className="p-5 space-y-4 text-[12px]">
                <div>
                  <label className="block text-[#85858b] mb-1">Customer</label>
                  <div className="text-[#ededed] font-medium">
                    {editingLicense.customerName} ({editingLicense.customerEmail})
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[#a1a1a6] font-medium mb-1.5">Plan tier</label>
                    <select
                      value={editPlan}
                      onChange={(e) => {
                        const p = e.target.value;
                        setEditPlan(p);
                        if (p === "trial") setEditMaxMachines(1);
                        if (p === "starter") setEditMaxMachines(1);
                        if (p === "pro") setEditMaxMachines(3);
                        if (p === "family") setEditMaxMachines(5);
                      }}
                      className="w-full !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50 capitalize cursor-pointer"
                    >
                      <option value="trial">Free Trial</option>
                      <option value="starter">Starter (1 PC)</option>
                      <option value="pro">Pro (3 PCs)</option>
                      <option value="family">Family (5 PCs)</option>
                      <option value="enterprise">Enterprise (10 PCs)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[#a1a1a6] font-medium mb-1.5">Max machines</label>
                    <input
                      type="number"
                      min="1"
                      max="50"
                      value={editMaxMachines}
                      onChange={(e) => setEditMaxMachines(Number(e.target.value))}
                      className="w-full !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50 tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[#a1a1a6] font-medium mb-1.5">Account status</label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value)}
                      className="w-full !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50 capitalize cursor-pointer"
                    >
                      <option value="active">Active</option>
                      <option value="suspended">Suspended (blocked)</option>
                      <option value="expired">Expired</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[#a1a1a6] font-medium mb-1.5">Expiry type</label>
                    <select
                      value={editExpiry}
                      onChange={(e) => setEditExpiry(e.target.value)}
                      className="w-full !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50 cursor-pointer"
                    >
                      <option value="lifetime">Lifetime (no expiry)</option>
                      <option value="custom">Custom date</option>
                    </select>
                  </div>
                </div>

                {editExpiry === "custom" && (
                  <div>
                    <label className="block text-[#a1a1a6] font-medium mb-1.5">Custom expiration date</label>
                    <input
                      type="date"
                      required
                      value={editCustomDate}
                      onChange={(e) => setEditCustomDate(e.target.value)}
                      className="w-full !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[#a1a1a6] font-medium mb-1.5">Admin notes (optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. VIP client, custom license extension"
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    className="w-full !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50"
                  />
                </div>

                <div className="pt-3 border-t border-white/[0.08] flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingLicense(null)}
                    className="px-4 py-2 rounded-lg bg-[#141415] border border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#232325] transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={updating}
                    className="px-4 py-2 rounded-lg bg-[#4f8df5] hover:bg-[#3d7ce4] text-white font-medium transition-colors disabled:opacity-50"
                  >
                    {updating ? "Saving..." : "Save changes"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Connected Devices Drawer / Modal */}
      <AnimatePresence>
        {viewingDevices && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setViewingDevices(null)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.99 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#19191b] border border-white/[0.1] rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl"
            >
              <div className="p-5 border-b border-white/[0.08] flex items-center justify-between">
                <div>
                  <h3 className="text-[15px] font-medium text-[#ededed] flex items-center gap-2">
                    <Laptop className="w-4 h-4 text-[#4f8df5]" strokeWidth={1.5} />
                    Bound Hardware &amp; Device GUIDs
                  </h3>
                  <p className="text-[12px] text-[#85858b] mt-0.5">
                    Key: <span className="font-mono text-[#4f8df5] font-medium">{viewingDevices.key}</span>
                  </p>
                </div>
                <button
                  onClick={() => setViewingDevices(null)}
                  className="text-[#85858b] hover:text-[#ededed] p-1.5 rounded-lg hover:bg-[#232325] transition-colors"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <div className="flex items-center justify-between bg-[#141415] p-3 rounded-xl border border-white/[0.06] text-[12px]">
                  <div>
                    <span className="text-[#85858b]">Assigned to:</span>{" "}
                    <span className="font-medium text-[#ededed]">{viewingDevices.customerName}</span>
                  </div>
                  <div>
                    <span className="text-[#85858b]">Slot limit:</span>{" "}
                    <span className="font-medium text-[#4f8df5] tabular-nums">
                      {viewingDevices.devices?.length || 0} / {viewingDevices.maxMachines}
                    </span>
                  </div>
                </div>

                {/* Devices List */}
                <div className="space-y-2">
                  {!viewingDevices.devices || viewingDevices.devices.length === 0 ? (
                    <div className="p-6 text-center text-[#85858b] border border-dashed border-white/[0.1] rounded-xl text-[12px] bg-[#141415]">
                      <Monitor className="w-6 h-6 mx-auto mb-2 text-[#85858b]" strokeWidth={1.5} />
                      No machines bound yet. License is ready for activation on the customer's PC.
                    </div>
                  ) : (
                    viewingDevices.devices.map((d: any, idx) => (
                      <div
                        key={idx}
                        className="p-3 bg-[#141415] rounded-xl border border-white/[0.08] flex items-center justify-between text-[12px]"
                      >
                        <div>
                          <div className="font-medium text-[#ededed] flex items-center gap-2">
                            <Monitor className="w-3.5 h-3.5 text-[#4f8df5]" strokeWidth={1.5} />
                            <span>{d.machineName || d.name || `Machine #${idx + 1}`}</span>
                          </div>
                          <div className="font-mono text-[11px] text-[#4f8df5] mt-0.5 select-all">
                            ID: {d.machineId || d.machineGuid || d.id || "N/A"}
                          </div>
                          {d.activatedAt && (
                            <div className="text-[11px] text-[#85858b] mt-0.5 tabular-nums">
                              Activated: {new Date(d.activatedAt).toLocaleString()}
                            </div>
                          )}
                          {d.osVersion && (
                            <div className="text-[11px] text-[#85858b]">OS: {d.osVersion}</div>
                          )}
                        </div>
                        <span className="text-[11px] bg-[#4cc38a]/10 text-[#4cc38a] border border-[#4cc38a]/25 px-2 py-0.5 rounded-md font-medium shrink-0">
                          Active &amp; bound
                        </span>
                      </div>
                    ))
                  )}
                </div>

                {/* Unbind / Reset Button */}
                {viewingDevices.devices && viewingDevices.devices.length > 0 && (
                  <div className="pt-1">
                    <button
                      onClick={() => handleResetDevices(viewingDevices)}
                      className="w-full py-2.5 rounded-lg bg-[#e5484d]/10 hover:bg-[#e5484d]/20 text-[#e5484d] border border-[#e5484d]/25 text-[12px] font-medium transition-colors inline-flex items-center justify-center gap-2"
                    >
                      <RotateCw className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>Unbind all devices (reset machine slots)</span>
                    </button>
                    <p className="text-[11px] text-[#85858b] text-center mt-1.5">
                      Use this if the customer reinstalled Windows or changed hardware.
                    </p>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Manual License / Trial Generator Modal */}
      <AnimatePresence>
        {showGenModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setShowGenModal(false)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.99 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#19191b] border border-white/[0.1] rounded-2xl max-w-md w-full overflow-hidden shadow-2xl"
            >
              <div className="p-5 border-b border-white/[0.08] flex items-center justify-between">
                <div>
                  <h3 className="text-[15px] font-medium text-[#ededed] flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-[#4f8df5]" strokeWidth={1.5} />
                    Generate License Key or Trial
                  </h3>
                  <p className="text-[12px] text-[#85858b] mt-0.5">Issue an authorized key or trial for a customer</p>
                </div>
                <button
                  onClick={() => setShowGenModal(false)}
                  className="text-[#85858b] hover:text-[#ededed] p-1.5 rounded-lg hover:bg-[#232325] transition-colors"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>

              <form onSubmit={handleGenerateLicense} className="p-5 space-y-4 text-[12px]">
                <div>
                  <label className="block text-[#a1a1a6] font-medium mb-1.5">Customer full name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. John Doe"
                    value={genName}
                    onChange={(e) => setGenName(e.target.value)}
                    className="w-full !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50"
                  />
                </div>

                <div>
                  <label className="block text-[#a1a1a6] font-medium mb-1.5">Customer email address</label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. john@example.com"
                    value={genEmail}
                    onChange={(e) => setGenEmail(e.target.value)}
                    className="w-full !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[#a1a1a6] font-medium mb-1.5">Tier / plan</label>
                    <select
                      value={genPlan}
                      onChange={(e: any) => {
                        const p = e.target.value;
                        setGenPlan(p);
                        if (p === "trial") {
                          setGenMaxMachines(1);
                          setGenExpiry("trial");
                        } else if (p === "starter") {
                          setGenMaxMachines(1);
                        } else if (p === "pro") {
                          setGenMaxMachines(3);
                        } else if (p === "family") {
                          setGenMaxMachines(5);
                        }
                      }}
                      className="w-full !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50 capitalize cursor-pointer"
                    >
                      <option value="trial">Free Trial</option>
                      <option value="starter">Starter (1 PC)</option>
                      <option value="pro">Pro (3 PCs)</option>
                      <option value="family">Family (5 PCs)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[#a1a1a6] font-medium mb-1.5">Max machines</label>
                    <input
                      type="number"
                      min="1"
                      max="50"
                      value={genMaxMachines}
                      onChange={(e) => setGenMaxMachines(Number(e.target.value))}
                      className="w-full !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50 tabular-nums"
                    />
                  </div>
                </div>

                {genPlan === "trial" ? (
                  <div>
                    <label className="block text-[#a1a1a6] font-medium mb-1.5">Trial length</label>
                    <select
                      value={genTrialDays}
                      onChange={(e) => setGenTrialDays(Number(e.target.value))}
                      className="w-full !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50 cursor-pointer"
                    >
                      <option value={7}>7-day free trial</option>
                      <option value={14}>14-day free trial</option>
                      <option value={30}>30-day free trial</option>
                      <option value={60}>60-day extended trial</option>
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-[#a1a1a6] font-medium mb-1.5">Expiry</label>
                    <select
                      value={genExpiry}
                      onChange={(e) => setGenExpiry(e.target.value)}
                      className="w-full !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50 mb-2 cursor-pointer"
                    >
                      <option value="lifetime">Lifetime access</option>
                      <option value="custom">Custom date</option>
                    </select>

                    {genExpiry === "custom" && (
                      <input
                        type="date"
                        required
                        value={genCustomDate}
                        onChange={(e) => setGenCustomDate(e.target.value)}
                        className="w-full !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50"
                      />
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-[#a1a1a6] font-medium mb-1.5">Grant delivery</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setGenIsGift(false)}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        !genIsGift
                          ? "bg-[#4f8df5]/10 border-[#4f8df5]/40 text-[#ededed]"
                          : "bg-[#141415] border-white/[0.08] text-[#85858b] hover:text-[#ededed]"
                      }`}
                    >
                      <div className="font-medium flex items-center gap-1.5 text-[12px]">
                        <KeyRound className="w-3.5 h-3.5 text-[#4f8df5]" strokeWidth={1.5} />
                        <span>Direct active key</span>
                      </div>
                      <div className="text-[11px] opacity-75 mt-0.5">Ready for desktop activation</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setGenIsGift(true)}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        genIsGift
                          ? "bg-[#e5a93c]/10 border-[#e5a93c]/40 text-[#ededed]"
                          : "bg-[#141415] border-white/[0.08] text-[#85858b] hover:text-[#ededed]"
                      }`}
                    >
                      <div className="font-medium flex items-center gap-1.5 text-[12px]">
                        <Gift className="w-3.5 h-3.5 text-[#e5a93c]" strokeWidth={1.5} />
                        <span>Free gift grant</span>
                      </div>
                      <div className="text-[11px] opacity-75 mt-0.5">Popup to claim on login</div>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[#a1a1a6] font-medium mb-1.5">Grant note (optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. Free trial tester, promotional grant"
                    value={genNote}
                    onChange={(e) => setGenNote(e.target.value)}
                    className="w-full !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50"
                  />
                </div>

                <div className="pt-3 border-t border-white/[0.08] flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowGenModal(false)}
                    className="px-4 py-2 rounded-lg bg-[#141415] border border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#232325] transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={generating}
                    className="px-4 py-2 rounded-lg bg-[#4f8df5] hover:bg-[#3d7ce4] text-white font-medium transition-colors disabled:opacity-50"
                  >
                    {generating ? "Generating..." : "Generate key / trial"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bulk Extend All Trials Modal */}
      <AnimatePresence>
        {showBulkExtendModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setShowBulkExtendModal(false)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.99 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#19191b] border border-white/[0.1] rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-5"
            >
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#141415] border border-white/[0.08] flex items-center justify-center text-[#e5a93c]">
                    <Clock className="w-4 h-4" strokeWidth={1.5} />
                  </div>
                  <div>
                    <h3 className="text-[15px] font-medium text-[#ededed]">Bulk Extend Free Trials</h3>
                    <p className="text-[12px] text-[#85858b]">
                      Add trial days across active or expired trial accounts
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowBulkExtendModal(false)}
                  className="text-[#85858b] hover:text-[#ededed] p-1.5 rounded-lg hover:bg-[#232325] transition-colors"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>

              {/* Trial User Counts Summary */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-[#141415] p-3 rounded-xl border border-white/[0.06] text-center">
                  <span className="text-[11px] text-[#85858b] block">Total trials</span>
                  <span className="text-[20px] font-medium text-[#ededed] tabular-nums">
                    {trialLicenses.length}
                  </span>
                </div>
                <div className="bg-[#141415] p-3 rounded-xl border border-white/[0.06] text-center">
                  <span className="text-[11px] text-[#85858b] block">Active trials</span>
                  <span className="text-[20px] font-medium text-[#4cc38a] tabular-nums">
                    {activeTrialCount}
                  </span>
                </div>
                <div className="bg-[#141415] p-3 rounded-xl border border-white/[0.06] text-center">
                  <span className="text-[11px] text-[#85858b] block">Expired trials</span>
                  <span className="text-[20px] font-medium text-[#e5484d] tabular-nums">
                    {expiredTrialCount}
                  </span>
                </div>
              </div>

              {/* Quick Presets */}
              <div>
                <label className="block text-[#a1a1a6] font-medium text-[12px] mb-2">Days to add</label>
                <div className="grid grid-cols-5 gap-2 mb-3">
                  {[7, 14, 30, 60, 90].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setBulkDays(d)}
                      className={`py-2 rounded-lg text-[12px] font-medium border transition-colors tabular-nums ${
                        bulkDays === d
                          ? "bg-[#e5a93c]/15 border-[#e5a93c]/40 text-[#e5a93c]"
                          : "bg-[#141415] border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed]"
                      }`}
                    >
                      +{d}d
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={bulkDays}
                    onChange={(e) => setBulkDays(Math.max(1, Number(e.target.value)))}
                    className="w-full !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50 text-[12px] font-mono tabular-nums"
                    placeholder="Custom number of days..."
                  />
                  <span className="text-[12px] text-[#85858b] shrink-0">days to add</span>
                </div>
              </div>

              {/* Target Scope Selection */}
              <div>
                <label className="block text-[#a1a1a6] font-medium text-[12px] mb-2">Target scope</label>
                <div className="space-y-2">
                  <label
                    className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                      bulkScope === "all_trials"
                        ? "bg-[#e5a93c]/10 border-[#e5a93c]/35 text-[#ededed]"
                        : "bg-[#141415] border-white/[0.06] text-[#a1a1a6]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="bulkScope"
                      checked={bulkScope === "all_trials"}
                      onChange={() => setBulkScope("all_trials")}
                      className="mt-0.5 accent-[#e5a93c]"
                    />
                    <div>
                      <div className="text-[12px] font-medium text-[#ededed] tabular-nums">
                        All free trials ({trialLicenses.length} users)
                      </div>
                      <div className="text-[11px] text-[#85858b] mt-0.5">
                        Adds +{bulkDays} days to active trials and reactivates expired users for +{bulkDays} days.
                      </div>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                      bulkScope === "active_only"
                        ? "bg-[#4cc38a]/10 border-[#4cc38a]/35 text-[#ededed]"
                        : "bg-[#141415] border-white/[0.06] text-[#a1a1a6]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="bulkScope"
                      checked={bulkScope === "active_only"}
                      onChange={() => setBulkScope("active_only")}
                      className="mt-0.5 accent-[#4cc38a]"
                    />
                    <div>
                      <div className="text-[12px] font-medium text-[#4cc38a] tabular-nums">
                        Only active trials ({activeTrialCount} users)
                      </div>
                      <div className="text-[11px] text-[#85858b] mt-0.5">
                        Adds +{bulkDays} days on top of their remaining countdown.
                      </div>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                      bulkScope === "expired_only"
                        ? "bg-[#e5484d]/10 border-[#e5484d]/35 text-[#ededed]"
                        : "bg-[#141415] border-white/[0.06] text-[#a1a1a6]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="bulkScope"
                      checked={bulkScope === "expired_only"}
                      onChange={() => setBulkScope("expired_only")}
                      className="mt-0.5 accent-[#e5484d]"
                    />
                    <div>
                      <div className="text-[12px] font-medium text-[#e5484d] tabular-nums">
                        Only expired trials ({expiredTrialCount} users)
                      </div>
                      <div className="text-[11px] text-[#85858b] mt-0.5">
                        Re-activates expired trial accounts with +{bulkDays} fresh days.
                      </div>
                    </div>
                  </label>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-3 border-t border-white/[0.08] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowBulkExtendModal(false)}
                  className="px-4 py-2 rounded-lg bg-[#141415] border border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#232325] transition-colors text-[12px] font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={bulkExtending || trialLicenses.length === 0}
                  onClick={handleBulkExtendTrials}
                  className="px-4 py-2 rounded-lg bg-[#e5a93c] hover:bg-[#d89c2e] text-[#141415] font-medium text-[12px] transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{bulkExtending ? "Extending trials..." : `Extend +${bulkDays} days for all`}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

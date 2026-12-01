"use client";

import React, { useState } from "react";
import { firestore as db } from "@/utils/firebase";
import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from "firebase/firestore";
import { motion, AnimatePresence } from "framer-motion";
import { useAdminDialog } from "../AdminDialogContext";
import {
  Search,
  Plus,
  Unlink,
  Check,
  Copy,
  Pause,
  Play,
  Pencil,
  Trash2,
  X,
  Dices,
} from "lucide-react";

export interface CustomLinkRecord {
  id: string;
  code: string;
  assignedPlan: "starter" | "pro" | "family" | "all";
  customPriceINR: number;
  originalPriceINR: number;
  discountPercentage: number;
  assignedTo: string; // Influencer, affiliate, partner name
  notes?: string;
  clicks: number;
  successfulPurchases: number;
  revenueGenerated: number;
  maxRedemptions: number; // 0 for unlimited
  currentRedemptions: number;
  active: boolean;
  createdAt: any;
  expiresAt?: string | null;
}

interface CustomLinksTabProps {
  links: CustomLinkRecord[];
  onRefresh?: () => void;
}

export default function CustomLinksTab({ links, onRefresh }: CustomLinksTabProps) {
  const { confirmDialog, alertDialog } = useAdminDialog();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "disabled" | "expired">("all");
  const [planFilter, setPlanFilter] = useState<string>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingLink, setEditingLink] = useState<CustomLinkRecord | null>(null);
  const [saving, setSaving] = useState(false);

  // Form State
  const [formCode, setFormCode] = useState("");
  const [formAssignee, setFormAssignee] = useState("");
  const [formPlan, setFormPlan] = useState<"starter" | "pro" | "family" | "all">("starter");
  const [formOrigPrice, setFormOrigPrice] = useState(1499);
  const [formCustomPrice, setFormCustomPrice] = useState(999);
  const [formMaxRedemptions, setFormMaxRedemptions] = useState(0);
  const [formExpiresAt, setFormExpiresAt] = useState("");
  const [formNotes, setFormNotes] = useState("");

  // Helpers
  const calcDiscount = (orig: number, custom: number) => {
    if (!orig || orig <= 0) return 0;
    const diff = orig - custom;
    return Math.max(0, Math.round((diff / orig) * 100));
  };

  const generateRandomCode = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let res = "PROMO-";
    for (let i = 0; i < 6; i++) {
      res += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setFormCode(res);
  };

  const openCreateModal = () => {
    setEditingLink(null);
    setFormCode("VIP" + Math.floor(1000 + Math.random() * 9000));
    setFormAssignee("");
    setFormPlan("starter");
    setFormOrigPrice(1499);
    setFormCustomPrice(999);
    setFormMaxRedemptions(0);
    setFormExpiresAt("");
    setFormNotes("");
    setShowModal(true);
  };

  const openEditModal = (link: CustomLinkRecord) => {
    setEditingLink(link);
    setFormCode(link.code);
    setFormAssignee(link.assignedTo || "");
    setFormPlan(link.assignedPlan || "starter");
    setFormOrigPrice(link.originalPriceINR || 1499);
    setFormCustomPrice(link.customPriceINR || 999);
    setFormMaxRedemptions(link.maxRedemptions || 0);
    setFormExpiresAt(link.expiresAt || "");
    setFormNotes(link.notes || "");
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = formCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    if (!cleanCode) {
      await alertDialog({ title: "Invalid code", message: "Please provide a valid alphanumeric code.", variant: "warning" });
      return;
    }
    setSaving(true);
    try {
      const discount = calcDiscount(Number(formOrigPrice), Number(formCustomPrice));
      const payload: Partial<CustomLinkRecord> = {
        code: cleanCode,
        assignedPlan: formPlan,
        customPriceINR: Number(formCustomPrice),
        originalPriceINR: Number(formOrigPrice),
        discountPercentage: discount,
        assignedTo: formAssignee.trim(),
        maxRedemptions: Number(formMaxRedemptions),
        expiresAt: formExpiresAt || null,
        notes: formNotes.trim(),
        active: editingLink ? editingLink.active : true,
      };

      if (editingLink) {
        await updateDoc(doc(db, "custom_links", editingLink.id), payload);
      } else {
        await setDoc(doc(db, "custom_links", cleanCode), {
          ...payload,
          id: cleanCode,
          clicks: 0,
          successfulPurchases: 0,
          revenueGenerated: 0,
          currentRedemptions: 0,
          createdAt: serverTimestamp(),
        });
      }

      setShowModal(false);
      if (onRefresh) onRefresh();
    } catch (err: any) {
      console.error("Save custom link error:", err);
      await alertDialog({ title: "Save failed", message: "Failed to save custom link: " + (err.message || err), variant: "error" });
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (link: CustomLinkRecord) => {
    try {
      await updateDoc(doc(db, "custom_links", link.id), {
        active: !link.active,
      });
      if (onRefresh) onRefresh();
    } catch (err: any) {
      await alertDialog({ title: "Update failed", message: "Error toggling link: " + err.message, variant: "error" });
    }
  };

  const deleteLink = async (link: CustomLinkRecord) => {
    const ok = await confirmDialog({
      title: "Delete custom link",
      message: `Are you sure you want to permanently delete custom link "${link.code}"?`,
      confirmLabel: "Delete link",
      variant: "danger",
    });
    if (!ok) return;
    try {
      await deleteDoc(doc(db, "custom_links", link.id));
      if (onRefresh) onRefresh();
    } catch (err: any) {
      await alertDialog({ title: "Delete failed", message: "Error deleting link: " + err.message, variant: "error" });
    }
  };

  const copyShareLink = (code: string) => {
    const origin = typeof window !== "undefined" ? window.location.origin : "https://softwarehubs.in";
    const url = `${origin}/personal-cloud?ref=${encodeURIComponent(code)}`;
    navigator.clipboard.writeText(url);
    setCopiedId(code);
    setTimeout(() => setCopiedId(null), 2500);
  };

  // Status check
  const getLinkStatus = (link: CustomLinkRecord): "active" | "expired" | "disabled" => {
    if (!link.active) return "disabled";
    if (link.expiresAt && new Date(link.expiresAt).getTime() < Date.now()) return "expired";
    if (link.maxRedemptions > 0 && (link.currentRedemptions || 0) >= link.maxRedemptions) return "expired";
    return "active";
  };

  // Filtered links
  const filteredLinks = links.filter((l) => {
    const status = getLinkStatus(l);
    if (statusFilter !== "all" && status !== statusFilter) return false;
    if (planFilter !== "all" && l.assignedPlan !== planFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchCode = l.code?.toLowerCase().includes(q);
      const matchAssignee = l.assignedTo?.toLowerCase().includes(q);
      const matchNotes = l.notes?.toLowerCase().includes(q);
      if (!matchCode && !matchAssignee && !matchNotes) return false;
    }
    return true;
  });

  // KPI Calculations
  const totalLinks = links.length;
  const activeLinks = links.filter((l) => getLinkStatus(l) === "active").length;
  const totalClicks = links.reduce((acc, l) => acc + (l.clicks || 0), 0);
  const totalPurchases = links.reduce((acc, l) => acc + (l.successfulPurchases || l.currentRedemptions || 0), 0);
  const totalRevenue = links.reduce((acc, l) => acc + (l.revenueGenerated || 0), 0);
  const avgConversion = totalClicks > 0 ? ((totalPurchases / totalClicks) * 100).toFixed(1) : "0.0";

  return (
    <div className="space-y-6 text-[#ededed]">
      {/* Header & KPI Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4">
          <span className="text-[12px] font-medium text-[#85858b] block mb-1">Total links</span>
          <div className="text-[22px] font-medium text-[#ededed] tabular-nums">{totalLinks}</div>
          <span className="text-[11px] text-[#85858b] mt-1 block">All campaigns</span>
        </div>

        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4">
          <span className="text-[12px] font-medium text-[#85858b] block mb-1">Active links</span>
          <div className="text-[22px] font-medium text-[#4cc38a] tabular-nums">{activeLinks}</div>
          <span className="text-[11px] text-[#85858b] mt-1 block">Live &amp; redeemable</span>
        </div>

        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4">
          <span className="text-[12px] font-medium text-[#85858b] block mb-1">Total clicks</span>
          <div className="text-[22px] font-medium text-[#4f8df5] tabular-nums">{totalClicks.toLocaleString()}</div>
          <span className="text-[11px] text-[#85858b] mt-1 block">Link visits</span>
        </div>

        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4">
          <span className="text-[12px] font-medium text-[#85858b] block mb-1">Purchases</span>
          <div className="text-[22px] font-medium text-[#ededed] tabular-nums">{totalPurchases}</div>
          <span className="text-[11px] text-[#85858b] mt-1 block">Redeemed orders</span>
        </div>

        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4">
          <span className="text-[12px] font-medium text-[#85858b] block mb-1">Revenue made</span>
          <div className="text-[22px] font-medium text-[#e5a93c] tabular-nums">₹{totalRevenue.toLocaleString()}</div>
          <span className="text-[11px] text-[#85858b] mt-1 block">From custom links</span>
        </div>

        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4">
          <span className="text-[12px] font-medium text-[#85858b] block mb-1">Conv. rate</span>
          <div className="text-[22px] font-medium text-[#4cc38a] tabular-nums">{avgConversion}%</div>
          <span className="text-[11px] text-[#85858b] mt-1 block">Clicks to sales</span>
        </div>
      </div>

      {/* Control Bar: Search, Filters, & Create Button */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-[#19191b] p-4 rounded-xl border border-white/[0.08]">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          {/* Search */}
          <div className="relative min-w-[240px] flex-1 max-w-md">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#85858b] pointer-events-none" strokeWidth={1.5} />
            <input
              type="text"
              placeholder="Search code, partner name, notes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full !bg-[#141415] text-[#ededed] !pl-8 !pr-3 !py-2 !rounded-lg text-[12px] !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50 placeholder:text-[#85858b]"
            />
          </div>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e: any) => setStatusFilter(e.target.value)}
            className="!bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg text-[12px] !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50 cursor-pointer"
          >
            <option value="all">All statuses</option>
            <option value="active">Active only</option>
            <option value="disabled">Disabled</option>
            <option value="expired">Expired / max limit</option>
          </select>

          {/* Plan Filter */}
          <select
            value={planFilter}
            onChange={(e) => setPlanFilter(e.target.value)}
            className="!bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg text-[12px] !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50 cursor-pointer"
          >
            <option value="all">All plans</option>
            <option value="starter">Starter plan</option>
            <option value="pro">Pro plan</option>
            <option value="family">Family plan</option>
          </select>
        </div>

        <button
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#4f8df5] hover:bg-[#3d7ce4] text-white font-medium text-[12px] transition-colors whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Create custom link</span>
        </button>
      </div>

      {/* Custom Links Table */}
      <div className="bg-[#19191b] rounded-xl border border-white/[0.08] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12px] border-collapse">
            <thead>
              <tr className="border-b border-white/[0.06] bg-[#141415] text-[#85858b] font-medium">
                <th className="py-3 px-4">Link code &amp; referral</th>
                <th className="py-3 px-4">Assignee / partner</th>
                <th className="py-3 px-4">Plan &amp; price</th>
                <th className="py-3 px-4">Traffic &amp; sales</th>
                <th className="py-3 px-4">Conversion</th>
                <th className="py-3 px-4">Revenue</th>
                <th className="py-3 px-4">Redemptions</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filteredLinks.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-[#85858b]">
                    <Unlink className="w-6 h-6 mx-auto mb-2.5 text-[#85858b]" strokeWidth={1.5} />
                    <span>No custom links found matching criteria.</span>
                  </td>
                </tr>
              ) : (
                filteredLinks.map((link) => {
                  const status = getLinkStatus(link);
                  const purchases = link.successfulPurchases || link.currentRedemptions || 0;
                  const clicks = link.clicks || 0;
                  const conv = clicks > 0 ? ((purchases / clicks) * 100).toFixed(1) : "0.0";
                  const remaining = link.maxRedemptions > 0 ? Math.max(0, link.maxRedemptions - purchases) : null;

                  return (
                    <tr key={link.id} className="hover:bg-[#232325]/50 transition-colors">
                      {/* Code & Referral */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-medium text-[#ededed] bg-[#141415] px-2 py-0.5 rounded-md border border-white/[0.08] text-[11px]">
                            {link.code}
                          </span>
                          <button
                            onClick={() => copyShareLink(link.code)}
                            title="Copy full promotional URL"
                            className={`p-1.5 rounded-md border transition-colors ${
                              copiedId === link.code
                                ? "bg-[#4cc38a]/15 border-[#4cc38a]/25 text-[#4cc38a]"
                                : "border-transparent hover:bg-[#232325] text-[#85858b] hover:text-[#ededed]"
                            }`}
                          >
                            {copiedId === link.code ? (
                              <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                            ) : (
                              <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                            )}
                          </button>
                        </div>
                        {link.notes && (
                          <span className="text-[11px] text-[#85858b] line-clamp-1 mt-1 max-w-[200px] block">
                            {link.notes}
                          </span>
                        )}
                      </td>

                      {/* Assignee */}
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#ededed]">{link.assignedTo || "—"}</div>
                        <span className="text-[11px] text-[#85858b] tabular-nums">
                          {link.createdAt?.toDate ? link.createdAt.toDate().toLocaleDateString() : "Active"}
                        </span>
                      </td>

                      {/* Plan & Pricing */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="capitalize font-medium text-[#ededed]">{link.assignedPlan}</span>
                          <span className="bg-[#4cc38a]/10 border border-[#4cc38a]/25 text-[#4cc38a] text-[10px] px-1.5 py-0.5 rounded font-medium tabular-nums">
                            {link.discountPercentage}% off
                          </span>
                        </div>
                        <div className="text-[#85858b] text-[11px] mt-0.5 tabular-nums">
                          <span className="text-[#4cc38a] font-medium">₹{link.customPriceINR}</span>
                          <span className="line-through text-[#85858b] ml-1.5">₹{link.originalPriceINR}</span>
                        </div>
                      </td>

                      {/* Traffic */}
                      <td className="py-3 px-4 tabular-nums">
                        <div className="text-[#ededed] font-medium">
                          {clicks.toLocaleString()} <span className="text-[#85858b] text-[11px] font-normal">clicks</span>
                        </div>
                        <div className="text-[#a1a1a6] text-[11px]">
                          {purchases} <span className="text-[#85858b]">orders</span>
                        </div>
                      </td>

                      {/* Conversion */}
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium tabular-nums border ${
                            Number(conv) >= 10
                              ? "bg-[#4cc38a]/10 border-[#4cc38a]/25 text-[#4cc38a]"
                              : Number(conv) > 0
                              ? "bg-[#4f8df5]/10 border-[#4f8df5]/25 text-[#4f8df5]"
                              : "bg-[#141415] border-white/[0.06] text-[#85858b]"
                          }`}
                        >
                          {conv}%
                        </span>
                      </td>

                      {/* Revenue */}
                      <td className="py-3 px-4 font-medium text-[#e5a93c] tabular-nums">
                        ₹{(link.revenueGenerated || purchases * link.customPriceINR).toLocaleString()}
                      </td>

                      {/* Redemptions */}
                      <td className="py-3 px-4">
                        {link.maxRedemptions > 0 ? (
                          <div>
                            <div className="flex items-center justify-between text-[11px] text-[#85858b] mb-1 tabular-nums">
                              <span>{purchases} used</span>
                              <span>{remaining} left</span>
                            </div>
                            <div className="w-20 bg-[#141415] border border-white/[0.06] h-1.5 rounded-full overflow-hidden">
                              <div
                                className={`h-full ${remaining === 0 ? "bg-[#e5484d]" : "bg-[#4f8df5]"}`}
                                style={{
                                  width: `${Math.min(100, (purchases / link.maxRedemptions) * 100)}%`,
                                }}
                              />
                            </div>
                          </div>
                        ) : (
                          <span className="text-[#85858b] text-[11px] tabular-nums">Unlimited ({purchases} used)</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium capitalize border ${
                            status === "active"
                              ? "bg-[#4cc38a]/10 text-[#4cc38a] border-[#4cc38a]/25"
                              : status === "expired"
                              ? "bg-[#e5a93c]/10 text-[#e5a93c] border-[#e5a93c]/25"
                              : "bg-[#e5484d]/10 text-[#e5484d] border-[#e5484d]/25"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              status === "active"
                                ? "bg-[#4cc38a]"
                                : status === "expired"
                                ? "bg-[#e5a93c]"
                                : "bg-[#e5484d]"
                            }`}
                          />
                          {status}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => toggleStatus(link)}
                            title={link.active ? "Disable link" : "Enable link"}
                            className={`p-1.5 rounded-md transition-colors ${
                              link.active
                                ? "text-[#85858b] hover:text-[#e5a93c] hover:bg-[#e5a93c]/10"
                                : "text-[#4cc38a] hover:bg-[#4cc38a]/10"
                            }`}
                          >
                            {link.active ? (
                              <Pause className="w-3.5 h-3.5" strokeWidth={1.5} />
                            ) : (
                              <Play className="w-3.5 h-3.5" strokeWidth={1.5} />
                            )}
                          </button>
                          <button
                            onClick={() => openEditModal(link)}
                            title="Edit campaign details"
                            className="p-1.5 rounded-md text-[#85858b] hover:text-[#4f8df5] hover:bg-[#4f8df5]/10 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" strokeWidth={1.5} />
                          </button>
                          <button
                            onClick={() => deleteLink(link)}
                            title="Delete custom link"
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
      </div>

      {/* Create / Edit Modal */}
      <AnimatePresence>
        {showModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setShowModal(false)}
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
                  <h3 className="text-[15px] font-medium text-[#ededed]">
                    {editingLink ? "Edit Custom Link" : "Create Custom Promotional Link"}
                  </h3>
                  <p className="text-[12px] text-[#85858b] mt-0.5">
                    Generate affiliate or discounted links for campaigns and partners
                  </p>
                </div>
                <button
                  onClick={() => setShowModal(false)}
                  className="text-[#85858b] hover:text-[#ededed] p-1.5 rounded-lg hover:bg-[#232325] transition-colors"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>

              <form onSubmit={handleSave} className="p-5 space-y-4 text-[12px]">
                {/* Code input & generator */}
                <div>
                  <label className="block text-[#a1a1a6] font-medium mb-1.5">
                    Custom link code / slug <span className="text-[#e5484d]">*</span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      disabled={!!editingLink}
                      value={formCode}
                      onChange={(e) => setFormCode(e.target.value.toUpperCase())}
                      placeholder="e.g. HARSH50, VIP2026"
                      className="flex-1 !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] font-mono focus:outline-none focus:!border-[#4f8df5]/50 uppercase disabled:opacity-50"
                    />
                    {!editingLink && (
                      <button
                        type="button"
                        onClick={generateRandomCode}
                        className="px-3 py-2 bg-[#141415] hover:bg-[#232325] text-[#ededed] rounded-lg border border-white/[0.08] font-medium transition-colors inline-flex items-center gap-1.5"
                      >
                        <Dices className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.5} />
                        <span>Auto</span>
                      </button>
                    )}
                  </div>
                  <span className="text-[11px] text-[#85858b] mt-1 block font-mono">
                    Link format: https://softwarehubs.in/personal-cloud?ref={formCode || "CODE"}
                  </span>
                </div>

                {/* Assignee Name */}
                <div>
                  <label className="block text-[#a1a1a6] font-medium mb-1.5">
                    Assignee / partner / campaign name
                  </label>
                  <input
                    type="text"
                    value={formAssignee}
                    onChange={(e) => setFormAssignee(e.target.value)}
                    placeholder="e.g. Creator Partner / YouTube Channel"
                    className="w-full !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50"
                  />
                </div>

                {/* Plan Selection */}
                <div>
                  <label className="block text-[#a1a1a6] font-medium mb-1.5">Assigned plan</label>
                  <select
                    value={formPlan}
                    onChange={(e: any) => {
                      const plan = e.target.value;
                      setFormPlan(plan);
                      if (plan === "starter") {
                        setFormOrigPrice(1499);
                        setFormCustomPrice(999);
                      } else if (plan === "pro") {
                        setFormOrigPrice(2499);
                        setFormCustomPrice(1699);
                      } else if (plan === "family") {
                        setFormOrigPrice(3999);
                        setFormCustomPrice(2799);
                      }
                    }}
                    className="w-full !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50 capitalize cursor-pointer"
                  >
                    <option value="starter">Starter plan (1 machine)</option>
                    <option value="pro">Pro plan (3 machines)</option>
                    <option value="family">Family plan (5 machines)</option>
                    <option value="all">Applicable to any plan</option>
                  </select>
                </div>

                {/* Pricing row */}
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[#a1a1a6] font-medium mb-1.5">Original price (₹)</label>
                    <input
                      type="number"
                      min="1"
                      value={formOrigPrice}
                      onChange={(e) => setFormOrigPrice(Number(e.target.value))}
                      className="w-full !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[#a1a1a6] font-medium mb-1.5">Custom price (₹)</label>
                    <input
                      type="number"
                      min="1"
                      value={formCustomPrice}
                      onChange={(e) => setFormCustomPrice(Number(e.target.value))}
                      className="w-full !bg-[#141415] text-[#4cc38a] font-medium !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[#a1a1a6] font-medium mb-1.5">Discount %</label>
                    <div className="bg-[#141415] px-3 py-2 rounded-lg border border-white/[0.08] text-[#4f8df5] font-medium flex items-center justify-between tabular-nums">
                      <span>{calcDiscount(formOrigPrice, formCustomPrice)}%</span>
                      <span className="text-[10px] text-[#85858b]">Auto</span>
                    </div>
                  </div>
                </div>

                {/* Limits and Expiry */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[#a1a1a6] font-medium mb-1.5">
                      Max redemptions <span className="text-[#85858b] font-normal">(0 = unlimited)</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={formMaxRedemptions}
                      onChange={(e) => setFormMaxRedemptions(Number(e.target.value))}
                      className="w-full !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[#a1a1a6] font-medium mb-1.5">
                      Expiration date <span className="text-[#85858b] font-normal">(optional)</span>
                    </label>
                    <input
                      type="date"
                      value={formExpiresAt}
                      onChange={(e) => setFormExpiresAt(e.target.value)}
                      className="w-full !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50"
                    />
                  </div>
                </div>

                {/* Notes */}
                <div>
                  <label className="block text-[#a1a1a6] font-medium mb-1.5">Internal campaign notes</label>
                  <textarea
                    rows={2}
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder="e.g. Partnered on Instagram Reel, valid through month end"
                    className="w-full !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50"
                  />
                </div>

                {/* Action Buttons */}
                <div className="pt-3 border-t border-white/[0.08] flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="px-4 py-2 rounded-lg bg-[#141415] border border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#232325] transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 rounded-lg bg-[#4f8df5] hover:bg-[#3d7ce4] text-white font-medium transition-colors disabled:opacity-50"
                  >
                    {saving ? "Saving..." : editingLink ? "Update link" : "Create link"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

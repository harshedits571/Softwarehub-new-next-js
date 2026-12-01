"use client";

import React, { useState } from "react";
import { doc, updateDoc, deleteDoc, addDoc, collection, Timestamp } from "firebase/firestore";
import { firestore } from "../../../../utils/firebase";
import { motion, AnimatePresence } from "framer-motion";
import { useAdminDialog } from "../AdminDialogContext";
import {
  Search,
  Download,
  UserPlus,
  Users,
  Eye,
  Check,
  RotateCcw,
  Trash2,
  X,
  Clock,
} from "lucide-react";

export interface LeadRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  plan: string;
  leadStatus: "Interested" | "Verified" | "Converted" | "Cancelled" | string;
  paymentStatus: "Pending" | "Paid" | "Failed" | string;
  amountPaid: number;
  licenseKey?: string;
  registrationDate: any;
  purchaseDate?: any;
  activityHistory?: any[];
  source?: string;
  referralCode?: string;
}

export interface LeadsTabProps {
  leads: LeadRecord[] | any[];
  onRefresh?: () => void;
}

export default function LeadsTab({ leads, onRefresh }: LeadsTabProps) {
  const { confirmDialog, alertDialog } = useAdminDialog();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [planFilter, setPlanFilter] = useState("all");
  const [pageSize, setPageSize] = useState<number>(25);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [selectedLead, setSelectedLead] = useState<any | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // New Lead Form State
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newPlan, setNewPlan] = useState("pro");
  const [newStatus, setNewStatus] = useState("Interested");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Filtering
  const filteredLeads = leads.filter((lead) => {
    const name = (lead.customerName || lead.name || "").toLowerCase();
    const email = (lead.email || "").toLowerCase();
    const phone = (lead.phone || "").toLowerCase();
    const q = searchTerm.toLowerCase();

    const matchesSearch = name.includes(q) || email.includes(q) || phone.includes(q);
    const leadStat = (lead.leadStatus || lead.status || "Interested").toLowerCase();
    const matchesStatus = statusFilter === "all" || leadStat === statusFilter.toLowerCase();
    const leadPlan = (lead.plan || "pro").toLowerCase();
    const matchesPlan = planFilter === "all" || leadPlan === planFilter.toLowerCase();

    return matchesSearch && matchesStatus && matchesPlan;
  });

  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginatedLeads = filteredLeads.slice(startIndex, startIndex + pageSize);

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

  const handleUpdateStatus = async (leadId: string, nextStatus: string) => {
    try {
      const docRef = doc(firestore, "leads", leadId);
      const isPaid = nextStatus === "Verified" || nextStatus === "Paid" || nextStatus === "Converted";
      await updateDoc(docRef, {
        leadStatus: nextStatus,
        status: isPaid ? "Paid" : nextStatus,
        paymentStatus: isPaid ? "Paid" : "Pending",
        updatedAt: Timestamp.now(),
      });
      if (selectedLead && selectedLead.id === leadId) {
        setSelectedLead({
          ...selectedLead,
          leadStatus: nextStatus,
          status: isPaid ? "Paid" : nextStatus,
          paymentStatus: isPaid ? "Paid" : "Pending",
        });
      }
      if (onRefresh) onRefresh();
    } catch (err: any) {
      await alertDialog({ title: "Update failed", message: "Failed to update status: " + err.message, variant: "error" });
    }
  };

  const handleDeleteLead = async (leadId: string) => {
    const ok = await confirmDialog({
      title: "Delete customer lead",
      message: "Are you sure you want to delete this customer lead?",
      confirmLabel: "Delete",
      variant: "danger",
    });
    if (!ok) return;
    try {
      await deleteDoc(doc(firestore, "leads", leadId));
      if (selectedLead?.id === leadId) setSelectedLead(null);
      if (onRefresh) onRefresh();
    } catch (err: any) {
      await alertDialog({ title: "Delete failed", message: "Failed to delete lead: " + err.message, variant: "error" });
    }
  };

  const handleAddManualLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail || !newName) return;
    setIsSubmitting(true);
    try {
      const isPaid = newStatus === "Verified" || newStatus === "Paid" || newStatus === "Converted";
      await addDoc(collection(firestore, "leads"), {
        customerName: newName,
        email: newEmail.toLowerCase().trim(),
        phone: newPhone.trim(),
        plan: newPlan,
        leadStatus: newStatus,
        status: isPaid ? "Paid" : newStatus,
        paymentStatus: isPaid ? "Paid" : "Pending",
        createdAt: Timestamp.now(),
        source: "admin_manual",
        activityHistory: [
          {
            action: "manual_entry",
            timestamp: Date.now(),
            details: `Manually added by administrator with status: ${newStatus}`,
          },
        ],
      });
      setShowAddModal(false);
      setNewName("");
      setNewEmail("");
      setNewPhone("");
      if (onRefresh) onRefresh();
    } catch (err: any) {
      await alertDialog({ title: "Add failed", message: "Failed to add lead: " + err.message, variant: "error" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const exportCSV = () => {
    if (filteredLeads.length === 0) {
      void alertDialog({ title: "Nothing to export", message: "No leads match the current filters.", variant: "info" });
      return;
    }
    const headers = [
      "Customer Name",
      "Email",
      "Phone",
      "Plan",
      "Lead Status",
      "Payment Status",
      "Created Date",
      "Payment ID",
      "License Key",
    ];
    const rows = filteredLeads.map((l) => [
      `"${l.customerName || l.name || ""}"`,
      `"${l.email || ""}"`,
      `"${l.phone || ""}"`,
      `"${l.plan || "pro"}"`,
      `"${l.licenseKey ? "Verified" : l.leadStatus || l.status || "Interested"}"`,
      `"${l.paymentStatus || (l.licenseKey ? "Paid" : "Pending")}"`,
      `"${l.createdAt ? (l.createdAt.toDate ? l.createdAt.toDate().toISOString() : l.createdAt) : ""}"`,
      `"${l.paymentId || ""}"`,
      `"${l.licenseKey || ""}"`,
    ]);
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `personal_cloud_leads_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 text-[#ededed]">
      {/* Header & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-[#19191b] border border-white/[0.08] p-4 rounded-xl">
        <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#85858b] pointer-events-none" strokeWidth={1.5} />
            <input
              type="text"
              placeholder="Search by name, email, phone..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full !pl-8 !pr-3 !py-2 !bg-[#141415] !border !border-white/[0.08] !rounded-lg text-[12px] text-[#ededed] placeholder:text-[#85858b] focus:outline-none focus:!border-[#4f8df5]/50"
            />
          </div>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="!bg-[#141415] !border !border-white/[0.08] !rounded-lg text-[12px] text-[#ededed] !px-3 !py-2 focus:outline-none focus:!border-[#4f8df5]/50 cursor-pointer"
          >
            <option value="all">All statuses</option>
            <option value="Verified">Verified (license issued)</option>
            <option value="Paid">Paid</option>
            <option value="Interested">Interested (initiated)</option>
            <option value="Converted">Converted</option>
            <option value="Cancelled">Cancelled</option>
          </select>

          {/* Plan Filter */}
          <select
            value={planFilter}
            onChange={(e) => {
              setPlanFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="!bg-[#141415] !border !border-white/[0.08] !rounded-lg text-[12px] text-[#ededed] !px-3 !py-2 focus:outline-none focus:!border-[#4f8df5]/50 cursor-pointer"
          >
            <option value="all">All plans</option>
            <option value="starter">Starter / Basic</option>
            <option value="pro">Pro Lifetime</option>
            <option value="family">Family Bundle</option>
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
            className="px-3.5 py-2 bg-[#141415] hover:bg-[#232325] border border-white/[0.08] rounded-lg text-[12px] font-medium text-[#ededed] transition-colors inline-flex items-center gap-1.5"
            title="Export leads to CSV"
          >
            <Download className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.5} />
            <span>Export CSV</span>
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2 bg-[#4f8df5] hover:bg-[#3d7ce4] text-white font-medium text-[12px] rounded-lg transition-colors inline-flex items-center gap-1.5"
          >
            <UserPlus className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Add lead</span>
          </button>
        </div>
      </div>

      {/* Customer Leads Table */}
      <div className="bg-[#19191b] border border-white/[0.08] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.06] bg-[#141415] text-[12px] font-medium text-[#85858b]">
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Phone</th>
                <th className="py-3 px-4">Selected plan</th>
                <th className="py-3 px-4">Lead status</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-[12px] text-[#a1a1a6]">
              {paginatedLeads.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-[#85858b]">
                    <Users className="w-6 h-6 mx-auto mb-2.5 text-[#85858b]" strokeWidth={1.5} />
                    <p>No customer leads found matching your criteria.</p>
                  </td>
                </tr>
              ) : (
                paginatedLeads.map((lead) => {
                  const hasLicenseKey = Boolean(lead.licenseKey);
                  const isPaid = lead.paymentStatus === "Paid" || lead.status === "Paid" || hasLicenseKey;
                  const leadStat = hasLicenseKey
                    ? "Verified"
                    : lead.leadStatus === "Verified"
                    ? "Verified"
                    : isPaid
                    ? "Paid"
                    : lead.leadStatus || lead.status || "Interested";

                  const isVerified = leadStat === "Verified" || hasLicenseKey;
                  const isPaidOnly = leadStat === "Paid" && !hasLicenseKey;
                  const isInterested = leadStat === "Interested";
                  const isCancelled = leadStat === "Cancelled";

                  return (
                    <tr key={lead.id} className="hover:bg-[#232325]/50 transition-colors group">
                      {/* Customer Info */}
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#ededed] flex items-center gap-2">
                          <span>{lead.customerName || lead.name || "Customer"}</span>
                          {lead.refCode && (
                            <span className="text-[10px] bg-[#4f8df5]/10 text-[#4f8df5] border border-[#4f8df5]/20 px-1.5 py-0.5 rounded font-mono">
                              REF: {lead.refCode}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#85858b] mt-0.5">{lead.email}</div>
                      </td>

                      {/* Phone */}
                      <td className="py-3 px-4 text-[#a1a1a6] tabular-nums">
                        {lead.phone || <span className="text-[#85858b]">None</span>}
                      </td>

                      {/* Selected Plan */}
                      <td className="py-3 px-4">
                        <span className="font-medium text-[#ededed] capitalize text-[11px] bg-[#141415] px-2 py-0.5 rounded-md border border-white/[0.08]">
                          {lead.plan || "pro"}
                        </span>
                      </td>

                      {/* Lead Status */}
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                            isVerified
                              ? "bg-[#4cc38a]/10 text-[#4cc38a] border-[#4cc38a]/25"
                              : isPaidOnly
                              ? "bg-[#4f8df5]/10 text-[#4f8df5] border-[#4f8df5]/25"
                              : isInterested
                              ? "bg-[#e5a93c]/10 text-[#e5a93c] border-[#e5a93c]/25"
                              : isCancelled
                              ? "bg-[#e5484d]/10 text-[#e5484d] border-[#e5484d]/25"
                              : "bg-[#141415] text-[#a1a1a6] border-white/[0.08]"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isVerified
                                ? "bg-[#4cc38a]"
                                : isPaidOnly
                                ? "bg-[#4f8df5]"
                                : isInterested
                                ? "bg-[#e5a93c]"
                                : isCancelled
                                ? "bg-[#e5484d]"
                                : "bg-[#85858b]"
                            }`}
                          />
                          {leadStat}
                        </span>
                      </td>

                      {/* Payment Status */}
                      <td className="py-3 px-4">
                        <span
                          className={`text-[12px] font-medium ${
                            isPaid
                              ? "text-[#4cc38a]"
                              : lead.paymentStatus === "Failed"
                              ? "text-[#e5484d]"
                              : "text-[#e5a93c]"
                          }`}
                        >
                          {isPaid ? "Paid" : lead.paymentStatus || "Pending"}
                        </span>
                        {lead.amountPaid ? (
                          <span className="text-[11px] text-[#85858b] block tabular-nums">
                            ₹{lead.amountPaid}
                          </span>
                        ) : lead.amount ? (
                          <span className="text-[11px] text-[#85858b] block tabular-nums">
                            ₹{lead.amount}
                          </span>
                        ) : null}
                      </td>

                      {/* Date */}
                      <td className="py-3 px-4 text-[#85858b] text-[11px] tabular-nums">
                        {lead.createdAt
                          ? new Date(
                              lead.createdAt.toDate ? lead.createdAt.toDate() : lead.createdAt
                            ).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "--"}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => setSelectedLead(lead)}
                            className="p-1.5 rounded-md bg-[#141415] border border-white/[0.06] hover:border-white/[0.12] text-[#a1a1a6] hover:text-[#4f8df5] transition-colors"
                            title="View activity details"
                          >
                            <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
                          </button>

                          {/* Quick Verified toggle */}
                          {!isVerified ? (
                            <button
                              onClick={() => handleUpdateStatus(lead.id, "Verified")}
                              className="p-1.5 rounded-md bg-[#4cc38a]/10 hover:bg-[#4cc38a]/20 border border-[#4cc38a]/20 text-[#4cc38a] transition-colors"
                              title="Mark as Verified (license key issued)"
                            >
                              <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </button>
                          ) : (
                            <button
                              onClick={() => handleUpdateStatus(lead.id, "Interested")}
                              className="p-1.5 rounded-md bg-[#e5a93c]/10 hover:bg-[#e5a93c]/20 border border-[#e5a93c]/20 text-[#e5a93c] transition-colors"
                              title="Revert to Interested"
                            >
                              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                            </button>
                          )}

                          <button
                            onClick={() => handleDeleteLead(lead.id)}
                            className="p-1.5 rounded-md bg-[#e5484d]/10 hover:bg-[#e5484d]/20 border border-[#e5484d]/20 text-[#e5484d] transition-colors"
                            title="Delete lead"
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
        {filteredLeads.length > 0 && (
          <div className="px-4 py-3 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#85858b]">
            <span className="tabular-nums">
              Showing {startIndex + 1}–{Math.min(startIndex + pageSize, filteredLeads.length)} of {filteredLeads.length} leads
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

      {/* Lead Detail & Activity Timeline Modal */}
      <AnimatePresence>
        {selectedLead && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setSelectedLead(null)}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.99 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#19191b] border border-white/[0.1] rounded-2xl max-w-xl w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto shadow-2xl"
            >
              <div className="flex items-start justify-between border-b border-white/[0.08] pb-4">
                <div>
                  <span className="text-[11px] font-medium text-[#4f8df5]">Customer profile &amp; audit</span>
                  <h3 className="text-[17px] font-medium text-[#ededed] mt-0.5">
                    {selectedLead.customerName || selectedLead.name || "Customer"}
                  </h3>
                  <p className="text-[12px] text-[#85858b]">{selectedLead.email}</p>
                </div>
                <button
                  onClick={() => setSelectedLead(null)}
                  className="text-[#85858b] hover:text-[#ededed] p-1.5 rounded-lg hover:bg-[#232325] transition-colors"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>

              {/* Quick Metrics */}
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-xl bg-[#141415] border border-white/[0.06]">
                  <span className="text-[11px] text-[#85858b] block mb-0.5">Plan</span>
                  <span className="text-[13px] font-medium text-[#ededed] capitalize">{selectedLead.plan || "pro"}</span>
                </div>
                <div className="p-3 rounded-xl bg-[#141415] border border-white/[0.06]">
                  <span className="text-[11px] text-[#85858b] block mb-0.5">Status</span>
                  <span className="text-[13px] font-medium text-[#4cc38a]">
                    {selectedLead.leadStatus || selectedLead.status || "Interested"}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#141415] border border-white/[0.06]">
                  <span className="text-[11px] text-[#85858b] block mb-0.5">Phone</span>
                  <span className="text-[12px] font-medium text-[#a1a1a6] tabular-nums">
                    {selectedLead.phone || "--"}
                  </span>
                </div>
              </div>

              {/* Associated License & Payment IDs */}
              {(selectedLead.licenseKey || selectedLead.paymentId) && (
                <div className="p-4 rounded-xl bg-[#141415] border border-[#4f8df5]/25 space-y-2">
                  {selectedLead.licenseKey && (
                    <div className="flex justify-between items-center text-[12px]">
                      <span className="text-[#85858b]">Issued license key</span>
                      <span className="font-mono font-medium text-[#4f8df5] select-all">
                        {selectedLead.licenseKey}
                      </span>
                    </div>
                  )}
                  {selectedLead.paymentId && (
                    <div className="flex justify-between items-center text-[12px]">
                      <span className="text-[#85858b]">Razorpay payment ID</span>
                      <span className="font-mono text-[#ededed]">{selectedLead.paymentId}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Activity History Timeline */}
              <div>
                <h4 className="text-[13px] font-medium text-[#ededed] mb-3 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#4f8df5]" strokeWidth={1.5} />
                  Activity &amp; lifecycle history
                </h4>
                <div className="space-y-3 relative before:absolute before:left-2 before:top-2 before:bottom-2 before:w-px before:bg-white/[0.1] pl-6">
                  {Array.isArray(selectedLead.activityHistory) && selectedLead.activityHistory.length > 0 ? (
                    selectedLead.activityHistory.map((act: any, idx: number) => (
                      <div key={idx} className="relative">
                        <div className="absolute -left-6 top-1.5 w-2.5 h-2.5 rounded-full bg-[#4f8df5] border-2 border-[#19191b]" />
                        <div className="text-[12px] text-[#ededed] font-medium">{act.action}</div>
                        <div className="text-[11px] text-[#a1a1a6]">{act.details}</div>
                        <div className="text-[11px] text-[#85858b] mt-0.5 tabular-nums">
                          {new Date(act.timestamp).toLocaleString()}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-[12px] text-[#85858b]">
                      Lead initiated on checkout modal. No additional events logged.
                    </div>
                  )}
                </div>
              </div>

              {/* Status Override */}
              <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                <span className="text-[12px] text-[#85858b]">Override status:</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {["Verified", "Paid", "Interested", "Converted", "Cancelled"].map((st) => (
                    <button
                      key={st}
                      onClick={() => handleUpdateStatus(selectedLead.id, st)}
                      className={`px-2.5 py-1 rounded-md text-[12px] font-medium transition-colors border ${
                        (selectedLead.leadStatus || selectedLead.status) === st
                          ? "bg-[#4f8df5] border-[#4f8df5] text-white"
                          : "bg-[#141415] border-white/[0.08] hover:bg-[#232325] text-[#a1a1a6]"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add Manual Lead Modal */}
      <AnimatePresence>
        {showAddModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setShowAddModal(false)}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          >
            <motion.form
              initial={{ opacity: 0, y: 12, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.99 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleAddManualLead}
              className="bg-[#19191b] border border-white/[0.1] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                <h3 className="text-[15px] font-medium text-[#ededed] flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-[#4f8df5]" strokeWidth={1.5} />
                  Add Customer Lead
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="text-[#85858b] hover:text-[#ededed] p-1 rounded-md hover:bg-[#232325] transition-colors"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>

              <div className="space-y-3 text-[12px]">
                <div>
                  <label className="text-[#a1a1a6] font-medium block mb-1.5">
                    Customer name <span className="text-[#e5484d]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Rahul Sharma"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="w-full !px-3 !py-2 !bg-[#141415] !border !border-white/[0.08] !rounded-lg text-[#ededed] focus:outline-none focus:!border-[#4f8df5]/50"
                  />
                </div>

                <div>
                  <label className="text-[#a1a1a6] font-medium block mb-1.5">
                    Email address <span className="text-[#e5484d]">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. rahul@gmail.com"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="w-full !px-3 !py-2 !bg-[#141415] !border !border-white/[0.08] !rounded-lg text-[#ededed] focus:outline-none focus:!border-[#4f8df5]/50"
                  />
                </div>

                <div>
                  <label className="text-[#a1a1a6] font-medium block mb-1.5">Phone number</label>
                  <input
                    type="tel"
                    placeholder="+91 98765 43210"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className="w-full !px-3 !py-2 !bg-[#141415] !border !border-white/[0.08] !rounded-lg text-[#ededed] focus:outline-none focus:!border-[#4f8df5]/50"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[#a1a1a6] font-medium block mb-1.5">Plan</label>
                    <select
                      value={newPlan}
                      onChange={(e) => setNewPlan(e.target.value)}
                      className="w-full !px-3 !py-2 !bg-[#141415] !border !border-white/[0.08] !rounded-lg text-[#ededed] focus:outline-none focus:!border-[#4f8df5]/50 cursor-pointer"
                    >
                      <option value="starter">Starter / Basic</option>
                      <option value="pro">Pro Lifetime</option>
                      <option value="family">Family Bundle</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[#a1a1a6] font-medium block mb-1.5">Lead status</label>
                    <select
                      value={newStatus}
                      onChange={(e) => setNewStatus(e.target.value)}
                      className="w-full !px-3 !py-2 !bg-[#141415] !border !border-white/[0.08] !rounded-lg text-[#ededed] focus:outline-none focus:!border-[#4f8df5]/50 cursor-pointer"
                    >
                      <option value="Interested">Interested</option>
                      <option value="Verified">Verified (Paid)</option>
                      <option value="Converted">Converted</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-white/[0.08] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 bg-[#141415] border border-white/[0.08] hover:bg-[#232325] text-[#a1a1a6] hover:text-[#ededed] text-[12px] font-medium rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-[#4f8df5] hover:bg-[#3d7ce4] text-white font-medium text-[12px] rounded-lg transition-colors disabled:opacity-50"
                >
                  {isSubmitting ? "Saving..." : "Save customer lead"}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

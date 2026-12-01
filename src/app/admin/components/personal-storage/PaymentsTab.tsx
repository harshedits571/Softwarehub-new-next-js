"use client";

import React, { useState } from "react";
import { firestore as db } from "@/utils/firebase";
import { doc, updateDoc, deleteDoc } from "firebase/firestore";
import { motion, AnimatePresence } from "framer-motion";
import { useAdminDialog } from "../AdminDialogContext";
import {
  Search,
  Download,
  Receipt,
  Check,
  Copy,
  ShieldCheck,
  RotateCcw,
  FileText,
  Trash2,
  Printer,
  X,
} from "lucide-react";

export interface PaymentRecord {
  id: string;
  paymentId: string;
  orderId?: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  planId: "starter" | "pro" | "family" | string;
  planName?: string;
  amount: number; // in INR
  currency?: string;
  gateway: "razorpay" | "manual" | "stripe" | string;
  gatewayStatus: "captured" | "authorized" | "failed" | "refunded" | string;
  transactionDate: any;
  invoiceNumber?: string;
  refundStatus?: "none" | "requested" | "refunded" | string;
  licenseKey?: string;
  referralCode?: string;
  notes?: string;
}

interface PaymentsTabProps {
  payments: PaymentRecord[];
  onRefresh?: () => void;
}

export default function PaymentsTab({ payments, onRefresh }: PaymentsTabProps) {
  const { confirmDialog, alertDialog } = useAdminDialog();
  const [search, setSearch] = useState("");
  const [planFilter, setPlanFilter] = useState("all");
  const [refundFilter, setRefundFilter] = useState("all");
  const [pageSize, setPageSize] = useState<number>(25);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [selectedReceipt, setSelectedReceipt] = useState<PaymentRecord | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Helper date
  const formatDate = (val: any) => {
    if (!val) return "—";
    if (val.toDate) return val.toDate().toLocaleString();
    if (val.seconds) return new Date(val.seconds * 1000).toLocaleString();
    try {
      const d = new Date(val);
      return isNaN(d.getTime()) ? String(val) : d.toLocaleString();
    } catch {
      return String(val);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Filter payments
  const filteredPayments = payments.filter((p) => {
    if (planFilter !== "all" && p.planId?.toLowerCase() !== planFilter.toLowerCase()) return false;
    if (refundFilter !== "all") {
      const isRefunded = p.refundStatus === "refunded" || p.gatewayStatus === "refunded";
      if (refundFilter === "refunded" && !isRefunded) return false;
      if (refundFilter === "none" && isRefunded) return false;
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchName = p.customerName?.toLowerCase().includes(q);
      const matchEmail = p.customerEmail?.toLowerCase().includes(q);
      const matchPhone = p.customerPhone?.toLowerCase().includes(q);
      const matchPayId = p.paymentId?.toLowerCase().includes(q);
      const matchInv = p.invoiceNumber?.toLowerCase().includes(q);
      const matchKey = p.licenseKey?.toLowerCase().includes(q);
      if (!matchName && !matchEmail && !matchPhone && !matchPayId && !matchInv && !matchKey) return false;
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredPayments.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginatedPayments = filteredPayments.slice(startIndex, startIndex + pageSize);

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
  const totalRev = payments
    .filter((p) => p.refundStatus !== "refunded" && p.gatewayStatus !== "failed")
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const totalCount = payments.length;
  const aov = totalCount > 0 ? Math.round(totalRev / totalCount) : 0;
  const refundedCount = payments.filter((p) => p.refundStatus === "refunded").length;

  // CSV Export
  const exportCSV = () => {
    if (filteredPayments.length === 0) {
      void alertDialog({ title: "Nothing to export", message: "No transactions match the current filters.", variant: "info" });
      return;
    }
    const headers = [
      "Invoice Number",
      "Payment ID",
      "Order ID",
      "Customer Name",
      "Email",
      "Phone",
      "Plan",
      "Amount INR",
      "Gateway",
      "Status",
      "Refund Status",
      "Date",
      "License Key",
      "Referral Code",
    ];
    const rows = filteredPayments.map((p) => [
      `"${p.invoiceNumber || ""}"`,
      `"${p.paymentId || ""}"`,
      `"${p.orderId || ""}"`,
      `"${p.customerName || ""}"`,
      `"${p.customerEmail || ""}"`,
      `"${p.customerPhone || ""}"`,
      `"${p.planId || ""}"`,
      p.amount || 0,
      `"${p.gateway || "Razorpay"}"`,
      `"${p.gatewayStatus || "captured"}"`,
      `"${p.refundStatus || "none"}"`,
      `"${formatDate(p.transactionDate)}"`,
      `"${p.licenseKey || ""}"`,
      `"${p.referralCode || ""}"`,
    ]);
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `personal_cloud_payments_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Toggle Refund
  const handleToggleRefund = async (p: PaymentRecord) => {
    const isRefunded = p.refundStatus === "refunded";
    const newStatus = isRefunded ? "none" : "refunded";
    const ok = await confirmDialog({
      title: newStatus === "refunded" ? "Mark payment as refunded" : "Restore captured status",
      message: `Are you sure you want to mark payment ${p.paymentId} as ${
        newStatus === "refunded" ? "refunded" : "active / not refunded"
      }?`,
      confirmLabel: newStatus === "refunded" ? "Mark refunded" : "Mark active",
      variant: newStatus === "refunded" ? "warning" : "default",
    });
    if (!ok) return;

    try {
      await updateDoc(doc(db, "payments", p.id), {
        refundStatus: newStatus,
        gatewayStatus: newStatus === "refunded" ? "refunded" : "captured",
      });
      if (onRefresh) onRefresh();
    } catch (err: any) {
      await alertDialog({ title: "Update failed", message: "Error updating refund status: " + err.message, variant: "error" });
    }
  };

  // Delete Payment record
  const handleDeletePayment = async (p: PaymentRecord) => {
    const ok = await confirmDialog({
      title: "Delete payment record",
      message: `Are you sure you want to permanently delete payment record ${p.paymentId || p.id}?`,
      confirmLabel: "Delete record",
      variant: "danger",
    });
    if (!ok) return;

    try {
      await deleteDoc(doc(db, "payments", p.id));
      if (onRefresh) onRefresh();
    } catch (err: any) {
      await alertDialog({ title: "Delete failed", message: "Error deleting payment: " + err.message, variant: "error" });
    }
  };

  return (
    <div className="space-y-6 text-[#ededed]">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4">
          <span className="text-[12px] font-medium text-[#85858b] block mb-1">Settled revenue</span>
          <div className="text-[22px] font-medium text-[#4cc38a] tabular-nums">₹{totalRev.toLocaleString()}</div>
          <span className="text-[11px] text-[#85858b] mt-1 block">Net successful charges</span>
        </div>

        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4">
          <span className="text-[12px] font-medium text-[#85858b] block mb-1">Total transactions</span>
          <div className="text-[22px] font-medium text-[#4f8df5] tabular-nums">{totalCount}</div>
          <span className="text-[11px] text-[#85858b] mt-1 block">All time processed</span>
        </div>

        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4">
          <span className="text-[12px] font-medium text-[#85858b] block mb-1">Avg. order value</span>
          <div className="text-[22px] font-medium text-[#ededed] tabular-nums">₹{aov.toLocaleString()}</div>
          <span className="text-[11px] text-[#85858b] mt-1 block">Per customer spend</span>
        </div>

        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4">
          <span className="text-[12px] font-medium text-[#85858b] block mb-1">Refunds issued</span>
          <div className="text-[22px] font-medium text-[#e5484d] tabular-nums">{refundedCount}</div>
          <span className="text-[11px] text-[#85858b] mt-1 block">Cases settled</span>
        </div>
      </div>

      {/* Control Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-[#19191b] p-4 rounded-xl border border-white/[0.08]">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          {/* Search */}
          <div className="relative min-w-[240px] flex-1 max-w-md">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#85858b] pointer-events-none" strokeWidth={1.5} />
            <input
              type="text"
              placeholder="Search payment ID, email, invoice, name..."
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
            <option value="starter">Starter plan</option>
            <option value="pro">Pro plan</option>
            <option value="family">Family plan</option>
          </select>

          {/* Refund Filter */}
          <select
            value={refundFilter}
            onChange={(e) => {
              setRefundFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="!bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg text-[12px] !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50 cursor-pointer"
          >
            <option value="all">All statuses</option>
            <option value="none">Successful only</option>
            <option value="refunded">Refunded only</option>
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
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#141415] hover:bg-[#232325] text-[#ededed] text-[12px] border border-white/[0.08] transition-colors font-medium"
          >
            <Download className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.5} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Payments Ledger Table */}
      <div className="bg-[#19191b] rounded-xl border border-white/[0.08] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12px] border-collapse">
            <thead>
              <tr className="border-b border-white/[0.06] bg-[#141415] text-[#85858b] font-medium">
                <th className="py-3 px-4">Transaction / Invoice</th>
                <th className="py-3 px-4">Customer details</th>
                <th className="py-3 px-4">Purchased plan</th>
                <th className="py-3 px-4">Amount paid</th>
                <th className="py-3 px-4">Gateway</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Date &amp; time</th>
                <th className="py-3 px-4 text-right">Receipt / Invoice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {paginatedPayments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#85858b]">
                    <Receipt className="w-6 h-6 mx-auto mb-2.5 text-[#85858b]" strokeWidth={1.5} />
                    <span>No payments found matching the current criteria.</span>
                  </td>
                </tr>
              ) : (
                paginatedPayments.map((p) => {
                  const isRefunded = p.refundStatus === "refunded" || p.gatewayStatus === "refunded";
                  const invNum = p.invoiceNumber || `INV-${(p.paymentId || p.id).slice(-8).toUpperCase()}`;

                  return (
                    <tr key={p.id} className="hover:bg-[#232325]/50 transition-colors">
                      {/* Transaction / Invoice */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[#4f8df5] font-medium text-[11px]">
                            {p.paymentId || p.id}
                          </span>
                          <button
                            onClick={() => copyToClipboard(p.paymentId || p.id, p.id)}
                            className="text-[#85858b] hover:text-[#ededed] transition-colors p-0.5"
                            title="Copy payment ID"
                          >
                            {copiedId === p.id ? (
                              <Check className="w-3 h-3 text-[#4cc38a]" strokeWidth={1.75} />
                            ) : (
                              <Copy className="w-3 h-3" strokeWidth={1.5} />
                            )}
                          </button>
                        </div>
                        <span className="text-[11px] text-[#85858b] font-mono block mt-0.5">
                          #{invNum}
                        </span>
                      </td>

                      {/* Customer */}
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#ededed]">{p.customerName || "Customer"}</div>
                        <div className="text-[11px] text-[#85858b]">{p.customerEmail}</div>
                        {p.customerPhone && (
                          <div className="text-[11px] text-[#85858b] tabular-nums">{p.customerPhone}</div>
                        )}
                      </td>

                      {/* Purchased Plan */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-[#ededed] capitalize">
                            {p.planName || p.planId || "Starter"}
                          </span>
                          {p.referralCode && (
                            <span className="text-[10px] bg-[#4f8df5]/10 text-[#4f8df5] border border-[#4f8df5]/20 px-1.5 py-0.5 rounded font-mono">
                              {p.referralCode}
                            </span>
                          )}
                        </div>
                        {p.licenseKey && (
                          <div className="text-[11px] font-mono text-[#85858b] mt-0.5 truncate max-w-[140px]">
                            Key: {p.licenseKey}
                          </div>
                        )}
                      </td>

                      {/* Amount Paid */}
                      <td className="py-3 px-4 font-medium text-[#ededed] text-[13px] tabular-nums">
                        ₹{(p.amount || 0).toLocaleString()}
                      </td>

                      {/* Gateway */}
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#141415] text-[#a1a1a6] border border-white/[0.08] font-medium text-[11px]">
                          <ShieldCheck className="w-3 h-3 text-[#4f8df5]" strokeWidth={1.5} />
                          {p.gateway || "Razorpay"}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4">
                        {isRefunded ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#e5484d]/10 text-[#e5484d] border border-[#e5484d]/25">
                            <RotateCcw className="w-3 h-3" strokeWidth={1.5} />
                            Refunded
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#4cc38a]/10 text-[#4cc38a] border border-[#4cc38a]/25">
                            <Check className="w-3 h-3" strokeWidth={1.75} />
                            Captured
                          </span>
                        )}
                      </td>

                      {/* Date */}
                      <td className="py-3 px-4 text-[#85858b] text-[11px] whitespace-nowrap tabular-nums">
                        {formatDate(p.transactionDate)}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => setSelectedReceipt(p)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#141415] text-[#4f8df5] hover:bg-[#232325] border border-white/[0.08] transition-colors text-[11px] font-medium"
                          >
                            <FileText className="w-3 h-3" strokeWidth={1.5} />
                            <span>Invoice</span>
                          </button>
                          <button
                            onClick={() => handleToggleRefund(p)}
                            title={isRefunded ? "Mark as not refunded" : "Mark as refunded"}
                            className={`p-1.5 rounded-md transition-colors ${
                              isRefunded
                                ? "text-[#85858b] hover:text-[#ededed] hover:bg-[#232325]"
                                : "text-[#85858b] hover:text-[#e5a93c] hover:bg-[#e5a93c]/10"
                            }`}
                          >
                            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                          </button>
                          <button
                            onClick={() => handleDeletePayment(p)}
                            title="Delete payment record"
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
        {filteredPayments.length > 0 && (
          <div className="px-4 py-3 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#85858b]">
            <span className="tabular-nums">
              Showing {startIndex + 1}–{Math.min(startIndex + pageSize, filteredPayments.length)} of {filteredPayments.length} transactions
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

      {/* Tax Invoice & Printable Receipt Modal */}
      <AnimatePresence>
        {selectedReceipt && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setSelectedReceipt(null)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.99 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#19191b] border border-white/[0.1] rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
            >
              {/* Header with actions */}
              <div className="p-4 border-b border-white/[0.08] flex items-center justify-between bg-[#141415]">
                <span className="font-medium text-[#ededed] text-[13px] flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#4f8df5]" strokeWidth={1.5} />
                  Official Payment Receipt &amp; Tax Invoice
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => window.print()}
                    className="px-3 py-1.5 rounded-lg bg-[#4f8df5] hover:bg-[#3d7ce4] text-white text-[12px] font-medium transition-colors inline-flex items-center gap-1.5"
                  >
                    <Printer className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>Print / PDF</span>
                  </button>
                  <button
                    onClick={() => setSelectedReceipt(null)}
                    className="p-1.5 rounded-lg hover:bg-[#232325] text-[#85858b] hover:text-[#ededed] transition-colors"
                    aria-label="Close receipt modal"
                  >
                    <X className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                </div>
              </div>

              {/* Printable Receipt Paper Container */}
              <div className="p-6 overflow-y-auto space-y-6 text-[#a1a1a6] print:text-black print:bg-white bg-[#141415]">
                {/* Brand & Invoice Meta */}
                <div className="flex items-start justify-between border-b border-white/[0.08] pb-5">
                  <div>
                    <h2 className="text-[18px] font-medium text-[#ededed] tracking-tight">
                      SoftwareHubs
                    </h2>
                    <p className="text-[12px] text-[#a1a1a6] mt-0.5">Personal Cloud Storage System</p>
                    <p className="text-[11px] text-[#85858b]">support@softwarehubs.in · softwarehubs.in</p>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] font-medium text-[#4f8df5] bg-[#4f8df5]/10 px-2.5 py-0.5 rounded-md border border-[#4f8df5]/25">
                      Tax invoice
                    </span>
                    <div className="text-[13px] font-mono font-medium text-[#ededed] mt-2">
                      #{selectedReceipt.invoiceNumber || `INV-${(selectedReceipt.paymentId || selectedReceipt.id).slice(-8).toUpperCase()}`}
                    </div>
                    <div className="text-[11px] text-[#85858b] mt-0.5 tabular-nums">
                      Date: {formatDate(selectedReceipt.transactionDate)}
                    </div>
                  </div>
                </div>

                {/* Billed To */}
                <div className="grid grid-cols-2 gap-4 text-[12px]">
                  <div>
                    <span className="text-[11px] text-[#85858b] block mb-1">Billed to customer</span>
                    <div className="text-[#ededed] font-medium text-[14px]">
                      {selectedReceipt.customerName || "Customer"}
                    </div>
                    <div className="text-[#a1a1a6]">{selectedReceipt.customerEmail}</div>
                    {selectedReceipt.customerPhone && (
                      <div className="text-[#a1a1a6] tabular-nums">{selectedReceipt.customerPhone}</div>
                    )}
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] text-[#85858b] block mb-1">Payment gateway details</span>
                    <div className="text-[#ededed]">Method: {selectedReceipt.gateway || "Razorpay"}</div>
                    <div className="font-mono text-[11px] text-[#4f8df5]">{selectedReceipt.paymentId}</div>
                    <div className="text-[#4cc38a] font-medium text-[11px] mt-0.5">
                      Status: Paid &amp; verified
                    </div>
                  </div>
                </div>

                {/* Items Table */}
                <div className="border border-white/[0.08] rounded-xl overflow-hidden bg-[#19191b]">
                  <table className="w-full text-left text-[12px] border-collapse">
                    <thead className="border-b border-white/[0.06] bg-[#141415] text-[#85858b] font-medium">
                      <tr>
                        <th className="py-2.5 px-3.5">Item &amp; description</th>
                        <th className="py-2.5 px-3.5 text-center">Qty</th>
                        <th className="py-2.5 px-3.5 text-right">Price</th>
                        <th className="py-2.5 px-3.5 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      <tr>
                        <td className="py-3 px-3.5">
                          <div className="text-[#ededed] font-medium capitalize">
                            Personal Cloud — {selectedReceipt.planName || selectedReceipt.planId || "Starter"} License
                          </div>
                          <div className="text-[11px] text-[#85858b] mt-0.5">
                            Lifetime software license for Windows PC storage
                          </div>
                          {selectedReceipt.licenseKey && (
                            <div className="font-mono text-[11px] text-[#4f8df5] mt-1">
                              License key: {selectedReceipt.licenseKey}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3.5 text-center text-[#a1a1a6] tabular-nums">1</td>
                        <td className="py-3 px-3.5 text-right text-[#a1a1a6] tabular-nums">
                          ₹{selectedReceipt.amount}
                        </td>
                        <td className="py-3 px-3.5 text-right text-[#ededed] font-medium tabular-nums">
                          ₹{selectedReceipt.amount}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Total Calculation */}
                <div className="flex justify-end text-[12px]">
                  <div className="w-64 space-y-1.5 border-t border-white/[0.08] pt-3">
                    <div className="flex justify-between text-[#85858b]">
                      <span>Subtotal</span>
                      <span className="tabular-nums">₹{selectedReceipt.amount}</span>
                    </div>
                    <div className="flex justify-between text-[#85858b]">
                      <span>GST / taxes</span>
                      <span>Included (0%)</span>
                    </div>
                    <div className="flex justify-between text-[#ededed] font-medium text-[14px] pt-2 border-t border-white/[0.08]">
                      <span>Total paid</span>
                      <span className="text-[#4cc38a] tabular-nums">₹{selectedReceipt.amount} INR</span>
                    </div>
                  </div>
                </div>

                {/* Footer Note */}
                <div className="border-t border-white/[0.08] pt-4 text-center text-[11px] text-[#85858b]">
                  Electronically generated receipt for your Personal Cloud software license. For support, reach out to support@softwarehubs.in.
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import { collection, doc, getDocs, getDoc, setDoc, addDoc, deleteDoc, query, where, Timestamp, onSnapshot } from "firebase/firestore";
import { firestore } from "../../../utils/firebase";
import { User } from "firebase/auth";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useAdminDialog } from "./AdminDialogContext";
import {
  Plus,
  X,
  Crown,
  Layers,
  CheckCircle2,
  AlertTriangle,
  Info,
  Check,
  Image as ImageIcon,
  Download,
  Sparkles,
  SlidersHorizontal,
} from "lucide-react";

interface ProductManagerProps {
  category: string;
  currentUser: User | null;
  isSubAdmin: boolean;
  importedItem?: any;
  clearImportedItem?: () => void;
}

interface Version {
  Name: string;
  Link: string;
}

interface Feature {
  title: string;
  description: string;
  imageUrl: string;
}

interface SubItem {
  Title: string;
  Link: string;
  isPro?: boolean;
}

interface ProductItem {
  id?: string;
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
  features?: Feature[];
  hasSubItems?: boolean;
  subItemsButtonText?: string;
  subItemsPageTitle?: string;
  subItemsPageDescription?: string;
  subItems?: SubItem[];
  Versions?: Version[];
  ownerUid?: string;
  vendorId?: string;
  creatorId?: string;
}

const CATEGORY_NAMES: Record<string, string> = {
  adobeSoftware: "Adobe Software",
  plugins: "Plugins",
  scripts: "Scripts & Extensions",
  assets: "Assets",
  utilities: "Utilities & Other Software",
  courses: "Courses",
  simplePluginsList: "100+ Plugins List",
};

export default function ProductManager({ category, currentUser, isSubAdmin, importedItem, clearImportedItem }: ProductManagerProps) {
  const [items, setItems] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  // Modal / Form States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<"general" | "media" | "downloads" | "features">("general");
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form Field States
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [downloadDescription, setDownloadDescription] = useState("");
  const [imageURL, setImageURL] = useState("");
  const [downloadLink, setDownloadLink] = useState("");
  const [isPro, setIsPro] = useState(false);
  const [price, setPrice] = useState(0);
  const [priceUSD, setPriceUSD] = useState(0);
  const [compatibleWith, setCompatibleWith] = useState<string[]>([]);
  const [videoUrl, setVideoUrl] = useState("");
  const [presetListInput, setPresetListInput] = useState("");
  const [extraImagesInput, setExtraImagesInput] = useState("");
  const [features, setFeatures] = useState<Feature[]>([]);
  const [hasSubItems, setHasSubItems] = useState(false);
  const [subItemsButtonText, setSubItemsButtonText] = useState("");
  const [subItemsPageTitle, setSubItemsPageTitle] = useState("");
  const [subItemsPageDescription, setSubItemsPageDescription] = useState("");
  const [subItems, setSubItems] = useState<SubItem[]>([]);
  const [versions, setVersions] = useState<Version[]>([]);
  const [targetCollection, setTargetCollection] = useState(category);

  const [toasts, setToasts] = useState<{ id: string; msg: string; type: "success" | "error" | "info" }[]>([]);
  const { confirmDialog, promptDialog } = useAdminDialog();
  const showToast = (msg: string, type: "success" | "error" | "info" = "info") => {
    const toastId = Math.random().toString(36).substr(2, 9);
    setToasts((prev) => [...prev, { id: toastId, msg, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== toastId));
    }, 4000);
  };

  // Load items from Firebase using onSnapshot for real-time updates
  useEffect(() => {
    setLoading(true);
    let isMounted = true;

    const q = query(
      collection(firestore, "products"),
      where("Category", "==", category)
    );

    const unsub = onSnapshot(q, (snap) => {
      if (!isMounted) return;
      const list: ProductItem[] = [];
      snap.forEach((docSnap) => {
        list.push({
          id: docSnap.id,
          ...(docSnap.data() as ProductItem),
        });
      });
      setItems(list);
      setLoading(false);
    }, (err) => {
      console.error("Error loading products:", err);
      if (isMounted) setLoading(false);
    });

    setTargetCollection(category);

    return () => {
      isMounted = false;
      unsub();
    };
  }, [category]);

  useEffect(() => {

    if (importedItem && importedItem.collection === category) {
      openFormModal(importedItem);
      if (clearImportedItem) clearImportedItem();
    }
  }, [category, importedItem]);

  const logActivity = async (action: string, col: string, itemName: string) => {
    try {
      if (!currentUser) return;
      await addDoc(collection(firestore, "auditLogs"), {
        adminEmail: currentUser.email || "Unknown Admin",
        action,
        collection: col,
        itemName,
        timestamp: Timestamp.now(),
      });
    } catch (err) {
      console.error("Failed to log activity:", err);
    }
  };

  // Delete product
  const handleDelete = async (id: string, itemTitle: string) => {
    if (isSubAdmin) {
      showToast("Access Denied: Sub-admins are not allowed to delete items.", "error");
      return;
    }
    const ok = await confirmDialog({
      title: "Delete product",
      message: `Are you sure you want to delete "${itemTitle}"?`,
      confirmLabel: "Delete",
      variant: "danger",
    });
    if (!ok) return;

    try {
      const docRef = doc(firestore, "products", id);
      await deleteDoc(docRef);
      await logActivity("Deleted Item", category, itemTitle);
      showToast("Item deleted successfully.", "success");
    } catch (err: any) {
      console.error("Error deleting item:", err);
      showToast("Failed to delete item: " + err.message, "error");
    }
  };

  // Open modal for Create/Edit
  const openFormModal = (item: ProductItem | null = null) => {
    if (item) {
      setEditingId(item.id || null);
      setTitle(item.Title);
      setDescription(item.Description || "");
      setDownloadDescription(item.DownloadDescription || "");
      setImageURL(item.ImageURL || "");
      setDownloadLink(item.DownloadLink || "");
      setIsPro(item.isPro || false);
      setPrice(item.price || 0);
      setPriceUSD(item.priceUSD || 0);
      setCompatibleWith(item.compatibleWith || []);
      setVideoUrl(item.videoUrl || "");
      setPresetListInput(item.presetList ? item.presetList.join("\n") : "");
      setExtraImagesInput(item.extraImages ? item.extraImages.join("\n") : "");
      setFeatures(item.features || []);
      setHasSubItems(item.hasSubItems || false);
      setSubItemsButtonText(item.subItemsButtonText || "");
      setSubItemsPageTitle(item.subItemsPageTitle || "");
      setSubItemsPageDescription(item.subItemsPageDescription || "");
      setSubItems(item.subItems || []);
      setVersions(item.Versions || []);
      setTargetCollection(category);
    } else {
      setEditingId(null);
      setTitle("");
      setDescription("");
      setDownloadDescription("");
      setImageURL("");
      setDownloadLink("");
      setIsPro(false);
      setPrice(0);
      setPriceUSD(0);
      setCompatibleWith([]);
      setVideoUrl("");
      setPresetListInput("");
      setExtraImagesInput("");
      setFeatures([]);
      setHasSubItems(false);
      setSubItemsButtonText("");
      setSubItemsPageTitle("");
      setSubItemsPageDescription("");
      setSubItems([]);
      setVersions([]);
      setTargetCollection(category);
    }
    setModalTab("general");
    setIsModalOpen(true);
  };

  // Submit Product Form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setModalTab("general");
      showToast("Product title is required.", "error");
      return;
    }
    if (
      (targetCollection === "simplePluginsList" ||
        targetCollection === "assets" ||
        targetCollection === "courses") &&
      !downloadLink.trim()
    ) {
      setModalTab("downloads");
      showToast("Download link URL is required.", "error");
      return;
    }

    const presetList = presetListInput
      .split("\n")
      .map((t) => t.trim())
      .filter((t) => t);
    const extraImages = extraImagesInput
      .split("\n")
      .map((t) => t.trim())
      .filter((t) => t);

    const data: ProductItem = {
      Title: title,
      price,
      priceUSD,
      isPro,
      compatibleWith,
      videoUrl,
      presetList,
      extraImages,
      features: features.filter((f) => f.title || f.description || f.imageUrl),
    };

    if (hasSubItems) {
      data.hasSubItems = true;
      data.subItemsButtonText = subItemsButtonText;
      data.subItemsPageTitle = subItemsPageTitle;
      data.subItemsPageDescription = subItemsPageDescription;
      data.subItems = subItems;
    } else {
      data.hasSubItems = false;
      data.subItems = undefined;
    }

    if (targetCollection === "simplePluginsList") {
      data.DownloadLink = downloadLink;
    } else if (targetCollection === "assets" || targetCollection === "courses") {
      data.Description = description;
      data.DownloadDescription = downloadDescription;
      data.ImageURL = imageURL;
      data.DownloadLink = downloadLink;
    } else {
      data.Description = description;
      data.DownloadDescription = downloadDescription;
      data.ImageURL = imageURL;
      data.Versions = versions;
    }

    try {
      // Clean undefined fields from data object for Firebase compatibility
      const cleanData = JSON.parse(JSON.stringify(data));
      cleanData.Category = targetCollection;
      cleanData.status = "approved";

      if (editingId) {
        const docRef = doc(firestore, "products", editingId);
        await setDoc(docRef, cleanData, { merge: true });
        await logActivity("Edited Item", targetCollection, title);
      } else {
        if (currentUser) {
          cleanData.ownerUid = currentUser.uid;
          cleanData.vendorId = currentUser.uid;
          cleanData.creatorId = currentUser.uid;
        }
        await addDoc(collection(firestore, "products"), cleanData);
        await logActivity("Added Item", targetCollection, title);
      }

      showToast("Product saved successfully.", "success");
      setIsModalOpen(false);
    } catch (err: any) {
      console.error("Error saving product:", err);
      showToast("Failed to save product: " + err.message, "error");
    }
  };

  const [pageSize, setPageSize] = useState<number>(25);
  const [currentPage, setCurrentPage] = useState<number>(1);

  const filteredItems = items.filter((item) =>
    item.Title.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginatedItems = filteredItems.slice(startIndex, startIndex + pageSize);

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

  return (
    <div className="space-y-6 text-[#ededed]">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-medium tracking-[-0.01em]">{CATEGORY_NAMES[category] || category}</h2>
          <p className="text-[#a1a1a6] text-xs mt-1">Catalog items in this category</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <div className="flex items-center gap-1 bg-[#19191b] border border-white/[0.08] rounded-lg p-1 text-xs">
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
          <input
            type="text"
            placeholder="Search items"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="!bg-[#19191b] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-xs text-[#ededed] focus:!border-[#4f8df5] flex-1 sm:flex-none sm:w-52 md:w-64"
          />
          <button
            onClick={() => openFormModal(null)}
            className="h-9 px-4 bg-[#ededed] hover:bg-white text-[#141415] font-medium text-xs rounded-lg transition-colors inline-flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Add item</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="h-64 rounded-xl bg-[#19191b] border border-white/[0.08] skeleton-shimmer" />
      ) : (
        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#0f0f10] text-[#85858b] text-xs">
                  <th className="px-5 py-3 font-medium">Preview</th>
                  <th className="px-5 py-3 font-medium">Title</th>
                  <th className="px-5 py-3 font-medium">Price</th>
                  <th className="px-5 py-3 font-medium">Tier</th>
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-xs">
                {paginatedItems.length > 0 ? (
                  paginatedItems.map((item) => (
                    <tr key={item.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-5 py-3.5">
                        {item.ImageURL ? (
                          <img
                            src={item.ImageURL}
                            alt={item.Title}
                            className="w-10 h-10 object-cover rounded-lg border border-white/[0.08] bg-[#141415]"
                          />
                        ) : (
                          <div className="w-10 h-10 bg-[#232325] border border-white/[0.08] rounded-lg flex items-center justify-center font-mono text-[11px] text-[#85858b]">
                            N/A
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="font-medium text-[#ededed] truncate max-w-xs block">
                          {item.Title}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-[#a1a1a6] tabular-nums">
                        ₹{item.price || 0} / ${item.priceUSD || 0}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[11px] border ${item.isPro
                              ? "bg-[#e5a93c]/10 border-[#e5a93c]/25 text-[#e5a93c]"
                              : "bg-[#4cc38a]/10 border-[#4cc38a]/25 text-[#4cc38a]"
                            }`}
                        >
                          {item.isPro ? "Pro" : "Free"}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right space-x-2 shrink-0 whitespace-nowrap">
                        <button
                          onClick={() => openFormModal(item)}
                          className="h-7 px-2.5 bg-[#232325] hover:bg-[#ededed] border border-white/[0.08] rounded-md text-xs font-medium text-[#ededed] hover:text-[#141415] transition-colors"
                        >
                          Edit
                        </button>
                        {!isSubAdmin && (
                          <button
                            onClick={() => handleDelete(item.id!, item.Title)}
                            className="h-7 px-2.5 bg-[#e5484d]/10 hover:bg-[#e5484d] hover:text-white border border-[#e5484d]/25 rounded-md text-xs font-medium text-[#e5484d] transition-colors"
                          >
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="px-5 py-12 text-center text-[#85858b] text-xs">
                      No items in this category.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {filteredItems.length > 0 && (
            <div className="px-4 py-3 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#85858b]">
              <span className="tabular-nums">
                Showing {startIndex + 1}–{Math.min(startIndex + pageSize, filteredItems.length)} of {filteredItems.length} items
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
      )}

      {/* Editor Modal Popup */}
      {isModalOpen && typeof document !== "undefined" && createPortal(
        <div
          onClick={() => setIsModalOpen(false)}
          className="fixed inset-0 z-[999] flex items-center justify-center p-3 md:p-6 bg-black/75 backdrop-blur-sm"
        >
          <motion.form
            initial={{ opacity: 0, y: 12, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.99 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSubmit}
            className="bg-[#19191b] border border-white/[0.1] rounded-2xl w-full max-w-3xl max-h-[86vh] flex flex-col overflow-hidden relative shadow-[0_24px_48px_rgba(0,0,0,0.65)]"
          >
            {/* Sticky Header */}
            <div className="px-6 pt-5 pb-4 border-b border-white/[0.08] shrink-0">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close modal"
                className="absolute top-4 right-4 text-[#85858b] hover:text-[#ededed] p-2 rounded-lg hover:bg-[#232325] transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>

              <div className="flex items-center gap-2.5 pr-8">
                <h3 className="text-[17px] font-medium text-[#ededed]">
                  {editingId ? "Edit item" : "Add item"}
                </h3>
                <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#141415] border border-white/[0.08] text-[#a1a1a6]">
                  {CATEGORY_NAMES[targetCollection] || targetCollection}
                </span>
              </div>

              {/* Modal Section Tabs */}
              <div className="grid grid-cols-2 sm:flex items-center gap-1 mt-4 bg-[#141415] p-1 rounded-xl border border-white/[0.06]">
                {([
                  { id: "general", label: "General", Icon: SlidersHorizontal, show: true },
                  { id: "media", label: "Media & notes", Icon: ImageIcon, show: targetCollection !== "simplePluginsList" },
                  {
                    id: "downloads",
                    label: "Downloads",
                    Icon: Download,
                    badge:
                      targetCollection === "simplePluginsList" ||
                      targetCollection === "assets" ||
                      targetCollection === "courses"
                        ? undefined
                        : versions.length + (hasSubItems ? subItems.length : 0),
                    show: true,
                  },
                  {
                    id: "features",
                    label: "Features",
                    Icon: Sparkles,
                    badge: features.length,
                    show: targetCollection !== "simplePluginsList",
                  },
                ] as const)
                  .filter((t) => t.show)
                  .map((tab) => {
                    const active = modalTab === tab.id;
                    const IconComp = tab.Icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setModalTab(tab.id)}
                        className={`relative sm:flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] sm:text-[12px] font-medium transition-colors whitespace-nowrap ${
                          active ? "text-[#ededed]" : "text-[#85858b] hover:text-[#ededed]"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="product-modal-tab"
                            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                            className="absolute inset-0 bg-[#232325] border border-white/[0.08] rounded-lg"
                          />
                        )}
                        <IconComp className="relative z-10 w-3.5 h-3.5" strokeWidth={1.5} />
                        <span className="relative z-10">{tab.label}</span>
                        {"badge" in tab && typeof tab.badge === "number" && tab.badge > 0 && (
                          <span
                            className={`relative z-10 text-[10px] px-1.5 py-0.2 rounded tabular-nums ${
                              active ? "bg-[#4f8df5]/20 text-[#4f8df5]" : "bg-[#19191b] text-[#85858b]"
                            }`}
                          >
                            {tab.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
              </div>
            </div>

            {/* Scrollable Form Body */}
            <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-5 custom-scrollbar">
              {modalTab === "general" && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="block text-[12px] font-medium text-[#a1a1a6]">Target section</label>
                      <select
                        value={targetCollection}
                        onChange={(e) => setTargetCollection(e.target.value)}
                        className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2.5 text-[12px] text-[#ededed] focus:!border-[#4f8df5] cursor-pointer"
                      >
                        {Object.entries(CATEGORY_NAMES).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-[12px] font-medium text-[#a1a1a6]">
                        Product title <span className="text-[#e5484d]">*</span>
                      </label>
                      <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="e.g. Photoshop Pro Extension"
                        className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2.5 text-[12px] text-[#ededed] focus:!border-[#4f8df5]"
                      />
                    </div>
                  </div>

                  {/* Pro Toggle */}
                  <div className="bg-[#141415] border border-white/[0.08] rounded-xl p-3.5 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-[#232325] border border-white/[0.08] flex items-center justify-center text-[#e5a93c]">
                        <Crown className="w-4 h-4" strokeWidth={1.5} />
                      </div>
                      <div>
                        <p className="text-[#ededed] font-medium text-[12px]">Pro membership required</p>
                        <p className="text-[#85858b] text-[11px]">Restrict download to paid Pro members</p>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isPro}
                        onChange={(e) => setIsPro(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-10 h-5 bg-[#2c2c30] rounded-full peer peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[#ededed] after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#4f8df5]" />
                    </label>
                  </div>

                  {/* Supported Software Pill Toggles */}
                  <div className="bg-[#141415] border border-white/[0.08] rounded-xl p-4 space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-[#232325] border border-white/[0.08] flex items-center justify-center text-[#85858b]">
                        <Layers className="w-4 h-4" strokeWidth={1.5} />
                      </div>
                      <div>
                        <p className="text-[#ededed] font-medium text-[12px]">Supported software</p>
                        <p className="text-[#85858b] text-[11px]">Select compatible host applications</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {([
                        { id: "afterEffects", label: "After Effects" },
                        { id: "premierePro", label: "Premiere Pro" },
                        { id: "photoshop", label: "Photoshop" },
                        { id: "illustrator", label: "Illustrator" },
                        { id: "davinciResolve", label: "DaVinci Resolve" },
                      ]).map((sw) => {
                        const checked = compatibleWith.includes(sw.id);
                        return (
                          <button
                            key={sw.id}
                            type="button"
                            onClick={() => {
                              if (!checked) {
                                setCompatibleWith([...compatibleWith.filter((c) => c !== "all"), sw.id]);
                              } else {
                                setCompatibleWith(compatibleWith.filter((c) => c !== sw.id));
                              }
                            }}
                            className={`flex items-center gap-2 rounded-lg px-3 py-2 text-[12px] border transition-colors text-left ${
                              checked
                                ? "bg-[#232325] border-[#4f8df5]/50 text-[#ededed] font-medium"
                                : "bg-[#19191b] border-white/[0.06] text-[#a1a1a6] hover:border-white/[0.14]"
                            }`}
                          >
                            <span
                              className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                                checked
                                  ? "bg-[#4f8df5] border-[#4f8df5] text-white"
                                  : "bg-[#141415] border-white/[0.15]"
                              }`}
                            >
                              {checked && <Check className="w-3 h-3" strokeWidth={2.5} />}
                            </span>
                            <span className="truncate">{sw.label}</span>
                          </button>
                        );
                      })}
                      {(() => {
                        const allChecked = compatibleWith.includes("all");
                        return (
                          <button
                            type="button"
                            onClick={() => setCompatibleWith(allChecked ? [] : ["all"])}
                            className={`flex items-center gap-2 rounded-lg px-3 py-2 text-[12px] border transition-colors text-left ${
                              allChecked
                                ? "bg-[#232325] border-[#4f8df5]/50 text-[#ededed] font-medium"
                                : "bg-[#19191b] border-white/[0.06] text-[#a1a1a6] hover:border-white/[0.14]"
                            }`}
                          >
                            <span
                              className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                                allChecked
                                  ? "bg-[#4f8df5] border-[#4f8df5] text-white"
                                  : "bg-[#141415] border-white/[0.15]"
                              }`}
                            >
                              {allChecked && <Check className="w-3 h-3" strokeWidth={2.5} />}
                            </span>
                            <span className="truncate">All software</span>
                          </button>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Prices */}
                  <div className="space-y-1.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-[12px] font-medium text-[#a1a1a6]">Custom price (INR)</label>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#85858b] font-mono text-[12px] z-20">
                            ₹
                          </span>
                          <input
                            type="number"
                            value={price}
                            onChange={(e) => setPrice(Number(e.target.value))}
                            className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2.5 !pl-7 text-[12px] text-[#ededed] focus:!border-[#4f8df5] tabular-nums"
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-[12px] font-medium text-[#a1a1a6]">Custom price (USD)</label>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#85858b] font-mono text-[12px] z-20">
                            $
                          </span>
                          <input
                            type="number"
                            step="0.01"
                            value={priceUSD}
                            onChange={(e) => setPriceUSD(Number(e.target.value))}
                            className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2.5 !pl-7 text-[12px] text-[#ededed] focus:!border-[#4f8df5] tabular-nums"
                          />
                        </div>
                      </div>
                    </div>
                    <p className="text-[11px] text-[#85858b]">
                      Set to 0 to use the standard Free/Pro system, or enter an amount to sell individually.
                    </p>
                  </div>

                  {targetCollection !== "simplePluginsList" && (
                    <div className="space-y-1.5">
                      <label className="block text-[12px] font-medium text-[#a1a1a6]">Description</label>
                      <textarea
                        rows={3}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Enter product description..."
                        className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2.5 text-[12px] text-[#ededed] focus:!border-[#4f8df5] resize-none"
                      />
                    </div>
                  )}
                </div>
              )}

              {modalTab === "media" && targetCollection !== "simplePluginsList" && (
                <div className="space-y-5">
                  {/* Thumbnail image */}
                  <div className="bg-[#141415] p-4 rounded-xl border border-white/[0.08] space-y-3">
                    <label className="block text-[12px] font-medium text-[#a1a1a6]">Thumbnail image</label>
                    <div className="flex items-start gap-4">
                      <div className="w-20 h-20 rounded-xl border border-white/[0.08] bg-[#19191b] overflow-hidden flex flex-col items-center justify-center shrink-0">
                        {imageURL.trim() ? (
                          <img src={imageURL} alt="Preview" className="w-full h-full object-cover" />
                        ) : (
                          <>
                            <ImageIcon className="w-5 h-5 text-[#85858b]" strokeWidth={1.5} />
                            <span className="text-[10px] text-[#85858b] mt-1">No image</span>
                          </>
                        )}
                      </div>
                      <div className="flex-1 space-y-2.5">
                        <input
                          type="text"
                          value={imageURL}
                          onChange={(e) => setImageURL(e.target.value)}
                          placeholder="Paste image URL"
                          className="w-full !bg-[#19191b] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-[12px] text-[#ededed] focus:!border-[#4f8df5]"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const url = await promptDialog({
                              title: "Thumbnail image URL",
                              message: "Paste a direct image URL for this item's thumbnail.",
                              placeholder: "https://...",
                              defaultValue: imageURL,
                              confirmLabel: "Apply URL",
                            });
                            if (url) setImageURL(url);
                          }}
                          className="w-full h-8 bg-[#232325] hover:bg-[#2c2c30] border border-white/[0.08] text-[#ededed] font-medium rounded-lg transition-colors text-[12px]"
                        >
                          Enter URL from prompt
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Installation / download notes */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center">
                      <label className="block text-[12px] font-medium text-[#a1a1a6]">Installation / download notes</label>
                      <button
                        type="button"
                        onClick={() => setDownloadDescription(description)}
                        className="text-[11px] bg-[#232325] hover:bg-[#2c2c30] text-[#ededed] px-2.5 py-1 rounded-md border border-white/[0.08] transition-colors"
                      >
                        Copy from description
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      value={downloadDescription}
                      onChange={(e) => setDownloadDescription(e.target.value)}
                      placeholder="Enter setup or download instructions..."
                      className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2.5 text-[12px] text-[#ededed] focus:!border-[#4f8df5]"
                    />
                  </div>

                  {/* Extra images & Preset list */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[12px] text-[#a1a1a6] font-medium block">Extra images (one per line)</label>
                      <textarea
                        rows={3}
                        value={extraImagesInput}
                        onChange={(e) => setExtraImagesInput(e.target.value)}
                        placeholder="https://link1.png"
                        className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-[12px] text-[#ededed] focus:!border-[#4f8df5] resize-none font-mono"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[12px] text-[#a1a1a6] font-medium block">Preset list (one per line)</label>
                      <textarea
                        rows={3}
                        value={presetListInput}
                        onChange={(e) => setPresetListInput(e.target.value)}
                        placeholder="Preset pack 1"
                        className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-[12px] text-[#ededed] focus:!border-[#4f8df5] resize-none"
                      />
                    </div>
                  </div>

                  {/* YouTube preview link */}
                  <div className="space-y-1.5">
                    <label className="text-[12px] text-[#a1a1a6] font-medium block">YouTube preview link (optional)</label>
                    <input
                      type="url"
                      value={videoUrl}
                      onChange={(e) => setVideoUrl(e.target.value)}
                      placeholder="https://youtube.com/embed/..."
                      className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2.5 text-[12px] text-[#ededed] focus:!border-[#4f8df5]"
                    />
                  </div>
                </div>
              )}

              {modalTab === "downloads" && (
                <div className="space-y-5">
                  {targetCollection === "simplePluginsList" ||
                  targetCollection === "assets" ||
                  targetCollection === "courses" ? (
                    <div className="space-y-4">
                      <div className="space-y-1.5">
                        <label className="block text-[12px] font-medium text-[#a1a1a6]">
                          Download link URL <span className="text-[#e5484d]">*</span>
                        </label>
                        <input
                          type="url"
                          value={downloadLink}
                          onChange={(e) => setDownloadLink(e.target.value)}
                          placeholder="https://..."
                          className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2.5 text-[12px] text-[#ededed] focus:!border-[#4f8df5]"
                        />
                      </div>
                      {targetCollection !== "simplePluginsList" && (
                        <div className="space-y-1.5">
                          <label className="block text-[12px] font-medium text-[#a1a1a6]">Download panel description</label>
                          <input
                            type="text"
                            value={downloadDescription}
                            onChange={(e) => setDownloadDescription(e.target.value)}
                            placeholder="e.g. Direct archive download"
                            className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2.5 text-[12px] text-[#ededed] focus:!border-[#4f8df5]"
                          />
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <label className="text-[13px] text-[#ededed] font-medium block">Download versions</label>
                          <p className="text-[11px] text-[#85858b]">Add one or more build versions and direct links</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setVersions([...versions, { Name: "", Link: "" }])}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#232325] hover:bg-white/[0.12] border border-white/[0.08] text-[#ededed] font-medium text-[12px] transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5 text-[#4f8df5]" strokeWidth={1.75} />
                          <span>Add version</span>
                        </button>
                      </div>

                      {versions.length === 0 ? (
                        <div className="py-8 text-center text-[12px] text-[#85858b] bg-[#141415] border border-dashed border-white/[0.08] rounded-xl">
                          No versions added yet. Click &ldquo;Add version&rdquo; to attach a download link.
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {versions.map((ver, idx) => (
                            <div
                              key={idx}
                              className="flex flex-col sm:flex-row gap-2 sm:items-center bg-[#141415] p-3 rounded-xl border border-white/[0.06]"
                            >
                              <input
                                type="text"
                                placeholder="Version name (e.g. v2025)"
                                value={ver.Name}
                                onChange={(e) => {
                                  const copy = [...versions];
                                  copy[idx].Name = e.target.value;
                                  setVersions(copy);
                                }}
                                className="!bg-[#19191b] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-[12px] text-[#ededed] w-full sm:w-1/3"
                              />
                              <div className="flex gap-2 w-full sm:flex-1">
                                <input
                                  type="url"
                                  placeholder="Direct download link URL"
                                  value={ver.Link}
                                  onChange={(e) => {
                                    const copy = [...versions];
                                    copy[idx].Link = e.target.value;
                                    setVersions(copy);
                                  }}
                                  className="!bg-[#19191b] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-[12px] text-[#ededed] w-full"
                                />
                                <button
                                  type="button"
                                  onClick={() => setVersions(versions.filter((_, i) => i !== idx))}
                                  className="text-[#85858b] hover:text-[#e5484d] px-2.5 rounded-lg bg-[#19191b] border border-white/[0.08] transition-colors"
                                  aria-label="Remove version"
                                >
                                  <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {targetCollection !== "simplePluginsList" && (
                    <div className="space-y-4 border-t border-white/[0.08] pt-5">
                      <div className="flex items-center justify-between bg-[#141415] border border-white/[0.08] rounded-xl p-3.5">
                        <div>
                          <p className="text-[12px] text-[#ededed] font-medium">Contains sub-items (package sets)</p>
                          <p className="text-[11px] text-[#85858b]">Bundle multiple individual download links inside this item</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            checked={hasSubItems}
                            onChange={(e) => setHasSubItems(e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-10 h-5 bg-[#2c2c30] rounded-full peer peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[#ededed] after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#4f8df5]" />
                        </label>
                      </div>

                      {hasSubItems && (
                        <div className="space-y-4 pl-4 border-l border-white/[0.12]">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="space-y-1">
                              <label className="text-[11px] text-[#85858b] block">Button label</label>
                              <input
                                type="text"
                                value={subItemsButtonText}
                                onChange={(e) => setSubItemsButtonText(e.target.value)}
                                placeholder="e.g. Download packs"
                                className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-[12px] text-[#ededed]"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[11px] text-[#85858b] block">Sub-items title</label>
                              <input
                                type="text"
                                value={subItemsPageTitle}
                                onChange={(e) => setSubItemsPageTitle(e.target.value)}
                                className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-[12px] text-[#ededed]"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[11px] text-[#85858b] block">Sub-items details</label>
                              <input
                                type="text"
                                value={subItemsPageDescription}
                                onChange={(e) => setSubItemsPageDescription(e.target.value)}
                                className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-[12px] text-[#ededed]"
                              />
                            </div>
                          </div>

                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[12px] text-[#a1a1a6] font-medium">Sub-items</span>
                              <button
                                type="button"
                                onClick={() => setSubItems([...subItems, { Title: "", Link: "", isPro: false }])}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#232325] hover:bg-white/[0.12] border border-white/[0.08] text-[#ededed] font-medium text-[11px] transition-colors"
                              >
                                <Plus className="w-3 h-3 text-[#4f8df5]" strokeWidth={1.75} />
                                <span>Add sub-item</span>
                              </button>
                            </div>

                            {subItems.map((sub, idx) => (
                              <div
                                key={idx}
                                className="flex flex-col sm:flex-row gap-2 sm:items-center bg-[#141415] p-3 rounded-xl border border-white/[0.06]"
                              >
                                <input
                                  type="text"
                                  placeholder="Name"
                                  value={sub.Title}
                                  onChange={(e) => {
                                    const copy = [...subItems];
                                    copy[idx].Title = e.target.value;
                                    setSubItems(copy);
                                  }}
                                  className="!bg-[#19191b] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-[12px] text-[#ededed] w-full sm:w-1/3"
                                />
                                <input
                                  type="url"
                                  placeholder="Link"
                                  value={sub.Link}
                                  onChange={(e) => {
                                    const copy = [...subItems];
                                    copy[idx].Link = e.target.value;
                                    setSubItems(copy);
                                  }}
                                  className="!bg-[#19191b] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-[12px] text-[#ededed] w-full sm:flex-1"
                                />
                                <div className="flex items-center justify-between w-full sm:w-auto gap-2.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const copy = [...subItems];
                                      copy[idx].isPro = !copy[idx].isPro;
                                      setSubItems(copy);
                                    }}
                                    className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium border transition-colors ${
                                      sub.isPro
                                        ? "bg-[#e5a93c]/15 border-[#e5a93c]/35 text-[#e5a93c]"
                                        : "bg-[#19191b] border-white/[0.08] text-[#85858b] hover:text-[#ededed]"
                                    }`}
                                  >
                                    Pro
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setSubItems(subItems.filter((_, i) => i !== idx))}
                                    className="text-[#85858b] hover:text-[#e5484d] p-1.5 rounded-md hover:bg-[#e5484d]/10 transition-colors"
                                    aria-label="Remove sub-item"
                                  >
                                    <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {modalTab === "features" && targetCollection !== "simplePluginsList" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-[13px] font-medium text-[#ededed]">Landing page feature blocks (optional)</h4>
                      <p className="text-[11px] text-[#85858b]">Highlight key capabilities on the product detail page</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFeatures([...features, { title: "", description: "", imageUrl: "" }])}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#232325] hover:bg-white/[0.12] border border-white/[0.08] text-[#ededed] font-medium text-[12px] transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#4f8df5]" strokeWidth={1.75} />
                      <span>Add feature</span>
                    </button>
                  </div>

                  {features.length === 0 ? (
                    <div className="py-10 text-center text-[12px] text-[#85858b] bg-[#141415] border border-dashed border-white/[0.08] rounded-xl">
                      No feature blocks added yet.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {features.map((feature, idx) => (
                        <div key={idx} className="space-y-3 bg-[#141415] p-4 rounded-xl border border-white/[0.06] relative">
                          <button
                            type="button"
                            onClick={() => setFeatures(features.filter((_, i) => i !== idx))}
                            className="absolute top-3.5 right-4 text-[#e5484d] hover:underline text-[12px] font-medium"
                          >
                            Remove
                          </button>
                          <span className="font-mono text-[11px] text-[#85858b]">Feature {idx + 1}</span>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="text-[11px] text-[#85858b]">Title</label>
                              <input
                                type="text"
                                placeholder="e.g. 15+ Presets"
                                value={feature.title}
                                onChange={(e) => {
                                  const copy = [...features];
                                  copy[idx].title = e.target.value;
                                  setFeatures(copy);
                                }}
                                className="w-full !bg-[#19191b] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-[12px] text-[#ededed]"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[11px] text-[#85858b]">Showcase image URL</label>
                              <input
                                type="url"
                                placeholder="https://..."
                                value={feature.imageUrl}
                                onChange={(e) => {
                                  const copy = [...features];
                                  copy[idx].imageUrl = e.target.value;
                                  setFeatures(copy);
                                }}
                                className="w-full !bg-[#19191b] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-[12px] text-[#ededed]"
                              />
                            </div>
                            <div className="col-span-full space-y-1">
                              <label className="text-[11px] text-[#85858b]">Description</label>
                              <textarea
                                rows={2}
                                placeholder="Describe this feature"
                                value={feature.description}
                                onChange={(e) => {
                                  const copy = [...features];
                                  copy[idx].description = e.target.value;
                                  setFeatures(copy);
                                }}
                                className="w-full !bg-[#19191b] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-[12px] text-[#ededed] resize-none"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Sticky Submit Footer */}
            <div className="flex gap-2.5 px-6 py-4 border-t border-white/[0.08] bg-[#141415]/60 justify-end shrink-0">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="h-9 px-4 bg-[#19191b] hover:bg-[#232325] border border-white/[0.08] text-[#ededed] font-medium text-[12px] rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 px-5 bg-[#ededed] hover:bg-white text-[#141415] font-medium text-[12px] rounded-lg transition-colors"
              >
                Save product
              </button>
            </div>
          </motion.form>
        </div>,
        document.body
      )}

      {/* Toast Notifier */}
      <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.id} className="px-4 py-3 rounded-xl text-xs font-medium bg-[#19191b] border border-white/[0.08] text-[#ededed] shadow-lg flex items-center gap-2.5">
            {t.type === "success" && <CheckCircle2 className="w-4 h-4 text-[#4cc38a]" strokeWidth={1.5} />}
            {t.type === "error" && <AlertTriangle className="w-4 h-4 text-[#e5484d]" strokeWidth={1.5} />}
            {t.type === "info" && <Info className="w-4 h-4 text-[#4f8df5]" strokeWidth={1.5} />}
            <span>{t.msg}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

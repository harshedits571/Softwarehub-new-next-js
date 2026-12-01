"use client";

import React, { useEffect, useState } from "react";
import { collection, getDocs, doc, deleteDoc, updateDoc, writeBatch, setDoc, getDoc, addDoc } from "firebase/firestore";
import { firestore } from "../../../utils/firebase";
import { Plus, ChevronUp, ChevronDown, X, Image as ImageIcon } from "lucide-react";
import { useAdminDialog } from "./AdminDialogContext";

interface BannerVersion {
  name: string;
  link: string;
}

interface BannerDetailView {
  title: string;
  subtitle: string;
  description: string;
  versions?: BannerVersion[];
}

interface BannerItem {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  imageURL: string;
  buttonText?: string;
  buttonURL?: string;
  order: number;
  active: boolean;
  workflowVideoBg?: boolean;
  detailView?: BannerDetailView;
}

export default function BannerManager() {
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const { confirmDialog, alertDialog } = useAdminDialog();

  // Carousel Autoplay Settings States
  const [autoSlide, setAutoSlide] = useState(true);
  const [slideSpeed, setSlideSpeed] = useState(5);
  const [savingSettings, setSavingSettings] = useState(false);

  // Modal / Form States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form Fields
  const [bannerTitle, setBannerTitle] = useState("");
  const [bannerSubtitle, setBannerSubtitle] = useState("");
  const [bannerDescription, setBannerDescription] = useState("");
  const [bannerImageURL, setBannerImageURL] = useState("");
  const [bannerBtnText, setBannerBtnText] = useState("");
  const [bannerBtnURL, setBannerBtnURL] = useState("");
  const [bannerActive, setBannerActive] = useState(true);
  const [bannerVideoBg, setBannerVideoBg] = useState(false);

  // Detail View Form Fields
  const [detailTitle, setDetailTitle] = useState("");
  const [detailSubtitle, setDetailSubtitle] = useState("");
  const [detailDescription, setDetailDescription] = useState("");
  const [detailVersions, setDetailVersions] = useState<BannerVersion[]>([]);

  const loadData = async () => {
    setLoading(true);
    try {
      // Fetch Carousel Settings from Firestore
      const settingsSnap = await getDoc(doc(firestore, "settings", "globalConfig"));
      if (settingsSnap.exists()) {
        const val = settingsSnap.data()?.carousel || {};
        setAutoSlide(val.autoSlide !== false);
        setSlideSpeed(val.slideSpeed || 5);
      }

      // Fetch Banners from Firestore
      const bannersSnap = await getDocs(collection(firestore, "banners"));
      const list: BannerItem[] = [];
      bannersSnap.forEach((docSnap) => {
        list.push({
          id: docSnap.id,
          ...(docSnap.data() as Omit<BannerItem, "id">),
        });
      });
      // Sort by order
      list.sort((a, b) => a.order - b.order);
      setBanners(list);
    } catch (err) {
      console.error("Error loading banners/settings:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveCarouselSettings = async () => {
    setSavingSettings(true);
    try {
      const configDocRef = doc(firestore, "settings", "globalConfig");
      const snap = await getDoc(configDocRef);
      const currentData = snap.exists() ? snap.data() : {};
      
      await setDoc(configDocRef, {
        ...currentData,
        carousel: {
          autoSlide,
          slideSpeed,
        }
      }, { merge: true });

      await alertDialog({ title: "Settings saved", message: "Carousel settings saved successfully.", variant: "success" });
    } catch (err: any) {
      console.error("Failed to save settings:", err);
      await alertDialog({ title: "Save failed", message: "Error: " + err.message, variant: "error" });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleMove = async (id: string, direction: "up" | "down") => {
    const idx = banners.findIndex((b) => b.id === id);
    if (idx === -1) return;

    const list = [...banners];
    if (direction === "up" && idx > 0) {
      const temp = list[idx];
      list[idx] = list[idx - 1];
      list[idx - 1] = temp;
    } else if (direction === "down" && idx < list.length - 1) {
      const temp = list[idx];
      list[idx] = list[idx + 1];
      list[idx + 1] = temp;
    } else {
      return;
    }

    // Apply new order index
    list.forEach((b, i) => {
      b.order = i;
    });

    setBanners(list);

    try {
      const batch = writeBatch(firestore);
      list.forEach((b) => {
        const ref = doc(firestore, "banners", b.id);
        batch.update(ref, { order: b.order });
      });
      await batch.commit();
    } catch (err) {
      console.error("Reordering failed:", err);
      await alertDialog({ title: "Reorder failed", message: "Failed to save reorder. Reverting...", variant: "error" });
      loadData();
    }
  };

  const handleDelete = async (id: string, title: string) => {
    const ok = await confirmDialog({
      title: "Delete banner",
      message: `Are you sure you want to delete banner "${title}"?`,
      confirmLabel: "Delete",
      variant: "danger",
    });
    if (!ok) return;

    try {
      await deleteDoc(doc(firestore, "banners", id));
      await alertDialog({ title: "Banner deleted", message: "Banner deleted successfully.", variant: "success" });
      loadData();
    } catch (err: any) {
      console.error("Failed to delete banner:", err);
      await alertDialog({ title: "Delete failed", message: "Error: " + err.message, variant: "error" });
    }
  };

  const openFormModal = (banner: BannerItem | null = null) => {
    if (banner) {
      setEditingId(banner.id);
      setBannerTitle(banner.title);
      setBannerSubtitle(banner.subtitle || "");
      setBannerDescription(banner.description || "");
      setBannerImageURL(banner.imageURL || "");
      setBannerBtnText(banner.buttonText || "");
      setBannerBtnURL(banner.buttonURL || "");
      setBannerActive(banner.active);
      setBannerVideoBg(banner.workflowVideoBg || false);

      setDetailTitle(banner.detailView?.title || "");
      setDetailSubtitle(banner.detailView?.subtitle || "");
      setDetailDescription(banner.detailView?.description || "");
      setDetailVersions(banner.detailView?.versions || []);
    } else {
      setEditingId(null);
      setBannerTitle("");
      setBannerSubtitle("");
      setBannerDescription("");
      setBannerImageURL("");
      setBannerBtnText("");
      setBannerBtnURL("");
      setBannerActive(true);
      setBannerVideoBg(false);

      setDetailTitle("");
      setDetailSubtitle("");
      setDetailDescription("");
      setDetailVersions([]);
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bannerTitle || !bannerImageURL) {
      await alertDialog({ title: "Missing fields", message: "Title and Image URL are required.", variant: "warning" });
      return;
    }

    let order = 0;
    if (!editingId && banners.length > 0) {
      order = Math.max(...banners.map((b) => b.order)) + 1;
    } else if (editingId) {
      const existing = banners.find((b) => b.id === editingId);
      order = existing ? existing.order : 0;
    }

    const data: Omit<BannerItem, "id"> = {
      title: bannerTitle,
      subtitle: bannerSubtitle,
      description: bannerDescription,
      imageURL: bannerImageURL,
      buttonText: bannerBtnText,
      buttonURL: bannerBtnURL,
      order,
      active: bannerActive,
      workflowVideoBg: bannerVideoBg,
      detailView: {
        title: detailTitle,
        subtitle: detailSubtitle,
        description: detailDescription,
        versions: detailVersions.filter((v) => v.name && v.link),
      },
    };

    try {
      if (editingId) {
        await setDoc(doc(firestore, "banners", editingId), data, { merge: true });
        await alertDialog({ title: "Banner updated", message: "Banner updated successfully.", variant: "success" });
      } else {
        await addDoc(collection(firestore, "banners"), data);
        await alertDialog({ title: "Banner added", message: "Banner added successfully.", variant: "success" });
      }
      setIsModalOpen(false);
      loadData();
    } catch (err: any) {
      console.error("Failed to save banner:", err);
      await alertDialog({ title: "Save failed", message: "Error: " + err.message, variant: "error" });
    }
  };

  return (
    <div className="space-y-6 text-[#ededed]">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-medium tracking-[-0.01em]">Highlight banners</h2>
          <p className="text-[#a1a1a6] text-xs mt-1">Configure slide highlights and autoplay speed</p>
        </div>
        <button
          onClick={() => openFormModal(null)}
          className="h-9 px-4 bg-[#ededed] hover:bg-white text-[#141415] font-medium text-xs rounded-lg transition-colors inline-flex items-center gap-1.5 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
          <span>Add banner</span>
        </button>
      </div>

      {/* Carousel Autoplay Settings Panel */}
      <div className="bg-[#19191b] border border-white/[0.08] p-5 rounded-xl space-y-4">
        <h3 className="text-sm font-medium text-[#ededed]">Carousel settings</h3>
        <div className="flex flex-col md:flex-row md:items-center gap-5">
          <label className="flex items-center gap-2.5 text-xs text-[#a1a1a6] font-medium cursor-pointer">
            <input
              type="checkbox"
              id="autoSlideCheck"
              checked={autoSlide}
              onChange={(e) => setAutoSlide(e.target.checked)}
              className="w-4 h-4 accent-[#4f8df5] cursor-pointer"
            />
            Enable auto-slide
          </label>

          <div className="flex-1 flex items-center gap-3">
            <span className="text-xs text-[#85858b] shrink-0">Interval</span>
            <input
              type="range"
              min={2}
              max={10}
              step={1}
              value={slideSpeed}
              onChange={(e) => setSlideSpeed(Number(e.target.value))}
              className="flex-1 h-1.5 bg-[#141415] rounded-lg appearance-none cursor-pointer accent-[#4f8df5]"
            />
            <span className="font-mono text-xs text-[#ededed] w-8 text-right tabular-nums">{slideSpeed}s</span>
          </div>

          <button
            onClick={handleSaveCarouselSettings}
            disabled={savingSettings}
            className="h-9 px-4 bg-[#232325] hover:bg-[#2c2c30] border border-white/[0.08] text-[#ededed] rounded-lg text-xs font-medium transition-colors disabled:opacity-50 shrink-0"
          >
            {savingSettings ? "Saving..." : "Save settings"}
          </button>
        </div>
      </div>

      {/* Banners List */}
      {loading ? (
        <div className="h-48 rounded-xl bg-[#19191b] border border-white/[0.08] skeleton-shimmer" />
      ) : (
        <div className="space-y-3">
          {banners.length > 0 ? (
            banners.map((banner, idx) => {
              const isFirst = idx === 0;
              const isLast = idx === banners.length - 1;
              return (
                <div
                  key={banner.id}
                  className="bg-[#19191b] border border-white/[0.08] hover:border-white/[0.16] p-4 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors"
                >
                  <div className="flex items-center gap-4 w-full md:w-auto">
                    <div className="flex flex-col items-center gap-0.5 text-[#85858b]">
                      <button
                        onClick={() => handleMove(banner.id, "up")}
                        disabled={isFirst}
                        className={`hover:text-[#ededed] p-0.5 transition-colors ${isFirst ? "opacity-25 cursor-not-allowed" : ""}`}
                        aria-label="Move up"
                      >
                        <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </button>
                      <button
                        onClick={() => handleMove(banner.id, "down")}
                        disabled={isLast}
                        className={`hover:text-[#ededed] p-0.5 transition-colors ${isLast ? "opacity-25 cursor-not-allowed" : ""}`}
                        aria-label="Move down"
                      >
                        <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </button>
                    </div>

                    <div className="w-20 h-12 rounded-lg overflow-hidden shrink-0 bg-[#141415] border border-white/[0.08] relative">
                      <img src={banner.imageURL} alt={banner.title} className="w-full h-full object-cover" />
                      <span className="absolute bottom-0 right-0 bg-[#141415]/90 text-[#ededed] font-mono text-[10px] px-1 py-0.5 rounded-tl tabular-nums">
                        #{idx + 1}
                      </span>
                    </div>

                    <div>
                      <h4 className="text-sm font-medium text-[#ededed]">
                        {banner.title}
                      </h4>
                      <div className="flex gap-2 text-[11px] mt-1 flex-wrap font-mono">
                        <span
                          className={`px-2 py-0.5 rounded border ${
                            banner.active
                              ? "bg-[#4cc38a]/10 border-[#4cc38a]/25 text-[#4cc38a]"
                              : "bg-[#232325] border-white/[0.08] text-[#85858b]"
                          }`}
                        >
                          {banner.active ? "Active" : "Inactive"}
                        </span>
                        {banner.detailView?.title && (
                          <span className="px-2 py-0.5 rounded bg-[#4f8df5]/10 border border-[#4f8df5]/25 text-[#4f8df5]">
                            Detail page
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 w-full md:w-auto justify-end pt-3 md:pt-0 border-t border-white/[0.06] md:border-t-0">
                    <button
                      onClick={() => openFormModal(banner)}
                      className="h-7 px-2.5 bg-[#232325] hover:bg-[#ededed] border border-white/[0.08] rounded-md text-xs font-medium text-[#ededed] hover:text-[#141415] transition-colors"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(banner.id, banner.title)}
                      className="h-7 px-2.5 bg-[#e5484d]/10 hover:bg-[#e5484d] hover:text-white border border-[#e5484d]/25 rounded-md text-xs font-medium text-[#e5484d] transition-colors"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="text-center py-16 text-[#85858b] bg-[#19191b] border border-white/[0.08] rounded-xl">
              <ImageIcon className="w-5 h-5 mx-auto mb-2" strokeWidth={1.5} />
              <p className="text-xs">No banners configured yet.</p>
            </div>
          )}
        </div>
      )}

      {/* Banner Form Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs overflow-y-auto">
          <div className="bg-[#19191b] border border-white/[0.08] rounded-2xl w-full max-w-4xl p-6 md:p-8 max-h-[90vh] overflow-y-auto custom-scrollbar relative shadow-[0_24px_48px_rgba(0,0,0,0.65)]">
            <button
              onClick={() => setIsModalOpen(false)}
              aria-label="Close modal"
              className="absolute top-4 right-4 text-[#85858b] hover:text-[#ededed] p-2 rounded-lg hover:bg-[#232325] transition-colors"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
            <h3 className="text-lg font-medium mb-6 text-[#ededed]">
              {editingId ? "Edit banner" : "Add banner"}
            </h3>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="md:col-span-2 space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs text-[#a1a1a6] font-medium block">Banner image URL</label>
                    <input
                      type="url"
                      required
                      value={bannerImageURL}
                      onChange={(e) => setBannerImageURL(e.target.value)}
                      placeholder="https://..."
                      className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2.5 text-xs focus:!border-[#4f8df5]"
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs text-[#a1a1a6] font-medium block">Banner title</label>
                      <input
                        type="text"
                        required
                        value={bannerTitle}
                        onChange={(e) => setBannerTitle(e.target.value)}
                        placeholder="e.g. Creative Flow Plugin"
                        className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2.5 text-xs focus:!border-[#4f8df5]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs text-[#a1a1a6] font-medium block">Subtitle</label>
                      <input
                        type="text"
                        value={bannerSubtitle}
                        onChange={(e) => setBannerSubtitle(e.target.value)}
                        placeholder="e.g. Featured"
                        className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2.5 text-xs focus:!border-[#4f8df5]"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-[#a1a1a6] font-medium block">Slide preview</label>
                  <div className="w-full h-32 rounded-xl bg-[#141415] border border-white/[0.08] overflow-hidden flex items-center justify-center">
                    {bannerImageURL ? (
                      <img src={bannerImageURL} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <span className="font-mono text-xs text-[#85858b]">No image</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-[#a1a1a6] font-medium block">Description</label>
                <textarea
                  rows={2}
                  value={bannerDescription}
                  onChange={(e) => setBannerDescription(e.target.value)}
                  placeholder="Slide description"
                  className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-xs focus:!border-[#4f8df5] resize-none"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs text-[#a1a1a6] font-medium block">Button label</label>
                  <input
                    type="text"
                    value={bannerBtnText}
                    onChange={(e) => setBannerBtnText(e.target.value)}
                    placeholder="e.g. Open resource"
                    className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2.5 text-xs focus:!border-[#4f8df5]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-[#a1a1a6] font-medium block">Button target URL</label>
                  <input
                    type="text"
                    value={bannerBtnURL}
                    onChange={(e) => setBannerBtnURL(e.target.value)}
                    placeholder="e.g. #plugins"
                    className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2.5 text-xs focus:!border-[#4f8df5]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-6 items-center">
                <label className="flex items-center gap-2 text-xs text-[#ededed] cursor-pointer">
                  <input
                    type="checkbox"
                    id="bannerActiveCheck"
                    checked={bannerActive}
                    onChange={(e) => setBannerActive(e.target.checked)}
                    className="w-4 h-4 accent-[#4f8df5]"
                  />
                  Active in carousel
                </label>
                <label className="flex items-center gap-2 text-xs text-[#ededed] cursor-pointer">
                  <input
                    type="checkbox"
                    id="bannerVideoBgCheck"
                    checked={bannerVideoBg}
                    onChange={(e) => setBannerVideoBg(e.target.checked)}
                    className="w-4 h-4 accent-[#4f8df5]"
                  />
                  Video background overlay
                </label>
              </div>

              <div className="space-y-4 border-t border-white/[0.08] pt-5">
                <h4 className="text-xs font-medium text-[#ededed]">Custom landing page details (optional)</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs text-[#85858b] block">Detail title</label>
                    <input
                      type="text"
                      value={detailTitle}
                      onChange={(e) => setDetailTitle(e.target.value)}
                      placeholder="e.g. Special bundle"
                      className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs text-[#85858b] block">Detail subtitle</label>
                    <input
                      type="text"
                      value={detailSubtitle}
                      onChange={(e) => setDetailSubtitle(e.target.value)}
                      className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-[#85858b] block">Detail info text</label>
                  <textarea
                    rows={3}
                    value={detailDescription}
                    onChange={(e) => setDetailDescription(e.target.value)}
                    placeholder="Describe what resources the landing page delivers"
                    className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-xs resize-none"
                  />
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[#a1a1a6] font-medium">Download links</span>
                    <button
                      type="button"
                      onClick={() => setDetailVersions([...detailVersions, { name: "", link: "" }])}
                      className="text-[#4f8df5] hover:underline font-medium text-xs"
                    >
                      + Add link
                    </button>
                  </div>

                  {detailVersions.map((v, i) => (
                    <div key={i} className="flex gap-3 items-center bg-[#141415] p-3 rounded-xl border border-white/[0.06]">
                      <input
                        type="text"
                        placeholder="Label (e.g. Mac v1.2)"
                        required
                        value={v.name}
                        onChange={(e) => {
                          const copy = [...detailVersions];
                          copy[i].name = e.target.value;
                          setDetailVersions(copy);
                        }}
                        className="!bg-[#19191b] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-xs w-1/3"
                      />
                      <input
                        type="url"
                        placeholder="Link URL"
                        required
                        value={v.link}
                        onChange={(e) => {
                          const copy = [...detailVersions];
                          copy[i].link = e.target.value;
                          setDetailVersions(copy);
                        }}
                        className="!bg-[#19191b] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-xs flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => setDetailVersions(detailVersions.filter((_, idx) => idx !== i))}
                        className="text-[#85858b] hover:text-[#e5484d] p-1"
                        aria-label="Remove link"
                      >
                        <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-3 pt-5 border-t border-white/[0.08] justify-end">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="h-9 px-4 bg-[#232325] hover:bg-[#2c2c30] border border-white/[0.08] text-[#ededed] font-medium text-xs rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 px-5 bg-[#ededed] hover:bg-white text-[#141415] font-medium text-xs rounded-lg transition-colors"
                >
                  Save banner
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

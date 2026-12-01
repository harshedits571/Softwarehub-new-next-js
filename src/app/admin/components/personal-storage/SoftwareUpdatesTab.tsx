"use client";

import React, { useState, useEffect } from "react";
import { firestore as db } from "@/utils/firebase";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { motion, AnimatePresence } from "framer-motion";
import { useAdminDialog } from "../AdminDialogContext";
import {
  CloudUpload,
  Link2,
  Check,
  CloudDownload,
  Copy,
  ArrowUpRight,
  Save,
  History,
  Download,
  RotateCcw,
  Upload,
  X,
} from "lucide-react";

export interface VersionHistoryItem {
  version: string;
  downloadUrl: string;
  fileName?: string;
  fileSizeMB?: number;
  releaseDate: string;
  releaseNotes: string;
  mandatory?: boolean;
  downloads?: number;
}

export interface SoftwareUpdateConfig {
  currentVersion: string;
  downloadUrl: string;
  fileName: string;
  fileSizeMB: number;
  releaseDate: string;
  releaseNotes: string;
  mandatory: boolean;
  totalDownloads: number;
  history: VersionHistoryItem[];
  updatedAt?: any;
}

const DEFAULT_CONFIG: SoftwareUpdateConfig = {
  currentVersion: "1.0.4",
  downloadUrl: "https://softwarehubs.in/downloads/PersonalCloud-Pro-Setup.exe",
  fileName: "PersonalCloud-Pro-Setup.exe",
  fileSizeMB: 48.5,
  releaseDate: new Date().toISOString().slice(0, 10),
  releaseNotes: "• Performance improvements and faster background sync\n• Seamless Firestore app password verification\n• Automatic update detection\n• Remote access connection stability",
  mandatory: false,
  totalDownloads: 142,
  history: [
    {
      version: "1.0.3",
      downloadUrl: "https://softwarehubs.in/downloads/PersonalCloud_Setup_v1.0.3.exe",
      fileName: "PersonalCloud_Setup_v1.0.3.exe",
      fileSizeMB: 47.9,
      releaseDate: "2026-09-10",
      releaseNotes: "• Internal beta release\n• Fixed background sync service daemon\n• Improved file upload throughput",
      downloads: 85,
    },
  ],
};

interface SoftwareUpdatesTabProps {
  onRefresh?: () => void;
}

export default function SoftwareUpdatesTab({ onRefresh }: SoftwareUpdatesTabProps) {
  const { confirmDialog, alertDialog } = useAdminDialog();
  const [config, setConfig] = useState<SoftwareUpdateConfig>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState("");

  // Editable direct URL fields
  const [editUrl, setEditUrl] = useState(DEFAULT_CONFIG.downloadUrl);
  const [editFileName, setEditFileName] = useState(DEFAULT_CONFIG.fileName);
  const [editFileSize, setEditFileSize] = useState(DEFAULT_CONFIG.fileSizeMB);
  const [editVersion, setEditVersion] = useState(DEFAULT_CONFIG.currentVersion);
  const [editNotes, setEditNotes] = useState(DEFAULT_CONFIG.releaseNotes);
  const [editMandatory, setEditMandatory] = useState(DEFAULT_CONFIG.mandatory);

  // New release modal / drawer
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [newVersion, setNewVersion] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newFileName, setNewFileName] = useState("");
  const [newFileSize, setNewFileSize] = useState(48.5);
  const [newNotes, setNewNotes] = useState("");
  const [newMandatory, setNewMandatory] = useState(false);

  // Fetch Firestore config
  useEffect(() => {
    async function fetchConfig() {
      try {
        const snap = await getDoc(doc(db, "config", "personal_cloud_updates"));
        if (snap.exists()) {
          const data = { ...DEFAULT_CONFIG, ...snap.data() };
          setConfig(data);
          setEditUrl(data.downloadUrl || DEFAULT_CONFIG.downloadUrl);
          setEditFileName(data.fileName || DEFAULT_CONFIG.fileName);
          setEditFileSize(data.fileSizeMB || DEFAULT_CONFIG.fileSizeMB);
          setEditVersion(data.currentVersion || DEFAULT_CONFIG.currentVersion);
          setEditNotes(data.releaseNotes || DEFAULT_CONFIG.releaseNotes);
          setEditMandatory(Boolean(data.mandatory));
        }
      } catch (err) {
        console.error("Error fetching updates config:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchConfig();
  }, []);

  const copyDownloadLink = () => {
    navigator.clipboard.writeText(editUrl || config.downloadUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const handleQuickSaveUrl = async () => {
    if (!editUrl.trim()) {
      await alertDialog({ title: "URL required", message: "Direct download URL cannot be empty.", variant: "warning" });
      return;
    }

    setSaving(true);
    setSaveSuccessMsg("");
    try {
      const updatedConfig: SoftwareUpdateConfig = {
        ...config,
        downloadUrl: editUrl.trim(),
        fileName: editFileName.trim() || config.fileName || "PersonalCloud-Pro-Setup.exe",
        fileSizeMB: Number(editFileSize) || config.fileSizeMB || 48.5,
        currentVersion: editVersion.trim().replace(/^v/, "") || config.currentVersion || "1.0.4",
        releaseNotes: editNotes.trim() || config.releaseNotes || "",
        mandatory: editMandatory,
        updatedAt: serverTimestamp(),
      };

      await setDoc(doc(db, "config", "personal_cloud_updates"), updatedConfig, { merge: true });
      setConfig(updatedConfig);
      setSaveSuccessMsg("Direct Download URL and settings saved successfully to live database!");
      if (onRefresh) onRefresh();
      setTimeout(() => setSaveSuccessMsg(""), 4000);
    } catch (err: any) {
      await alertDialog({ title: "Save failed", message: "Error saving download URL: " + err.message, variant: "error" });
    } finally {
      setSaving(false);
    }
  };

  const openPublishModal = () => {
    setNewVersion("");
    setNewUrl(editUrl || config.downloadUrl);
    setNewFileName("");
    setNewFileSize(config.fileSizeMB || 48.5);
    setNewNotes("• Performance improvements\n• Bug fixes and stability enhancements");
    setNewMandatory(false);
    setShowPublishModal(true);
  };

  const handlePublishNewRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVersion.trim() || !newUrl.trim()) {
      await alertDialog({ title: "Missing fields", message: "Version and download URL are required.", variant: "warning" });
      return;
    }

    setSaving(true);
    try {
      // Archive current version into history
      const oldItem: VersionHistoryItem = {
        version: config.currentVersion,
        downloadUrl: config.downloadUrl,
        fileName: config.fileName,
        fileSizeMB: config.fileSizeMB,
        releaseDate: config.releaseDate,
        releaseNotes: config.releaseNotes,
        mandatory: config.mandatory,
        downloads: config.totalDownloads,
      };

      const updatedHistory = [oldItem, ...(config.history || [])];

      const newConfig: SoftwareUpdateConfig = {
        currentVersion: newVersion.trim().replace(/^v/, ""),
        downloadUrl: newUrl.trim(),
        fileName: newFileName.trim() || `PersonalCloud_Setup_v${newVersion.trim().replace(/^v/, "")}.exe`,
        fileSizeMB: Number(newFileSize),
        releaseDate: new Date().toISOString().slice(0, 10),
        releaseNotes: newNotes.trim(),
        mandatory: newMandatory,
        totalDownloads: 0,
        history: updatedHistory,
        updatedAt: serverTimestamp(),
      };

      await setDoc(doc(db, "config", "personal_cloud_updates"), newConfig, { merge: true });
      setConfig(newConfig);
      setEditUrl(newConfig.downloadUrl);
      setEditFileName(newConfig.fileName);
      setEditFileSize(newConfig.fileSizeMB);
      setEditVersion(newConfig.currentVersion);
      setEditNotes(newConfig.releaseNotes);
      setEditMandatory(newConfig.mandatory);
      setShowPublishModal(false);
      if (onRefresh) onRefresh();
      await alertDialog({
        title: "Release published",
        message: `Release v${newConfig.currentVersion} published successfully.`,
        variant: "success",
      });
    } catch (err: any) {
      await alertDialog({ title: "Publish failed", message: "Error publishing update: " + err.message, variant: "error" });
    } finally {
      setSaving(false);
    }
  };

  const handleRollback = async (histItem: VersionHistoryItem, index: number) => {
    const ok = await confirmDialog({
      title: `Roll back to v${histItem.version}`,
      message: `This will make v${histItem.version} the active download for all customers.`,
      confirmLabel: "Roll back",
      variant: "warning",
    });
    if (!ok) return;

    setSaving(true);
    try {
      // Archive current into history, and promote histItem
      const oldCurrent: VersionHistoryItem = {
        version: config.currentVersion,
        downloadUrl: config.downloadUrl,
        fileName: config.fileName,
        fileSizeMB: config.fileSizeMB,
        releaseDate: config.releaseDate,
        releaseNotes: config.releaseNotes,
        mandatory: config.mandatory,
        downloads: config.totalDownloads,
      };

      const newHistory = [...config.history];
      newHistory.splice(index, 1);
      newHistory.unshift(oldCurrent);

      const rollbackConfig: SoftwareUpdateConfig = {
        currentVersion: histItem.version,
        downloadUrl: histItem.downloadUrl,
        fileName: histItem.fileName || `PersonalCloud_Setup_v${histItem.version}.exe`,
        fileSizeMB: histItem.fileSizeMB || 48.0,
        releaseDate: histItem.releaseDate,
        releaseNotes: histItem.releaseNotes,
        mandatory: histItem.mandatory || false,
        totalDownloads: histItem.downloads || 0,
        history: newHistory,
        updatedAt: serverTimestamp(),
      };

      await setDoc(doc(db, "config", "personal_cloud_updates"), rollbackConfig, { merge: true });
      setConfig(rollbackConfig);
      setEditUrl(rollbackConfig.downloadUrl);
      setEditFileName(rollbackConfig.fileName);
      setEditFileSize(rollbackConfig.fileSizeMB);
      setEditVersion(rollbackConfig.currentVersion);
      setEditNotes(rollbackConfig.releaseNotes);
      setEditMandatory(rollbackConfig.mandatory);
      if (onRefresh) onRefresh();
      await alertDialog({
        title: "Rollback complete",
        message: `Successfully rolled back to v${histItem.version}.`,
        variant: "success",
      });
    } catch (err: any) {
      await alertDialog({ title: "Rollback failed", message: "Error rolling back: " + err.message, variant: "error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 text-[#ededed]">
      {/* Header Banner */}
      <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5 sm:p-6">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="bg-[#4cc38a]/10 text-[#4cc38a] border border-[#4cc38a]/25 px-2.5 py-0.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#4cc38a]" />
                Live release
              </span>
              <span className="text-[#ededed] text-[11px] font-mono font-medium bg-[#141415] border border-white/[0.08] px-2 py-0.5 rounded-md tabular-nums">
                v{config.currentVersion}
              </span>
            </div>
            <h2 className="text-[18px] font-medium text-[#ededed]">
              Personal Cloud for Windows (Desktop Client)
            </h2>
            <p className="text-[12px] text-[#85858b] mt-1 max-w-xl">
              Edit the live installer download URL, metadata, or publish version upgrades for desktop clients.
            </p>
          </div>

          <button
            onClick={openPublishModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#4f8df5] hover:bg-[#3d7ce4] text-white font-medium text-[12px] transition-colors whitespace-nowrap"
          >
            <CloudUpload className="w-4 h-4" strokeWidth={1.5} />
            <span>Publish new version</span>
          </button>
        </div>

        {/* Live Editable Direct Download URL & Installer Configuration */}
        <div className="mt-6 pt-5 border-t border-white/[0.06] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="text-[13px] font-medium text-[#ededed] flex items-center gap-2">
              <Link2 className="w-4 h-4 text-[#4f8df5]" strokeWidth={1.5} />
              Direct download URL &amp; installer settings
            </h3>
            <AnimatePresence>
              {saveSuccessMsg && (
                <motion.span
                  initial={{ opacity: 0, x: 6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  className="text-[12px] font-medium text-[#4cc38a] bg-[#4cc38a]/10 border border-[#4cc38a]/25 px-3 py-1 rounded-lg inline-flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                  {saveSuccessMsg}
                </motion.span>
              )}
            </AnimatePresence>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* Direct Download URL Input */}
            <div className="md:col-span-8 bg-[#141415] p-4 rounded-xl border border-white/[0.06] flex flex-col justify-between gap-3">
              <div>
                <label className="text-[12px] font-medium text-[#a1a1a6] flex items-center justify-between mb-1.5">
                  <span className="inline-flex items-center gap-1.5">
                    <CloudDownload className="w-3.5 h-3.5 text-[#4f8df5]" strokeWidth={1.5} />
                    Direct download URL (immediate live link)
                  </span>
                  <span className="text-[11px] text-[#85858b] font-normal">Full URL or local path</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={editUrl}
                    onChange={(e) => setEditUrl(e.target.value)}
                    placeholder="https://softwarehubs.in/downloads/PersonalCloud-Pro-Setup.exe"
                    className="w-full !bg-[#19191b] text-[#ededed] font-mono text-[12px] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:!border-[#4f8df5]/50 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={copyDownloadLink}
                    className={`px-3 py-2 rounded-lg font-medium text-[12px] border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                      copiedUrl
                        ? "bg-[#4cc38a]/15 text-[#4cc38a] border-[#4cc38a]/25"
                        : "bg-[#19191b] text-[#a1a1a6] border-white/[0.08] hover:bg-[#232325] hover:text-[#ededed]"
                    }`}
                    title="Copy URL"
                  >
                    {copiedUrl ? (
                      <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                    ) : (
                      <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                    )}
                    <span>{copiedUrl ? "Copied" : "Copy"}</span>
                  </button>
                  {editUrl && (
                    <a
                      href={editUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-lg bg-[#19191b] hover:bg-[#232325] text-[#a1a1a6] hover:text-[#ededed] font-medium text-[12px] border border-white/[0.08] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                      title="Test / download link"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>Test</span>
                    </a>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-[#85858b]">
                Updating this URL immediately syncs across storefront download buttons, checkout confirmation, and the user dashboard.
              </p>
            </div>

            {/* Quick Properties (Filename, Size, Version) */}
            <div className="md:col-span-4 bg-[#141415] p-4 rounded-xl border border-white/[0.06] space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] text-[#85858b] block mb-1">Version</label>
                  <input
                    type="text"
                    value={editVersion}
                    onChange={(e) => setEditVersion(e.target.value)}
                    placeholder="1.0.4"
                    className="w-full !bg-[#19191b] text-[#ededed] font-mono text-[12px] !px-2.5 !py-1.5 !rounded-lg !border !border-white/[0.08] focus:!border-[#4f8df5]/50 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[#85858b] block mb-1">Size (MB)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={editFileSize}
                    onChange={(e) => setEditFileSize(Number(e.target.value))}
                    className="w-full !bg-[#19191b] text-[#ededed] font-mono text-[12px] !px-2.5 !py-1.5 !rounded-lg !border !border-white/[0.08] focus:!border-[#4f8df5]/50 focus:outline-none tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="text-[11px] text-[#85858b] block mb-1">Installer file name</label>
                <input
                  type="text"
                  value={editFileName}
                  onChange={(e) => setEditFileName(e.target.value)}
                  placeholder="PersonalCloud-Pro-Setup.exe"
                  className="w-full !bg-[#19191b] text-[#ededed] font-mono text-[12px] !px-2.5 !py-1.5 !rounded-lg !border !border-white/[0.08] focus:!border-[#4f8df5]/50 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Quick Save Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="editMandatoryCheck"
                checked={editMandatory}
                onChange={(e) => setEditMandatory(e.target.checked)}
                className="w-4 h-4 accent-[#4f8df5] cursor-pointer"
              />
              <label htmlFor="editMandatoryCheck" className="text-[12px] text-[#a1a1a6] cursor-pointer">
                Mark release as mandatory (enforces auto-update on desktop launch)
              </label>
            </div>

            <button
              onClick={handleQuickSaveUrl}
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#ededed] hover:bg-white text-[#141415] font-medium text-[12px] transition-colors disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>{saving ? "Saving changes..." : "Save download URL & settings"}</span>
            </button>
          </div>
        </div>

        {/* Current Release Details Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-5 pt-5 border-t border-white/[0.06]">
          <div className="bg-[#141415] p-3.5 rounded-xl border border-white/[0.06]">
            <span className="text-[11px] text-[#85858b] block mb-1">Active installer file</span>
            <div className="font-mono text-[12px] font-medium text-[#ededed] truncate" title={config.fileName}>
              {config.fileName}
            </div>
            <span className="text-[11px] text-[#85858b] mt-1 block tabular-nums">Size: {config.fileSizeMB} MB</span>
          </div>

          <div className="bg-[#141415] p-3.5 rounded-xl border border-white/[0.06]">
            <span className="text-[11px] text-[#85858b] block mb-1">Release date</span>
            <div className="text-[13px] font-medium text-[#ededed] tabular-nums">{config.releaseDate}</div>
            <span className="text-[11px] text-[#4cc38a] mt-1 block">
              {config.mandatory ? "Critical (forced)" : "Standard update"}
            </span>
          </div>

          <div className="bg-[#141415] p-3.5 rounded-xl border border-white/[0.06]">
            <span className="text-[11px] text-[#85858b] block mb-1">Total client downloads</span>
            <div className="text-[18px] font-medium text-[#4f8df5] tabular-nums">
              {config.totalDownloads || 0}
            </div>
            <span className="text-[11px] text-[#85858b] mt-0.5 block">Recorded downloads</span>
          </div>

          <div className="bg-[#141415] p-3.5 rounded-xl border border-white/[0.06] flex flex-col justify-between">
            <span className="text-[11px] text-[#85858b] block mb-1">Live database download link</span>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={config.downloadUrl}
                className="w-full !bg-[#19191b] text-[#a1a1a6] !px-2 !py-1 !rounded text-[11px] font-mono !border !border-white/[0.08] truncate"
              />
              <button
                onClick={copyDownloadLink}
                className={`p-1.5 rounded-md border transition-colors ${
                  copiedUrl
                    ? "bg-[#4cc38a]/15 border-[#4cc38a]/25 text-[#4cc38a]"
                    : "bg-[#19191b] border-white/[0.08] text-[#85858b] hover:text-[#ededed]"
                }`}
                title="Copy URL"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5" strokeWidth={1.75} /> : <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />}
              </button>
            </div>
          </div>
        </div>

        {/* Release Notes */}
        <div className="mt-4 pt-4 border-t border-white/[0.06]">
          <span className="text-[12px] text-[#a1a1a6] block mb-1.5">Release notes / changelog</span>
          <textarea
            rows={3}
            value={editNotes}
            onChange={(e) => setEditNotes(e.target.value)}
            placeholder="Release notes..."
            className="w-full text-[12px] text-[#ededed] font-mono !bg-[#141415] !p-3 !rounded-lg !border !border-white/[0.08] focus:!border-[#4f8df5]/50 focus:outline-none"
          />
        </div>
      </div>

      {/* Version History & Rollback Section */}
      <div className="bg-[#19191b] rounded-xl border border-white/[0.08] overflow-hidden">
        <div className="p-4 border-b border-white/[0.06] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#4f8df5]" strokeWidth={1.5} />
            <h3 className="font-medium text-[#ededed] text-[14px]">Version History &amp; Rollback</h3>
          </div>
          <span className="text-[12px] text-[#85858b] tabular-nums">
            {config.history?.length || 0} archived versions
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12px] border-collapse">
            <thead>
              <tr className="border-b border-white/[0.06] bg-[#141415] text-[#85858b] font-medium">
                <th className="py-3 px-4">Version</th>
                <th className="py-3 px-4">Installer file</th>
                <th className="py-3 px-4">Release date</th>
                <th className="py-3 px-4">Downloads</th>
                <th className="py-3 px-4">Changelog preview</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {!config.history || config.history.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#85858b] text-[13px]">
                    No past archived releases found.
                  </td>
                </tr>
              ) : (
                config.history.map((hist, idx) => (
                  <tr key={idx} className="hover:bg-[#232325]/50 transition-colors">
                    <td className="py-3 px-4">
                      <span className="font-mono font-medium text-[#ededed] bg-[#141415] px-2 py-0.5 rounded border border-white/[0.08] text-[11px] tabular-nums">
                        v{hist.version}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#a1a1a6]">
                      {hist.fileName || `PersonalCloud_Setup_v${hist.version}.exe`}
                      {hist.fileSizeMB && (
                        <span className="text-[#85858b] ml-1.5 tabular-nums">({hist.fileSizeMB} MB)</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[#85858b] text-[11px] tabular-nums">{hist.releaseDate}</td>
                    <td className="py-3 px-4 text-[#ededed] font-medium tabular-nums">{hist.downloads || 0}</td>
                    <td className="py-3 px-4">
                      <div className="text-[11px] text-[#85858b] line-clamp-1 max-w-[260px]">
                        {hist.releaseNotes}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <a
                          href={hist.downloadUrl}
                          target="_blank"
                          rel="noreferrer"
                          title="Download this installer file"
                          className="p-1.5 rounded-md text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </a>
                        <button
                          onClick={() => handleRollback(hist, idx)}
                          disabled={saving}
                          title="Roll back and make this version active"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#e5a93c]/10 hover:bg-[#e5a93c]/20 text-[#e5a93c] border border-[#e5a93c]/25 text-[11px] font-medium transition-colors disabled:opacity-50"
                        >
                          <RotateCcw className="w-3 h-3" strokeWidth={1.5} />
                          <span>Rollback</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Publish New Release Modal */}
      <AnimatePresence>
        {showPublishModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setShowPublishModal(false)}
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
                    <Upload className="w-4 h-4 text-[#4f8df5]" strokeWidth={1.5} />
                    Publish New Version
                  </h3>
                  <p className="text-[12px] text-[#85858b] mt-0.5">
                    Update the live download URL and notify desktop clients
                  </p>
                </div>
                <button
                  onClick={() => setShowPublishModal(false)}
                  className="text-[#85858b] hover:text-[#ededed] p-1.5 rounded-lg hover:bg-[#232325] transition-colors"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>

              <form onSubmit={handlePublishNewRelease} className="p-5 space-y-4 text-[12px]">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[#a1a1a6] font-medium mb-1.5">
                      Version number <span className="text-[#e5484d]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 1.0.5"
                      value={newVersion}
                      onChange={(e) => {
                        const v = e.target.value;
                        setNewVersion(v);
                        if (!newFileName || newFileName.startsWith("PersonalCloud_Setup_")) {
                          setNewFileName(`PersonalCloud_Setup_v${v.replace(/^v/, "")}.exe`);
                        }
                      }}
                      className="w-full !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[#a1a1a6] font-medium mb-1.5">File size (MB)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="1"
                      value={newFileSize}
                      onChange={(e) => setNewFileSize(Number(e.target.value))}
                      className="w-full !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50 tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[#a1a1a6] font-medium mb-1.5">
                    Direct download URL <span className="text-[#e5484d]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="https://softwarehubs.in/downloads/PersonalCloud-Pro-Setup.exe"
                    value={newUrl}
                    onChange={(e) => setNewUrl(e.target.value)}
                    className="w-full !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50 font-mono text-[11px]"
                  />
                </div>

                <div>
                  <label className="block text-[#a1a1a6] font-medium mb-1.5">Installer file name</label>
                  <input
                    type="text"
                    placeholder="PersonalCloud-Pro-Setup.exe"
                    value={newFileName}
                    onChange={(e) => setNewFileName(e.target.value)}
                    className="w-full !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50 font-mono text-[11px]"
                  />
                </div>

                <div>
                  <label className="block text-[#a1a1a6] font-medium mb-1.5">Release notes / changelog</label>
                  <textarea
                    rows={4}
                    required
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    placeholder="- Fixed sync bug&#10;- Improved throughput"
                    className="w-full !bg-[#141415] text-[#ededed] !px-3 !py-2 !rounded-lg !border !border-white/[0.08] focus:outline-none focus:!border-[#4f8df5]/50 font-mono text-[11px]"
                  />
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="mandatoryCheck"
                    checked={newMandatory}
                    onChange={(e) => setNewMandatory(e.target.checked)}
                    className="w-4 h-4 accent-[#4f8df5] cursor-pointer"
                  />
                  <label htmlFor="mandatoryCheck" className="text-[#a1a1a6] cursor-pointer">
                    Mandatory update (requires active desktop clients to upgrade immediately)
                  </label>
                </div>

                <div className="pt-3 border-t border-white/[0.08] flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowPublishModal(false)}
                    className="px-4 py-2 rounded-lg bg-[#141415] border border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#232325] transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 rounded-lg bg-[#4f8df5] hover:bg-[#3d7ce4] text-white font-medium transition-colors disabled:opacity-50"
                  >
                    {saving ? "Publishing..." : "Publish release"}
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

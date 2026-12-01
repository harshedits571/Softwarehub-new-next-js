"use client";

import React, { useEffect, useState } from "react";
import { getDoc, doc, setDoc } from "firebase/firestore";
import { firestore } from "../../../utils/firebase";
import { Link2, ListOrdered, FileText, GripVertical, Save, QrCode, Image as ImageIcon } from "lucide-react";

export default function SettingsConfig() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Site Identity
  const [discordUrl, setDiscordUrl] = useState("");
  const [qrCodeImageUrl, setQrCodeImageUrl] = useState("");

  // Section Order / Visibility (Default static list for UI layout matching)
  const [sections, setSections] = useState([
    { id: "adobeSoftware", icon: "🎨", title: "Adobe Software", sub: "Premium CC Apps", visible: true },
    { id: "plugins", icon: "🔌", title: "Plugins", sub: "VFX & Editing Add-ons", visible: true },
    { id: "scripts", icon: "📜", title: "Scripts & Extensions", sub: "Workflow Automation", visible: true },
    { id: "assets", icon: "📦", title: "Assets", sub: "Overlays, LUTS, Sound FX", visible: true },
    { id: "utilities", icon: "🛠️", title: "Utilities & Other Software", sub: "Essential Tools", visible: true },
    { id: "courses", icon: "🎓", title: "Courses", sub: "Video Masterclasses", visible: true },
    { id: "simplePluginsList", icon: "📋", title: "100+ Plugins List", sub: "Quick Downloads", visible: true },
  ]);

  // Section Names
  const [adobeSoftwareName, setAdobeSoftwareName] = useState("");
  const [pluginsName, setPluginsName] = useState("");
  const [scriptsName, setScriptsName] = useState("");
  const [assetsName, setAssetsName] = useState("");
  const [utilitiesName, setUtilitiesName] = useState("");
  const [coursesName, setCoursesName] = useState("");
  const [simplePluginsName, setSimplePluginsName] = useState("");

  // Site Text
  const [heroTitle1, setHeroTitle1] = useState("");
  const [heroTitle2, setHeroTitle2] = useState("");
  const [heroDescription, setHeroDescription] = useState("");
  const [pluginsPackTitle, setPluginsPackTitle] = useState("");
  const [pluginsPackDescription, setPluginsPackDescription] = useState("");
  const [pluginsListTitle, setPluginsListTitle] = useState("");
  const [pluginsListDescription, setPluginsListDescription] = useState("");
  const [missingResourceTitle, setMissingResourceTitle] = useState("");
  const [missingResourceDescription, setMissingResourceDescription] = useState("");

  // Pricing
  const [proPrice, setProPrice] = useState(10);
  const [proPriceUSD, setProPriceUSD] = useState(0.99);
  const [rzpKey, setRzpKey] = useState("");

  // Auth Settings
  const [authForgotTitle, setAuthForgotTitle] = useState("");
  const [authForgotMessage, setAuthForgotMessage] = useState("");
  const [authForgotBtnText, setAuthForgotBtnText] = useState("");
  const [authForgotBtnUrl, setAuthForgotBtnUrl] = useState("");

  const [toasts, setToasts] = useState<{ id: string; msg: string; type: "success" | "error" | "info" }[]>([]);
  const showToast = (msg: string, type: "success" | "error" | "info" = "info") => {
    const toastId = Math.random().toString(36).substr(2, 9);
    setToasts((prev) => [...prev, { id: toastId, msg, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== toastId));
    }, 4000);
  };

  const loadSettings = async () => {
    setLoading(true);
    try {
      const snap = await getDoc(doc(firestore, "settings", "globalConfig"));
      if (snap.exists()) {
        const data = snap.data();
        
        setDiscordUrl(data.global?.discordUrl || "");
        setQrCodeImageUrl(data.global?.qrCodeImageUrl || "");

        const names = data.sectionNames || {};
        setAdobeSoftwareName(names.adobeSoftware || "");
        setPluginsName(names.plugins || "");
        setScriptsName(names.scripts || "");
        setAssetsName(names.assets || "");
        setUtilitiesName(names.utilities || "");
        setCoursesName(names.courses || "");
        setSimplePluginsName(names.simplePluginsList || "");

        const text = data.siteText || {};
        setHeroTitle1(text.heroTitle1 || "");
        setHeroTitle2(text.heroTitle2 || "");
        setHeroDescription(text.heroDescription || "");
        setPluginsPackTitle(text.pluginsPackTitle || "");
        setPluginsPackDescription(text.pluginsPackDescription || "");
        setPluginsListTitle(text.pluginsListTitle || "");
        setPluginsListDescription(text.pluginsListDescription || "");
        setMissingResourceTitle(text.missingResourceTitle || "");
        setMissingResourceDescription(text.missingResourceDescription || "");

        const pricing = data.pricing || {};
        setProPrice(pricing.proPrice || 10);
        setProPriceUSD(pricing.proPriceUSD || 0.99);
        setRzpKey(pricing.rzpKey || "");

        const authSet = data.authSettings || {};
        setAuthForgotTitle(authSet.forgotTitle || "");
        setAuthForgotMessage(authSet.forgotMessage || "");
        setAuthForgotBtnText(authSet.forgotBtnText || "");
        setAuthForgotBtnUrl(authSet.forgotBtnUrl || "");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSaveIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await setDoc(doc(firestore, "settings", "globalConfig"), {
        global: { discordUrl, qrCodeImageUrl, siteName1: "Harsh", siteName2: "Edits" }
      }, { merge: true });
      showToast("Identity settings saved!", "success");
    } catch (err: any) {
      showToast("Error saving: " + err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveContent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await setDoc(doc(firestore, "settings", "globalConfig"), {
        sectionNames: {
          adobeSoftware: adobeSoftwareName,
          plugins: pluginsName,
          scripts: scriptsName,
          assets: assetsName,
          utilities: utilitiesName,
          courses: coursesName,
          simplePluginsList: simplePluginsName,
        },
        siteText: {
          heroTitle1, heroTitle2, heroDescription,
          pluginsPackTitle, pluginsPackDescription,
          pluginsListTitle, pluginsListDescription,
          missingResourceTitle, missingResourceDescription,
        },
        pricing: { proPrice, proPriceUSD, rzpKey, currency: "INR" }
      }, { merge: true });
      showToast("Content configuration saved!", "success");
    } catch (err: any) {
      showToast("Error saving: " + err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAuth = async () => {
    setSaving(true);
    try {
      await setDoc(doc(firestore, "settings", "globalConfig"), {
        authSettings: {
          forgotTitle: authForgotTitle,
          forgotMessage: authForgotMessage,
          forgotBtnText: authForgotBtnText,
          forgotBtnUrl: authForgotBtnUrl,
        }
      }, { merge: true });
      showToast("Auth settings saved!", "success");
    } catch (err: any) {
      showToast("Error saving: " + err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const toggleSection = (id: string) => {
    setSections(sections.map(s => s.id === id ? { ...s, visible: !s.visible } : s));
  };

  return (
    <div className="w-full space-y-6 text-[#ededed]">
      <div id="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className="toast !bg-[#19191b] !border !border-white/[0.08] text-xs">{t.msg}</div>
        ))}
      </div>

      {/* Top Grid: settings & Order */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Col: Links & Identity */}
        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-6 h-full">
          <div className="flex items-center gap-3 mb-5 pb-4 border-b border-white/[0.08]">
            <div className="w-9 h-9 rounded-lg bg-[#232325] border border-white/[0.08] flex items-center justify-center text-[#85858b]">
              <Link2 className="w-4 h-4" strokeWidth={1.5} />
            </div>
            <div>
              <h4 className="text-sm font-medium text-[#ededed]">Site identity & links</h4>
              <p className="text-xs text-[#85858b]">Manage external links and QR code</p>
            </div>
          </div>

          <form onSubmit={handleSaveIdentity} className="space-y-5">
            <div>
              <label className="block text-xs font-medium text-[#a1a1a6] mb-1.5">Discord invite URL</label>
              <input
                type="url"
                placeholder="https://discord.gg/..."
                value={discordUrl}
                onChange={(e) => setDiscordUrl(e.target.value)}
                className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2.5 text-xs text-[#ededed] focus:!border-[#4f8df5]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#a1a1a6] mb-1.5">QR code image</label>
              <div className="flex gap-2 mb-4">
                <input
                  type="text"
                  className="flex-1 !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2.5 text-xs text-[#ededed]"
                  placeholder="Enter image URL"
                  value={qrCodeImageUrl}
                  onChange={(e) => setQrCodeImageUrl(e.target.value)}
                />
                <button
                  type="button"
                  className="h-9 px-3 bg-[#232325] hover:bg-[#2c2c30] border border-white/[0.08] text-[#ededed] text-xs font-medium rounded-lg transition-colors inline-flex items-center gap-1.5 shrink-0"
                >
                  <ImageIcon className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Assets</span>
                </button>
              </div>

              <div className="w-52 h-52 mx-auto bg-[#141415] rounded-xl border border-white/[0.08] flex items-center justify-center overflow-hidden">
                {qrCodeImageUrl ? (
                  <img src={qrCodeImageUrl} className="w-full h-full object-contain" alt="QR Preview" />
                ) : (
                  <div className="text-center text-[#85858b]">
                    <QrCode className="w-8 h-8 mx-auto mb-2 opacity-60" strokeWidth={1.5} />
                    <span className="text-xs">QR preview</span>
                  </div>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full h-10 bg-[#ededed] hover:bg-white text-[#141415] font-medium rounded-lg transition-colors text-xs flex items-center justify-center gap-2"
            >
              <Save className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>{saving ? "Saving..." : "Save identity settings"}</span>
            </button>
          </form>
        </div>

        {/* Right Col: Section Order */}
        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-6 h-full flex flex-col">
          <div className="flex items-center gap-3 mb-5 pb-4 border-b border-white/[0.08]">
            <div className="w-9 h-9 rounded-lg bg-[#232325] border border-white/[0.08] flex items-center justify-center text-[#85858b]">
              <ListOrdered className="w-4 h-4" strokeWidth={1.5} />
            </div>
            <div>
              <h4 className="text-sm font-medium text-[#ededed]">Section visibility</h4>
              <p className="text-xs text-[#85858b]">Toggle storefront sections</p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto pr-1 custom-scrollbar space-y-2">
            {sections.map((sec) => (
              <div
                key={sec.id}
                className="flex items-center gap-3 bg-[#141415] px-4 py-3 rounded-lg border border-white/[0.06]"
              >
                <GripVertical className="w-4 h-4 text-[#85858b] shrink-0" strokeWidth={1.5} />
                <div className="flex-1 min-w-0">
                  <h5 className="text-[#ededed] font-medium text-xs truncate">{sec.title}</h5>
                  <p className="text-[11px] text-[#85858b] truncate">{sec.sub}</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    className="sr-only peer"
                    checked={sec.visible}
                    onChange={() => toggleSection(sec.id)}
                  />
                  <div className="w-9 h-5 bg-[#2c2c30] rounded-full peer peer-checked:after:translate-x-4 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[#ededed] after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#4cc38a]" />
                </label>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row: Section Names & Site Text Config */}
      <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-6 space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-white/[0.08]">
          <div className="w-9 h-9 rounded-lg bg-[#232325] border border-white/[0.08] flex items-center justify-center text-[#85858b]">
            <FileText className="w-4 h-4" strokeWidth={1.5} />
          </div>
          <div>
            <h4 className="text-sm font-medium text-[#ededed]">Content & pricing configuration</h4>
            <p className="text-xs text-[#85858b]">Manage section display names, copy, and Pro membership pricing</p>
          </div>
        </div>

        <form onSubmit={handleSaveContent} className="space-y-6">
          <div>
            <h5 className="text-xs font-medium text-[#ededed] mb-3">Section display names</h5>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { label: "Adobe Software", val: adobeSoftwareName, set: setAdobeSoftwareName, ph: "Adobe Software" },
                { label: "Plugins", val: pluginsName, set: setPluginsName, ph: "Plugins" },
                { label: "Scripts", val: scriptsName, set: setScriptsName, ph: "Scripts & Extensions" },
                { label: "Assets", val: assetsName, set: setAssetsName, ph: "Assets" },
                { label: "Utilities", val: utilitiesName, set: setUtilitiesName, ph: "Utilities" },
                { label: "Courses", val: coursesName, set: setCoursesName, ph: "Courses" },
                { label: "100+ Plugins List", val: simplePluginsName, set: setSimplePluginsName, ph: "100+ Plugins List" },
              ].map((f) => (
                <div key={f.label}>
                  <label className="block text-xs text-[#a1a1a6] mb-1.5">{f.label}</label>
                  <input
                    type="text"
                    placeholder={f.ph}
                    value={f.val}
                    onChange={(e) => f.set(e.target.value)}
                    className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-xs text-[#ededed]"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-white/[0.08]">
            <h5 className="text-xs font-medium text-[#ededed] mb-3">Site copy</h5>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-[#141415] p-4 rounded-xl border border-white/[0.06] space-y-2.5">
                <h6 className="text-xs font-medium text-[#4f8df5]">Hero section</h6>
                <input type="text" placeholder="Title line 1" value={heroTitle1} onChange={(e) => setHeroTitle1(e.target.value)} className="w-full !bg-[#19191b] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-xs text-[#ededed]" />
                <input type="text" placeholder="Title line 2" value={heroTitle2} onChange={(e) => setHeroTitle2(e.target.value)} className="w-full !bg-[#19191b] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-xs text-[#ededed]" />
                <textarea rows={2} placeholder="Hero description" value={heroDescription} onChange={(e) => setHeroDescription(e.target.value)} className="w-full !bg-[#19191b] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-xs text-[#ededed] resize-none" />
              </div>

              <div className="bg-[#141415] p-4 rounded-xl border border-white/[0.06] space-y-2.5">
                <h6 className="text-xs font-medium text-[#4f8df5]">100+ Plugins pack</h6>
                <input type="text" placeholder="Title" value={pluginsPackTitle} onChange={(e) => setPluginsPackTitle(e.target.value)} className="w-full !bg-[#19191b] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-xs text-[#ededed]" />
                <textarea rows={2} placeholder="Description" value={pluginsPackDescription} onChange={(e) => setPluginsPackDescription(e.target.value)} className="w-full !bg-[#19191b] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-xs text-[#ededed] resize-none" />
              </div>

              <div className="bg-[#141415] p-4 rounded-xl border border-white/[0.06] space-y-2.5">
                <h6 className="text-xs font-medium text-[#4f8df5]">Plugins list page</h6>
                <input type="text" placeholder="Page title" value={pluginsListTitle} onChange={(e) => setPluginsListTitle(e.target.value)} className="w-full !bg-[#19191b] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-xs text-[#ededed]" />
                <textarea rows={2} placeholder="Description" value={pluginsListDescription} onChange={(e) => setPluginsListDescription(e.target.value)} className="w-full !bg-[#19191b] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-xs text-[#ededed] resize-none" />
              </div>

              <div className="bg-[#141415] p-4 rounded-xl border border-white/[0.06] space-y-2.5">
                <h6 className="text-xs font-medium text-[#4f8df5]">Missing resource</h6>
                <input type="text" placeholder="Title" value={missingResourceTitle} onChange={(e) => setMissingResourceTitle(e.target.value)} className="w-full !bg-[#19191b] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-xs text-[#ededed]" />
                <textarea rows={2} placeholder="Description" value={missingResourceDescription} onChange={(e) => setMissingResourceDescription(e.target.value)} className="w-full !bg-[#19191b] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-xs text-[#ededed] resize-none" />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-white/[0.08]">
            <h5 className="text-xs font-medium text-[#ededed] mb-3">Pricing & payment</h5>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-[#141415] p-4 rounded-xl border border-white/[0.06]">
                <label className="block text-xs text-[#a1a1a6] mb-1.5">Pro access price (INR)</label>
                <input type="number" placeholder="10" value={proPrice} onChange={(e) => setProPrice(Number(e.target.value))} className="w-full !bg-[#19191b] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-sm font-mono tabular-nums text-[#ededed]" />
              </div>
              <div className="bg-[#141415] p-4 rounded-xl border border-white/[0.06]">
                <label className="block text-xs text-[#a1a1a6] mb-1.5">Pro access price (USD)</label>
                <input type="number" placeholder="0.99" step="0.01" value={proPriceUSD} onChange={(e) => setProPriceUSD(Number(e.target.value))} className="w-full !bg-[#19191b] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-sm font-mono tabular-nums text-[#ededed]" />
              </div>
              <div className="bg-[#141415] p-4 rounded-xl border border-white/[0.06]">
                <label className="block text-xs text-[#a1a1a6] mb-1.5">Razorpay public key</label>
                <input type="text" placeholder="rzp_live_..." value={rzpKey} onChange={(e) => setRzpKey(e.target.value)} className="w-full !bg-[#19191b] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-xs font-mono text-[#ededed]" />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-5 bg-[#ededed] hover:bg-white text-[#141415] font-medium rounded-lg transition-colors text-xs inline-flex items-center gap-2"
            >
              <Save className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>{saving ? "Saving..." : "Save configuration"}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Authentication Settings */}
      <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-6 space-y-4">
        <h4 className="text-sm font-medium text-[#ededed] pb-3 border-b border-white/[0.08]">
          Authentication settings (forgot password modal)
        </h4>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#a1a1a6] mb-1.5">Modal title</label>
            <input type="text" placeholder="e.g. Reset Password" value={authForgotTitle} onChange={(e) => setAuthForgotTitle(e.target.value)} className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-xs text-[#ededed]" />
          </div>
          <div>
            <label className="block text-xs text-[#a1a1a6] mb-1.5">Button label</label>
            <input type="text" placeholder="e.g. Contact Admin" value={authForgotBtnText} onChange={(e) => setAuthForgotBtnText(e.target.value)} className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-xs text-[#ededed]" />
          </div>
          <div>
            <label className="block text-xs text-[#a1a1a6] mb-1.5">Modal message</label>
            <textarea rows={2} placeholder="Message text" value={authForgotMessage} onChange={(e) => setAuthForgotMessage(e.target.value)} className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-xs text-[#ededed] resize-none" />
          </div>
          <div>
            <label className="block text-xs text-[#a1a1a6] mb-1.5">Action URL</label>
            <input type="text" placeholder="https://wa.me/..." value={authForgotBtnUrl} onChange={(e) => setAuthForgotBtnUrl(e.target.value)} className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-xs text-[#ededed]" />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleSaveAuth}
            disabled={saving}
            className="h-9 px-4 bg-[#232325] hover:bg-[#2c2c30] border border-white/[0.08] text-[#ededed] font-medium text-xs rounded-lg transition-colors"
          >
            {saving ? "Saving..." : "Save auth settings"}
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useRouter } from "next/navigation";
import { auth as firebaseAuth } from "../../utils/firebase";
import { signOut } from "firebase/auth";
import dynamic from "next/dynamic";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, ShieldAlert, ExternalLink } from "lucide-react";

import AdminSidebar from "./components/AdminSidebar";
import { AdminDialogProvider } from "./components/AdminDialogContext";

const TabLoading = () => (
  <div className="flex flex-col items-center justify-center py-24 gap-3">
    <div className="w-6 h-6 border-2 border-white/[0.12] border-t-[#4f8df5] rounded-full animate-spin" />
    <span className="font-mono text-xs text-[#85858b]">Loading panel</span>
  </div>
);

const DashboardStats = dynamic(() => import("./components/DashboardStats"), { ssr: false, loading: TabLoading });
const ProductManager = dynamic(() => import("./components/ProductManager"), { ssr: false, loading: TabLoading });
const RatingManager = dynamic(() => import("./components/RatingManager"), { ssr: false, loading: TabLoading });
const AuditLogs = dynamic(() => import("./components/AuditLogs"), { ssr: false, loading: TabLoading });
const GDriveSync = dynamic(() => import("./components/GDriveSync"), { ssr: false, loading: TabLoading });
const BrokenLinks = dynamic(() => import("./components/BrokenLinks"), { ssr: false, loading: TabLoading });
const UserMessages = dynamic(() => import("./components/UserMessages"), { ssr: false, loading: TabLoading });
const AnalyticsTab = dynamic(() => import("./components/AnalyticsTab"), { ssr: false, loading: TabLoading });
const VendorAnalytics = dynamic(() => import("./components/VendorAnalytics"), { ssr: false, loading: TabLoading });
const CreatorCRM = dynamic(() => import("./components/CreatorCRM"), { ssr: false, loading: TabLoading });
const SettingsConfig = dynamic(() => import("./components/SettingsConfig"), { ssr: false, loading: TabLoading });
const SubAdminManager = dynamic(() => import("./components/SubAdminManager"), { ssr: false, loading: TabLoading });
const BannerManager = dynamic(() => import("./components/BannerManager"), { ssr: false, loading: TabLoading });
const RevenueUsers = dynamic(() => import("./components/RevenueUsers"), { ssr: false, loading: TabLoading });
const ProductApprovals = dynamic(() => import("./components/ProductApprovals"), { ssr: false, loading: TabLoading });
const FirebaseTelemetry = dynamic(() => import("./components/FirebaseTelemetry"), { ssr: false, loading: TabLoading });
const PersonalStorageDashboard = dynamic(() => import("./components/personal-storage/PersonalStorageDashboard"), { ssr: false, loading: TabLoading });

export default function AdminRoutePage() {
  const { currentUser, userProfile, loading } = useAuth();
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [importedItem, setImportedItem] = useState<any | null>(null);

  useEffect(() => {
    if (loading) return;

    if (!currentUser) {
      router.push("/auth");
      return;
    }

    const isAdmin = userProfile?.role === "admin" || userProfile?.role === "sub-admin";
    setAuthorized(Boolean(isAdmin));
  }, [currentUser, userProfile, loading, router]);

  const handleLogout = async () => {
    try {
      await signOut(firebaseAuth);
      router.push("/auth");
    } catch (err) {
      console.error("Signout failed:", err);
    }
  };

  const handleImportFile = (itemData: any) => {
    setImportedItem(itemData);
    setActiveTab(itemData.collection);
  };

  const clearImportedItem = () => {
    setImportedItem(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#141415] text-[#ededed] gap-3">
        <div className="w-6 h-6 border-2 border-white/[0.12] border-t-[#4f8df5] rounded-full animate-spin" />
        <p className="font-mono text-xs text-[#85858b]">Verifying permissions</p>
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#141415] text-[#ededed] p-6 text-center">
        <div className="w-12 h-12 rounded-xl bg-[#19191b] border border-white/[0.08] flex items-center justify-center text-[#e5484d] mb-5">
          <ShieldAlert className="w-5 h-5" strokeWidth={1.5} />
        </div>
        <h2 className="text-xl font-medium mb-2 tracking-[-0.01em]">Access denied</h2>
        <p className="text-[#a1a1a6] text-sm max-w-sm leading-relaxed mb-6">
          You do not have administrative permissions to view this dashboard.
        </p>
        <button
          onClick={() => router.push("/")}
          className="h-10 px-5 rounded-lg bg-[#ededed] hover:bg-white text-[#141415] font-medium text-xs transition-colors"
        >
          Return to catalog
        </button>
      </div>
    );
  }

  const isSuperAdmin = userProfile?.role === "admin";

  const renderActiveTabContent = () => {
    const catalogCategories = [
      "adobeSoftware",
      "plugins",
      "scripts",
      "assets",
      "utilities",
      "courses",
      "simplePluginsList",
    ];

    if (catalogCategories.includes(activeTab)) {
      return (
        <ProductManager
          category={activeTab}
          currentUser={currentUser}
          isSubAdmin={!isSuperAdmin}
          importedItem={importedItem}
          clearImportedItem={clearImportedItem}
        />
      );
    }

    switch (activeTab) {
      case "dashboard":
        return <DashboardStats setActiveTab={setActiveTab} isSuperAdmin={isSuperAdmin} />;
      case "personalStorage":
        return <PersonalStorageDashboard />;
      case "revenueDashboard":
        return <RevenueUsers />;
      case "productApprovals":
        return <ProductApprovals currentUser={currentUser} />;
      case "firebaseTelemetry":
        return <FirebaseTelemetry />;
      case "banners":
        return <BannerManager />;
      case "ratings":
        return <RatingManager />;
      case "auditLogs":
        return <AuditLogs />;
      case "userMessages":
        return <UserMessages />;
      case "brokenLinks":
        return <BrokenLinks />;
      case "analytics":
        return <AnalyticsTab />;
      case "vendorAnalytics":
        return <VendorAnalytics currentUser={currentUser} isSubAdmin={!isSuperAdmin} />;
      case "creatorCRM":
        return <CreatorCRM />;
      case "driveImport":
        return <GDriveSync onImportFile={handleImportFile} />;
      case "siteSettings":
        return (
          <div className="space-y-10">
            <SettingsConfig />
            <SubAdminManager />
          </div>
        );
      default:
        return (
          <div className="py-20 text-center text-[#85858b]">
            <h3 className="text-sm font-medium text-[#ededed]">Unavailable</h3>
            <p className="text-xs mt-1">Select another panel from the sidebar.</p>
          </div>
        );
    }
  };

  const TAB_TITLES: Record<string, string> = {
    dashboard: "Overview",
    personalStorage: "Personal Cloud",
    banners: "Banners",
    adobeSoftware: "Adobe Software",
    plugins: "Plugins",
    scripts: "Scripts & Extensions",
    assets: "Assets",
    utilities: "Utilities",
    courses: "Courses",
    simplePluginsList: "100+ Plugins List",
    userMessages: "User Messages",
    brokenLinks: "Broken Link Reports",
    auditLogs: "Activity Log",
    creatorCRM: "Creator CRM",
    revenueDashboard: "Revenue & Users",
    productApprovals: "Submission Approvals",
    firebaseTelemetry: "Infrastructure Telemetry",
    ratings: "Ratings & Feedback",
    siteSettings: "Settings",
    analytics: "Traffic Analytics",
    vendorAnalytics: "My Sales",
    driveImport: "Google Drive Import",
  };

  return (
    <AdminDialogProvider>
    <div className="flex bg-[#141415] text-[#ededed] min-h-screen">
      <AdminSidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        currentUser={currentUser}
        userProfile={userProfile}
        onLogout={handleLogout}
        isMobileMenuOpen={isMobileMenuOpen}
        setIsMobileMenuOpen={setIsMobileMenuOpen}
      />

      <main className="flex-1 flex flex-col min-w-0 bg-[#141415] overflow-hidden max-h-screen">
        {/* Top Header Bar */}
        <header className="h-14 bg-[#0f0f10]/90 backdrop-blur-md border-b border-white/[0.08] px-4 sm:px-6 flex justify-between items-center z-20 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              className="text-[#a1a1a6] hover:text-[#ededed] p-1.5 rounded-lg hover:bg-[#232325] lg:hidden transition-colors"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" strokeWidth={1.5} />
            </button>
            <h2 className="text-[15px] font-medium text-[#ededed] truncate">
              {TAB_TITLES[activeTab] || activeTab}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/"
              className="h-8 px-3 rounded-lg bg-[#19191b] hover:bg-[#232325] border border-white/[0.08] text-xs font-medium text-[#a1a1a6] hover:text-[#ededed] inline-flex items-center gap-1.5 transition-colors"
            >
              <span className="hidden sm:inline">View storefront</span>
              <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
            </Link>
          </div>
        </header>

        {/* Scrollable content body */}
        <div className="flex-1 p-5 sm:p-6 md:p-8 overflow-y-auto custom-scrollbar">
          <div className="max-w-[1440px] mx-auto w-full">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              >
                {renderActiveTabContent()}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </main>
    </div>
    </AdminDialogProvider>
  );
}

"use client";

import React from "react";
import { UserProfile } from "../../../context/AuthContext";
import { User } from "firebase/auth";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Server,
  Images,
  Disc,
  Puzzle,
  Code2,
  Film,
  Wrench,
  GraduationCap,
  ListChecks,
  Mail,
  AlertTriangle,
  FileText,
  IndianRupee,
  Users,
  CheckSquare,
  Activity,
  Star,
  SlidersHorizontal,
  BarChart3,
  TrendingUp,
  CloudDownload,
  LogOut,
  X,
} from "lucide-react";

interface AdminSidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  currentUser: User | null;
  userProfile: UserProfile | null;
  onLogout: () => void;
  isMobileMenuOpen?: boolean;
  setIsMobileMenuOpen?: (open: boolean) => void;
}

interface SidebarGroup {
  title: string;
  items: { id: string; label: string; icon: React.ComponentType<any> }[];
}

const SIDEBAR_GROUPS: SidebarGroup[] = [
  {
    title: "Overview",
    items: [
      { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
      { id: "analytics", label: "Analytics", icon: BarChart3 },
      { id: "personalStorage", label: "Personal Cloud", icon: Server },
    ],
  },
  {
    title: "Catalog",
    items: [
      { id: "adobeSoftware", label: "Adobe Software", icon: Disc },
      { id: "plugins", label: "Plugins", icon: Puzzle },
      { id: "scripts", label: "Scripts & Extensions", icon: Code2 },
      { id: "assets", label: "Assets", icon: Film },
      { id: "utilities", label: "Utilities", icon: Wrench },
      { id: "courses", label: "Courses", icon: GraduationCap },
      { id: "simplePluginsList", label: "100+ Plugins List", icon: ListChecks },
      { id: "banners", label: "Banners", icon: Images },
      { id: "driveImport", label: "Google Drive Import", icon: CloudDownload },
    ],
  },
  {
    title: "Commerce & Creators",
    items: [
      { id: "revenueDashboard", label: "Revenue & Users", icon: IndianRupee },
      { id: "creatorCRM", label: "Creator CRM", icon: Users },
      { id: "productApprovals", label: "Submission Approvals", icon: CheckSquare },
      { id: "vendorAnalytics", label: "My Sales", icon: TrendingUp },
    ],
  },
  {
    title: "Support & System",
    items: [
      { id: "userMessages", label: "User Messages", icon: Mail },
      { id: "brokenLinks", label: "Broken Links", icon: AlertTriangle },
      { id: "ratings", label: "Ratings & Feedback", icon: Star },
      { id: "auditLogs", label: "Activity Log", icon: FileText },
      { id: "firebaseTelemetry", label: "Telemetry", icon: Activity },
      { id: "siteSettings", label: "Settings", icon: SlidersHorizontal },
    ],
  },
];

export default function AdminSidebar({
  activeTab,
  setActiveTab,
  currentUser,
  userProfile,
  onLogout,
  isMobileMenuOpen = false,
  setIsMobileMenuOpen,
}: AdminSidebarProps) {
  const isSuperAdmin = userProfile?.role === "admin";
  const permissions = userProfile?.permissions || {};

  const isTabVisible = (id: string) => {
    if (isSuperAdmin) return true;
    if (id === "dashboard" || id === "personalStorage") return true;
    if (id === "brokenLinks") return !!permissions.brokenLinkReports;
    return !!permissions[id];
  };

  return (
    <>
      <AnimatePresence>
        {isMobileMenuOpen && setIsMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 bg-black/65 z-40 lg:hidden backdrop-blur-[2px]"
            onClick={() => setIsMobileMenuOpen(false)}
          />
        )}
      </AnimatePresence>

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#0f0f10] border-r border-white/[0.08] flex flex-col h-screen transform transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] lg:translate-x-0 lg:static lg:shrink-0 ${
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="h-14 px-4 border-b border-white/[0.08] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-[#4f8df5] shrink-0" />
            <span className="text-[15px] font-medium text-[#ededed] tracking-[-0.01em]">
              HarshEdits
            </span>
            <span className="font-mono text-[11px] text-[#85858b] bg-[#19191b] border border-white/[0.08] px-1.5 py-0.5 rounded">
              Admin
            </span>
          </div>
          <button
            className="text-[#85858b] hover:text-[#ededed] lg:hidden p-1 rounded-md hover:bg-[#232325] transition-colors"
            onClick={() => setIsMobileMenuOpen && setIsMobileMenuOpen(false)}
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 overflow-y-auto custom-scrollbar space-y-5">
          {SIDEBAR_GROUPS.map((group) => {
            const visibleItems = group.items.filter((item) => isTabVisible(item.id));
            if (visibleItems.length === 0) return null;

            return (
              <div key={group.title}>
                <p className="px-2.5 mb-1.5 text-xs text-[#85858b]">
                  {group.title}
                </p>
                <div className="space-y-0.5">
                  {visibleItems.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => {
                          setActiveTab(tab.id);
                          if (setIsMobileMenuOpen) setIsMobileMenuOpen(false);
                        }}
                        className={`relative w-full h-[34px] px-2.5 rounded-lg flex items-center gap-2.5 text-[13px] text-left transition-colors ${
                          isActive
                            ? "text-[#ededed] font-medium"
                            : "text-[#a1a1a6] hover:text-[#ededed] hover:bg-white/[0.03]"
                        }`}
                      >
                        {isActive && (
                          <motion.div
                            layoutId="admin-sidebar-active"
                            transition={{ type: "spring", stiffness: 420, damping: 36 }}
                            className="absolute inset-0 rounded-lg bg-[#232325] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] -z-0"
                          >
                            <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 bg-[#4f8df5] rounded-r-full" />
                          </motion.div>
                        )}
                        <Icon
                          className={`relative z-10 w-4 h-4 shrink-0 ${
                            isActive ? "text-[#4f8df5]" : "text-[#85858b]"
                          }`}
                          strokeWidth={1.5}
                        />
                        <span className="relative z-10 truncate">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* User profile & logout section */}
        <div className="p-3 border-t border-white/[0.08] space-y-2 shrink-0">
          <div className="flex items-center gap-2.5 px-1.5 py-1">
            <div className="w-8 h-8 rounded-full bg-[#232325] border border-white/[0.08] flex items-center justify-center text-[#ededed] font-medium text-xs shrink-0">
              {(userProfile?.username?.substring(0, 2) ||
                currentUser?.email?.substring(0, 2) ||
                "AD"
              ).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="text-[13px] font-medium text-[#ededed] truncate">
                {userProfile?.username || "Admin"}
              </h4>
              <p className="text-[11px] text-[#85858b] truncate">
                {currentUser?.email}
              </p>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="w-full h-9 bg-[#19191b] hover:bg-[#232325] border border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed] font-medium text-xs rounded-lg transition-colors flex items-center justify-center gap-2"
          >
            <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Log out</span>
          </button>
        </div>
      </aside>
    </>
  );
}

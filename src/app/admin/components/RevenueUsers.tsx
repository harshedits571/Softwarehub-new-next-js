"use client";

import React, { useEffect, useState } from "react";
import { collection, getDocs, doc, deleteDoc, updateDoc, query, orderBy, where, getDoc, limit, onSnapshot } from "firebase/firestore";
import { firestore } from "../../../utils/firebase";
import { motion, AnimatePresence } from "framer-motion";
import { useAdminDialog } from "./AdminDialogContext";
import {
  IndianRupee,
  Crown,
  ShoppingCart,
  Search,
  ChevronLeft,
  ChevronRight,
  X,
  CheckCircle2,
  AlertTriangle,
  Info,
  Star,
  Heart,
  Download,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
} from "lucide-react";

interface Transaction {
  id: string;
  uid: string;
  email?: string;
  name?: string;
  itemTitle?: string;
  amount: number;
  currency?: string;
  paymentId?: string;
  status?: string;
  timestamp: number;
  type?: string;
}

interface UserProfile {
  uid: string;
  userName?: string;
  username?: string;
  name?: string;
  email?: string;
  createdAt?: number;
  isPaid?: boolean;
  isBanned?: boolean;
  isVerified?: boolean;
  role?: string;
  isCreatorApproved?: boolean;
  status?: string;
  purchased?: Record<string, boolean>;
  favorites?: Record<string, any>;
  downloadHistory?: Record<string, any>;
  lastDownload?: {
    resourceTitle: string;
    versionName: string;
    timestamp: number;
  };
}

interface FavoriteItem {
  Title?: string;
  Type?: string;
  ImageURL?: string;
}

interface DownloadLog {
  timestamp: number;
  resourceTitle?: string;
  versionName?: string;
}

interface UserRating {
  resourceTitle?: string;
  resourceId?: string;
  version?: string;
  rating?: number;
  feedback?: string;
  timestamp?: number;
}

export default function RevenueUsers() {
  const { confirmDialog } = useAdminDialog();
  const [loading, setLoading] = useState(true);

  const [toasts, setToasts] = useState<{ id: string; msg: string; type: "success" | "error" | "info" }[]>([]);
  const showToast = (msg: string, type: "success" | "error" | "info" = "info") => {
    const toastId = Math.random().toString(36).substr(2, 9);
    setToasts((prev) => [...prev, { id: toastId, msg, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== toastId));
    }, 4000);
  };

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);

  // Search & Filter
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "pro" | "banned" | "download">("all");

  // Sorting
  const [sortKey, setSortKey] = useState<"name" | "joined" | "status" | "lastDownload">("lastDownload");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  // User Details Modal
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [auditTab, setAuditTab] = useState<"downloads" | "purchases" | "reviews" | "favorites">("downloads");
  const [showAllDownloads, setShowAllDownloads] = useState(false);
  const [showAllPurchases, setShowAllPurchases] = useState(false);
  const [userSpent, setUserSpent] = useState(0);
  const [userPurchases, setUserPurchases] = useState<Transaction[]>([]);
  const [userFavorites, setUserFavorites] = useState<FavoriteItem[]>([]);
  const [userDownloads, setUserDownloads] = useState<DownloadLog[]>([]);
  const [userRatings, setUserRatings] = useState<UserRating[]>([]);
  const [loadingModalData, setLoadingModalData] = useState(false);
  const [globalDownloadsLimit, setGlobalDownloadsLimit] = useState<10 | 25 | 50>(10);

  // Global Downloads State
  const [globalDownloads, setGlobalDownloads] = useState<any[]>([]);

  useEffect(() => {
    setLoading(true);
    let isMounted = true;

    // 1. Transactions Listener
    const txQuery = query(collection(firestore, "transactions"), orderBy("timestamp", "desc"));
    const unsubTx = onSnapshot(txQuery, (snap) => {
      if (!isMounted) return;
      const txList: Transaction[] = [];
      snap.forEach((docSnap) => {
        const val = docSnap.data();
        const amount = Number(val.amount) || 0;
        const pid = String(val.paymentId || "");
        if (amount <= 0 || pid.startsWith("FREE_")) return;
        let ts = val.timestamp;
        if (ts && typeof ts.toMillis === "function") ts = ts.toMillis();
        else if (ts && typeof ts === "object" && ts.seconds) ts = ts.seconds * 1000;
        else ts = Number(ts) || Date.now();
        
        txList.push({
          id: docSnap.id,
          uid: val.uid || "",
          email: val.email,
          name: val.userName || val.name,
          itemTitle: val.itemTitle,
          amount: Number(val.amount) || 0,
          currency: val.currency || "INR",
          paymentId: val.paymentId,
          status: val.status || "success",
          type: val.type,
          timestamp: ts,
        });
      });
      setTransactions(txList);
    }, (err) => console.error("Error in transactions snapshot:", err));

    // 2. Users Listener
    const unsubUsers = onSnapshot(collection(firestore, "users"), (snap) => {
      if (!isMounted) return;
      const userList: UserProfile[] = [];
      snap.forEach((docSnap) => {
        const val = docSnap.data();
        let created = val.createdAt;
        if (created && typeof created.toMillis === "function") created = created.toMillis();
        else if (created && typeof created === "object" && created.seconds) created = created.seconds * 1000;
        else created = Number(created) || Date.now();

        let lastDl = val.lastDownload;
        if (lastDl && lastDl.timestamp && typeof lastDl.timestamp.toMillis === "function") {
          lastDl = { ...lastDl, timestamp: lastDl.timestamp.toMillis() };
        }

        let email = val.email;
        if (!email && val.downloadHistory) {
          const keys = Object.keys(val.downloadHistory);
          if (keys.length > 0) email = val.downloadHistory[keys[0]].email;
        }

        let name = val.name || val.userName;
        if (!name && email) name = email.split("@")[0];

        userList.push({
          uid: docSnap.id,
          userName: name || "Anonymous",
          username: val.username || "",
          name: name || "Anonymous",
          email: email || "",
          createdAt: created,
          isPaid: !!val.isPaid || !!val.purchased?.["PRO_BUNDLE"],
          isBanned: !!val.isBanned,
          isVerified: !!val.isVerified,
          role: val.role || "user",
          isCreatorApproved: !!val.isCreatorApproved,
          status: val.status || "",
          purchased: val.purchased,
          favorites: val.favorites,
          downloadHistory: val.downloadHistory,
          lastDownload: lastDl,
        });
      });
      setUsers(userList);
      setLoading(false); // Once users load, we can remove the spinner
    }, (err) => {
      console.error("Error in users snapshot:", err);
      setLoading(false);
    });

    // 3. Global Downloads Listener
    const dlQuery = query(collection(firestore, "downloadLogs"), orderBy("timestamp", "desc"), limit(50));
    const unsubDl = onSnapshot(dlQuery, (snap) => {
      if (!isMounted) return;
      const gdList = snap.docs.map(d => {
        const data = d.data();
        let ts = data.timestamp;
        if (ts && typeof ts.toMillis === "function") ts = ts.toMillis();
        else if (ts && typeof ts === "object" && ts.seconds) ts = ts.seconds * 1000;
        else ts = Number(ts) || Date.now();
        return { id: d.id, ...data, timestamp: ts };
      });
      setGlobalDownloads(gdList);
    }, (err) => console.error("Error in global downloads snapshot:", err));

    return () => {
      isMounted = false;
      unsubTx();
      unsubUsers();
      unsubDl();
    };
  }, []);

  // Calculate stats
  const totalRevenue = transactions.reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);
  const proCount = users.filter((u) => u.isPaid).length;
  const individualSalesCount = transactions.filter((tx) => tx.type === "individual").length;

  // Actions
  const handleTogglePro = async (uid: string, status: boolean) => {
    const action = status ? "Grant" : "Revoke";
    const ok = await confirmDialog({
      title: `${action} Pro access`,
      message: `Are you sure you want to ${action.toLowerCase()} Pro access for this user?`,
      confirmLabel: action === "Grant" ? "Grant Pro" : "Revoke Pro",
      variant: status ? "default" : "warning",
    });
    if (!ok) return;

    try {
      const userDocRef = doc(firestore, "users", uid);
      await updateDoc(userDocRef, { 
        isPaid: status,
        "purchased.PRO_BUNDLE": status
      });
      showToast(`${action}ed Pro Access successfully!`, "success");
      if (selectedUser?.uid === uid) {
        setSelectedUser((prev) => (prev ? { ...prev, isPaid: status } : null));
      }
    } catch (err: any) {
      showToast("Error: " + err.message, "error");
    }
  };

  const handleToggleVerification = async (uid: string, status: boolean) => {
    try {
      const userDocRef = doc(firestore, "users", uid);
      await updateDoc(userDocRef, { isVerified: status });
      showToast(`User ${status ? "verified" : "unverified"} successfully!`, "success");
      if (selectedUser?.uid === uid) {
        setSelectedUser((prev) => (prev ? { ...prev, isVerified: status } : null));
      }
    } catch (err: any) {
      showToast("Error: " + err.message, "error");
    }
  };

  const handleToggleBan = async (uid: string, status: boolean) => {
    const action = status ? "ban" : "unban";
    const ok = await confirmDialog({
      title: status ? "Ban user account" : "Unban user account",
      message: `Are you sure you want to ${action} this user?`,
      confirmLabel: status ? "Ban user" : "Unban user",
      variant: status ? "danger" : "default",
    });
    if (!ok) return;

    try {
      const userDocRef = doc(firestore, "users", uid);
      await updateDoc(userDocRef, { isBanned: status });
      showToast(`User ${status ? "banned" : "unbanned"} successfully.`, "success");
      if (selectedUser?.uid === uid) {
        setSelectedUser((prev) => (prev ? { ...prev, isBanned: status } : null));
      }
    } catch (err: any) {
      showToast("Error: " + err.message, "error");
    }
  };

  const handleToggleCreator = async (uid: string, makeCreator: boolean) => {
    const action = makeCreator ? "Grant" : "Revoke";
    const ok = await confirmDialog({
      title: `${action} creator role`,
      message: `Are you sure you want to ${action.toLowerCase()} the Creator role for this user?`,
      confirmLabel: action === "Grant" ? "Grant Creator" : "Revoke Creator",
      variant: makeCreator ? "default" : "warning",
    });
    if (!ok) return;

    try {
      const userDocRef = doc(firestore, "users", uid);
      await updateDoc(userDocRef, {
        role: makeCreator ? "creator" : "user",
        isCreatorApproved: makeCreator,
        status: makeCreator ? "approved" : "revoked"
      });
      showToast(`${action}ed Creator Role successfully!`, "success");
      if (selectedUser?.uid === uid) {
        setSelectedUser((prev) => (prev ? { ...prev, role: makeCreator ? "creator" : "user", isCreatorApproved: makeCreator, status: makeCreator ? "approved" : "revoked" } : null));
      }
    } catch (err: any) {
      showToast("Error: " + err.message, "error");
    }
  };

  const handleDeleteUser = async (uid: string) => {
    const ok = await confirmDialog({
      title: "Delete user account",
      message: "Are you sure you want to permanently delete this user's data from the database? This cannot be undone.",
      confirmLabel: "Delete user",
      variant: "danger",
    });
    if (!ok) return;

    try {
      const userDocRef = doc(firestore, "users", uid);
      await deleteDoc(userDocRef);
      showToast("User deleted successfully.", "success");
      setModalOpen(false);
    } catch (err: any) {
      showToast("Error: " + err.message, "error");
    }
  };

  const handleOpenDetails = async (user: UserProfile) => {
    setSelectedUser(user);
    setAuditTab("downloads");
    setShowAllDownloads(false);
    setShowAllPurchases(false);
    setModalOpen(true);
    setLoadingModalData(true);

    try {
      // 1. Fetch user purchases from transaction list in state
      const userTxs = transactions.filter((tx) => tx.uid === user.uid);
      const totalSpent = userTxs.reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);
      setUserPurchases(userTxs);
      setUserSpent(totalSpent);

      // 2. Fetch Favorites from profile state
      const favs: FavoriteItem[] = Object.values(user.favorites || {}).map((f: any) => ({
        Title: f.title || f.Title,
        Type: f.type || f.Type,
        ImageURL: f.image || f.ImageURL,
      }));
      setUserFavorites(favs);

      // 3. Fetch Downloads from Firestore (merge legacy map with new collection logs)
      const dlQuery = query(collection(firestore, "downloadLogs"), where("uid", "==", user.uid));
      const dlSnap = await getDocs(dlQuery);
      const dls: DownloadLog[] = [];

      // A. Legacy downloadHistory map inside the user document
      if (user.downloadHistory) {
        Object.values(user.downloadHistory).forEach((log: any) => {
          let ts = log.timestamp;
          if (ts && typeof ts.toMillis === "function") {
            ts = ts.toMillis();
          } else if (ts && typeof ts === "object" && ts.seconds) {
            ts = ts.seconds * 1000;
          } else {
            ts = Number(ts) || Date.now();
          }
          dls.push({
            timestamp: ts,
            resourceTitle: log.resourceTitle || "Untitled Resource",
            versionName: log.versionName || "Latest",
          });
        });
      }

      // B. New logs in the downloadLogs collection
      dlSnap.forEach((child) => {
        const log = child.data();
        let ts = log.timestamp;
        if (ts && typeof ts.toMillis === "function") {
          ts = ts.toMillis();
        } else if (ts && typeof ts === "object" && ts.seconds) {
          ts = ts.seconds * 1000;
        } else {
          ts = Number(ts) || Date.now();
        }
        
        // Prevent duplication if timestamp matches
        const isDuplicate = dls.some(x => Math.abs(x.timestamp - ts) < 1000 && x.resourceTitle === log.resourceTitle);
        if (!isDuplicate) {
          dls.push({
            timestamp: ts,
            resourceTitle: log.resourceTitle || "Untitled Resource",
            versionName: log.versionName || "Latest",
          });
        }
      });
      dls.sort((a, b) => b.timestamp - a.timestamp);
      setUserDownloads(dls);

      // 4. Fetch User Ratings
      const ratingsQuery = query(collection(firestore, "ratings"), where("uid", "==", user.uid));
      const ratingsSnap = await getDocs(ratingsQuery);
      const ratings: UserRating[] = [];
      ratingsSnap.forEach((ratingNode) => {
        const r = ratingNode.data();
        let ts = r.timestamp;
        if (ts && typeof ts.toMillis === "function") {
          ts = ts.toMillis();
        } else if (ts && typeof ts === "object" && ts.seconds) {
          ts = ts.seconds * 1000;
        } else {
          ts = Number(ts) || Date.now();
        }
        ratings.push({
          resourceTitle: r.resourceTitle || r.resourceId,
          version: r.version || "Direct Download",
          rating: Number(r.rating || r.stars || 5),
          feedback: r.feedback,
          timestamp: ts,
        });
      });
      setUserRatings(ratings);
    } catch (err) {
      console.error("Error loading user details modal data:", err);
    } finally {
      setLoadingModalData(false);
    }
  };

  // Sorting Handler
  const handleSort = (key: typeof sortKey) => {
    if (sortKey === key) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDirection("asc");
    }
  };

  // Filters & Search & Sort logic
  const filteredUsers = users
    .filter((u) => {
      // 1. Status Filter
      if (statusFilter === "pro") return u.isPaid;
      if (statusFilter === "banned") return u.isBanned;
      if (statusFilter === "download") return u.lastDownload;
      return true;
    })
    .filter((u) => {
      // 2. Search query
      if (!searchTerm) return true;
      const q = searchTerm.toLowerCase().replace(/^@/, "");
      const name = (u.userName || u.name || "").toLowerCase();
      const handle = (u.username || "").toLowerCase();
      const email = (u.email || "").toLowerCase();
      return name.includes(q) || handle.includes(q) || email.includes(q);
    })
    .sort((a, b) => {
      // 3. Sort
      let valA: any = "";
      let valB: any = "";

      if (sortKey === "name") {
        valA = (a.userName || a.name || a.email || "").toLowerCase();
        valB = (b.userName || b.name || b.email || "").toLowerCase();
      } else if (sortKey === "joined") {
        valA = a.createdAt || 0;
        valB = b.createdAt || 0;
      } else if (sortKey === "status") {
        valA = a.isPaid ? 1 : 0;
        valB = b.isPaid ? 1 : 0;
      } else if (sortKey === "lastDownload") {
        valA = a.lastDownload?.timestamp || 0;
        valB = b.lastDownload?.timestamp || 0;
      }

      if (valA < valB) return sortDirection === "asc" ? -1 : 1;
      if (valA > valB) return sortDirection === "asc" ? 1 : -1;
      return 0;
    });

  // Pagination Logic
  const totalUsers = filteredUsers.length;
  const totalPages = Math.ceil(totalUsers / rowsPerPage) || 1;
  const paginatedUsers = filteredUsers.slice(
    (currentPage - 1) * rowsPerPage,
    Math.min(currentPage * rowsPerPage, totalUsers)
  );

  const renderSortIcon = (key: "name" | "status" | "joined" | "lastDownload") => {
    if (sortKey !== key) return <ArrowUpDown className="w-3 h-3 text-[#85858b]" strokeWidth={1.5} />;
    return sortDirection === "asc" ? (
      <ArrowUp className="w-3 h-3 text-[#4f8df5]" strokeWidth={1.75} />
    ) : (
      <ArrowDown className="w-3 h-3 text-[#4f8df5]" strokeWidth={1.75} />
    );
  };

  return (
    <div className="space-y-6 text-[#ededed]">
      {/* Header */}
      <div>
        <h2 className="text-[20px] font-medium tracking-tight text-[#ededed]">Revenue & User Audit</h2>
        <p className="text-[13px] text-[#85858b] mt-0.5">
          Audit customer details, transaction history, and plan entitlements
        </p>
      </div>

      {/* Revenue Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[12px] text-[#85858b] font-medium">Total revenue</span>
            <div className="w-8 h-8 rounded-lg bg-[#141415] border border-white/[0.06] flex items-center justify-center text-[#4cc38a]">
              <IndianRupee className="w-4 h-4" strokeWidth={1.5} />
            </div>
          </div>
          <div className="text-[24px] font-medium tracking-tight tabular-nums text-[#ededed]">
            ₹{totalRevenue.toFixed(2)}
          </div>
          <p className="text-[11px] text-[#85858b] mt-1">Gross earnings across all sources</p>
        </div>

        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[12px] text-[#85858b] font-medium">Pro members</span>
            <div className="w-8 h-8 rounded-lg bg-[#141415] border border-white/[0.06] flex items-center justify-center text-[#e5a93c]">
              <Crown className="w-4 h-4" strokeWidth={1.5} />
            </div>
          </div>
          <div className="text-[24px] font-medium tracking-tight tabular-nums text-[#ededed]">
            {proCount}
          </div>
          <p className="text-[11px] text-[#85858b] mt-1">Accounts with lifetime Pro access</p>
        </div>

        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[12px] text-[#85858b] font-medium">Individual sales</span>
            <div className="w-8 h-8 rounded-lg bg-[#141415] border border-white/[0.06] flex items-center justify-center text-[#4f8df5]">
              <ShoppingCart className="w-4 h-4" strokeWidth={1.5} />
            </div>
          </div>
          <div className="text-[24px] font-medium tracking-tight tabular-nums text-[#ededed]">
            {individualSalesCount}
          </div>
          <p className="text-[11px] text-[#85858b] mt-1">Standalone asset purchases</p>
        </div>
      </div>

      {/* Users Directory */}
      <div className="bg-[#19191b] border border-white/[0.08] rounded-xl overflow-hidden">
        <div className="p-5 border-b border-white/[0.06] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="text-[15px] font-medium text-[#ededed]">User Directory</h3>
            <p className="text-[12px] text-[#85858b] mt-0.5">
              Click any row to inspect purchase ledger, downloads, reviews, and permissions
            </p>
          </div>
          <div className="relative w-full md:w-64">
            <Search className="w-3.5 h-3.5 text-[#85858b] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.5} />
            <input
              type="text"
              placeholder="Search users..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="!bg-[#141415] !border !border-white/[0.08] !rounded-lg !pl-8 !pr-3 !py-1.5 text-[12px] text-[#ededed] placeholder:text-[#85858b] w-full outline-none focus:!border-[#4f8df5]/50 transition-colors"
            />
          </div>
        </div>

        {/* Filters */}
        <div className="px-5 py-3 border-b border-white/[0.06] flex flex-wrap gap-1.5 bg-[#141415]/60">
          {([
            { id: "all", label: "All" },
            { id: "pro", label: "Pro Lifetime" },
            { id: "banned", label: "Banned" },
            { id: "download", label: "Downloads" },
          ] as const).map((opt) => {
            const active = statusFilter === opt.id;
            return (
              <button
                key={opt.id}
                onClick={() => {
                  setStatusFilter(opt.id);
                  setCurrentPage(1);
                }}
                className={`relative px-3 py-1.5 rounded-lg text-[12px] font-medium transition-colors ${
                  active ? "text-[#ededed]" : "text-[#85858b] hover:text-[#ededed]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="rev-filter-pill"
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute inset-0 bg-[#232325] border border-white/[0.08] rounded-lg"
                  />
                )}
                <span className="relative z-10">{opt.label}</span>
              </button>
            );
          })}
        </div>

        {/* Users Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.06] bg-[#141415] text-[#85858b] text-[12px] font-medium">
                <th
                  className="py-3 px-5 cursor-pointer hover:text-[#ededed] transition-colors"
                  onClick={() => handleSort("name")}
                >
                  <span className="inline-flex items-center gap-1.5">
                    User details {renderSortIcon("name")}
                  </span>
                </th>
                <th
                  className="py-3 px-5 cursor-pointer hover:text-[#ededed] transition-colors"
                  onClick={() => handleSort("status")}
                >
                  <span className="inline-flex items-center gap-1.5">
                    Plan / Status {renderSortIcon("status")}
                  </span>
                </th>
                <th className="py-3 px-5">Purchased</th>
                <th
                  className="py-3 px-5 cursor-pointer hover:text-[#ededed] transition-colors"
                  onClick={() => handleSort("joined")}
                >
                  <span className="inline-flex items-center gap-1.5">
                    Joined {renderSortIcon("joined")}
                  </span>
                </th>
                <th
                  className="py-3 px-5 cursor-pointer hover:text-[#ededed] transition-colors"
                  onClick={() => handleSort("lastDownload")}
                >
                  <span className="inline-flex items-center gap-1.5">
                    Last download {renderSortIcon("lastDownload")}
                  </span>
                </th>
                <th className="py-3 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-[12px]">
              {paginatedUsers.length > 0 ? (
                paginatedUsers.map((user) => (
                  <tr
                    key={user.uid}
                    onClick={() => handleOpenDetails(user)}
                    className="hover:bg-[#232325]/60 cursor-pointer transition-colors group"
                  >
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-[#141415] border border-white/[0.08] flex items-center justify-center text-[#ededed] text-[12px] font-medium shrink-0">
                          {(user.userName || user.name || user.email || "?")[0].toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-medium text-[#ededed] group-hover:text-[#4f8df5] transition-colors truncate">
                              {user.userName || user.name || "Anonymous"}
                            </span>
                            {user.username && (
                              <span
                                title={`Username created: @${user.username}`}
                                className="inline-flex items-center justify-center px-1.5 py-0.5 rounded bg-[#4f8df5]/12 border border-[#4f8df5]/25 text-[#4f8df5] text-[10px] font-mono leading-none shrink-0"
                              >
                                @
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#85858b] mt-0.5 truncate">{user.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="flex flex-wrap gap-1.5 items-center">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                            user.role === "admin"
                              ? "bg-[#4f8df5]/10 border-[#4f8df5]/25 text-[#4f8df5]"
                              : user.role === "creator"
                              ? "bg-[#4cc38a]/10 border-[#4cc38a]/25 text-[#4cc38a]"
                              : user.isPaid
                              ? "bg-[#e5a93c]/10 border-[#e5a93c]/25 text-[#e5a93c]"
                              : "bg-[#141415] border-white/[0.08] text-[#a1a1a6]"
                          }`}
                        >
                          {user.role === "admin"
                            ? "Admin"
                            : user.role === "creator"
                            ? "Creator"
                            : user.isPaid
                            ? "Pro Lifetime"
                            : "Free"}
                        </span>
                        {user.isBanned && (
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#e5484d]/10 border border-[#e5484d]/25 text-[#e5484d]">
                            Banned
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-[#a1a1a6] tabular-nums">
                      {user.purchased ? `${Object.keys(user.purchased).length} items` : "None"}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-[#85858b] text-[11px] tabular-nums">
                      {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : "N/A"}
                    </td>
                    <td className="py-3.5 px-5">
                      {user.lastDownload ? (
                        <div className="space-y-0.5">
                          <p className="font-medium text-[#ededed] text-[12px] truncate max-w-[160px]">
                            {user.lastDownload.resourceTitle}
                          </p>
                          <span className="text-[11px] text-[#85858b] tabular-nums">
                            {new Date(user.lastDownload.timestamp).toLocaleDateString()}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[#85858b] text-[11px]">No activity</span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="flex gap-1.5 justify-end items-center">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleTogglePro(user.uid, !user.isPaid);
                          }}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                            user.isPaid
                              ? "bg-[#e5a93c]/10 border-[#e5a93c]/25 text-[#e5a93c] hover:bg-[#e5a93c]/20"
                              : "bg-[#141415] border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#232325]"
                          }`}
                        >
                          {user.isPaid ? "Revoke Pro" : "Grant Pro"}
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleVerification(user.uid, !user.isVerified);
                          }}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                            user.isVerified
                              ? "bg-[#4cc38a]/10 border-[#4cc38a]/25 text-[#4cc38a] hover:bg-[#4cc38a]/20"
                              : "bg-[#141415] border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#232325]"
                          }`}
                        >
                          {user.isVerified ? "Verified" : "Verify"}
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleBan(user.uid, !user.isBanned);
                          }}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                            user.isBanned
                              ? "bg-[#141415] border-white/[0.08] text-[#ededed] hover:bg-[#232325]"
                              : "bg-[#e5484d]/10 border-[#e5484d]/25 text-[#e5484d] hover:bg-[#e5484d]/20"
                          }`}
                        >
                          {user.isBanned ? "Unban" : "Ban"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#85858b] text-[13px]">
                    No matching users found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination footer */}
        {totalPages > 1 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-white/[0.06] px-5 py-3.5 bg-[#141415]/60">
            <div className="flex items-center gap-3">
              <span className="text-[12px] text-[#85858b]">Rows:</span>
              <select
                value={rowsPerPage}
                onChange={(e) => {
                  setRowsPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="!bg-[#141415] !border !border-white/[0.08] !rounded-md !px-2 !py-1 text-[12px] text-[#ededed] cursor-pointer outline-none"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
              <span className="text-[12px] text-[#85858b] tabular-nums">
                Showing {(currentPage - 1) * rowsPerPage + 1}–{Math.min(currentPage * rowsPerPage, totalUsers)} of{" "}
                {totalUsers}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="w-7 h-7 flex items-center justify-center rounded-md bg-[#141415] border border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#232325] disabled:opacity-30 transition-colors"
                aria-label="Previous page"
              >
                <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
              {Array.from({ length: totalPages }).map((_, i) => (
                <button
                  key={i}
                  onClick={() => setCurrentPage(i + 1)}
                  className={`w-7 h-7 rounded-md text-[12px] font-medium tabular-nums transition-colors ${
                    currentPage === i + 1
                      ? "bg-[#4f8df5] text-white"
                      : "bg-[#141415] border border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#232325]"
                  }`}
                >
                  {i + 1}
                </button>
              ))}
              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="w-7 h-7 flex items-center justify-center rounded-md bg-[#141415] border border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#232325] disabled:opacity-30 transition-colors"
                aria-label="Next page"
              >
                <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Global Downloads Feed */}
      <div className="bg-[#19191b] border border-white/[0.08] rounded-xl overflow-hidden">
        <div className="p-5 border-b border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-medium text-[#ededed]">Recent Download Activity</h3>
            <p className="text-[12px] text-[#85858b] mt-0.5 tabular-nums">
              Showing {Math.min(globalDownloadsLimit, globalDownloads.length)} of {globalDownloads.length} recent customer downloads
            </p>
          </div>
          <div className="flex items-center gap-1 bg-[#141415] border border-white/[0.08] rounded-lg p-1 self-start sm:self-auto">
            <span className="text-[11px] text-[#85858b] px-2">Show</span>
            {([10, 25, 50] as const).map((limitVal) => (
              <button
                key={limitVal}
                type="button"
                onClick={() => setGlobalDownloadsLimit(limitVal)}
                className={`px-2.5 py-1 rounded-md text-[12px] font-medium tabular-nums transition-colors ${
                  globalDownloadsLimit === limitVal
                    ? "bg-[#232325] text-[#ededed] border border-white/[0.08]"
                    : "text-[#85858b] hover:text-[#ededed]"
                }`}
              >
                {limitVal}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10">
              <tr className="border-b border-white/[0.06] bg-[#141415] text-[#85858b] text-[12px] font-medium">
                <th className="py-3 px-5">Timestamp</th>
                <th className="py-3 px-5">Customer email</th>
                <th className="py-3 px-5">Asset downloaded</th>
                <th className="py-3 px-5">Version</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-[12px]">
              {globalDownloads.length > 0 ? (
                globalDownloads.slice(0, globalDownloadsLimit).map((dl) => (
                  <tr key={dl.id} className="hover:bg-[#232325]/50 transition-colors">
                    <td className="py-3.5 px-5 font-mono text-[#85858b] text-[11px] tabular-nums">
                      {new Date(dl.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-5 text-[#ededed] font-medium">
                      {dl.email || "Anonymous"}
                    </td>
                    <td className="py-3.5 px-5 text-[#4f8df5] font-medium">
                      {dl.resourceTitle || "Unknown Asset"}
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#141415] border border-white/[0.08] text-[#a1a1a6]">
                        {dl.versionName || "Latest"}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-[#85858b] text-[13px]">
                    No recent downloads found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Details / Audit Modal */}
      <AnimatePresence>
        {modalOpen && selectedUser && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setModalOpen(false)}
            className="fixed inset-0 z-50 flex justify-center items-center p-2.5 sm:p-4 bg-black/75 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.99 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#19191b] border border-white/[0.1] rounded-2xl w-full max-w-3xl max-h-[90vh] sm:max-h-[86vh] flex flex-col overflow-hidden relative shadow-2xl"
            >
              {/* Modal Header */}
              <div className="px-4 sm:px-6 pt-4 sm:pt-5 pb-3.5 sm:pb-4 border-b border-white/[0.08] shrink-0">
                <button
                  onClick={() => setModalOpen(false)}
                  className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 w-8 h-8 rounded-lg flex items-center justify-center text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] transition-colors"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>

                <div className="flex items-center gap-3 sm:gap-3.5 pr-8">
                  <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#141415] border border-white/[0.08] flex items-center justify-center text-[#ededed] font-medium text-[15px] sm:text-[16px] shrink-0">
                    {(selectedUser.userName || selectedUser.name || "?")[0].toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[15px] sm:text-[16px] font-medium tracking-tight text-[#ededed] truncate">
                        {selectedUser.userName || selectedUser.name || "Anonymous User"}
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-medium border ${
                          selectedUser.role === "admin"
                            ? "bg-[#4f8df5]/10 border-[#4f8df5]/25 text-[#4f8df5]"
                            : selectedUser.role === "creator"
                            ? "bg-[#4cc38a]/10 border-[#4cc38a]/25 text-[#4cc38a]"
                            : selectedUser.isPaid
                            ? "bg-[#e5a93c]/10 border-[#e5a93c]/25 text-[#e5a93c]"
                            : "bg-[#141415] border-white/[0.08] text-[#a1a1a6]"
                        }`}
                      >
                        {selectedUser.role === "admin"
                          ? "Admin"
                          : selectedUser.role === "creator"
                          ? "Creator"
                          : selectedUser.isPaid
                          ? "Pro Lifetime"
                          : "Free Guest"}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-0.5">
                      {selectedUser.username && (
                        <span className="text-[11px] sm:text-[12px] font-mono text-[#4f8df5]">
                          @{selectedUser.username}
                        </span>
                      )}
                      <span className="text-[#85858b] text-[11px] sm:text-[12px] truncate">
                        {selectedUser.email}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Compact Stats Row */}
                <div className="grid grid-cols-3 gap-2 sm:gap-3 mt-3.5 sm:mt-4">
                  <div className="bg-[#141415] border border-white/[0.06] px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-xl min-w-0">
                    <div className="text-[10px] sm:text-[11px] text-[#85858b] truncate">Total spent</div>
                    <div className="text-[13px] sm:text-[17px] font-medium tabular-nums text-[#4cc38a] mt-0.5 truncate">
                      ₹{userSpent.toFixed(2)}
                    </div>
                  </div>
                  <div className="bg-[#141415] border border-white/[0.06] px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-xl min-w-0">
                    <div className="text-[10px] sm:text-[11px] text-[#85858b] truncate">Purchased</div>
                    <div className="text-[13px] sm:text-[17px] font-medium tabular-nums text-[#4f8df5] mt-0.5 truncate">
                      {userPurchases.length} items
                    </div>
                  </div>
                  <div className="bg-[#141415] border border-white/[0.06] px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-xl min-w-0">
                    <div className="text-[10px] sm:text-[11px] text-[#85858b] truncate">Joined</div>
                    <div className="text-[13px] sm:text-[15px] font-medium tabular-nums text-[#ededed] mt-0.5 sm:mt-1 truncate">
                      {selectedUser.createdAt ? new Date(selectedUser.createdAt).toLocaleDateString() : "N/A"}
                    </div>
                  </div>
                </div>

                {/* Section Tabs */}
                {!loadingModalData && (
                  <div className="grid grid-cols-2 sm:flex items-center gap-1 mt-3.5 sm:mt-4 bg-[#141415] p-1 rounded-xl border border-white/[0.06]">
                    {([
                      { id: "downloads", label: "Downloads", count: userDownloads.length, Icon: Download },
                      { id: "purchases", label: "Purchases", count: userPurchases.length, Icon: ShoppingCart },
                      { id: "reviews", label: "Reviews", count: userRatings.length, Icon: Star },
                      { id: "favorites", label: "Favorites", count: userFavorites.length, Icon: Heart },
                    ] as const).map((tab) => {
                      const active = auditTab === tab.id;
                      const IconComp = tab.Icon;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setAuditTab(tab.id)}
                          className={`relative sm:flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] sm:text-[12px] font-medium transition-colors whitespace-nowrap ${
                            active ? "text-[#ededed]" : "text-[#85858b] hover:text-[#ededed]"
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="audit-modal-tab"
                              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                              className="absolute inset-0 bg-[#232325] border border-white/[0.08] rounded-lg"
                            />
                          )}
                          <IconComp className="relative z-10 w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                          <span className="relative z-10">{tab.label}</span>
                          <span
                            className={`relative z-10 text-[10px] sm:text-[11px] px-1.5 py-0.2 rounded tabular-nums ${
                              active ? "bg-[#4f8df5]/20 text-[#4f8df5]" : "bg-[#19191b] text-[#85858b]"
                            }`}
                          >
                            {tab.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Scrollable Tab Body */}
              <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4">
                {loadingModalData ? (
                  <div className="py-16 text-center text-[#85858b]">
                    <div className="w-6 h-6 border-2 border-white/[0.1] border-t-[#4f8df5] rounded-full animate-spin mx-auto mb-3" />
                    <p className="text-[12px]">Syncing user history data...</p>
                  </div>
                ) : (
                  <AnimatePresence mode="wait">
                    {auditTab === "downloads" && (
                      <motion.div
                        key="tab-downloads"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.15 }}
                        className="space-y-2.5"
                      >
                        {/* Mobile compact cards */}
                        <div className="sm:hidden space-y-2">
                          {userDownloads.length > 0 ? (
                            (showAllDownloads ? userDownloads : userDownloads.slice(0, 6)).map((dl, idx) => (
                              <div
                                key={idx}
                                className="bg-[#141415] border border-white/[0.06] rounded-xl p-3 space-y-1.5"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <span className="text-[12px] text-[#ededed] font-medium leading-snug">
                                    {dl.resourceTitle}
                                  </span>
                                  <span className="text-[11px] text-[#4cc38a] font-medium shrink-0">Success</span>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="px-1.5 py-0.5 bg-[#4f8df5]/10 text-[#4f8df5] border border-[#4f8df5]/20 text-[10px] rounded font-medium whitespace-nowrap">
                                    {dl.versionName || "Latest"}
                                  </span>
                                  <span className="text-[#85858b] font-mono text-[10px] tabular-nums">
                                    {new Date(dl.timestamp).toLocaleString()}
                                  </span>
                                </div>
                              </div>
                            ))
                          ) : (
                            <div className="px-4 py-8 text-center text-[#85858b] text-[12px] bg-[#141415] border border-white/[0.06] rounded-xl">
                              No downloads recorded.
                            </div>
                          )}
                        </div>

                        {/* Desktop table */}
                        <div className="hidden sm:block bg-[#141415] border border-white/[0.06] rounded-xl overflow-hidden">
                          <table className="w-full text-left text-[12px] border-collapse">
                            <thead>
                              <tr className="border-b border-white/[0.06] text-[#85858b] font-medium">
                                <th className="px-4 py-2.5">Time</th>
                                <th className="px-4 py-2.5">Resource file</th>
                                <th className="px-4 py-2.5 text-right">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/[0.06]">
                              {userDownloads.length > 0 ? (
                                (showAllDownloads ? userDownloads : userDownloads.slice(0, 6)).map((dl, idx) => (
                                  <tr key={idx} className="hover:bg-[#232325]/50 transition-colors">
                                    <td className="px-4 py-2.5 text-[#85858b] font-mono text-[11px] tabular-nums whitespace-nowrap">
                                      {new Date(dl.timestamp).toLocaleString()}
                                    </td>
                                    <td className="px-4 py-2.5">
                                      <span className="text-[#ededed] font-medium">{dl.resourceTitle}</span>
                                      <span className="ml-2 inline-block px-1.5 py-0.5 bg-[#4f8df5]/10 text-[#4f8df5] border border-[#4f8df5]/20 text-[10px] rounded font-medium whitespace-nowrap">
                                        {dl.versionName || "Latest"}
                                      </span>
                                    </td>
                                    <td className="px-4 py-2.5 text-right text-[#4cc38a] font-medium">Success</td>
                                  </tr>
                                ))
                              ) : (
                                <tr>
                                  <td colSpan={3} className="px-4 py-8 text-center text-[#85858b]">
                                    No downloads recorded.
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                        {userDownloads.length > 6 && (
                          <div className="flex items-center justify-between text-[12px] text-[#85858b] pt-1">
                            <span className="tabular-nums">
                              Showing {showAllDownloads ? userDownloads.length : 6} of {userDownloads.length} downloads
                            </span>
                            <button
                              type="button"
                              onClick={() => setShowAllDownloads((v) => !v)}
                              className="text-[#4f8df5] hover:text-[#ededed] font-medium transition-colors"
                            >
                              {showAllDownloads ? "Show fewer" : `Show all ${userDownloads.length}`}
                            </button>
                          </div>
                        )}
                      </motion.div>
                    )}

                    {auditTab === "purchases" && (
                      <motion.div
                        key="tab-purchases"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.15 }}
                        className="space-y-2.5"
                      >
                        {/* Mobile compact cards */}
                        <div className="sm:hidden space-y-2">
                          {userPurchases.length > 0 ? (
                            (showAllPurchases ? userPurchases : userPurchases.slice(0, 6)).map((tx) => (
                              <div
                                key={tx.id}
                                className="bg-[#141415] border border-white/[0.06] rounded-xl p-3 space-y-1.5"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <span className="text-[12px] text-[#ededed] font-medium leading-snug">
                                    {tx.itemTitle}
                                  </span>
                                  <span className="text-[12px] text-[#4cc38a] font-medium tabular-nums shrink-0">
                                    {tx.currency || "₹"}
                                    {(Number(tx.amount) || 0).toFixed(2)}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-2 text-[10px] text-[#85858b] font-mono">
                                  <span className="truncate">{tx.paymentId || "N/A"}</span>
                                  <span className="shrink-0 tabular-nums">
                                    {tx.timestamp ? new Date(tx.timestamp).toLocaleDateString() : "N/A"}
                                  </span>
                                </div>
                              </div>
                            ))
                          ) : (
                            <div className="px-4 py-8 text-center text-[#85858b] text-[12px] bg-[#141415] border border-white/[0.06] rounded-xl">
                              No purchase records.
                            </div>
                          )}
                        </div>

                        {/* Desktop table */}
                        <div className="hidden sm:block bg-[#141415] border border-white/[0.06] rounded-xl overflow-hidden">
                          <table className="w-full text-left text-[12px] border-collapse">
                            <thead>
                              <tr className="border-b border-white/[0.06] text-[#85858b] font-medium">
                                <th className="px-4 py-2.5">Date</th>
                                <th className="px-4 py-2.5">Asset name</th>
                                <th className="px-4 py-2.5">Paid amount</th>
                                <th className="px-4 py-2.5">Payment ID</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/[0.06]">
                              {userPurchases.length > 0 ? (
                                (showAllPurchases ? userPurchases : userPurchases.slice(0, 6)).map((tx) => (
                                  <tr key={tx.id} className="hover:bg-[#232325]/50 transition-colors">
                                    <td className="px-4 py-2.5 text-[#85858b] font-mono text-[11px] tabular-nums">
                                      {tx.timestamp ? new Date(tx.timestamp).toLocaleDateString() : "N/A"}
                                    </td>
                                    <td className="px-4 py-2.5 text-[#ededed] font-medium">{tx.itemTitle}</td>
                                    <td className="px-4 py-2.5 text-[#4cc38a] font-medium tabular-nums">
                                      {tx.currency || "₹"}
                                      {(Number(tx.amount) || 0).toFixed(2)}
                                    </td>
                                    <td className="px-4 py-2.5 text-[#85858b] font-mono text-[11px]">
                                      {tx.paymentId || "N/A"}
                                    </td>
                                  </tr>
                                ))
                              ) : (
                                <tr>
                                  <td colSpan={4} className="px-4 py-8 text-center text-[#85858b]">
                                    No purchase records.
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                        {userPurchases.length > 6 && (
                          <div className="flex items-center justify-between text-[12px] text-[#85858b] pt-1">
                            <span className="tabular-nums">
                              Showing {showAllPurchases ? userPurchases.length : 6} of {userPurchases.length} purchases
                            </span>
                            <button
                              type="button"
                              onClick={() => setShowAllPurchases((v) => !v)}
                              className="text-[#4f8df5] hover:text-[#ededed] font-medium transition-colors"
                            >
                              {showAllPurchases ? "Show fewer" : `Show all ${userPurchases.length}`}
                            </button>
                          </div>
                        )}
                      </motion.div>
                    )}

                    {auditTab === "reviews" && (
                      <motion.div
                        key="tab-reviews"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.15 }}
                      >
                        <div className="bg-[#141415] border border-white/[0.06] rounded-xl overflow-x-auto">
                          <table className="w-full text-left text-[12px] border-collapse">
                            <thead>
                              <tr className="border-b border-white/[0.06] text-[#85858b] font-medium">
                                <th className="px-4 py-2.5">Resource</th>
                                <th className="px-4 py-2.5 text-center">Rating</th>
                                <th className="px-4 py-2.5">Feedback comment</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/[0.06]">
                              {userRatings.length > 0 ? (
                                userRatings.map((r, idx) => (
                                  <tr key={idx} className="hover:bg-[#232325]/50 transition-colors">
                                    <td className="px-4 py-2.5 font-medium text-[#ededed]">
                                      {r.resourceTitle}{" "}
                                      <span className="text-[11px] text-[#85858b] font-normal">({r.version})</span>
                                    </td>
                                    <td className="px-4 py-2.5 text-center">
                                      <span className="inline-flex items-center gap-1 text-[#e5a93c] font-medium tabular-nums">
                                        {r.rating}
                                        <Star className="w-3 h-3 fill-[#e5a93c] text-[#e5a93c]" strokeWidth={1.5} />
                                      </span>
                                    </td>
                                    <td className="px-4 py-2.5 text-[#a1a1a6]">
                                      {r.feedback ? `"${r.feedback}"` : "No comment"}
                                    </td>
                                  </tr>
                                ))
                              ) : (
                                <tr>
                                  <td colSpan={3} className="px-4 py-8 text-center text-[#85858b]">
                                    No reviews submitted.
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </motion.div>
                    )}

                    {auditTab === "favorites" && (
                      <motion.div
                        key="tab-favorites"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.15 }}
                      >
                        {userFavorites.length > 0 ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                            {userFavorites.map((fav, idx) => (
                              <div
                                key={idx}
                                className="bg-[#141415] border border-white/[0.06] p-3 rounded-xl flex items-center gap-3"
                              >
                                {fav.ImageURL ? (
                                  <img
                                    src={fav.ImageURL}
                                    alt={fav.Title || "Asset"}
                                    className="w-10 h-10 object-cover rounded-lg bg-[#232325] shrink-0"
                                  />
                                ) : (
                                  <div className="w-10 h-10 rounded-lg bg-[#232325] flex items-center justify-center text-[12px] font-medium text-[#85858b] shrink-0">
                                    {(fav.Title || "A")[0].toUpperCase()}
                                  </div>
                                )}
                                <div className="min-w-0 flex-1">
                                  <p className="font-medium text-[12px] text-[#ededed] truncate">{fav.Title || "Untitled"}</p>
                                  <span className="text-[11px] text-[#85858b] mt-0.5 block">
                                    {fav.Type || "Asset"}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-center py-8 text-[#85858b] text-[12px] bg-[#141415] border border-white/[0.06] border-dashed rounded-xl">
                            No favorites saved.
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                )}
              </div>

              {/* Sticky Footer actions */}
              <div className="flex flex-col sm:flex-row justify-between items-center gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-t border-white/[0.08] bg-[#141415]/60 shrink-0">
                <span className="text-[11px] text-[#85858b] font-mono select-all truncate max-w-full">
                  UID: {selectedUser.uid}
                </span>
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 w-full sm:w-auto">
                  <button
                    onClick={() => handleToggleBan(selectedUser.uid, !selectedUser.isBanned)}
                    className="px-3 py-2 bg-[#e5484d]/10 hover:bg-[#e5484d]/20 text-[#e5484d] rounded-lg text-[11px] sm:text-[12px] font-medium border border-[#e5484d]/25 transition-colors text-center"
                  >
                    {selectedUser.isBanned ? "Unban account" : "Ban account"}
                  </button>
                  <button
                    onClick={() => handleTogglePro(selectedUser.uid, !selectedUser.isPaid)}
                    className="px-3 py-2 bg-[#e5a93c]/10 hover:bg-[#e5a93c]/20 text-[#e5a93c] rounded-lg text-[11px] sm:text-[12px] font-medium border border-[#e5a93c]/25 transition-colors text-center"
                  >
                    {selectedUser.isPaid ? "Revoke Pro" : "Grant lifetime Pro"}
                  </button>
                  <button
                    onClick={() => handleToggleCreator(selectedUser.uid, selectedUser.role !== "creator")}
                    className={`px-3 py-2 rounded-lg text-[11px] sm:text-[12px] font-medium border transition-colors text-center ${
                      selectedUser.role === "creator"
                        ? "bg-[#4cc38a]/10 border-[#4cc38a]/25 text-[#4cc38a] hover:bg-[#4cc38a]/20"
                        : "bg-[#19191b] border-white/[0.08] text-[#ededed] hover:bg-[#232325]"
                    }`}
                  >
                    {selectedUser.role === "creator" ? "Revoke Creator" : "Grant Creator"}
                  </button>
                  <button
                    onClick={() => handleDeleteUser(selectedUser.uid)}
                    className="px-3 py-2 bg-[#19191b] hover:bg-[#e5484d]/15 text-[#a1a1a6] hover:text-[#e5484d] rounded-lg text-[11px] sm:text-[12px] font-medium border border-white/[0.08] hover:border-[#e5484d]/25 transition-colors text-center"
                  >
                    Remove user
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast Notifier */}
      <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-2 pointer-events-none">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.18 }}
              className={`px-4 py-2.5 rounded-xl text-[12px] font-medium shadow-lg flex items-center gap-2.5 border pointer-events-auto bg-[#19191b] ${
                t.type === "success"
                  ? "text-[#4cc38a] border-[#4cc38a]/25"
                  : t.type === "error"
                  ? "text-[#e5484d] border-[#e5484d]/25"
                  : "text-[#4f8df5] border-[#4f8df5]/25"
              }`}
            >
              {t.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.5} />
              ) : t.type === "error" ? (
                <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
              ) : (
                <Info className="w-4 h-4 shrink-0" strokeWidth={1.5} />
              )}
              <span>{t.msg}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

"use client";

import React, { useState, useEffect } from "react";
import { collection, query, getDocs, doc, setDoc } from "firebase/firestore";
import { firestore } from "../../../utils/firebase";
import { UserPlus, UserCog, Search, Disc, Puzzle, Code2, Film, Wrench, ListChecks, GraduationCap, Images, AlertTriangle, Mail, ChevronLeft, ChevronRight } from "lucide-react";
import { useAdminDialog } from "./AdminDialogContext";

export default function SubAdminManager() {
  const { confirmDialog } = useAdminDialog();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [pageSize, setPageSize] = useState<25 | 50 | 100>(25);
  const [currentPage, setCurrentPage] = useState(1);

  const [editUserId, setEditUserId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [permissions, setPermissions] = useState<Record<string, boolean>>({
    adobeSoftware: false,
    plugins: false,
    scripts: false,
    assets: false,
    utilities: false,
    simplePluginsList: false,
    courses: false,
    banners: false,
    brokenLinkReports: false,
    userMessages: false
  });

  const [toasts, setToasts] = useState<{ id: string; msg: string; type: "success" | "error" | "info" }[]>([]);
  const showToast = (msg: string, type: "success" | "error" | "info" = "info") => {
    const toastId = Math.random().toString(36).substr(2, 9);
    setToasts((prev) => [...prev, { id: toastId, msg, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== toastId));
    }, 4000);
  };

  const loadSubAdmins = async () => {
    setLoading(true);
    try {
      // Load all users to allow searching and granting access to normal users
      const q = query(collection(firestore, "users"));
      const querySnapshot = await getDocs(q);
      const loadedUsers: any[] = [];
      querySnapshot.forEach((doc) => {
        loadedUsers.push({ id: doc.id, ...doc.data() });
      });
      setUsers(loadedUsers);
    } catch (error) {
      console.error("Error loading users:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSubAdmins();
  }, []);

  const handleTogglePermission = (key: string) => {
    setPermissions(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editUserId) {
        // Update existing user to be a sub-admin with selected permissions
        await setDoc(doc(firestore, "users", editUserId), {
          role: "sub-admin",
          permissions
        }, { merge: true });
        showToast("Permissions updated successfully", "success");
      } else {
        // Create new user through the API
        const response = await fetch("/api/admin/create-subadmin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, password, permissions }),
        });
        
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Failed to create user");
        showToast("Sub-admin created successfully", "success");
      }

      // Reset form
      setEditUserId(null);
      setName("");
      setEmail("");
      setPassword("");
      setPermissions(Object.keys(permissions).reduce((acc, key) => ({ ...acc, [key]: false }), {}));
      
      loadSubAdmins();
    } catch (err: any) {
      showToast(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (user: any) => {
    setEditUserId(user.id);
    setName(user.name || "");
    setEmail(user.email || "");
    setPassword("");
    setPermissions({
      adobeSoftware: user.permissions?.adobeSoftware || false,
      plugins: user.permissions?.plugins || false,
      scripts: user.permissions?.scripts || false,
      assets: user.permissions?.assets || false,
      utilities: user.permissions?.utilities || false,
      simplePluginsList: user.permissions?.simplePluginsList || false,
      courses: user.permissions?.courses || false,
      banners: user.permissions?.banners || false,
      brokenLinkReports: user.permissions?.brokenLinkReports || false,
      userMessages: user.permissions?.userMessages || false,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setEditUserId(null);
    setName("");
    setEmail("");
    setPassword("");
    setPermissions(Object.keys(permissions).reduce((acc, key) => ({ ...acc, [key]: false }), {}));
  };

  const handleRevokeAccess = async (userId: string) => {
    const ok = await confirmDialog({
      title: "Revoke sub-admin access",
      message: "Are you sure you want to revoke sub-admin access? They will become a standard user.",
      confirmLabel: "Revoke access",
      variant: "danger",
    });
    if (!ok) return;
    try {
      await setDoc(doc(firestore, "users", userId), { role: "user", permissions: {} }, { merge: true });
      showToast("Access revoked successfully", "success");
      loadSubAdmins();
    } catch (err: any) {
      showToast("Failed to revoke access: " + err.message, "error");
    }
  };

  const filteredUsers = users.filter(user => 
    user.name?.toLowerCase().includes(searchTerm.toLowerCase()) || 
    user.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalUsers = filteredUsers.length;
  const totalPages = Math.max(1, Math.ceil(totalUsers / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginatedUsers = filteredUsers.slice(startIndex, startIndex + pageSize);

  const getVisiblePages = () => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: (number | "ellipsis")[] = [1];
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    if (start > 2) pages.push("ellipsis");
    for (let i = start; i <= end; i++) pages.push(i);
    if (end < totalPages - 1) pages.push("ellipsis");
    pages.push(totalPages);
    return pages;
  };

  return (
    <div className="pt-6 border-t border-white/[0.08] space-y-6 text-[#ededed]">
      <div id="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className="toast !bg-[#19191b] !border !border-white/[0.08] text-xs">{t.msg}</div>
        ))}
      </div>

      <div>
        <h3 className="text-lg font-medium text-[#ededed]">Sub-admin access</h3>
        <p className="text-xs text-[#85858b] mt-0.5">Create accounts or grant module permissions</p>
      </div>

      {/* Add/Edit User Form */}
      <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-6 relative">
        {editUserId && (
          <button
            type="button"
            onClick={handleCancelEdit}
            className="absolute top-4 right-4 text-[#a1a1a6] hover:text-[#ededed] bg-[#232325] hover:bg-[#2c2c30] border border-white/[0.08] rounded-lg px-3 py-1.5 transition-colors text-xs font-medium"
          >
            Cancel edit
          </button>
        )}

        <div className="flex items-center gap-3 mb-5 pb-4 border-b border-white/[0.08]">
          <div className="w-9 h-9 rounded-lg bg-[#232325] border border-white/[0.08] flex items-center justify-center text-[#85858b]">
            {editUserId ? <UserCog className="w-4 h-4" strokeWidth={1.5} /> : <UserPlus className="w-4 h-4" strokeWidth={1.5} />}
          </div>
          <div>
            <h4 className="text-sm font-medium text-[#ededed]">
              {editUserId ? "Edit user access" : "Add sub-admin"}
            </h4>
            <p className="text-xs text-[#85858b]">
              {editUserId ? `Modifying permissions for ${email}` : "Create a sub-admin account with specific permissions"}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-3">
            <label className="block text-xs font-medium text-[#a1a1a6]">Account information</label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Full name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={!!editUserId}
                className="w-full px-3 py-2.5 !bg-[#141415] !border !border-white/[0.08] !rounded-lg text-xs text-[#ededed] disabled:opacity-50"
              />
              <input
                type="email"
                placeholder="Email address"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={!!editUserId}
                className="w-full px-3 py-2.5 !bg-[#141415] !border !border-white/[0.08] !rounded-lg text-xs text-[#ededed] disabled:opacity-50"
              />
            </div>
            {!editUserId && (
              <input
                type="text"
                placeholder="Password"
                required={!editUserId}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2.5 !bg-[#141415] !border !border-white/[0.08] !rounded-lg text-xs text-[#ededed]"
              />
            )}
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-medium text-[#a1a1a6]">Access permissions</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {[
                { id: "adobeSoftware", icon: Disc, label: "Adobe Software" },
                { id: "plugins", icon: Puzzle, label: "Plugins" },
                { id: "scripts", icon: Code2, label: "Scripts & Extensions" },
                { id: "assets", icon: Film, label: "Assets" },
                { id: "utilities", icon: Wrench, label: "Utilities" },
                { id: "simplePluginsList", icon: ListChecks, label: "100+ Plugins List" },
                { id: "courses", icon: GraduationCap, label: "Courses" },
                { id: "banners", icon: Images, label: "Banners" },
                { id: "brokenLinkReports", icon: AlertTriangle, label: "Broken Link Reports" },
                { id: "userMessages", icon: Mail, label: "User Messages" },
              ].map((perm) => {
                const Icon = perm.icon;
                const active = permissions[perm.id];
                return (
                  <label
                    key={perm.id}
                    className={`flex items-center gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors ${
                      active
                        ? "bg-[#232325] border-[#4f8df5]/50 text-[#ededed]"
                        : "bg-[#141415] border-white/[0.06] text-[#a1a1a6] hover:border-white/[0.14]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={() => handleTogglePermission(perm.id)}
                      className="w-4 h-4 accent-[#4f8df5]"
                    />
                    <Icon className="w-4 h-4 text-[#85858b] shrink-0" strokeWidth={1.5} />
                    <span className="text-xs font-medium truncate">{perm.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full h-10 bg-[#ededed] hover:bg-white text-[#141415] font-medium rounded-lg transition-colors text-xs"
          >
            {saving ? "Processing..." : editUserId ? "Update permissions" : "Create sub-admin"}
          </button>
        </form>
      </div>

      {/* Sub-Admin List Search & Page Size */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="relative w-full max-w-sm">
          <Search className="w-4 h-4 text-[#85858b] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none z-20" strokeWidth={1.5} />
          <input
            type="text"
            placeholder="Search users by name or email"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full !bg-[#19191b] !border !border-white/[0.08] !rounded-lg !pl-9 pr-3 py-2 text-xs text-[#ededed]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 bg-[#19191b] border border-white/[0.08] rounded-lg p-1">
            <span className="text-[11px] text-[#85858b] px-2">Show</span>
            {([25, 50, 100] as const).map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => {
                  setPageSize(size);
                  setCurrentPage(1);
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-medium tabular-nums transition-colors ${
                  pageSize === size
                    ? "bg-[#232325] text-[#ededed] border border-white/[0.08]"
                    : "text-[#85858b] hover:text-[#ededed]"
                }`}
              >
                {size}
              </button>
            ))}
          </div>
          <div className="font-mono text-xs text-[#85858b] tabular-nums">
            {totalUsers === 0
              ? "0 users"
              : `${startIndex + 1}–${Math.min(startIndex + pageSize, totalUsers)} of ${totalUsers}`}
          </div>
        </div>
      </div>

      <div className="bg-[#19191b] border border-white/[0.08] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#0f0f10] text-[#85858b] border-b border-white/[0.08]">
                <th className="px-5 py-3 font-medium">Name</th>
                <th className="px-5 py-3 font-medium">Email</th>
                <th className="px-5 py-3 font-medium">Access</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-[#85858b]">Loading users...</td>
                </tr>
              ) : paginatedUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-[#85858b]">No users found.</td>
                </tr>
              ) : (
                paginatedUsers.map((user) => {
                  const isSubAdmin = user.role === "sub-admin";
                  const isAdmin = user.role === "admin";

                  return (
                    <tr key={user.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-5 py-3.5 font-medium text-[#ededed]">{user.name || "N/A"}</td>
                      <td className="px-5 py-3.5 text-[#a1a1a6]">{user.email}</td>
                      <td className="px-5 py-3.5">
                        {isAdmin ? (
                          <span className="bg-[#4cc38a]/10 text-[#4cc38a] border border-[#4cc38a]/25 px-2 py-0.5 rounded font-mono text-[11px]">
                            Root admin
                          </span>
                        ) : isSubAdmin ? (
                          <div className="flex flex-wrap gap-1">
                            {user.permissions && Object.entries(user.permissions).filter(([, v]) => v).length > 0 ? (
                              Object.entries(user.permissions)
                                .filter(([, v]) => v)
                                .map(([k]) => (
                                  <span key={k} className="bg-[#141415] text-[#a1a1a6] px-2 py-0.5 rounded font-mono text-[10px] border border-white/[0.08]">
                                    {k}
                                  </span>
                                ))
                            ) : (
                              <span className="text-[#85858b]">No permissions</span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[#85858b]">Standard user</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="font-mono text-[11px] text-[#4cc38a]">Active</span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {!isAdmin && (
                          <div className="flex justify-end gap-2">
                            <button
                              onClick={() => handleEdit(user)}
                              className="h-7 px-2.5 bg-[#232325] hover:bg-[#ededed] text-[#ededed] hover:text-[#141415] border border-white/[0.08] rounded-md text-xs font-medium transition-colors"
                            >
                              {isSubAdmin ? "Edit" : "Grant access"}
                            </button>
                            {isSubAdmin && (
                              <button
                                onClick={() => handleRevokeAccess(user.id)}
                                className="h-7 px-2.5 bg-[#e5484d]/10 hover:bg-[#e5484d] text-[#e5484d] hover:text-white border border-[#e5484d]/25 rounded-md text-xs font-medium transition-colors"
                              >
                                Revoke
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3.5 border-t border-white/[0.06] bg-[#141415]/60">
            <span className="text-xs text-[#85858b] tabular-nums">
              Page {safePage} of {totalPages}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="w-7 h-7 flex items-center justify-center rounded-md bg-[#19191b] border border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#232325] disabled:opacity-30 transition-colors"
                aria-label="Previous page"
              >
                <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
              {getVisiblePages().map((p, idx) =>
                p === "ellipsis" ? (
                  <span key={`e-${idx}`} className="px-1.5 text-xs text-[#85858b]">
                    ...
                  </span>
                ) : (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setCurrentPage(p)}
                    className={`min-w-[28px] h-7 px-2 rounded-md text-xs font-medium tabular-nums transition-colors ${
                      safePage === p
                        ? "bg-[#4f8df5] text-white"
                        : "bg-[#19191b] border border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#232325]"
                    }`}
                  >
                    {p}
                  </button>
                )
              )}
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="w-7 h-7 flex items-center justify-center rounded-md bg-[#19191b] border border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#232325] disabled:opacity-30 transition-colors"
                aria-label="Next page"
              >
                <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

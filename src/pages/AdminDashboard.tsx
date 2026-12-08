import React, { useState, useEffect } from "react";
import {
  Shield,
  Users,
  Stethoscope,
  Calendar,
  MessageSquare,
  Package,
  BookOpen,
  Trash2,
  Edit3,
  Plus,
  X,
  Save,
  Search,
  RefreshCw,
  CheckCircle,
  ImagePlus
} from "lucide-react";
import { apiFetch } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { fileToDataUrl } from "../lib/imageUtils";

export function AdminDashboard() {
  const { user, updateUser } = useAuth();
  const [activeTab, setActiveTab] = useState<
    "users" | "doctors" | "appointments" | "forum" | "equipment" | "guides"
  >("users");

  const [usersList, setUsersList] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [forumPosts, setForumPosts] = useState<any[]>([]);
  const [equipmentList, setEquipmentList] = useState<any[]>([]);
  const [guidesList, setGuidesList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  // User / Doctor Edit Modal
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const [userForm, setUserForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "Parent",
    specialization: "",
    phone: "",
    startHour: "09:00",
    endHour: "17:00"
  });

  // Appointment Edit Modal
  const [editingAppt, setEditingAppt] = useState<any | null>(null);
  const [apptForm, setApptForm] = useState({
    dateTime: "",
    status: "pending",
    expertId: ""
  });

  // Forum Post / Comment Edit Modal
  const [editingPost, setEditingPost] = useState<any | null>(null);
  const [postContent, setPostContent] = useState("");
  const [postImg, setPostImg] = useState("");
  const [editingComment, setEditingComment] = useState<{
    postId: string;
    commentId: string;
    content: string;
  } | null>(null);

  // Equipment Edit Modal
  const [editingEquipment, setEditingEquipment] = useState<any | null>(null);
  const [equipForm, setEquipForm] = useState({
    title: "",
    condition: "New",
    location: "",
    contact: "",
    img: ""
  });

  // Guide Edit Modal
  const [editingGuide, setEditingGuide] = useState<any | null>(null);
  const [guideForm, setGuideForm] = useState({
    title: "",
    category: "Autism Support",
    type: "Article",
    min: "5 min",
    content: "",
    img: ""
  });

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(""), 3500);
  };

  const fetchAllData = async () => {
    try {
      setLoading(true);
      const [uRes, aRes, fRes, eRes, gRes] = await Promise.all([
        apiFetch("/admin/users").catch(() => []),
        apiFetch("/appointments").catch(() => []),
        apiFetch("/forum").catch(() => []),
        apiFetch("/equipment").catch(() => []),
        apiFetch("/guides").catch(() => [])
      ]);
      setUsersList(Array.isArray(uRes) ? uRes : []);
      setAppointments(Array.isArray(aRes) ? aRes : []);
      setForumPosts(Array.isArray(fRes) ? fRes : []);
      setEquipmentList(Array.isArray(eRes) ? eRes : []);
      setGuidesList(Array.isArray(gRes) ? gRes : []);
    } catch (err) {
      console.error("Failed to fetch admin data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  // --- User & Access Control Handlers ---
  const handleQuickRoleChange = async (targetUser: any, newRole: string) => {
    const targetId = targetUser._id || targetUser.id;
    try {
      const updated = await apiFetch(`/admin/users/${targetId}`, {
        method: "PATCH",
        body: JSON.stringify({ role: newRole })
      });
      setUsersList((prev) =>
        prev.map((u) => ((u._id || u.id) === targetId ? updated : u))
      );
      if (user && (user.id === targetId || user.email === targetUser.email)) {
        updateUser({
          role: updated.role,
          isDoctor: updated.isDoctor,
          accountType: updated.accountType
        });
      }
      showToast(`Updated access level for ${targetUser.email} to ${newRole}`);
    } catch (e: any) {
      console.error(e);
    }
  };

  const openEditUserModal = (u: any) => {
    setIsCreatingUser(false);
    setEditingUser(u);
    setUserForm({
      name: u.name || "",
      email: u.email || "",
      password: "",
      role: u.role || "Parent",
      specialization: u.specialization || "Medical Specialist",
      phone: u.phone || "",
      startHour: u.workingHours?.start || "09:00",
      endHour: u.workingHours?.end || "17:00"
    });
  };

  const openCreateUserModal = (defaultRole = "Parent") => {
    setIsCreatingUser(true);
    setEditingUser({});
    setUserForm({
      name: "",
      email: "",
      password: "123456",
      role: defaultRole,
      specialization: defaultRole === "Medical Expert" ? "Pediatric Specialist" : "",
      phone: "",
      startHour: "09:00",
      endHour: "17:00"
    });
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload: any = {
        name: userForm.name,
        email: userForm.email,
        role: userForm.role,
        specialization: userForm.specialization,
        phone: userForm.phone,
        workingHours: { start: userForm.startHour, end: userForm.endHour }
      };
      if (userForm.password.trim()) {
        payload.password = userForm.password.trim();
      }

      if (isCreatingUser) {
        await apiFetch("/admin/users", {
          method: "POST",
          body: JSON.stringify(payload)
        });
        showToast(`Created ${userForm.email} & sent verification email`);
      } else {
        const targetId = editingUser._id || editingUser.id;
        await apiFetch(`/admin/users/${targetId}`, {
          method: "PATCH",
          body: JSON.stringify(payload)
        });
        showToast(`Updated account ${userForm.email}`);
      }
      setEditingUser(null);
      fetchAllData();
    } catch (err: any) {
      console.error(err);
    }
  };

  const handleResendUserVerification = async (u: any) => {
    try {
      await apiFetch("/auth/resend-verification", {
        method: "POST",
        body: JSON.stringify({ email: u.email })
      });
      showToast(`Sent verification email to ${u.email}`);
    } catch (err: any) {
      showToast(err.message || "Failed to send verification email");
    }
  };

  const handleToggleVerifyUser = async (u: any) => {
    const targetId = u._id || u.id;
    try {
      const updated = await apiFetch(`/admin/users/${targetId}`, {
        method: "PATCH",
        body: JSON.stringify({ emailVerified: !u.emailVerified })
      });
      setUsersList((prev) =>
        prev.map((item) => ((item._id || item.id) === targetId ? updated : item))
      );
      showToast(
        updated.emailVerified
          ? `Authorized & verified ${u.email}`
          : `Marked ${u.email} as unverified`
      );
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteUser = async (u: any) => {
    const targetId = u._id || u.id;
    try {
      await apiFetch(`/admin/users/${targetId}`, { method: "DELETE" });
      setUsersList((prev) => prev.filter((item) => (item._id || item.id) !== targetId));
      showToast(`Deleted account ${u.email}`);
    } catch (err) {
      console.error(err);
    }
  };

  // --- Appointment Handlers ---
  const openEditApptModal = (apt: any) => {
    setEditingAppt(apt);
    const dt = apt.dateTime ? new Date(apt.dateTime).toISOString().slice(0, 16) : "";
    const expId = typeof apt.expertId === "object" ? apt.expertId?._id : apt.expertId;
    setApptForm({
      dateTime: dt,
      status: apt.status || "pending",
      expertId: expId || ""
    });
  };

  const handleSaveAppt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAppt) return;
    try {
      await apiFetch(`/appointments/${editingAppt._id}/status`, {
        method: "PATCH",
        body: JSON.stringify(apptForm)
      });
      setEditingAppt(null);
      showToast("Appointment updated");
      fetchAllData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteAppt = async (id: string) => {
    try {
      await apiFetch(`/appointments/${id}?hard=true`, { method: "DELETE" });
      setAppointments((prev) => prev.filter((a) => a._id !== id));
      showToast("Appointment deleted");
    } catch (err) {
      console.error(err);
    }
  };

  // --- Forum Post & Comment Handlers ---
  const handleSavePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPost) return;
    try {
      const id = editingPost._id || editingPost.id;
      await apiFetch(`/forum/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ content: postContent, img: postImg })
      });
      setEditingPost(null);
      showToast("Forum post updated");
      fetchAllData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeletePost = async (id: string) => {
    try {
      await apiFetch(`/forum/${id}`, { method: "DELETE" });
      setForumPosts((prev) => prev.filter((p) => (p._id || p.id) !== id));
      showToast("Forum post deleted");
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingComment) return;
    try {
      await apiFetch(
        `/forum/${editingComment.postId}/comment/${editingComment.commentId}`,
        {
          method: "PATCH",
          body: JSON.stringify({ content: editingComment.content })
        }
      );
      setEditingComment(null);
      showToast("Comment updated");
      fetchAllData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteComment = async (postId: string, commentId: string) => {
    try {
      await apiFetch(`/forum/${postId}/comment/${commentId}`, { method: "DELETE" });
      showToast("Comment deleted");
      fetchAllData();
    } catch (err) {
      console.error(err);
    }
  };

  // --- Equipment Handlers ---
  const openEditEquipModal = (item: any) => {
    setEditingEquipment(item);
    setEquipForm({
      title: item.title || "",
      condition: item.condition || "New",
      location: item.location || "",
      contact: item.contact || "",
      img: item.img || ""
    });
  };

  const handleSaveEquipment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEquipment) return;
    try {
      const id = editingEquipment._id || editingEquipment.id;
      await apiFetch(`/equipment/${id}`, {
        method: "PATCH",
        body: JSON.stringify(equipForm)
      });
      setEditingEquipment(null);
      showToast("Equipment listing updated");
      fetchAllData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteEquipment = async (id: string) => {
    try {
      await apiFetch(`/equipment/${id}`, { method: "DELETE" });
      setEquipmentList((prev) => prev.filter((e) => (e._id || e.id) !== id));
      showToast("Equipment listing deleted");
    } catch (err) {
      console.error(err);
    }
  };

  // --- Care Guide Handlers ---
  const openEditGuideModal = (g: any) => {
    setEditingGuide(g);
    setGuideForm({
      title: g.title || "",
      category: g.category || "Autism Support",
      type: g.type || "Article",
      min: g.min || "5 min",
      content: g.content || "",
      img: g.img || ""
    });
  };

  const handleSaveGuide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGuide) return;
    try {
      const id = editingGuide._id || editingGuide.id;
      await apiFetch(`/guides/${id}`, {
        method: "PATCH",
        body: JSON.stringify(guideForm)
      });
      setEditingGuide(null);
      showToast("Care guide updated");
      fetchAllData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteGuide = async (id: string) => {
    try {
      await apiFetch(`/guides/${id}`, { method: "DELETE" });
      setGuidesList((prev) => prev.filter((g) => (g._id || g.id) !== id));
      showToast("Care guide deleted");
    } catch (err) {
      console.error(err);
    }
  };

  const doctorsList = usersList.filter(
    (u) => u.role === "Medical Expert" || u.isDoctor || u.accountType === "doctor"
  );

  const filteredUsers = usersList.filter(
    (u) =>
      u.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.role?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Admin Control Center
          </h1>
          <p className="text-slate-500 mt-1">
            Manage registered emails, user access levels, doctors, appointments, comments, and equipment listings.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => openCreateUserModal("Parent")}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-medium shadow-sm transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" /> Add Email / User
          </button>
          <button
            onClick={fetchAllData}
            className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        </div>
      </header>

      {statusMessage && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-sm font-medium flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <div className="text-xs font-medium text-slate-500">Registered Emails</div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {usersList.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">Active accounts</div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <div className="text-xs font-medium text-slate-500">Doctors & Experts</div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {doctorsList.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">Medical specialists</div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <div className="text-xs font-medium text-slate-500">Appointments</div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {appointments.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">All sessions</div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <div className="text-xs font-medium text-slate-500">Forum Posts</div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {forumPosts.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">Posts & comments</div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <div className="text-xs font-medium text-slate-500">Equipment Sales</div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {equipmentList.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">Exchange listings</div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-fit">
        <button
          onClick={() => setActiveTab("users")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeTab === "users"
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Users className="w-4 h-4" /> Registered Emails & Access ({usersList.length})
        </button>
        <button
          onClick={() => setActiveTab("doctors")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeTab === "doctors"
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Stethoscope className="w-4 h-4" /> Doctors ({doctorsList.length})
        </button>
        <button
          onClick={() => setActiveTab("appointments")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeTab === "appointments"
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Calendar className="w-4 h-4" /> Appointments ({appointments.length})
        </button>
        <button
          onClick={() => setActiveTab("forum")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeTab === "forum"
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <MessageSquare className="w-4 h-4" /> Comments & Posts ({forumPosts.length})
        </button>
        <button
          onClick={() => setActiveTab("equipment")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeTab === "equipment"
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Package className="w-4 h-4" /> Equipment Sales ({equipmentList.length})
        </button>
        <button
          onClick={() => setActiveTab("guides")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeTab === "guides"
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <BookOpen className="w-4 h-4" /> Care Guides ({guidesList.length})
        </button>
      </div>

      {/* TAB 1: REGISTERED EMAILS & ACCESS CONTROL */}
      {activeTab === "users" && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-6 border-b border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Registered Emails & Access Permissions
              </h2>
              <p className="text-sm text-slate-500">
                Change the role/access level for any registered email, or edit and delete accounts.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search email or name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3.5 px-6">Registered Email</th>
                  <th className="py-3.5 px-6">Full Name</th>
                  <th className="py-3.5 px-6">Access Type / Role</th>
                  <th className="py-3.5 px-6">Details</th>
                  <th className="py-3.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredUsers.map((u) => {
                  const uid = u._id || u.id;
                  return (
                    <tr key={uid} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-4 px-6">
                        <div className="font-mono text-slate-900 font-medium">{u.email}</div>
                        <div className="mt-1 flex items-center gap-2">
                          {u.emailVerified !== false ? (
                            <button
                              type="button"
                              onClick={() => handleToggleVerifyUser(u)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md hover:bg-emerald-100 transition-colors"
                              title="Click to toggle verification status"
                            >
                              <CheckCircle className="w-3 h-3" /> Verified Email
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => handleToggleVerifyUser(u)}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md hover:bg-amber-100 transition-colors"
                                title="Click to manually authorize & verify email"
                              >
                                Pending Email Verification (Click to Authorize)
                              </button>
                              <button
                                type="button"
                                onClick={() => handleResendUserVerification(u)}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md hover:bg-indigo-100 transition-colors"
                                title="Resend verification email via Gmail"
                              >
                                <RefreshCw className="w-3 h-3" /> Resend Email
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-6 text-slate-800">{u.name}</td>
                      <td className="py-4 px-6">
                        <select
                          value={u.role || "Parent"}
                          onChange={(e) => handleQuickRoleChange(u, e.target.value)}
                          className="bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-indigo-500 outline-none"
                        >
                          <option value="Parent">Parent / Patient (مريض / ولي أمر)</option>
                          <option value="Medical Expert">Medical Expert (طبيب)</option>
                          <option value="Admin">Admin (أدمن)</option>
                        </select>
                      </td>
                      <td className="py-4 px-6 text-xs text-slate-500">
                        {u.role === "Medical Expert" || u.isDoctor ? (
                          <span>
                            {u.specialization || "Specialist"} · {u.phone || "No phone"} ·{" "}
                            {u.workingHours
                              ? `${u.workingHours.start}-${u.workingHours.end}`
                              : "09:00-17:00"}
                          </span>
                        ) : u.role === "Admin" ? (
                          <span>Full Platform Administrator</span>
                        ) : (
                          <span>Standard Family Account</span>
                        )}
                      </td>
                      <td className="py-4 px-6 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => openEditUserModal(u)}
                            className="p-2 text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                            title="Edit Account"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteUser(u)}
                            className="p-2 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Delete Account"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredUsers.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No matching registered emails found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: DOCTORS MANAGEMENT */}
      {activeTab === "doctors" && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-6 border-b border-slate-200 flex justify-between items-center">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Doctors & Medical Experts</h2>
              <p className="text-sm text-slate-500">
                Edit doctor specializations, emergency phone numbers, working hours, or remove doctors.
              </p>
            </div>
            <button
              onClick={() => openCreateUserModal("Medical Expert")}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> Add New Doctor
            </button>
          </div>
          <div className="divide-y divide-slate-200">
            {doctorsList.map((doc) => (
              <div
                key={doc._id || doc.id}
                className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/60"
              >
                <div>
                  <div className="font-bold text-slate-900 text-base">{doc.name}</div>
                  <div className="text-xs text-slate-500 font-mono mt-0.5">{doc.email}</div>
                  <div className="text-xs text-slate-600 mt-2">
                    <span>Specialization: {doc.specialization || "General"}</span>
                    <span className="mx-2">·</span>
                    <span>Emergency Phone: {doc.phone || "Not set"}</span>
                    <span className="mx-2">·</span>
                    <span className="tabular-nums">
                      Working Hours:{" "}
                      {doc.workingHours
                        ? `${doc.workingHours.start} - ${doc.workingHours.end}`
                        : "09:00 - 17:00"}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => openEditUserModal(doc)}
                    className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 flex items-center gap-1.5"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit Doctor
                  </button>
                  <button
                    onClick={() => handleDeleteUser(doc)}
                    className="px-3 py-1.5 border border-red-200 text-red-600 rounded-lg text-xs font-medium hover:bg-red-50 flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            ))}
            {doctorsList.length === 0 && (
              <div className="p-8 text-center text-slate-500 text-sm">
                No doctors registered yet.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: APPOINTMENTS MANAGEMENT */}
      {activeTab === "appointments" && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-6 border-b border-slate-200">
            <h2 className="text-lg font-bold text-slate-900">All Appointments</h2>
            <p className="text-sm text-slate-500">
              View, reschedule, change status, or delete any appointment across the platform.
            </p>
          </div>
          <div className="divide-y divide-slate-200">
            {appointments.map((apt) => {
              const expertName =
                typeof apt.expertId === "object"
                  ? apt.expertId?.name
                  : doctorsList.find((d) => (d._id || d.id) === apt.expertId)?.name ||
                    "Doctor";
              return (
                <div
                  key={apt._id}
                  className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/60"
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      Doctor: {expertName}
                    </div>
                    <div className="text-xs text-slate-500 mt-1 tabular-nums">
                      Date & Time: {new Date(apt.dateTime).toLocaleString()} · Status:{" "}
                      <span className="font-semibold text-slate-800">{apt.status}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openEditApptModal(apt)}
                      className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 flex items-center gap-1.5"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit Appointment
                    </button>
                    <button
                      onClick={() => handleDeleteAppt(apt._id)}
                      className="px-3 py-1.5 border border-red-200 text-red-600 rounded-lg text-xs font-medium hover:bg-red-50 flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                </div>
              );
            })}
            {appointments.length === 0 && (
              <div className="p-8 text-center text-slate-500 text-sm">
                No appointments in the database.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: FORUM POSTS & COMMENTS MANAGEMENT */}
      {activeTab === "forum" && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-6 border-b border-slate-200">
            <h2 className="text-lg font-bold text-slate-900">Forum Posts & Comments</h2>
            <p className="text-sm text-slate-500">
              Edit or delete any community post or user comment.
            </p>
          </div>
          <div className="divide-y divide-slate-200">
            {forumPosts.map((post) => {
              const pid = post._id || post.id;
              return (
                <div key={pid} className="p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div>
                      <div className="text-sm font-bold text-slate-900 flex flex-wrap items-center gap-2">
                        <span>{post.creatorName || post.creatorEmail || "User"}</span>
                        {post.creatorIsDoctor && (
                          <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-md text-xs font-semibold">
                            <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>Verified Doctor ✓</span>
                          </span>
                        )}
                        <span className="font-normal text-xs text-slate-500 font-mono">
                          ({post.creatorEmail || "No email"})
                        </span>
                      </div>
                      <p className="text-slate-700 text-sm mt-1">{post.content}</p>
                      {post.img && !post.img.startsWith("blob:") && (
                        <img
                          src={post.img}
                          alt="Post"
                          className="w-28 h-28 object-cover rounded-lg mt-2 border border-slate-200"
                        />
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => {
                          setEditingPost(post);
                          setPostContent(post.content || "");
                          setPostImg(post.img || "");
                        }}
                        className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 flex items-center gap-1.5"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit Post
                      </button>
                      <button
                        onClick={() => handleDeletePost(pid)}
                        className="px-3 py-1.5 border border-red-200 text-red-600 rounded-lg text-xs font-medium hover:bg-red-50 flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete Post
                      </button>
                    </div>
                  </div>

                  {/* Comments list */}
                  {Array.isArray(post.comments) && post.comments.length > 0 && (
                    <div className="pl-4 border-l border-slate-200 space-y-2">
                      <div className="text-xs font-semibold text-slate-500">
                        Comments ({post.comments.length})
                      </div>
                      {post.comments.map((c: any) => {
                        const cid = c._id || c.id;
                        return (
                          <div
                            key={cid}
                            className={`p-3 rounded-lg flex items-center justify-between gap-4 ${
                              c.creatorIsDoctor
                                ? "bg-emerald-50/70 border border-emerald-200"
                                : "bg-slate-50"
                            }`}
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-semibold text-slate-800">
                                {c.creatorName || c.creatorEmail}
                              </span>
                              {c.creatorIsDoctor && (
                                <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 border border-emerald-300 px-1.5 py-0.5 rounded text-[11px] font-semibold">
                                  <CheckCircle className="w-3 h-3 text-emerald-600 shrink-0" />
                                  <span>Verified Doctor ✓</span>
                                </span>
                              )}
                              <span className="text-xs text-slate-600">: {c.content}</span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                onClick={() =>
                                  setEditingComment({
                                    postId: pid,
                                    commentId: cid,
                                    content: c.content || ""
                                  })
                                }
                                className="p-1 text-slate-500 hover:text-indigo-600"
                                title="Edit Comment"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteComment(pid, cid)}
                                className="p-1 text-slate-500 hover:text-red-600"
                                title="Delete Comment"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
            {forumPosts.length === 0 && (
              <div className="p-8 text-center text-slate-500 text-sm">
                No forum posts or comments in the database.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: EQUIPMENT SALES / EXCHANGE MANAGEMENT */}
      {activeTab === "equipment" && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-6 border-b border-slate-200">
            <h2 className="text-lg font-bold text-slate-900">Equipment Sales & Exchange</h2>
            <p className="text-sm text-slate-500">
              Edit or remove any equipment listing posted by users.
            </p>
          </div>
          <div className="divide-y divide-slate-200">
            {equipmentList.map((item) => {
              const eid = item._id || item.id;
              return (
                <div
                  key={eid}
                  className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/60"
                >
                  <div>
                    <div className="font-bold text-slate-900">{item.title}</div>
                    <div className="text-xs text-slate-500 mt-1">
                      Condition: {item.condition} · Location: {item.location} · Contact:{" "}
                      {item.contact}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openEditEquipModal(item)}
                      className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 flex items-center gap-1.5"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit Sale Item
                    </button>
                    <button
                      onClick={() => handleDeleteEquipment(eid)}
                      className="px-3 py-1.5 border border-red-200 text-red-600 rounded-lg text-xs font-medium hover:bg-red-50 flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                </div>
              );
            })}
            {equipmentList.length === 0 && (
              <div className="p-8 text-center text-slate-500 text-sm">
                No equipment listings in the database.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: CARE GUIDES MANAGEMENT */}
      {activeTab === "guides" && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-6 border-b border-slate-200">
            <h2 className="text-lg font-bold text-slate-900">Care Guides</h2>
            <p className="text-sm text-slate-500">Edit or delete any care guide.</p>
          </div>
          <div className="divide-y divide-slate-200">
            {guidesList.map((g) => {
              const gid = g._id || g.id;
              return (
                <div
                  key={gid}
                  className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/60"
                >
                  <div>
                    <div className="font-bold text-slate-900">{g.title}</div>
                    <div className="text-xs text-slate-500 mt-1">
                      Category: {g.category} · Type: {g.type} · Author: {g.author}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openEditGuideModal(g)}
                      className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 flex items-center gap-1.5"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit Guide
                    </button>
                    <button
                      onClick={() => handleDeleteGuide(gid)}
                      className="px-3 py-1.5 border border-red-200 text-red-600 rounded-lg text-xs font-medium hover:bg-red-50 flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                </div>
              );
            })}
            {guidesList.length === 0 && (
              <div className="p-8 text-center text-slate-500 text-sm">
                No care guides in the database.
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: CREATE / EDIT USER OR DOCTOR */}
      {editingUser && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-slate-900">
                {isCreatingUser ? "Add New Account" : "Edit Account & Access"}
              </h3>
              <button
                onClick={() => setEditingUser(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveUser} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={userForm.name}
                  onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={userForm.email}
                  onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {isCreatingUser ? "Password" : "New Password (leave blank to keep current)"}
                </label>
                <input
                  type="text"
                  required={isCreatingUser}
                  value={userForm.password}
                  onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                  placeholder={isCreatingUser ? "123456" : "Leave blank to keep unchanged"}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Access Level / Role
                </label>
                <select
                  value={userForm.role}
                  onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
                >
                  <option value="Parent">Parent / Patient</option>
                  <option value="Medical Expert">Medical Expert (Doctor)</option>
                  <option value="Admin">Admin</option>
                </select>
              </div>

              {userForm.role === "Medical Expert" && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Doctor Specialization
                    </label>
                    <input
                      type="text"
                      value={userForm.specialization}
                      onChange={(e) =>
                        setUserForm({ ...userForm, specialization: e.target.value })
                      }
                      className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Emergency Phone Number
                    </label>
                    <input
                      type="text"
                      value={userForm.phone}
                      onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                      className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Start Hour
                      </label>
                      <input
                        type="time"
                        value={userForm.startHour}
                        onChange={(e) =>
                          setUserForm({ ...userForm, startHour: e.target.value })
                        }
                        className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        End Hour
                      </label>
                      <input
                        type="time"
                        value={userForm.endHour}
                        onChange={(e) =>
                          setUserForm({ ...userForm, endHour: e.target.value })
                        }
                        className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" /> Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDIT APPOINTMENT */}
      {editingAppt && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-slate-900">Edit Appointment</h3>
              <button
                onClick={() => setEditingAppt(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveAppt} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Assigned Doctor
                </label>
                <select
                  value={apptForm.expertId}
                  onChange={(e) => setApptForm({ ...apptForm, expertId: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
                >
                  {doctorsList.map((d) => (
                    <option key={d._id || d.id} value={d._id || d.id}>
                      {d.name} ({d.specialization || "Specialist"})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Date & Time
                </label>
                <input
                  type="datetime-local"
                  value={apptForm.dateTime}
                  onChange={(e) => setApptForm({ ...apptForm, dateTime: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Status
                </label>
                <select
                  value={apptForm.status}
                  onChange={(e) => setApptForm({ ...apptForm, status: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
                >
                  <option value="pending">Pending</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingAppt(null)}
                  className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" /> Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDIT FORUM POST */}
      {editingPost && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-slate-900">Edit Forum Post</h3>
              <button
                onClick={() => setEditingPost(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSavePost} className="p-6 space-y-4">
              <textarea
                rows={4}
                required
                value={postContent}
                onChange={(e) => setPostContent(e.target.value)}
                className="w-full border border-slate-200 rounded-lg p-3 text-sm"
              />
              {postImg && (
                <div className="relative inline-block">
                  <img
                    src={postImg}
                    alt="Post"
                    className="w-24 h-24 object-cover rounded-lg border border-slate-200"
                  />
                  <button
                    type="button"
                    onClick={() => setPostImg("")}
                    className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
              <div className="flex justify-between items-center">
                <label className="flex items-center gap-1.5 text-xs text-indigo-600 hover:text-indigo-700 bg-indigo-50 px-3 py-1.5 rounded-lg font-medium cursor-pointer">
                  <ImagePlus className="w-4 h-4" />
                  {postImg ? "Change Image" : "Upload Image"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      if (e.target.files && e.target.files[0]) {
                        const dataUrl = await fileToDataUrl(e.target.files[0]);
                        setPostImg(dataUrl);
                      }
                    }}
                  />
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingPost(null)}
                    className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                  >
                    Save Post
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDIT COMMENT */}
      {editingComment && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-slate-900">Edit Comment</h3>
              <button
                onClick={() => setEditingComment(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveComment} className="p-6 space-y-4">
              <textarea
                rows={3}
                required
                value={editingComment.content}
                onChange={(e) =>
                  setEditingComment({ ...editingComment, content: e.target.value })
                }
                className="w-full border border-slate-200 rounded-lg p-3 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingComment(null)}
                  className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                >
                  Save Comment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDIT EQUIPMENT LISTING */}
      {editingEquipment && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-slate-900">Edit Equipment Listing</h3>
              <button
                onClick={() => setEditingEquipment(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEquipment} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={equipForm.title}
                  onChange={(e) => setEquipForm({ ...equipForm, title: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Condition
                </label>
                <select
                  value={equipForm.condition}
                  onChange={(e) =>
                    setEquipForm({ ...equipForm, condition: e.target.value })
                  }
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
                >
                  <option>New</option>
                  <option>Like New</option>
                  <option>Good</option>
                  <option>Fair</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Location
                </label>
                <input
                  type="text"
                  required
                  value={equipForm.location}
                  onChange={(e) =>
                    setEquipForm({ ...equipForm, location: e.target.value })
                  }
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Contact Info
                </label>
                <input
                  type="text"
                  required
                  value={equipForm.contact}
                  onChange={(e) =>
                    setEquipForm({ ...equipForm, contact: e.target.value })
                  }
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
                />
              </div>
              {equipForm.img && (
                <div className="relative inline-block">
                  <img
                    src={equipForm.img}
                    alt="Equipment"
                    className="w-24 h-24 object-cover rounded-lg border border-slate-200"
                  />
                  <button
                    type="button"
                    onClick={() => setEquipForm({ ...equipForm, img: "" })}
                    className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
              <div className="flex justify-between items-center pt-4 border-t border-slate-100">
                <label className="flex items-center gap-1.5 text-xs text-indigo-600 hover:text-indigo-700 bg-indigo-50 px-3 py-1.5 rounded-lg font-medium cursor-pointer">
                  <ImagePlus className="w-4 h-4" />
                  {equipForm.img ? "Change Image" : "Upload Image"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      if (e.target.files && e.target.files[0]) {
                        const dataUrl = await fileToDataUrl(e.target.files[0]);
                        setEquipForm({ ...equipForm, img: dataUrl });
                      }
                    }}
                  />
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingEquipment(null)}
                    className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                  >
                    Save Listing
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDIT CARE GUIDE */}
      {editingGuide && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-slate-900">Edit Care Guide</h3>
              <button
                onClick={() => setEditingGuide(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveGuide} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={guideForm.title}
                  onChange={(e) => setGuideForm({ ...guideForm, title: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Category
                </label>
                <input
                  type="text"
                  required
                  value={guideForm.category}
                  onChange={(e) =>
                    setGuideForm({ ...guideForm, category: e.target.value })
                  }
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Content
                </label>
                <textarea
                  rows={4}
                  required
                  value={guideForm.content}
                  onChange={(e) =>
                    setGuideForm({ ...guideForm, content: e.target.value })
                  }
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
                />
              </div>
              {guideForm.img && (
                <div className="relative inline-block">
                  <img
                    src={guideForm.img}
                    alt="Guide"
                    className="w-24 h-24 object-cover rounded-lg border border-slate-200"
                  />
                  <button
                    type="button"
                    onClick={() => setGuideForm({ ...guideForm, img: "" })}
                    className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
              <div className="flex justify-between items-center pt-4 border-t border-slate-100">
                <label className="flex items-center gap-1.5 text-xs text-indigo-600 hover:text-indigo-700 bg-indigo-50 px-3 py-1.5 rounded-lg font-medium cursor-pointer">
                  <ImagePlus className="w-4 h-4" />
                  {guideForm.img ? "Change Image" : "Upload Image"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      if (e.target.files && e.target.files[0]) {
                        const dataUrl = await fileToDataUrl(e.target.files[0]);
                        setGuideForm({ ...guideForm, img: dataUrl });
                      }
                    }}
                  />
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingGuide(null)}
                    className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                  >
                    Save Guide
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

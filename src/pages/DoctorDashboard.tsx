import React, { useState, useEffect } from "react";
import {
  Calendar,
  Clock,
  Bell,
  FileText,
  ChevronRight,
  Users,
  Activity,
  MessageCircle,
  CheckCircle,
  Video,
  Check,
  X,
  Plus,
  CheckCircle2
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";

export function DoctorDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [forumPosts, setForumPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Doctor personal reminders (stored per doctor in localStorage + synced with pending appointments)
  const [doctorReminders, setDoctorReminders] = useState<
    { id: string; title: string; time: string }[]
  >([]);
  const [showAddReminder, setShowAddReminder] = useState(false);
  const [remTitle, setRemTitle] = useState("");
  const [remTime, setRemTime] = useState("");

  const fetchDoctorData = async () => {
    try {
      const [apptsRes, patientsRes, forumRes] = await Promise.all([
        apiFetch("/appointments").catch(() => []),
        apiFetch("/children").catch(() => []),
        apiFetch("/forum").catch(() => [])
      ]);
      setAppointments(Array.isArray(apptsRes) ? apptsRes : []);
      setPatients(Array.isArray(patientsRes) ? patientsRes : []);
      setForumPosts(Array.isArray(forumRes) ? forumRes : []);
    } catch (e) {
      console.error("Failed to load doctor dashboard data:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.email) {
      const saved = localStorage.getItem(`doctorReminders_${user.email}`);
      if (saved) {
        try {
          setDoctorReminders(JSON.parse(saved));
        } catch {}
      }
    }
    fetchDoctorData();
  }, [user?.email]);

  const handleAddDoctorReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim() || !user?.email) return;
    const updated = [
      ...doctorReminders,
      {
        id: `rem-${Date.now()}`,
        title: remTitle.trim(),
        time: remTime.trim() || "Today"
      }
    ];
    setDoctorReminders(updated);
    localStorage.setItem(`doctorReminders_${user.email}`, JSON.stringify(updated));
    setRemTitle("");
    setRemTime("");
    setShowAddReminder(false);
  };

  const handleRemoveDoctorReminder = (id: string) => {
    if (!user?.email) return;
    const updated = doctorReminders.filter((r) => r.id !== id);
    setDoctorReminders(updated);
    localStorage.setItem(`doctorReminders_${user.email}`, JSON.stringify(updated));
  };

  const handleUpdateStatus = async (id: string, status: string) => {
    try {
      await apiFetch(`/appointments/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });
      setAppointments((prev) =>
        prev.map((a) => (a._id === id ? { ...a, status } : a))
      );
    } catch (e) {
      console.error("Failed to update appointment status:", e);
    }
  };

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const upcomingAppointments = appointments
    .filter(
      (a) =>
        new Date(a.dateTime) >= startOfToday &&
        a.status !== "cancelled" &&
        a.status !== "rejected" &&
        a.status !== "completed"
    )
    .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime());

  const pendingAppointments = appointments.filter((a) => a.status === "pending");

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      <header className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            {user?.name?.startsWith("Dr.") ? user.name : `Dr. ${user?.name || "Expert"}`}
          </h1>
          <p className="text-slate-500 mt-1">
            Doctor Portal · {user?.specialization || "Medical Specialist"} · Working Hours:{" "}
            {user?.workingHours
              ? `${user.workingHours.start} - ${user.workingHours.end}`
              : "09:00 - 17:00"}
          </p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => navigate("/appointments")}
            className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 px-4 py-2 rounded-lg font-medium shadow-sm transition-all flex items-center gap-2 text-sm"
          >
            <Calendar className="w-4 h-4" /> Manage Availability
          </button>
          <button
            onClick={() => navigate("/appointments")}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium shadow-lg shadow-blue-200 transition-all flex items-center gap-2 text-sm"
          >
            <Video className="w-4 h-4" /> Start Consultation
          </button>
        </div>
      </header>

      {/* Live Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-xl border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-500 mb-1">
              Upcoming Appointments
            </p>
            <h3 className="text-2xl font-bold text-slate-900 tabular-nums">
              {upcomingAppointments.length}
            </h3>
          </div>
          <div className="bg-blue-50 p-3 rounded-lg text-blue-600">
            <Calendar className="w-6 h-6" />
          </div>
        </div>
        <div className="bg-white p-6 rounded-xl border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-500 mb-1">Pending Requests</p>
            <h3 className="text-2xl font-bold text-slate-900 tabular-nums">
              {pendingAppointments.length}
            </h3>
          </div>
          <div className="bg-amber-50 p-3 rounded-lg text-amber-600">
            <Clock className="w-6 h-6" />
          </div>
        </div>
        <div className="bg-white p-6 rounded-xl border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-500 mb-1">Patient Profiles</p>
            <h3 className="text-2xl font-bold text-slate-900 tabular-nums">
              {patients.length}
            </h3>
          </div>
          <div className="bg-indigo-50 p-3 rounded-lg text-indigo-600">
            <Users className="w-6 h-6" />
          </div>
        </div>
        <div className="bg-white p-6 rounded-xl border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-500 mb-1">Community Discussions</p>
            <h3 className="text-2xl font-bold text-slate-900 tabular-nums">
              {forumPosts.length}
            </h3>
          </div>
          <div className="bg-emerald-50 p-3 rounded-lg text-emerald-600">
            <MessageCircle className="w-6 h-6" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Upcoming Appointments Schedule */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200/80 p-6 flex flex-col md:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-lg flex items-center gap-2 text-slate-900">
              <Calendar className="w-5 h-5 text-blue-500" />
              Upcoming Appointments
            </h2>
            <Link
              to="/appointments"
              className="text-sm font-medium text-blue-600 hover:underline flex items-center"
            >
              View Calendar <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="space-y-3">
            {upcomingAppointments.length === 0 ? (
              <div className="text-center py-10 text-slate-500 bg-slate-50/70 rounded-xl border border-slate-100">
                <p className="text-sm">No upcoming appointments scheduled yet.</p>
              </div>
            ) : (
              upcomingAppointments.slice(0, 6).map((apt, i) => {
                const d = new Date(apt.dateTime);
                const patientLabel =
                  apt.parentId?.name ||
                  apt.parentInfo?.name ||
                  apt.parentId?.email ||
                  "Patient / Family";

                return (
                  <div
                    key={apt._id || i}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-slate-200/80 hover:border-blue-200 transition-colors bg-slate-50/60"
                  >
                    <div className="flex items-center gap-4">
                      <div className="font-semibold text-slate-900 text-xs tabular-nums bg-white border border-slate-200 px-3 py-2 rounded-lg text-center min-w-[90px]">
                        <div className="text-blue-600">
                          {d.toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric"
                          })}
                        </div>
                        <div className="mt-0.5">
                          {d.toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit"
                          })}
                        </div>
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-slate-900">{patientLabel}</h3>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                              apt.status === "scheduled"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-amber-50 text-amber-700 border border-amber-200"
                            }`}
                          >
                            {apt.status === "scheduled" ? "Confirmed" : "Pending"}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          1-Hour Consultation Session
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {apt.status === "pending" && (
                        <>
                          <button
                            onClick={() => handleUpdateStatus(apt._id, "scheduled")}
                            className="bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-emerald-700 flex items-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button
                            onClick={() => handleUpdateStatus(apt._id, "rejected")}
                            className="bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-1.5 rounded-lg text-xs font-medium hover:bg-rose-100 flex items-center gap-1"
                          >
                            <X className="w-3.5 h-3.5" /> Reject
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => navigate("/health")}
                        className="text-xs font-medium bg-white border border-slate-200 text-slate-700 px-3 py-1.5 rounded-lg hover:bg-slate-50"
                      >
                        View Records
                      </button>
                      {apt.status === "scheduled" && (
                        <button
                          onClick={() => handleUpdateStatus(apt._id, "completed")}
                          className="text-xs font-medium bg-blue-600 text-white px-3 py-1.5 rounded-lg hover:bg-blue-700"
                        >
                          Complete
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Reminders & Quick Actions */}
        <div className="space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200/80 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-lg flex items-center gap-2 text-slate-900">
                <Bell className="w-5 h-5 text-amber-500" />
                Reminders
              </h2>
              <button
                onClick={() => setShowAddReminder(!showAddReminder)}
                className="text-xs font-medium bg-blue-50 text-blue-700 hover:bg-blue-100 px-2.5 py-1.5 rounded-lg flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>

            {showAddReminder && (
              <form
                onSubmit={handleAddDoctorReminder}
                className="mb-4 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
              >
                <input
                  type="text"
                  required
                  placeholder="Clinical reminder..."
                  value={remTitle}
                  onChange={(e) => setRemTitle(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs outline-none"
                />
                <input
                  type="text"
                  placeholder="Time or note (e.g. 2:00 PM)"
                  value={remTime}
                  onChange={(e) => setRemTime(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs outline-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddReminder(false)}
                    className="text-xs text-slate-500 px-2 py-1"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="text-xs bg-blue-600 text-white px-3 py-1.5 rounded-lg font-medium"
                  >
                    Save
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-3">
              {pendingAppointments.map((apt) => (
                <div
                  key={apt._id}
                  className="flex items-start justify-between gap-2 p-3 rounded-lg bg-amber-50/70 border border-amber-200"
                >
                  <div>
                    <p className="text-xs font-semibold text-amber-900">
                      Pending Appointment Request
                    </p>
                    <p className="text-xs text-amber-700 mt-0.5 tabular-nums">
                      {new Date(apt.dateTime).toLocaleString()}
                    </p>
                  </div>
                  <Link
                    to="/appointments"
                    className="text-xs font-semibold text-amber-800 hover:underline shrink-0"
                  >
                    Review →
                  </Link>
                </div>
              ))}

              {doctorReminders.map((rem) => (
                <div
                  key={rem.id}
                  className="flex items-start justify-between gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200/80"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-900">{rem.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{rem.time}</p>
                  </div>
                  <button
                    onClick={() => handleRemoveDoctorReminder(rem.id)}
                    className="text-slate-400 hover:text-emerald-600 p-1"
                    title="Complete reminder"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                </div>
              ))}

              {pendingAppointments.length === 0 && doctorReminders.length === 0 && (
                <p className="text-xs text-slate-500 text-center py-4">
                  No active reminders. Click "+ Add" to create one.
                </p>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-200/80 p-6">
            <h2 className="font-semibold text-lg mb-4 text-slate-900">Quick Actions</h2>
            <div className="grid grid-cols-2 gap-3">
              <Link
                to="/guides"
                className="flex flex-col items-center justify-center p-4 rounded-xl border border-slate-200/80 hover:border-blue-200 hover:bg-blue-50 transition-colors gap-2 text-slate-700 hover:text-blue-700"
              >
                <FileText className="w-6 h-6 text-blue-500" />
                <span className="text-sm font-medium">Create Guide</span>
              </Link>
              <Link
                to="/health"
                className="flex flex-col items-center justify-center p-4 rounded-xl border border-slate-200/80 hover:border-indigo-200 hover:bg-indigo-50 transition-colors gap-2 text-slate-700 hover:text-indigo-700"
              >
                <Activity className="w-6 h-6 text-indigo-500" />
                <span className="text-sm font-medium">Review Records</span>
              </Link>
              <Link
                to="/community"
                className="flex flex-col items-center justify-center p-4 rounded-xl border border-slate-200/80 hover:border-emerald-200 hover:bg-emerald-50 transition-colors gap-2 text-slate-700 hover:text-emerald-700"
              >
                <Users className="w-6 h-6 text-emerald-500" />
                <span className="text-sm font-medium">Community</span>
              </Link>
              <Link
                to="/appointments"
                className="flex flex-col items-center justify-center p-4 rounded-xl border border-slate-200/80 hover:border-amber-200 hover:bg-amber-50 transition-colors gap-2 text-slate-700 hover:text-amber-700"
              >
                <CheckCircle className="w-6 h-6 text-amber-500" />
                <span className="text-sm font-medium">Appointments</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

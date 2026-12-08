import React, { useState, useEffect } from "react";
import {
  Calendar,
  Clock,
  Bell,
  FileText,
  ChevronRight,
  Loader2,
  Heart,
  Phone,
  X,
  Plus,
  Trash2,
  CheckCircle2,
  Video
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";

export function ParentDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [children, setChildren] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [experts, setExperts] = useState<any[]>([]);
  const [guides, setGuides] = useState<any[]>([]);
  const [savedGuideTitles, setSavedGuideTitles] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [showEmergencyModal, setShowEmergencyModal] = useState(false);

  // Reminder Modal / Inline Form State
  const [showAddReminder, setShowAddReminder] = useState(false);
  const [reminderName, setReminderName] = useState("");
  const [reminderDosage, setReminderDosage] = useState("");
  const [reminderSchedule, setReminderSchedule] = useState("");
  const [savingReminder, setSavingReminder] = useState(false);

  const fetchDashboardData = async () => {
    try {
      const [childrenRes, appointmentsRes, guidesRes, expertsRes] = await Promise.all([
        apiFetch("/children").catch(() => []),
        apiFetch("/appointments").catch(() => []),
        apiFetch("/guides").catch(() => []),
        apiFetch("/experts").catch(() => [])
      ]);

      setChildren(Array.isArray(childrenRes) ? childrenRes : []);
      setAppointments(Array.isArray(appointmentsRes) ? appointmentsRes : []);
      setGuides(Array.isArray(guidesRes) ? guidesRes : []);
      setExperts(Array.isArray(expertsRes) ? expertsRes : []);
    } catch (error) {
      console.error("Failed to fetch dashboard data", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.email) {
      const saved = localStorage.getItem(`savedGuides_${user.email}`);
      if (saved) {
        try {
          setSavedGuideTitles(JSON.parse(saved));
        } catch (e) {}
      } else {
        setSavedGuideTitles([]);
      }
    }
    fetchDashboardData();
  }, [user?.email]);

  const activeChild = children.length > 0 ? children[0] : null;
  const remindersList: any[] = activeChild?.medications || [];

  const handleAddReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reminderName.trim()) return;
    setSavingReminder(true);
    try {
      const newMed = {
        name: reminderName.trim(),
        dosage: reminderDosage.trim(),
        schedule: reminderSchedule.trim() || "Daily"
      };

      if (activeChild) {
        const updatedMeds = [...(activeChild.medications || []), newMed];
        const updatedChild = await apiFetch(`/children/${activeChild._id}`, {
          method: "PUT",
          body: JSON.stringify({
            ...activeChild,
            medications: updatedMeds
          })
        });
        setChildren((prev) =>
          prev.map((c) => (c._id === activeChild._id ? updatedChild : c))
        );
      } else {
        const createdChild = await apiFetch("/children", {
          method: "POST",
          body: JSON.stringify({
            name: user?.name ? `${user.name}'s Care Plan` : "My Child",
            dateOfBirth: new Date().toISOString(),
            medications: [newMed]
          })
        });
        setChildren([createdChild]);
      }

      setReminderName("");
      setReminderDosage("");
      setReminderSchedule("");
      setShowAddReminder(false);
    } catch (err) {
      console.error("Failed to save reminder:", err);
    } finally {
      setSavingReminder(false);
    }
  };

  const handleDeleteReminder = async (indexToRemove: number) => {
    if (!activeChild) return;
    try {
      const updatedMeds = (activeChild.medications || []).filter(
        (_: any, idx: number) => idx !== indexToRemove
      );
      const updatedChild = await apiFetch(`/children/${activeChild._id}`, {
        method: "PUT",
        body: JSON.stringify({
          ...activeChild,
          medications: updatedMeds
        })
      });
      setChildren((prev) =>
        prev.map((c) => (c._id === activeChild._id ? updatedChild : c))
      );
    } catch (err) {
      console.error("Failed to delete reminder:", err);
    }
  };

  const handleCancelAppointment = async (aptId: string) => {
    try {
      await apiFetch(`/appointments/${aptId}`, { method: "DELETE" });
      await fetchDashboardData();
    } catch (err) {
      console.error("Failed to cancel appointment:", err);
    }
  };

  // Start of today so any appointment booked for today remains visible in Upcoming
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

  if (loading && children.length === 0 && appointments.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500">
      <header className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Good Morning, {user?.name || "User"}
          </h1>
          <p className="text-slate-500 mt-1">
            {activeChild
              ? `Here is the latest update for ${activeChild.name}.`
              : "Welcome to your care dashboard."}
          </p>
        </div>
        <button
          onClick={() => setShowEmergencyModal(true)}
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-medium shadow-lg shadow-indigo-200 transition-all focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 flex items-center gap-2"
        >
          <Phone className="w-4 h-4" /> Start Emergency Call
        </button>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Reminders Card */}
        <div className="glass-card rounded-xl shadow-sm p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-lg flex items-center gap-2 text-slate-900">
              <Bell className="w-5 h-5 text-amber-500" />
              Reminders
              {remindersList.length > 0 && (
                <span className="text-xs font-semibold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md tabular-nums">
                  {remindersList.length}
                </span>
              )}
            </h2>
            <button
              onClick={() => setShowAddReminder(!showAddReminder)}
              className="text-xs font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>

          {showAddReminder && (
            <form
              onSubmit={handleAddReminder}
              className="mb-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5"
            >
              <input
                type="text"
                required
                placeholder="Reminder or Medication (e.g. Speech Therapy / Vitamin D)"
                value={reminderName}
                onChange={(e) => setReminderName(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Note / Dosage (optional)"
                  value={reminderDosage}
                  onChange={(e) => setReminderDosage(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                />
                <input
                  type="text"
                  placeholder="Time (e.g. 09:00 AM)"
                  value={reminderSchedule}
                  onChange={(e) => setReminderSchedule(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddReminder(false)}
                  className="text-xs text-slate-500 hover:text-slate-700 px-2 py-1"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingReminder || !reminderName.trim()}
                  className="text-xs bg-indigo-600 hover:bg-indigo-700 text-white font-medium px-3 py-1.5 rounded-lg disabled:opacity-50"
                >
                  {savingReminder ? "Saving..." : "Save Reminder"}
                </button>
              </div>
            </form>
          )}

          <div className="flex-1 space-y-3 overflow-y-auto max-h-[300px]">
            {remindersList.length > 0 ? (
              remindersList.map((med: any, i: number) => (
                <div
                  key={i}
                  className="flex items-start justify-between gap-3 p-3 rounded-lg border border-slate-200/80 bg-white/80 hover:border-amber-200 transition-colors group"
                >
                  <div className="flex items-start gap-3">
                    <div className="bg-amber-50 p-2 rounded-lg text-amber-600 shrink-0 mt-0.5">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-sm text-slate-900">
                        {med.name}{" "}
                        {med.dosage && (
                          <span className="text-xs font-normal text-slate-500">
                            ({med.dosage})
                          </span>
                        )}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {med.schedule || "Daily"}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleDeleteReminder(i)}
                    className="text-slate-400 hover:text-emerald-600 p-1 rounded-md hover:bg-emerald-50 transition-colors"
                    title="Complete / Remove reminder"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-slate-500 py-8 text-center">
                <p className="text-sm">No reminders for today.</p>
                <button
                  onClick={() => setShowAddReminder(true)}
                  className="mt-2 text-xs font-medium text-indigo-600 hover:underline flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add your first reminder
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Upcoming Appointments Card */}
        <div className="glass-card rounded-xl shadow-sm p-6 flex flex-col md:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-lg flex items-center gap-2 text-slate-900">
              <Calendar className="w-5 h-5 text-indigo-500" />
              Upcoming Appointments
              {upcomingAppointments.length > 0 && (
                <span className="text-xs font-semibold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-md tabular-nums">
                  {upcomingAppointments.length}
                </span>
              )}
            </h2>
            <div className="flex items-center gap-3">
              <Link
                to="/appointments"
                className="text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Book New
              </Link>
              <Link
                to="/appointments"
                className="text-sm font-medium text-indigo-600 hover:underline flex items-center"
              >
                View All <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="space-y-3 overflow-y-auto max-h-[300px]">
            {upcomingAppointments.length > 0 ? (
              upcomingAppointments.slice(0, 4).map((apt, i) => {
                const d = new Date(apt.dateTime);

                const expertName =
                  typeof apt.expertId === "string"
                    ? experts.find((e) => e._id === apt.expertId)?.name ||
                      "Medical Specialist"
                    : apt.expertId?.name || "Medical Specialist";

                const expertSpec =
                  typeof apt.expertId === "string"
                    ? experts.find((e) => e._id === apt.expertId)?.specialization ||
                      "Specialist"
                    : apt.expertId?.specialization || "Specialist";

                return (
                  <div
                    key={apt._id || i}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-slate-200/80 hover:border-indigo-200 transition-colors bg-white/80"
                  >
                    <div className="flex items-center gap-4">
                      <div className="bg-indigo-50 text-indigo-700 font-bold flex flex-col items-center justify-center w-12 h-12 rounded-lg shrink-0">
                        <span className="text-xs uppercase">
                          {d.toLocaleString("en-US", { month: "short" })}
                        </span>
                        <span className="text-lg leading-none tabular-nums">
                          {d.getDate()}
                        </span>
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-slate-900">{expertName}</h3>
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
                        <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                          {expertSpec} ·{" "}
                          {d.toLocaleDateString("en-US", {
                            weekday: "short",
                            month: "short",
                            day: "numeric"
                          })}{" "}
                          at{" "}
                          {d.toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit"
                          })}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => navigate("/appointments")}
                        className="text-xs font-medium border border-slate-200 bg-white px-3.5 py-2 rounded-lg hover:bg-slate-50 shadow-sm flex items-center gap-1.5 text-slate-800"
                      >
                        <Video className="w-3.5 h-3.5 text-indigo-600" /> Join / Manage
                      </button>
                      <button
                        onClick={() => handleCancelAppointment(apt._id)}
                        className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Cancel Appointment"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="text-center py-8 text-slate-500">
                <p className="text-sm">No upcoming appointments scheduled.</p>
                <Link
                  to="/appointments"
                  className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" /> Book an appointment with a specialist
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recommended Care Guides */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-lg flex items-center gap-2">
            <FileText className="w-5 h-5 text-indigo-500" />
            {savedGuideTitles.length > 0 ? "Saved Guides" : "Expert Care Insights"}
          </h2>
          <Link
            to="/guides"
            className="text-sm font-medium text-indigo-600 hover:underline flex items-center"
          >
            View Library <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {guides.length > 0 ? (
            guides
              .filter((g) =>
                savedGuideTitles.length > 0 ? savedGuideTitles.includes(g.title) : true
              )
              .slice(0, 3)
              .map((guide, i) => (
                <Link
                  to={`/guides`}
                  key={i}
                  className="glass-card cursor-pointer group rounded-xl shadow-sm p-5 hover:shadow-md transition-all relative"
                >
                  {savedGuideTitles.includes(guide.title) && (
                    <div className="absolute top-3 right-3 p-1.5 bg-white/80 backdrop-blur rounded-full shadow-sm z-10">
                      <Heart className="w-4 h-4 fill-rose-500 text-rose-500" />
                    </div>
                  )}
                  <span className="text-[10px] font-bold text-indigo-700 bg-indigo-100 px-2 py-0.5 rounded uppercase tracking-tighter mb-3 inline-block">
                    {guide.category || "Guide"}
                  </span>
                  <h3 className="font-semibold text-slate-900 group-hover:text-indigo-600 transition-colors mb-2 line-clamp-2 pr-6">
                    {guide.title}
                  </h3>
                  <p className="text-sm text-slate-500">{guide.min || "5 min read"}</p>
                </Link>
              ))
          ) : (
            <div className="col-span-3 text-center py-8 text-slate-500">
              <p>No guides available.</p>
            </div>
          )}
        </div>
      </section>

      {showEmergencyModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-sm w-full overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-rose-50">
              <h2 className="text-xl font-bold text-rose-900 flex items-center gap-2">
                <Phone className="w-5 h-5" /> Emergency Contacts
              </h2>
              <button
                onClick={() => setShowEmergencyModal(false)}
                className="text-rose-400 hover:text-rose-600 transition-colors p-1 rounded-md hover:bg-rose-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {experts && experts.filter((expert) => expert.phone).length > 0 ? (
                experts
                  .filter((expert) => expert.phone)
                  .map((expert) => (
                    <div
                      key={expert._id}
                      className="p-4 border border-slate-200 rounded-lg bg-slate-50"
                    >
                      <h3 className="font-semibold text-slate-900">{expert.name}</h3>
                      <p className="text-sm text-slate-500 mb-3">
                        {expert.specialization}
                      </p>
                      <a
                        href={`tel:${expert.phone}`}
                        className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-medium transition-colors"
                      >
                        <Phone className="w-4 h-4" /> Call {expert.phone}
                      </a>
                    </div>
                  ))
              ) : (
                <div className="text-center py-6 text-slate-500">
                  <p>No experts have provided an emergency phone number.</p>
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setShowEmergencyModal(false)}
                className="px-4 py-2 text-slate-600 hover:bg-slate-200 rounded-lg font-medium transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

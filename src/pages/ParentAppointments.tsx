import React, { useState, useEffect } from "react";
import { Video, Plus, Star, Trash2, Edit3, X, Save } from "lucide-react";
import { apiFetch } from "../lib/api";
import { useAuth } from "../context/AuthContext";

type Expert = {
  _id: string;
  name: string;
  email?: string;
  specialization: string;
  phone?: string;
  workingHours?: { start: string; end: string };
};

type Appointment = {
  _id: string;
  expertId: string | Expert;
  dateTime: string;
  status: string;
};

export function ParentAppointments() {
  const { user } = useAuth();
  const isAdmin = user?.role === "Admin" || user?.accountType === "admin";

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [experts, setExperts] = useState<Expert[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showAllExperts, setShowAllExperts] = useState(false);

  // Form state
  const [expertId, setExpertId] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [bookedSlots, setBookedSlots] = useState<string[]>([]);

  // Admin Edit Appointment Modal
  const [editingAppt, setEditingAppt] = useState<Appointment | null>(null);
  const [editApptForm, setEditApptForm] = useState({
    dateTime: "",
    status: "pending",
    expertId: ""
  });

  // Admin Edit Doctor Modal
  const [editingExpert, setEditingExpert] = useState<Expert | null>(null);
  const [editExpertForm, setEditExpertForm] = useState({
    name: "",
    specialization: "",
    phone: "",
    startHour: "09:00",
    endHour: "17:00"
  });

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (expertId) {
      apiFetch(`/experts/${expertId}/booked`)
        .then((data) => {
          setBookedSlots(Array.isArray(data) ? data : []);
        })
        .catch((err) => {
          console.error("Failed to fetch booked slots:", err);
          setBookedSlots([]);
        });
    } else {
      setBookedSlots([]);
    }
  }, [expertId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [apptData, expertData] = await Promise.all([
        apiFetch("/appointments"),
        apiFetch("/experts")
      ]);
      setAppointments(apptData);
      setExperts(expertData);
    } catch (error) {
      console.error("Failed to fetch data:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expertId || !selectedDate || !selectedTime) {
      setBookingError("Please select an expert, date, and time.");
      return;
    }
    setBookingError("");

    const dateTime = `${selectedDate}T${selectedTime}`;

    try {
      setSubmitting(true);
      await apiFetch("/appointments", {
        method: "POST",
        body: JSON.stringify({ expertId, dateTime })
      });
      await fetchData();
      setShowForm(false);
      setExpertId("");
      setSelectedDate("");
      setSelectedTime("");
    } catch (error) {
      console.error("Booking failed:", error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/appointments/${id}`, { method: "DELETE" });
      await fetchData();
    } catch (error) {
      console.error("Canceling failed:", error);
    }
  };

  const openEditAppt = (appt: Appointment) => {
    setEditingAppt(appt);
    const dt = appt.dateTime ? new Date(appt.dateTime).toISOString().slice(0, 16) : "";
    const expId = typeof appt.expertId === "string" ? appt.expertId : appt.expertId?._id;
    setEditApptForm({
      dateTime: dt,
      status: appt.status,
      expertId: expId || ""
    });
  };

  const handleSaveEditedAppt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAppt) return;
    try {
      await apiFetch(`/appointments/${editingAppt._id}/status`, {
        method: "PATCH",
        body: JSON.stringify(editApptForm)
      });
      setEditingAppt(null);
      await fetchData();
    } catch (err) {
      console.error("Failed to update appointment:", err);
    }
  };

  const openEditExpert = (exp: Expert) => {
    setEditingExpert(exp);
    setEditExpertForm({
      name: exp.name || "",
      specialization: exp.specialization || "",
      phone: exp.phone || "",
      startHour: exp.workingHours?.start || "09:00",
      endHour: exp.workingHours?.end || "17:00"
    });
  };

  const handleSaveEditedExpert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingExpert) return;
    try {
      await apiFetch(`/admin/users/${editingExpert._id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: editExpertForm.name,
          specialization: editExpertForm.specialization,
          phone: editExpertForm.phone,
          workingHours: {
            start: editExpertForm.startHour,
            end: editExpertForm.endHour
          }
        })
      });
      setEditingExpert(null);
      await fetchData();
    } catch (err) {
      console.error("Failed to update expert:", err);
    }
  };

  const handleDeleteExpert = async (id: string) => {
    try {
      await apiFetch(`/admin/users/${id}`, { method: "DELETE" });
      await fetchData();
    } catch (err) {
      console.error("Failed to delete expert:", err);
    }
  };

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const upcoming = appointments
    .filter(
      (a) =>
        new Date(a.dateTime) >= startOfToday &&
        a.status !== "cancelled" &&
        a.status !== "rejected" &&
        a.status !== "completed"
    )
    .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime());

  const past = appointments
    .filter(
      (a) =>
        new Date(a.dateTime) < startOfToday ||
        a.status === "cancelled" ||
        a.status === "rejected" ||
        a.status === "completed"
    )
    .sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime());

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Appointments
          </h1>
          <p className="text-slate-500 mt-1">
            Manage physical visits and telemedicine sessions.
          </p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-medium shadow-lg shadow-indigo-200 transition-all focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
        >
          <Plus
            className={`w-5 h-5 transition-transform ${showForm ? "rotate-45" : ""}`}
          />
          {showForm ? "Cancel" : "Book New"}
        </button>
      </div>

      {showForm && (
        <div className="mb-6 space-y-4">
          <form
            onSubmit={handleBook}
            className="glass-card p-6 rounded-xl border border-indigo-100 flex flex-col md:flex-row gap-4"
          >
            <div className="flex-1">
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Select Specialist
              </label>
              <select
                required
                value={expertId}
                onChange={(e) => {
                  setExpertId(e.target.value);
                  setBookingError("");
                  setSelectedTime("");
                }}
                className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              >
                <option value="">Choose an expert...</option>
                {experts.map((e) => (
                  <option key={e._id} value={e._id}>
                    {e.name} - {e.specialization}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex-1">
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Date
              </label>
              <input
                type="date"
                required
                value={selectedDate}
                min={new Date().toISOString().split("T")[0]}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setSelectedTime("");
                  setBookingError("");
                }}
                className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>

            {expertId && selectedDate && (
              <div className="flex-1">
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Time
                </label>
                <div className="grid grid-cols-3 gap-2 mt-1">
                  {(() => {
                    const selectedExpert = experts.find((ex) => ex._id === expertId);
                    if (!selectedExpert?.workingHours)
                      return (
                        <p className="text-sm text-slate-500 col-span-3">
                          No hours available
                        </p>
                      );
                    const { start, end } = selectedExpert.workingHours;
                    const slots = [];
                    let [currentH, currentM] = start.split(":").map(Number);
                    const [endH, endM] = end.split(":").map(Number);
                    while (
                      currentH < endH ||
                      (currentH === endH && currentM <= endM)
                    ) {
                      const slot = `${currentH
                        .toString()
                        .padStart(2, "0")}:${currentM.toString().padStart(2, "0")}`;
                      slots.push(slot);
                      currentH += 1;
                    }
                    return slots.map((slot) => {
                      const isBooked = bookedSlots.includes(`${selectedDate}T${slot}`);
                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={isBooked}
                          onClick={() => setSelectedTime(slot)}
                          className={`text-xs py-2 px-1 rounded-md border font-medium transition-colors tabular-nums ${
                            isBooked
                              ? "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed"
                              : selectedTime === slot
                              ? "bg-indigo-600 text-white border-indigo-600"
                              : "bg-white text-slate-700 border-slate-200 hover:border-indigo-500 hover:text-indigo-600"
                          }`}
                        >
                          {slot}
                        </button>
                      );
                    });
                  })()}
                </div>
              </div>
            )}

            <div className="flex items-end">
              <button
                type="submit"
                disabled={submitting || !selectedTime}
                className="w-full md:w-auto bg-indigo-600 text-white font-medium py-2 px-6 rounded-lg hover:bg-indigo-700 transition-colors shadow-md disabled:opacity-70"
              >
                {submitting ? "Booking..." : "Confirm"}
              </button>
            </div>
          </form>
          {bookingError && (
            <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
              {bookingError}
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="text-center py-10">
          <div className="animate-spin w-8 h-8 rounded-full border-4 border-indigo-200 border-t-indigo-600 mx-auto"></div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Upcoming Sessions</h2>

            {upcoming.length === 0 ? (
              <div className="text-center p-8 bg-slate-50 rounded-xl text-slate-500 border border-slate-100">
                You have no upcoming appointments.
              </div>
            ) : (
              upcoming.map((appt) => {
                const date = new Date(appt.dateTime);
                const expertName =
                  typeof appt.expertId === "string"
                    ? experts.find((e) => e._id === appt.expertId)?.name ||
                      "Unknown Expert"
                    : appt.expertId?.name || "Unknown Expert";

                const expertSpec =
                  typeof appt.expertId === "string"
                    ? experts.find((e) => e._id === appt.expertId)?.specialization ||
                      "Therapist"
                    : appt.expertId?.specialization || "Therapist";

                return (
                  <div
                    key={appt._id}
                    className="glass-card rounded-xl shadow-sm p-5 flex flex-col md:flex-row gap-6 md:items-center"
                  >
                    <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex flex-col items-center justify-center min-w-[100px]">
                      <span className="text-indigo-600 font-bold text-sm uppercase">
                        {date.toLocaleDateString("en-US", { weekday: "short" })}
                      </span>
                      <span className="text-indigo-700 font-black text-3xl leading-none my-1 tabular-nums">
                        {date.getDate()}
                      </span>
                      <span className="text-indigo-600 font-medium text-sm tabular-nums">
                        {date.toLocaleTimeString("en-US", {
                          hour: "2-digit",
                          minute: "2-digit"
                        })}
                      </span>
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1 text-xs font-semibold text-slate-600">
                        <span>Video Call</span>
                        <span>·</span>
                        <span
                          className={
                            appt.status === "pending"
                              ? "text-amber-600"
                              : appt.status === "rejected"
                              ? "text-rose-600"
                              : "text-blue-600"
                          }
                        >
                          {appt.status.charAt(0).toUpperCase() + appt.status.slice(1)}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900">{expertName}</h3>
                      <p className="text-slate-500 text-sm mb-3">
                        {expertSpec} · Routine Follow-up
                      </p>
                      <div className="flex flex-wrap gap-3">
                        <button className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
                          <Video className="w-4 h-4" /> Join Room
                        </button>
                        {isAdmin && (
                          <button
                            onClick={() => openEditAppt(appt)}
                            className="flex items-center justify-center gap-2 border border-slate-200 hover:bg-slate-100 text-slate-700 bg-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                          >
                            <Edit3 className="w-4 h-4" /> Edit
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(appt._id)}
                          className="flex items-center justify-center gap-2 flex-1 sm:flex-none border border-red-200 hover:bg-red-50 text-red-600 bg-white/60 px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                        >
                          <Trash2 className="w-4 h-4" /> {isAdmin ? "Delete" : "Cancel"}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            {/* Past Appointments */}
            <h2 className="text-lg font-bold text-slate-900 mt-8 mb-4">
              Past Sessions
            </h2>
            <div className="space-y-3">
              {past.length === 0 ? (
                <div className="text-center p-6 text-sm text-slate-500 border border-slate-100 rounded-xl">
                  No past sessions.
                </div>
              ) : (
                past.map((appt) => {
                  const date = new Date(appt.dateTime);
                  const expertName =
                    typeof appt.expertId === "string"
                      ? experts.find((e) => e._id === appt.expertId)?.name ||
                        "Unknown Expert"
                      : appt.expertId?.name || "Unknown Expert";

                  const expertSpec =
                    typeof appt.expertId === "string"
                      ? experts.find((e) => e._id === appt.expertId)?.specialization ||
                        "Therapist"
                      : appt.expertId?.specialization || "Therapist";

                  return (
                    <div
                      key={appt._id}
                      className="glass-card rounded-xl border border-slate-200 p-4 flex items-center justify-between opacity-80"
                    >
                      <div className="flex gap-4 items-center">
                        <div className="w-12 h-12 bg-slate-100/50 text-slate-500 rounded-lg flex flex-col items-center justify-center">
                          <span className="text-[10px] font-bold uppercase">
                            {date.toLocaleDateString("en-US", { month: "short" })}
                          </span>
                          <span className="text-lg leading-none font-bold tabular-nums">
                            {date.getDate()}
                          </span>
                        </div>
                        <div>
                          <h4 className="font-semibold text-slate-900">{expertName}</h4>
                          <p className="text-xs text-slate-500">{expertSpec}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-bold ${
                            appt.status === "cancelled" || appt.status === "rejected"
                              ? "text-red-600"
                              : appt.status === "completed"
                              ? "text-green-600"
                              : appt.status === "pending"
                              ? "text-amber-600"
                              : "text-blue-600"
                          }`}
                        >
                          {appt.status.charAt(0).toUpperCase() + appt.status.slice(1)}
                        </span>
                        {isAdmin && (
                          <>
                            <button
                              onClick={() => openEditAppt(appt)}
                              className="p-1.5 text-slate-500 hover:text-indigo-600"
                              title="Edit appointment"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(appt._id)}
                              className="p-1.5 text-slate-500 hover:text-red-600"
                              title="Delete appointment"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Our Experts */}
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Your Care Team</h2>
            <div className="glass-card rounded-xl shadow-sm p-5 space-y-5">
              {experts.length === 0 ? (
                <p className="text-sm text-slate-500">No experts found in network.</p>
              ) : (
                (showAllExperts ? experts : experts.slice(0, 4)).map((e) => (
                  <div key={e._id} className="flex gap-4 items-start justify-between">
                    <div className="flex gap-3">
                      <div className="w-11 h-11 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center shrink-0">
                        {e.name?.charAt(0) || "D"}
                      </div>
                      <div>
                        <h4 className="font-semibold text-slate-900 flex items-center gap-1">
                          {e.name}{" "}
                          <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                        </h4>
                        <p className="text-xs text-slate-500 mb-1">
                          {e.specialization}
                        </p>
                        <div className="text-xs text-slate-600 space-y-0.5">
                          {e.phone && <div>Phone: {e.phone}</div>}
                          {e.workingHours && (
                            <div className="tabular-nums">
                              Hours: {e.workingHours.start} - {e.workingHours.end}
                            </div>
                          )}
                        </div>
                        <div className="mt-1.5">
                          <button
                            onClick={() => {
                              setShowForm(true);
                              setExpertId(e._id);
                            }}
                            className="text-sm font-medium text-indigo-600 hover:underline"
                          >
                            Book Session
                          </button>
                        </div>
                      </div>
                    </div>
                    {isAdmin && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => openEditExpert(e)}
                          className="p-1.5 text-slate-400 hover:text-indigo-600"
                          title="Edit Doctor"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteExpert(e._id)}
                          className="p-1.5 text-slate-400 hover:text-red-600"
                          title="Delete Doctor"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
              {experts.length > 4 && (
                <>
                  <hr className="border-slate-100" />
                  <button
                    onClick={() => setShowAllExperts(!showAllExperts)}
                    className="w-full py-2 text-sm font-medium border border-slate-200 bg-white/60 rounded-lg hover:bg-slate-50 transition-colors"
                  >
                    {showAllExperts ? "Show Less" : "Find a New Specialist"}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Admin Edit Appointment Modal */}
      {editingAppt && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-slate-900">Edit Appointment</h3>
              <button
                onClick={() => setEditingAppt(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEditedAppt} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Specialist
                </label>
                <select
                  value={editApptForm.expertId}
                  onChange={(e) =>
                    setEditApptForm({ ...editApptForm, expertId: e.target.value })
                  }
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
                >
                  {experts.map((ex) => (
                    <option key={ex._id} value={ex._id}>
                      {ex.name}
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
                  value={editApptForm.dateTime}
                  onChange={(e) =>
                    setEditApptForm({ ...editApptForm, dateTime: e.target.value })
                  }
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Status
                </label>
                <select
                  value={editApptForm.status}
                  onChange={(e) =>
                    setEditApptForm({ ...editApptForm, status: e.target.value })
                  }
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
                >
                  <option value="pending">Pending</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
              <div className="flex justify-end gap-2">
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
                  <Save className="w-4 h-4" /> Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Edit Expert Modal */}
      {editingExpert && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-slate-900">Edit Doctor Info</h3>
              <button
                onClick={() => setEditingExpert(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEditedExpert} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Doctor Name
                </label>
                <input
                  type="text"
                  required
                  value={editExpertForm.name}
                  onChange={(e) =>
                    setEditExpertForm({ ...editExpertForm, name: e.target.value })
                  }
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Specialization
                </label>
                <input
                  type="text"
                  value={editExpertForm.specialization}
                  onChange={(e) =>
                    setEditExpertForm({
                      ...editExpertForm,
                      specialization: e.target.value
                    })
                  }
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={editExpertForm.phone}
                  onChange={(e) =>
                    setEditExpertForm({ ...editExpertForm, phone: e.target.value })
                  }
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
                    value={editExpertForm.startHour}
                    onChange={(e) =>
                      setEditExpertForm({
                        ...editExpertForm,
                        startHour: e.target.value
                      })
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
                    value={editExpertForm.endHour}
                    onChange={(e) =>
                      setEditExpertForm({
                        ...editExpertForm,
                        endHour: e.target.value
                      })
                    }
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingExpert(null)}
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
    </div>
  );
}

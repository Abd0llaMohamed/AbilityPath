import { useState, useEffect } from "react";
import { Calendar, Clock, Video, Check, X, FileText, Settings, Save } from "lucide-react";
import { apiFetch } from "../lib/api";
import { useAuth } from "../context/AuthContext";

export function DoctorAppointments() {
  const { user, updateUser } = useAuth();
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Settings State
  const [showSettings, setShowSettings] = useState(false);
  const [acceptingPatients, setAcceptingPatients] = useState(true);
  const [emergencyCalls, setEmergencyCalls] = useState(true);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [workingHours, setWorkingHours] = useState({ start: '09:00', end: '17:00' });

  useEffect(() => {
    if (user?.phone) {
      setPhoneNumber(user.phone);
    }
    if (user?.workingHours) {
      setWorkingHours(user.workingHours);
    }
  }, [user]);

  const saveSettings = async () => {
    try {
      const updates: any = {};
      if (phoneNumber.trim()) {
        updates.phone = phoneNumber.trim();
      }
      updates.workingHours = workingHours;

      const updatedUser = await apiFetch('/me', {
        method: 'PATCH',
        body: JSON.stringify(updates)
      });
      if (updatedUser) {
        // Handle both mock and real response structures
        const userData = updatedUser.user || updatedUser;
        updateUser(userData);
      }
      setShowSettings(false);
      setPhoneNumber("");
    } catch (e) {
      console.error("Failed to save settings", e);
    }
  };

  useEffect(() => {
    const fetchAppts = async () => {
      try {
        const data = await apiFetch("/appointments"); // For doctor, this should fetch their assigned appointments
        setAppointments(data);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    fetchAppts();
  }, []);

  const handleApprove = async (id: string) => {
    try {
      await apiFetch(`/appointments/${id}/status`, { 
        method: 'PATCH',
        body: JSON.stringify({ status: 'scheduled' })
      });
      setAppointments(prev => prev.map(a => a._id === id ? { ...a, status: 'scheduled' } : a));
    } catch (e) {
      console.error(e);
    }
  };

  const handleReject = async (id: string) => {
    try {
      await apiFetch(`/appointments/${id}/status`, { 
        method: 'PATCH',
        body: JSON.stringify({ status: 'rejected' })
      });
      setAppointments(prev => prev.map(a => a._id === id ? { ...a, status: 'rejected' } : a));
    } catch (e) {
      console.error(e);
    }
  };

  const handleComplete = async (id: string) => {
    try {
      await apiFetch(`/appointments/${id}/status`, { 
        method: 'PATCH',
        body: JSON.stringify({ status: 'completed' })
      });
      setAppointments(prev => prev.map(a => a._id === id ? { ...a, status: 'completed' } : a));
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div className="flex justify-between items-end mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Appointment Management</h1>
          <p className="text-slate-500 mt-1">Manage your schedule, availability, and upcoming consultations.</p>
        </div>
        <button onClick={() => setShowSettings(true)} className="bg-white border border-slate-200 text-slate-700 px-4 py-2 rounded-lg font-medium shadow-sm hover:bg-slate-50 transition-colors flex items-center gap-2">
          <Settings className="w-4 h-4" /> Schedule Settings
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="md:col-span-2 space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            <h2 className="font-semibold text-lg flex items-center gap-2 mb-4">
              <Clock className="w-5 h-5 text-indigo-500" /> Pending Requests
            </h2>
            <div className="space-y-4">
              {appointments.filter(a => a.status === 'pending').map((apt: any) => (
                <div key={apt._id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl border border-amber-100 bg-amber-50">
                  <div className="mb-4 sm:mb-0">
                    <p className="font-semibold text-amber-900">Parent of {apt.childId?.name || 'Patient'}</p>
                    <p className="text-sm text-amber-700">{new Date(apt.dateTime).toLocaleString()}</p>
                    <p className="text-xs text-amber-600 mt-1">Type: {apt.type} • Reason: {apt.reason}</p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => handleApprove(apt._id)} className="bg-emerald-500 text-white p-2 rounded-lg hover:bg-emerald-600 shadow-sm" title="Approve">
                      <Check className="w-5 h-5" />
                    </button>
                    <button className="bg-white border border-slate-200 text-slate-600 p-2 rounded-lg hover:bg-slate-50 shadow-sm" title="Reschedule">
                      <Clock className="w-5 h-5" />
                    </button>
                    <button onClick={() => handleReject(apt._id)} className="bg-rose-500 text-white p-2 rounded-lg hover:bg-rose-600 shadow-sm" title="Reject">
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              ))}
              {appointments.filter(a => a.status === 'pending').length === 0 && (
                <p className="text-slate-500 text-sm">No pending appointment requests.</p>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            <h2 className="font-semibold text-lg flex items-center gap-2 mb-4">
              <Calendar className="w-5 h-5 text-blue-500" /> Upcoming Consultations
            </h2>
            <div className="space-y-4">
              {appointments.filter(a => a.status === 'scheduled').map((apt: any) => (
                <div key={apt._id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl border border-slate-100 bg-slate-50 hover:border-blue-200 transition-colors">
                  <div className="flex items-center gap-4 mb-4 sm:mb-0">
                    <div className="w-12 h-12 bg-white rounded-lg shadow-sm border border-slate-200 flex flex-col items-center justify-center">
                      <span className="text-xs font-bold text-red-500">{new Date(apt.dateTime).toLocaleString('default', { month: 'short' }).toUpperCase()}</span>
                      <span className="text-lg font-bold text-slate-800 leading-none">{new Date(apt.dateTime).getDate()}</span>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">Patient: {apt.childId?.name || 'Unknown'}</p>
                      <p className="text-sm text-slate-500">{new Date(apt.dateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button className="bg-white border border-slate-200 text-slate-600 px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-slate-50 shadow-sm flex items-center gap-2">
                      <FileText className="w-4 h-4" /> View Records
                    </button>
                    <button onClick={() => handleComplete(apt._id)} className="bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-emerald-700 shadow-sm flex items-center gap-2">
                      <Check className="w-4 h-4" /> Complete
                    </button>
                    <button className="bg-blue-600 text-white px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-blue-700 shadow-sm flex items-center gap-2">
                      <Video className="w-4 h-4" /> Join
                    </button>
                  </div>
                </div>
              ))}
              {appointments.filter(a => a.status === 'scheduled').length === 0 && (
                <p className="text-slate-500 text-sm">No upcoming scheduled appointments.</p>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            <h2 className="font-semibold text-lg flex items-center gap-2 mb-4">
              <Clock className="w-5 h-5 text-slate-500" /> Past Consultations
            </h2>
            <div className="space-y-4">
              {appointments.filter(a => ['completed', 'cancelled', 'rejected'].includes(a.status)).map((apt: any) => (
                <div key={apt._id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl border border-slate-100 bg-slate-50 opacity-80">
                  <div className="flex items-center gap-4 mb-4 sm:mb-0">
                    <div className="w-12 h-12 bg-white rounded-lg shadow-sm border border-slate-200 flex flex-col items-center justify-center">
                      <span className="text-xs font-bold text-slate-500">{new Date(apt.dateTime).toLocaleString('default', { month: 'short' }).toUpperCase()}</span>
                      <span className="text-lg font-bold text-slate-600 leading-none">{new Date(apt.dateTime).getDate()}</span>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-700">Patient: {apt.childId?.name || 'Unknown'}</p>
                      <p className="text-sm text-slate-500">{new Date(apt.dateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • <span className={`font-semibold ${apt.status === 'completed' ? 'text-green-600' : 'text-red-600'}`}>{apt.status.charAt(0).toUpperCase() + apt.status.slice(1)}</span></p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button className="bg-white border border-slate-200 text-slate-600 px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-slate-50 shadow-sm flex items-center gap-2">
                      <FileText className="w-4 h-4" /> View Records
                    </button>
                  </div>
                </div>
              ))}
              {appointments.filter(a => ['completed', 'cancelled', 'rejected'].includes(a.status)).length === 0 && (
                <p className="text-slate-500 text-sm">No past appointments.</p>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            <h2 className="font-semibold text-lg mb-4">Quick Settings</h2>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700">Accepting New Patients</span>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" className="sr-only peer" checked={acceptingPatients} onChange={(e) => setAcceptingPatients(e.target.checked)} />
                  <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700">Emergency Calls</span>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" className="sr-only peer" checked={emergencyCalls} onChange={(e) => setEmergencyCalls(e.target.checked)} />
                  <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-rose-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-rose-600"></div>
                </label>
              </div>
            </div>
            <div className="mt-4 pt-4 border-t border-slate-100 flex justify-between text-sm">
              <span className="text-slate-500">Hours:</span>
              <span className="font-medium text-slate-700">{workingHours.start} - {workingHours.end}</span>
            </div>
            <button onClick={() => setShowSettings(true)} className="w-full mt-4 bg-slate-900 text-white py-2 rounded-lg text-sm font-medium hover:bg-slate-800 transition-colors">
              Configure Working Hours
            </button>
          </div>
        </div>
      </div>

      {showSettings && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <Settings className="w-5 h-5 text-indigo-500" /> Schedule Settings
              </h2>
              <button onClick={() => setShowSettings(false)} className="text-slate-400 hover:text-slate-600 transition-colors p-1 rounded-md hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6 space-y-6">
              <div className="space-y-4">
                <h3 className="font-semibold text-slate-900 text-sm uppercase tracking-wider">Availability</h3>
                <div className="flex items-center justify-between p-3 rounded-lg border border-slate-100 bg-slate-50">
                  <div>
                    <span className="text-sm font-medium text-slate-900 block">Accepting New Patients</span>
                    <span className="text-xs text-slate-500">Allow new families to book consultations</span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" className="sr-only peer" checked={acceptingPatients} onChange={(e) => setAcceptingPatients(e.target.checked)} />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                  </label>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg border border-rose-100 bg-rose-50/50">
                  <div>
                    <span className="text-sm font-medium text-slate-900 block">Emergency Calls</span>
                    <span className="text-xs text-slate-500">Available for urgent consultations</span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" className="sr-only peer" checked={emergencyCalls} onChange={(e) => setEmergencyCalls(e.target.checked)} />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-rose-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-rose-600"></div>
                  </label>
                </div>
              </div>

              <div className="space-y-4 pt-4 border-t border-slate-100">
                <h3 className="font-semibold text-slate-900 text-sm uppercase tracking-wider">Contact Info</h3>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Emergency Phone Number</label>
                  <input 
                    type="tel" 
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder={user?.phone || "+1 (555) 000-0000"}
                    className="w-full bg-white border border-slate-200 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                  <p className="text-xs text-slate-500 mt-1">
                    Parents will see this number for urgent consultations.
                  </p>
                </div>
              </div>

              <div className="space-y-4 pt-4 border-t border-slate-100">
                <h3 className="font-semibold text-slate-900 text-sm uppercase tracking-wider">Working Hours</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Start Time</label>
                    <input 
                      type="time" 
                      value={workingHours.start}
                      onChange={(e) => setWorkingHours({...workingHours, start: e.target.value})}
                      className="w-full bg-white border border-slate-200 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">End Time</label>
                    <input 
                      type="time" 
                      value={workingHours.end}
                      onChange={(e) => setWorkingHours({...workingHours, end: e.target.value})}
                      className="w-full bg-white border border-slate-200 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  Patients will only be able to book appointments within these hours.
                </p>
              </div>
            </div>

            <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex justify-end gap-3">
              <button 
                onClick={() => setShowSettings(false)}
                className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 transition-colors border border-transparent"
              >
                Cancel
              </button>
              <button 
                onClick={saveSettings}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 transition-colors shadow-sm flex items-center gap-2"
              >
                <Save className="w-4 h-4" /> Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

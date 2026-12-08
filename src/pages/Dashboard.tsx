import { useAuth } from "../context/AuthContext";
import { ParentDashboard } from "./ParentDashboard";
import { DoctorDashboard } from "./DoctorDashboard";
import { AdminDashboard } from "./AdminDashboard";

export function Dashboard() {
  const { user } = useAuth();

  const isAdmin = user?.role === "Admin" || user?.accountType === "admin";
  const isDoctor =
    user?.isDoctor || user?.accountType === "doctor" || user?.role === "Medical Expert";

  if (isAdmin) {
    return (
      <div className="space-y-4">
        <AdminDashboard />
        <div className="border-t border-slate-200 pt-4">
          <ParentDashboard />
        </div>
      </div>
    );
  }

  if (isDoctor) {
    return <DoctorDashboard />;
  }

  return <ParentDashboard />;
}

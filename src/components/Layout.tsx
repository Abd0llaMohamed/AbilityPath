import { Outlet, Link, useLocation } from "react-router-dom";
import { Home, FileText, Calendar, BookOpen, Users, Activity, LogOut, Shield } from "lucide-react";
import { cn } from "../lib/utils";
import { useAuth } from "../context/AuthContext";

export function Layout() {
  const location = useLocation();
  const { user, logout } = useAuth();
  const isAdmin = user?.role === "Admin" || user?.accountType === "admin";
  const isDoctor =
    user?.isDoctor || user?.accountType === "doctor" || user?.role === "Medical Expert";

  const baseNavItems = isDoctor
    ? [
        { name: "Overview", href: "/", icon: Home },
        { name: "Patient Records", href: "/health", icon: FileText },
        { name: "Appointments", href: "/appointments", icon: Calendar },
        { name: "Care Guides", href: "/guides", icon: BookOpen },
        { name: "Community", href: "/community", icon: Users }
      ]
    : [
        { name: "Dashboard", href: "/", icon: Home },
        { name: "Health Records", href: "/health", icon: FileText },
        { name: "Appointments", href: "/appointments", icon: Calendar },
        { name: "Care Guides", href: "/guides", icon: BookOpen },
        { name: "Community", href: "/community", icon: Users }
      ];

  const navItems = isAdmin
    ? [
        ...baseNavItems,
        { name: "Emails & Access", href: "/admin", icon: Shield }
      ]
    : baseNavItems;

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col">
        <div className="p-6 flex items-center gap-3">
          <div className="bg-blue-600 rounded-lg p-2">
            <Activity className="text-white w-6 h-6" />
          </div>
          <span className="font-bold text-xl tracking-tight text-slate-800">
            AbilityPath
          </span>
        </div>
        <nav className="flex-1 px-4 py-2 space-y-1">
          {navItems.map((item) => {
            const isActive = location.pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.name}
                to={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg font-medium transition-colors",
                  isActive
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                )}
              >
                <Icon
                  className={cn("w-5 h-5", isActive ? "text-blue-600" : "text-slate-400")}
                />
                {item.name}
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t border-slate-200">
          <div className="flex items-center justify-between w-full">
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center font-bold text-slate-600 uppercase shrink-0">
                {user?.name?.[0] || "U"}
              </div>
              <div className="overflow-hidden">
                <div className="font-medium text-sm truncate">
                  {user?.name || "User"}
                </div>
                <div className="text-xs text-slate-500 truncate">
                  {isAdmin ? "Admin" : isDoctor ? "Doctor" : user?.role || "Parent"} Account
                </div>
              </div>
            </div>
            <button
              onClick={logout}
              className="p-2 text-slate-400 hover:text-red-500 hover:bg-slate-100 rounded-lg transition-colors shrink-0"
              title="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto bg-slate-50 relative">
        <Outlet />
      </main>
    </div>
  );
}

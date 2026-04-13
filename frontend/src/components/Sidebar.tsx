import type { LucideIcon } from "lucide-react";
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  CheckSquare,
  MessageSquare,
  Activity,
  Calendar,
  SlidersHorizontal,
  Settings,
  LogOut,
} from "lucide-react";

type NavItem =
  | { id: string; label: string; icon: LucideIcon; to: string; end?: boolean }
  | { id: string; label: string; icon: LucideIcon; disabled?: true };

const nav: NavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, to: "/", end: true },
  { id: "tasks", label: "Tasks", icon: CheckSquare, to: "/tasks" },
  { id: "messages", label: "Messages", icon: MessageSquare, disabled: true },
  { id: "activity", label: "Activity", icon: Activity, disabled: true },
  { id: "calendar", label: "Calendar", icon: Calendar, to: "/calendar" },
  { id: "options", label: "Options", icon: SlidersHorizontal, disabled: true },
];

export function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <NavLink to="/" className="sidebar-brand-link" end>
          <div className="sidebar-logo">X</div>
          <span>G.Take</span>
        </NavLink>
      </div>
      <nav className="sidebar-nav" aria-label="Primary">
        {nav.map((item) =>
          "to" in item ? (
            <NavLink
              key={item.id}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-item${isActive ? " active" : ""}`}
            >
              <item.icon aria-hidden />
              <span>{item.label}</span>
            </NavLink>
          ) : (
            <button key={item.id} type="button" className="nav-item" disabled>
              <item.icon aria-hidden />
              <span>{item.label}</span>
            </button>
          ),
        )}
      </nav>
      <div className="sidebar-footer">
        <button type="button" className="nav-item" disabled>
          <Settings aria-hidden />
          <span>Settings</span>
        </button>
        <button type="button" className="nav-item" disabled>
          <LogOut aria-hidden />
          <span>Log out</span>
        </button>
      </div>
    </aside>
  );
}

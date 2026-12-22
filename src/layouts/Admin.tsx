import { useState } from "react";
import { NavLink, Link, Outlet, useLocation } from "react-router-dom";
import {
  X,
  Menu,
  PanelLeft,
  Bell,
  ChevronDown,
  LogOut,
  Globe,
} from "lucide-react";
import { Brand, Dialog } from "../components/ui";
import { useApp } from "../stores/app";
import { items } from "../routes/items";
import { toast } from "sonner";
export default function Admin() {
  const { collapsed, toggle, data, session } = useApp();
  const [open, set] = useState(false);
  const location = useLocation();
  const mini = collapsed && !open;
  const unread = data!.notifications.filter(
    (n) => !n.read && !n.resolvedAt,
  ).length;
  const sidebar = (
    <aside>
      <div className="bar justify-between">
        <Brand mini={mini} />
        {open && (
          <button aria-label="Close navigation" onClick={() => set(false)}>
            <X />
          </button>
        )}
      </div>
      <nav>
        {items.map(([path, label, Icon], i) => (
          <NavLink
            title={label}
            aria-label={label}
            key={path}
            to={"/admin/" + path}
            onClick={() => set(false)}
            className={[5, 11].includes(i) ? "group-start" : ""}
          >
            <Icon size={19} />
            {!mini && label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
  return (
    <div className={collapsed ? "shell mini" : "shell"}>
      <div className="desktop">{sidebar}</div>
      {open && (
        <Dialog label="Navigation" close={() => set(false)}>
          {sidebar}
        </Dialog>
      )}
      <div className="min-w-0">
        <header className="bar" key={location.key}>
          <button
            className="desktop"
            aria-label="Toggle sidebar"
            onClick={toggle}
          >
            <PanelLeft />
          </button>
          <button
            className="mobile"
            aria-label="Open navigation"
            onClick={() => set(true)}
          >
            <Menu />
          </button>
          <Link
            aria-label={"Notifications, " + unread + " unread"}
            className="ml-auto relative p-2"
            to="/admin/notifications"
          >
            <Bell size={20} />
            {unread > 0 && <span className="count">{unread}</span>}
          </Link>
          <details
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget))
                e.currentTarget.open = false;
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") e.currentTarget.open = false;
            }}
          >
            <summary>
              <span className="avatar">A</span>Administrator
              <ChevronDown size={16} />
            </summary>
            <div className="profile">
              <Link to="/">
                <Globe />
                Public website
              </Link>
              <button
                onClick={() => {
                  try {
                    session(false);
                  } catch {
                    toast.error("Cannot clear session. Check browser storage.");
                  }
                }}
              >
                <LogOut />
                Log out
              </button>
            </div>
          </details>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

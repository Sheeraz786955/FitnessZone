import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useApp } from "../../stores/app";
import { dateKey } from "../../services/analytics";
import type { Notification } from "../../types";
export default function Notifications() {
  const d = useApp((x) => x.data!),
    [filter, select] = useState("Open");
  const list = d.notifications
    .slice()
    .reverse()
    .filter((n) =>
      filter === "Resolved"
        ? n.resolvedAt
        : !n.resolvedAt && (filter === "Open" || !n.read),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  function change(action: (n: Notification) => void, id?: string) {
    try {
      useApp.getState().commit((x) => {
        for (const n of x.notifications)
          if (!n.resolvedAt && (!id || n.id === id)) {
            action(n);
            n.updatedAt = new Date().toISOString();
          }
      });
    } catch (e) {
      toast.error((e as Error).message);
    }
  }
  return (
    <div className="members stack">
      <div className="line">
        <h1>Notifications</h1>
        <button
          className="btn"
          disabled={!d.notifications.some((n) => !n.read && !n.resolvedAt)}
          onClick={() => change((n) => (n.read = true))}
        >
          Mark all as read
        </button>
      </div>
      <Link to="/admin/settings?section=6">Configure reminder periods →</Link>
      <div className="tabs">
        {["Open", "Unread", "Resolved"].map((x) => (
          <button key={x} aria-pressed={filter === x} onClick={() => select(x)}>
            {x}
          </button>
        ))}
      </div>
      {!list.length && (
        <div className="card">No {filter.toLowerCase()} notifications.</div>
      )}
      {list.map((n) => (
        <article className="card stack" key={n.id}>
          <div className="line">
            <strong>{n.title}</strong>
            <small>
              {dateKey(n.createdAt)} ·{" "}
              {n.resolvedAt ? "Resolved" : n.read ? "Read" : "Unread"}
            </small>
          </div>
          {n.message}
          <div className="tabs">
            {n.targetRoute?.startsWith("/admin/") && (
              <Link
                to={n.targetRoute}
                onClick={() => {
                  if (!n.read) change((x) => (x.read = true), n.id);
                }}
              >
                View record →
              </Link>
            )}
            {!n.resolvedAt && (
              <>
                <button onClick={() => change((x) => (x.read = !x.read), n.id)}>
                  Mark {n.read ? "unread" : "read"}
                </button>
                <button
                  onClick={() =>
                    change((x) => {
                      x.dismissed = true;
                      x.read = true;
                      x.resolvedAt = new Date().toISOString();
                    }, n.id)
                  }
                >
                  Resolve
                </button>
              </>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
